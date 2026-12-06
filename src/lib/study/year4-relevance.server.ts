// Guard: `server-only` throws outside Next.js (for example in Vitest).
// eslint-disable-next-line @typescript-eslint/no-require-imports
try { require('server-only'); } catch {}

/**
 * Reads of `ItemYear4Relevance` for the Year 4 Mix pack and session.
 *
 * Every read here returns ids and scalars only; callers re-read the items
 * through their normal scoped repositories (`findManyCards`, the question
 * serving policy), so no access rule is bypassed by these id lookups. Raw SQL
 * because the table is a side table without a Prisma relation, and because the
 * unseen/due lookups need a join the ORM cannot express against it.
 */

import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import type { AccessTier } from '@/lib/images/types';
import type { ReviewMedia } from '@/lib/review/review-intent';
import {
  LEGACY_PUBLIC_R2_LITFL_ASCII_REGEX,
  LITFL_FILENAME_ASCII_REGEX,
  LITFL_FIGURE_PREFIX,
} from '@/lib/figures/open-figure-access';
import {
  ABSOLUTE_FIGURE_URL_SQL_REGEX,
  RELATIVE_FIGURES_PREFIX_SQL_REGEX,
} from '@/lib/figures/image-key';
import {
  buildNormalizedInternalFigureKeySql,
} from '@/lib/figures/image-key-sql';
import {
  buildCandidateMediaSql,
  buildDeliverableClipSql,
} from './media-review';
import {
  FIGURE_DEIXIS_BELOW_SQL_REGEX,
  FIGURE_DEIXIS_CT_CXR_EXCLUSION_SQL_REGEX,
  FIGURE_DEIXIS_DIRECT_SQL_REGEX,
  FIGURE_DEIXIS_SQL_TRANSLATE_FROM,
  FIGURE_DEIXIS_SQL_TRANSLATE_TO,
} from '@/lib/figures/prompt-policy';
import {
  getIndexedMediaFailureEpoch,
  INDEXED_MEDIA_NOT_READY_TTL_MS,
  INDEXED_MEDIA_READY_TTL_MS,
  isIndexedMediaReady,
  isIndexedMediaRecoveryBlocked,
  resetIndexedMediaReadinessForTests,
  runGuardedIndexedMediaAttempt,
  runWithIndexedMediaFallback,
  type NowInput,
} from '@/lib/figures/indexed-media-readiness.server';
import { ACCESS_TIER_RANK } from '@/lib/figures/trust';
import { year4PerDomainLimit, type Year4Relevance } from './year4-relevance-selection';

/**
 * Flat validated LITFL filename pattern generated from the exact shared
 * ASCII character-class constants used by `isLitflFigurePath` in
 * `src/lib/figures/open-figure-access.ts`. Applied case-sensitively (`~`) to
 * `substr(nk."imageKey", 16)` only after an exact-case `starts_with` check on
 * `/figures/litfl/`.
 */
export const LITFL_FILENAME_SQL_REGEX = LITFL_FILENAME_ASCII_REGEX;

/**
 * Legacy public-R2 LITFL URL pattern generated from the exact shared constants
 * used by `rewriteLitflFigureUrl` in `src/lib/figures/open-figure-access.ts`.
 * Applied case-sensitively (`~`) before lowercasing so Unicode case-fold traps
 * (such as `K` U+212A) never match.
 */
export const LEGACY_R2_LITFL_SQL_REGEX = LEGACY_PUBLIC_R2_LITFL_ASCII_REGEX;

export { ABSOLUTE_FIGURE_URL_SQL_REGEX };

function pgEscapeConstantLiteral(value: string): string {
  const escaped = value
    .replaceAll('\\', '\\\\')
    .replaceAll("'", "''")
    .replace(/[\x01-\x1f\x7f]/g, (ch) => `\\x${ch.charCodeAt(0).toString(16).padStart(2, '0')}`)
    .replace(/[^\x20-\x7e]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return `E'${escaped}'`;
}

const STEM_DEIXIS_FROM_SQL = Prisma.raw(pgEscapeConstantLiteral(FIGURE_DEIXIS_SQL_TRANSLATE_FROM));
const STEM_DEIXIS_TO_SQL = Prisma.raw(pgEscapeConstantLiteral(FIGURE_DEIXIS_SQL_TRANSLATE_TO));
const STEM_DEIXIS_DIRECT_SQL = Prisma.raw(pgEscapeConstantLiteral(FIGURE_DEIXIS_DIRECT_SQL_REGEX));
const STEM_DEIXIS_CT_CXR_EXCL_SQL = Prisma.raw(pgEscapeConstantLiteral(FIGURE_DEIXIS_CT_CXR_EXCLUSION_SQL_REGEX));
const STEM_DEIXIS_BELOW_SQL = Prisma.raw(pgEscapeConstantLiteral(FIGURE_DEIXIS_BELOW_SQL_REGEX));
const REL_FIGURES_PREFIX_SQL = Prisma.raw(pgEscapeConstantLiteral(RELATIVE_FIGURES_PREFIX_SQL_REGEX));

export type Year4ItemType = 'card' | 'question';

export interface Year4DomainKeysetCursor {
  score: number;
  /** Item IDs already returned at this exact boundary `score` (typically 1 ID). */
  boundaryIds: readonly string[];
}

export interface Year4CardSqlFilters {
  excludeCardIds?: readonly string[];
  week?: number;
  minComplexity?: number;
  exactComplexity?: number;
  media?: ReviewMedia;
  isCopyrightTier?: boolean;
  imageTrust?: AccessTier;
  practiceLocale?: 'au' | 'us';
}

export interface Year4QuestionSqlFilters {
  excludeQuestionIds?: readonly string[];
  /** Per-domain keyset cursors `(score DESC, itemId ASC)` for bounded paging without growing `NOT IN` arrays. */
  domainCursors?: ReadonlyMap<number, Year4DomainKeysetCursor>;
  week?: number;
  media?: ReviewMedia;
  /** Viewer image trust tier used to filter prompt-image eligibility before SQL LIMIT. */
  imageTrust?: AccessTier;
  /** Exclude questions the learner has already answered correctly (permanent retirement). */
  excludeMasteredForUserId?: string;
}

function buildCardSqlFilter(idColumn: 'r."itemId"' | 'p."cardId"', options: Year4CardSqlFilters): Prisma.Sql {
  const parts: Prisma.Sql[] = [
    Prisma.sql`AND c."deletedAt" IS NULL`,
    Prisma.sql`AND c."shelvedAt" IS NULL`,
    Prisma.sql`AND NOT (c."topics" && ARRAY['_needs-image', '_incomplete-data']::text[])`,
  ];
  if (options.excludeCardIds && options.excludeCardIds.length > 0) {
    const idExpr = Prisma.raw(idColumn);
    parts.push(Prisma.sql`AND ${idExpr} <> ALL(${[...options.excludeCardIds]}::text[])`);
  }
  if (options.week !== undefined) {
    parts.push(Prisma.sql`AND c."week" = ${options.week}`);
  }
  if (options.exactComplexity !== undefined) {
    parts.push(Prisma.sql`AND c."complexity" = ${options.exactComplexity}`);
  } else if (options.minComplexity !== undefined) {
    parts.push(Prisma.sql`AND c."complexity" >= ${options.minComplexity}`);
  }
  if (options.media) {
    const isCopyright = options.isCopyrightTier === true;
    const effectiveTrust: AccessTier = options.imageTrust
      ?? (isCopyright ? 'copyright-required' : 'auth-required');
    parts.push(Prisma.sql`AND ${buildCandidateMediaSql('c', options.media, isCopyright, effectiveTrust)}`);
  }
  if (options.isCopyrightTier === false) {
    parts.push(Prisma.sql`AND (c."imageRole" IS NULL OR c."imageRole" <> 'prompt')`);
  }
  if (options.practiceLocale) {
    parts.push(Prisma.sql`AND (c."practiceLocale" IS NULL OR c."practiceLocale" = ${options.practiceLocale})`);
  }
  return Prisma.join(parts, '\n            ');
}

/**
 * Normalise a stored `q."imageUrl"` to its lowercase canonical `/figures/...`
 * key (or NULL when it is not an internal figure reference), matching
 * `figureKeyOf` in `src/lib/figures/withdrawn-figures.ts` via the single shared
 * `buildNormalizedImageKeySql` normaliser.
 */
export function buildNormalizedFigureKeySql(
  columnSql: Prisma.Sql = Prisma.sql`q."imageUrl"`,
): Prisma.Sql {
  return buildNormalizedInternalFigureKeySql(columnSql);
}

/**
 * Join clause exposing the precomputed canonical normalised image key
 * (`nk."imageKey"`, defaulting to stored indexed `q."normalizedImageKey"`) and
 * joining `FigureServingPolicy` (`fp`) against it by primary key.
 */
export function buildQuestionFigurePolicyJoinSql(
  keyColumnSql: Prisma.Sql = Prisma.sql`q."normalizedImageKey"`,
): Prisma.Sql {
  return Prisma.sql`
    CROSS JOIN LATERAL (SELECT ${keyColumnSql} AS "imageKey") nk
    LEFT JOIN "FigureServingPolicy" fp ON fp."imageKey" = nk."imageKey"
  `;
}

/**
 * PostgreSQL predicate matching `frontRequiresFigure(q."stem")` in
 * `src/lib/figures/prompt-policy.ts`. Uses `translate(...)` for pure ASCII
 * case-folding and 25-character ECMAScript whitespace normalisation so SQL and
 * JS agree on every stem (including "shown below", "in the photograph",
 * "the following ECG", and the `CT`/`CXR` single-whitespace exclusion).
 */
export function buildStemRequiresFigureSql(columnSql: Prisma.Sql = Prisma.sql`q."stem"`): Prisma.Sql {
  return Prisma.sql`(
    SELECT (
      s.norm ~ ${STEM_DEIXIS_DIRECT_SQL}
      OR regexp_replace(s.norm, ${STEM_DEIXIS_CT_CXR_EXCL_SQL}, '\\1#', 'g') ~ ${STEM_DEIXIS_BELOW_SQL}
    )
    FROM (
      SELECT translate(COALESCE(${columnSql}, ''), ${STEM_DEIXIS_FROM_SQL}, ${STEM_DEIXIS_TO_SQL}) AS norm
    ) s
  )`;
}

function buildLitflSqlPredicate(keySql: Prisma.Sql = Prisma.sql`nk."imageKey"`): Prisma.Sql {
  return Prisma.sql`(
    starts_with(${keySql}, ${LITFL_FIGURE_PREFIX})
    AND substr(${keySql}, ${LITFL_FIGURE_PREFIX.length + 1}) ~ ${LITFL_FILENAME_SQL_REGEX}
    AND NOT EXISTS (
      SELECT 1 FROM "FigureServingPolicy" wp
      WHERE wp."imageKey" = lower(${keySql})
        AND wp."withdrawn" = true
    )
  )`;
}

function buildNonEmptyExternalImageSql(keySql: Prisma.Sql = Prisma.sql`nk."imageKey"`): Prisma.Sql {
  // Any relative `/figures/...` (any case, whitespace, query/fragment), legacy
  // public-R2 LITFL URL, or absolute `http(s)://<host>/figures/...` URL (with
  // tab/LF/CR stripped) has already been normalised to start with `/figures/`.
  // Everything non-null outside that namespace is a genuine external URL.
  return Prisma.sql`(
    ${keySql} IS NOT NULL
    AND NOT (${keySql} ~ ${REL_FIGURES_PREFIX_SQL})
  )`;
}

/**
 * Server-side prompt-image and visible-image eligibility predicate evaluated
 * against the shared normalised key (`nk."imageKey"`) and joined
 * `FigureServingPolicy` (`fp`) inside the ranked `LATERAL` subquery.
 *
 * Applies to every tier — including `copyright-required` (rank 2) — so
 * universally unresolvable required prompts (missing sidecars, withdrawn
 * figures, whitespace-padded missing figures, invalid LITFL paths, or empty
 * prompt URLs) never consume ranked slots before hydration.
 */
export function buildQuestionPromptEligibilitySql(
  imageTrust: AccessTier | undefined,
  media: ReviewMedia | undefined,
  keySql: Prisma.Sql = Prisma.sql`nk."imageKey"`,
): Prisma.Sql {
  if (!imageTrust) return Prisma.empty;
  const tierRank = ACCESS_TIER_RANK[imageTrust];
  const litfl = buildLitflSqlPredicate(keySql);
  const visibleFigureExpr = Prisma.sql`(
    ${litfl}
    OR (
      fp."imageKey" IS NOT NULL
      AND fp."withdrawn" = false
      AND fp."minTierRank" <= ${tierRank}
    )
  )`;
  const nonEmptyExternalExpr = buildNonEmptyExternalImageSql(keySql);
  const deliverableClipExpr = buildDeliverableClipSql('q', imageTrust === 'copyright-required');
  const requiredClipEligibleExpr = Prisma.sql`(
    q."clipRole" IS NULL
    OR q."clipRole" <> 'prompt'
    OR ${deliverableClipExpr}
  )`;

  // Image-only requests require an image visible to this viewer (which also
  // guarantees prompt-image eligibility for every imageRole) AND that any
  // required prompt clip is deliverable (hydration drops `clipRole === 'prompt'`
  // without a deliverable clip).
  if (media === 'image') {
    return Prisma.sql`AND (
      (${nonEmptyExternalExpr} OR ${visibleFigureExpr})
      AND ${requiredClipEligibleExpr}
    )`;
  }

  const nullRoleNonPromptExpr = Prisma.sql`(
    ${keySql} IS NULL
    OR NOT (${keySql} ~ ${REL_FIGURES_PREFIX_SQL})
    OR (fp."imageKey" IS NOT NULL AND fp."isPromptByDefault" = false)
  )`;
  const stemRequiresFigureExpr = buildStemRequiresFigureSql();

  if (media === 'any') {
    return Prisma.sql`AND (
      (
        (${nonEmptyExternalExpr} OR ${visibleFigureExpr})
        AND ${requiredClipEligibleExpr}
      )
      OR (
        ${deliverableClipExpr}
        AND NOT ${stemRequiresFigureExpr}
        AND (
          (q."imageRole" IS NOT NULL AND q."imageRole" <> 'prompt')
          OR (q."imageRole" IS NULL AND ${nullRoleNonPromptExpr})
        )
      )
    )`;
  }

  return Prisma.sql`AND (
    ${visibleFigureExpr}
    OR ${nonEmptyExternalExpr}
    OR (
      NOT ${stemRequiresFigureExpr}
      AND (
        (q."imageRole" IS NOT NULL AND q."imageRole" <> 'prompt')
        OR (q."imageRole" IS NULL AND ${nullRoleNonPromptExpr})
      )
    )
  )`;
}

function buildQuestionSqlFilter(options: Year4QuestionSqlFilters): Prisma.Sql {
  const parts: Prisma.Sql[] = [
    Prisma.sql`AND q.excluded = false`,
    Prisma.sql`AND q."contentState" NOT IN ('shelved', 'retired', 'raw', 'escalated')`,
    Prisma.sql`AND q.explanation IS NOT NULL`,
    Prisma.sql`AND NOT (q."topics" && ARRAY['_needs-image', '_incomplete-data']::text[])`,
  ];
  if (options.excludeQuestionIds && options.excludeQuestionIds.length > 0) {
    parts.push(Prisma.sql`AND r."itemId" <> ALL(${[...options.excludeQuestionIds]}::text[])`);
  }
  if (options.week !== undefined) {
    parts.push(Prisma.sql`AND q."week" = ${options.week}`);
  }
  const hasTierImageFilter = Boolean(options.imageTrust);
  if (options.media && !(hasTierImageFilter && (options.media === 'image' || options.media === 'any'))) {
    const isCopyright = options.imageTrust === 'copyright-required';
    const effectiveTrust: AccessTier = options.imageTrust ?? 'auth-required';
    parts.push(Prisma.sql`AND ${buildCandidateMediaSql('q', options.media, isCopyright, effectiveTrust)}`);
  }
  if (hasTierImageFilter) {
    parts.push(buildQuestionPromptEligibilitySql(options.imageTrust, options.media));
  }
  if (options.excludeMasteredForUserId) {
    parts.push(Prisma.sql`AND NOT EXISTS (
      SELECT 1 FROM "QuestionResponse" qr
      WHERE qr."questionId" = r."itemId"
        AND qr."userId" = ${options.excludeMasteredForUserId}
        AND qr."isCorrect" = true
    )`);
  }
  return Prisma.join(parts, '\n            ');
}

const DOMAIN_WEIGHTS_TTL_MS = 10 * 60 * 1000;

let cachedScoresAvailability: { value: boolean; at: number; epoch: number } | null = null;
let inFlightScoresCheck: { promise: Promise<boolean>; epoch: number } | null = null;
let cachedDomainWeights: { value: Map<number, number>; at: number } | null = null;

function clearScoresAvailabilityCache(): void {
  cachedScoresAvailability = null;
  inFlightScoresCheck = null;
}

function resolveScoreNowFn(now?: NowInput): () => number {
  if (typeof now === 'function') return now;
  if (now !== undefined) return () => now;
  return () => Date.now();
}

async function hasYear4RelevanceScores(readNow: () => number): Promise<boolean> {
  const startNow = readNow();
  if (isIndexedMediaRecoveryBlocked(prisma, readNow)) {
    return false;
  }
  const checkEpoch = getIndexedMediaFailureEpoch(prisma);

  if (
    cachedScoresAvailability
    && cachedScoresAvailability.epoch === checkEpoch
    && startNow >= cachedScoresAvailability.at
  ) {
    const ttl = cachedScoresAvailability.value
      ? INDEXED_MEDIA_READY_TTL_MS
      : INDEXED_MEDIA_NOT_READY_TTL_MS;
    if (startNow - cachedScoresAvailability.at < ttl) {
      return cachedScoresAvailability.value;
    }
  }

  if (inFlightScoresCheck && inFlightScoresCheck.epoch === checkEpoch) {
    return inFlightScoresCheck.promise;
  }

  const checkPromise = (async (): Promise<boolean> => {
    let hasScores = false;
    try {
      const rows = await prisma.$queryRaw<Array<{ hasScores: boolean }>>(Prisma.sql`
        SELECT EXISTS (SELECT 1 FROM "ItemYear4Relevance") AS "hasScores"
      `);
      hasScores = rows?.[0]?.hasScores === true;
    } catch (error) {
      logger.warn('year4 relevance availability check failed; using tag-based Year 4 Mix', {
        error: error instanceof Error ? error.message : String(error),
      });
      hasScores = false;
    }
    const finishedNow = readNow();
    if (getIndexedMediaFailureEpoch(prisma) !== checkEpoch) {
      return false;
    }
    cachedScoresAvailability = { value: hasScores, at: finishedNow, epoch: checkEpoch };
    return hasScores;
  })();

  const entry = { promise: checkPromise, epoch: checkEpoch };
  inFlightScoresCheck = entry;
  try {
    return await checkPromise;
  } finally {
    if (inFlightScoresCheck === entry) {
      inFlightScoresCheck = null;
    }
  }
}

/**
 * Normalise a `syncedAt` timestamp (`Date`, ISO/PostgreSQL timestamp string,
 * or epoch-ms number) to epoch milliseconds so equivalent instants (for example
 * `.001Z` vs `.001000+00:00`) compare equal. Returns `null` when absent/empty
 * and `Number.NaN` for unparseable non-empty inputs.
 */
export function normalizeSyncedAtMs(value: Date | string | number | null | undefined): number | null {
  if (value == null) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : Number.NaN;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.trunc(value) : Number.NaN;
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

/**
 * Whether Year 4 relevance is ready to serve:
 *   1. The shared indexed-media readiness gate (`isIndexedMediaReady`) passes —
 *      meaning `normalizedImageKey` backfill is complete AND
 *      `FigureServingPolicyMeta` (`id = 'current'`) matches the running
 *      release's non-empty serving figure index + reviewed originals +
 *      withdrawal registry — AND
 *   2. `ItemYear4Relevance` has scored rows.
 *
 * Both checks are cached per process with a short TTL (`15 s` ready / `10 s`
 * not ready), costing at most one cheap indexed read per TTL (no per-request
 * stamp read and no full `COUNT(*)` scan). Until ready, Year 4 Mix keeps its
 * previous tag-based path.
 */
export async function year4RelevanceAvailable(now?: NowInput): Promise<boolean> {
  const readNow = resolveScoreNowFn(now);
  const mediaReady = await isIndexedMediaReady(prisma, readNow);
  if (!mediaReady) {
    return false;
  }
  return hasYear4RelevanceScores(readNow);
}

/**
 * Execute a ranked Year 4 relevance path under the shared indexed-media
 * readiness, failure-cooldown, generation-epoch, and single-flight recovery
 * guard so readiness probes, score probes, and ranked attempts all obey the
 * same single-flight recovery window.
 */
export async function runWithYear4RelevanceFallback<T>(
  enabled: boolean,
  runRanked: () => Promise<T>,
  runFallback: () => Promise<T>,
  now?: NowInput,
): Promise<T> {
  return runWithIndexedMediaFallback(
    prisma,
    enabled,
    runRanked,
    runFallback,
    {
      now,
      extraReady: hasYear4RelevanceScores,
      onFailure: clearScoresAvailabilityCache,
    },
  );
}

/**
 * Share of Year 4 anchors falling in each relevance domain (summing to 1).
 * Uses the partial anchor-domain index and is memoised for ten minutes per process.
 */
export async function loadYear4DomainWeights(now: number = Date.now()): Promise<Map<number, number>> {
  if (cachedDomainWeights && now - cachedDomainWeights.at < DOMAIN_WEIGHTS_TTL_MS) {
    return new Map(cachedDomainWeights.value);
  }
  const weights = new Map<number, number>();
  try {
    const rows = await prisma.$queryRaw<Array<{ domain: number; anchors: number }>>(Prisma.sql`
      SELECT "domain", COUNT(*)::int AS anchors
      FROM "ItemYear4Relevance"
      WHERE "isAnchor" = true
      GROUP BY "domain"
      ORDER BY "domain" ASC
    `);
    let total = 0;
    for (const row of rows ?? []) {
      const count = Number(row.anchors);
      if (Number.isFinite(count) && count > 0) total += count;
    }
    if (total > 0) {
      for (const row of rows ?? []) {
        const count = Number(row.anchors);
        if (Number.isFinite(count) && count > 0) weights.set(Number(row.domain), count / total);
      }
    }
  } catch (error) {
    logger.warn('year4 relevance domain weights read failed; falling back to equal fetch', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
  cachedDomainWeights = { value: weights, at: now };
  return new Map(weights);
}

/** Test seam. */
export function resetYear4RelevanceAvailabilityForTests(): void {
  clearScoresAvailabilityCache();
  cachedDomainWeights = null;
  resetIndexedMediaReadinessForTests();
}

export async function loadYear4Relevance(
  itemType: Year4ItemType,
  ids: readonly string[],
): Promise<Map<string, Year4Relevance>> {
  const unique = [...new Set(ids)];
  const out = new Map<string, Year4Relevance>();
  if (unique.length === 0) return out;
  const rows = await prisma.$queryRaw<Array<{
    itemId: string;
    score: number;
    percentile: number;
    globalPercentile: number;
    domain: number;
  }>>(Prisma.sql`
    SELECT "itemId", "score", "percentile", "globalPercentile", "domain"
    FROM "ItemYear4Relevance"
    WHERE "itemType" = ${itemType} AND "itemId" = ANY(${unique}::text[])
  `);
  for (const row of rows ?? []) {
    const percentile = Number(row.percentile);
    const rawGlobal = row.globalPercentile !== undefined && row.globalPercentile !== null
      ? Number(row.globalPercentile)
      : percentile;
    out.set(row.itemId, {
      score: Number(row.score),
      percentile,
      globalPercentile: rawGlobal,
      domain: Number(row.domain),
    });
  }
  return out;
}

function positiveDomainWeightArrays(
  domainWeights: ReadonlyMap<number, number> | undefined,
): { domains: number[]; weights: number[] } | null {
  if (!domainWeights || domainWeights.size === 0) return null;
  const domains: number[] = [];
  const weights: number[] = [];
  let sum = 0;
  for (const [domain, weight] of domainWeights.entries()) {
    if (Number.isInteger(domain) && Number.isFinite(weight) && weight > 0) {
      domains.push(domain);
      weights.push(weight);
      sum += weight;
    }
  }
  if (domains.length === 0 || sum <= 0) return null;
  return { domains, weights: weights.map((w) => w / sum) };
}

/**
 * The most Year-4-relevant cards in `rotations` this learner has never
 * reviewed, stratified across relevance domains by anchor weight (when
 * `domainWeights` is provided) or round-robin otherwise, gated by
 * `globalPercentile >= minPercentile` and ordered by density-free score within
 * each domain.
 */
async function queryIndexedRows<T>(query: Prisma.Sql): Promise<T[]> {
  return runGuardedIndexedMediaAttempt(
    prisma,
    async () => {
      const rows = await prisma.$queryRaw<T[]>(query);
      return rows ?? [];
    },
    async () => [],
    {
      onFailure: clearScoresAvailabilityCache,
      rethrowOnFailure: true,
    },
  );
}

export async function findUnseenRelevantCardIds(
  userId: string,
  rotations: readonly string[],
  options: { minPercentile: number; limit: number; domainWeights?: ReadonlyMap<number, number> } & Year4CardSqlFilters,
): Promise<string[]> {
  const cap = Math.floor(options.limit);
  if (rotations.length === 0 || cap <= 0) return [];
  const perDomain = year4PerDomainLimit(cap);
  const weighted = positiveDomainWeightArrays(options.domainWeights);
  const cardFilter = buildCardSqlFilter('r."itemId"', options);
  if (weighted) {
    const rows = await queryIndexedRows<{ id: string }>(Prisma.sql`
      WITH domains("domain", "weight") AS (
        SELECT * FROM unnest(${weighted.domains}::int[], ${weighted.weights}::double precision[])
      ),
      ranked AS (
        SELECT top."itemId" AS id, top."percentile", top.rn, d."weight"
        FROM domains d
        CROSS JOIN LATERAL (
          SELECT r."itemId", r."percentile", ROW_NUMBER() OVER (
            ORDER BY
              CASE WHEN r."sourceRotation" IN ('year4', 'gp') THEN 0 ELSE 1 END ASC,
              r."score" DESC
          ) AS rn
          FROM "ItemYear4Relevance" r
          JOIN "Card" c ON c.id = r."itemId"
          WHERE r."itemType" = 'card'
            AND r."domain" = d."domain"
            AND r."sourceRotation" = ANY(${[...rotations]}::text[])
            AND r."globalPercentile" >= ${options.minPercentile}
            ${cardFilter}
            AND NOT EXISTS (
              SELECT 1 FROM "CardProgress" p WHERE p."cardId" = r."itemId" AND p."userId" = ${userId}
            )
          ORDER BY
            CASE WHEN r."sourceRotation" IN ('year4', 'gp') THEN 0 ELSE 1 END ASC,
            r."score" DESC
          LIMIT ${perDomain}
        ) top
      )
      SELECT id
      FROM ranked
      ORDER BY (rn - 0.5) / "weight" ASC, "percentile" DESC
      LIMIT ${cap}
    `);
    return (rows ?? []).map((row) => row.id);
  }
  const rows = await queryIndexedRows<{ id: string }>(Prisma.sql`
    WITH RECURSIVE domains("domain") AS (
      (
        SELECT "domain"
        FROM "ItemYear4Relevance"
        WHERE "itemType" = 'card'
        ORDER BY "domain" ASC
        LIMIT 1
      )
      UNION ALL
      SELECT next_d."domain"
      FROM domains d
      CROSS JOIN LATERAL (
        SELECT r."domain"
        FROM "ItemYear4Relevance" r
        WHERE r."itemType" = 'card' AND r."domain" > d."domain"
        ORDER BY "domain" ASC
        LIMIT 1
      ) next_d
    ),
    ranked AS (
      SELECT top."itemId" AS id, top."percentile", top.rn
      FROM domains d
      CROSS JOIN LATERAL (
        SELECT r."itemId", r."percentile", ROW_NUMBER() OVER (
          ORDER BY
            CASE WHEN r."sourceRotation" IN ('year4', 'gp') THEN 0 ELSE 1 END ASC,
            r."score" DESC
        ) AS rn
        FROM "ItemYear4Relevance" r
        JOIN "Card" c ON c.id = r."itemId"
        WHERE r."itemType" = 'card'
          AND r."domain" = d."domain"
          AND r."sourceRotation" = ANY(${[...rotations]}::text[])
          AND r."globalPercentile" >= ${options.minPercentile}
          ${cardFilter}
          AND NOT EXISTS (
            SELECT 1 FROM "CardProgress" p WHERE p."cardId" = r."itemId" AND p."userId" = ${userId}
          )
        ORDER BY
          CASE WHEN r."sourceRotation" IN ('year4', 'gp') THEN 0 ELSE 1 END ASC,
          r."score" DESC
        LIMIT ${perDomain}
      ) top
    )
    SELECT id
    FROM ranked
    ORDER BY rn ASC, "percentile" DESC
    LIMIT ${cap}
  `);
  return (rows ?? []).map((row) => row.id);
}

/**
 * This learner's due cards in `rotations` that clear the global relevance gate,
 * most overdue first.
 */
export async function findDueRelevantCardIds(
  userId: string,
  rotations: readonly string[],
  options: { minPercentile: number; limit: number; now: Date } & Year4CardSqlFilters,
): Promise<string[]> {
  if (rotations.length === 0 || options.limit <= 0) return [];
  const cardFilter = buildCardSqlFilter('p."cardId"', options);
  const rows = await queryIndexedRows<{ id: string }>(Prisma.sql`
    SELECT p."cardId" AS id
    FROM "CardProgress" p
    JOIN "ItemYear4Relevance" r ON r."itemType" = 'card' AND r."itemId" = p."cardId"
    JOIN "Card" c ON c.id = p."cardId"
    WHERE p."userId" = ${userId}
      AND p."suppressed" = false
      AND p."flagged" = false
      AND p."status" <> 'retired'
      AND p."nextDueAt" <= ${options.now}
      AND r."sourceRotation" = ANY(${[...rotations]}::text[])
      AND r."globalPercentile" >= ${options.minPercentile}
      ${cardFilter}
    ORDER BY
      CASE
        WHEN c."rotation" IN ('year4', 'gp') THEN 0
        WHEN r."globalPercentile" >= 0.5 THEN 1
        ELSE 2
      END ASC,
      r."percentile" DESC,
      p."nextDueAt" ASC
    LIMIT ${Math.floor(options.limit)}
  `);
  return (rows ?? []).map((row) => row.id);
}

function domainCursorArrays(
  domainCursors: ReadonlyMap<number, Year4DomainKeysetCursor> | undefined,
): { domains: number[]; scores: number[]; boundaryIds: string[] } | null {
  if (!domainCursors || domainCursors.size === 0) return null;
  const domains: number[] = [];
  const scores: number[] = [];
  const boundaryIds = new Set<string>();
  for (const [domain, cursor] of domainCursors.entries()) {
    if (Number.isInteger(domain) && Number.isFinite(cursor.score)) {
      domains.push(domain);
      scores.push(cursor.score);
      for (const id of cursor.boundaryIds) {
        if (typeof id === 'string' && id.length > 0) boundaryIds.add(id);
      }
    }
  }
  return domains.length > 0 ? { domains, scores, boundaryIds: [...boundaryIds] } : null;
}

/**
 * The most Year-4-relevant questions in `rotations`, stratified across
 * relevance domains by anchor weight (when `domainWeights` is provided) or
 * round-robin otherwise, gated by `globalPercentile >= minPercentile`.
 * Supports per-domain `(score DESC, boundaryIds)` keyset cursors that seek
 * directly into `ItemYear4Relevance_type_domain_score_idx` without sorting or
 * growing `NOT IN` exclusion arrays.
 */
export async function findRelevantQuestionIds(
  rotations: readonly string[],
  options: { minPercentile: number; limit: number; domainWeights?: ReadonlyMap<number, number> } & Year4QuestionSqlFilters,
): Promise<string[]> {
  const cap = Math.floor(options.limit);
  if (rotations.length === 0 || cap <= 0) return [];
  const perDomain = year4PerDomainLimit(cap);
  const weighted = positiveDomainWeightArrays(options.domainWeights);
  const cursors = domainCursorArrays(options.domainCursors);
  const cursorJoin = cursors
    ? Prisma.sql`
        LEFT JOIN unnest(
          ${cursors.domains}::int[],
          ${cursors.scores}::double precision[]
        ) AS cur("domain", "cursorScore") ON cur."domain" = d."domain"
      `
    : Prisma.empty;
  const cursorFilter = cursors
    ? Prisma.sql`
        AND r."score" <= COALESCE(cur."cursorScore", 'Infinity'::double precision)
        AND (
          cur."cursorScore" IS NULL
          OR r."score" < cur."cursorScore"
          OR NOT (r."itemId" = ANY(${cursors.boundaryIds}::text[]))
        )
      `
    : Prisma.empty;
  const questionFilter = buildQuestionSqlFilter(options);
  const figurePolicyJoin = options.imageTrust
    ? buildQuestionFigurePolicyJoinSql()
    : Prisma.empty;
  if (weighted) {
    const rows = await queryIndexedRows<{ id: string }>(Prisma.sql`
      WITH domains("domain", "weight") AS (
        SELECT * FROM unnest(${weighted.domains}::int[], ${weighted.weights}::double precision[])
      ),
      ranked AS (
        SELECT top."itemId" AS id, top."percentile", top.rn, d."weight"
        FROM domains d
        ${cursorJoin}
        CROSS JOIN LATERAL (
          SELECT r."itemId", r."percentile", ROW_NUMBER() OVER (ORDER BY r."score" DESC) AS rn
          FROM "ItemYear4Relevance" r
          JOIN "Question" q ON q.id = r."itemId"
          ${figurePolicyJoin}
          WHERE r."itemType" = 'question'
            AND r."domain" = d."domain"
            AND r."sourceRotation" = ANY(${[...rotations]}::text[])
            AND r."globalPercentile" >= ${options.minPercentile}
            ${cursorFilter}
            ${questionFilter}
          ORDER BY r."score" DESC
          LIMIT ${perDomain}
        ) top
      )
      SELECT id
      FROM ranked
      ORDER BY (rn - 0.5) / "weight" ASC, "percentile" DESC
      LIMIT ${cap}
    `);
    return rows.map((row) => row.id);
  }
  const rows = await queryIndexedRows<{ id: string }>(Prisma.sql`
    WITH RECURSIVE domains("domain") AS (
      (
        SELECT "domain"
        FROM "ItemYear4Relevance"
        WHERE "itemType" = 'question'
        ORDER BY "domain" ASC
        LIMIT 1
      )
      UNION ALL
      SELECT next_d."domain"
      FROM domains d
      CROSS JOIN LATERAL (
        SELECT r."domain"
        FROM "ItemYear4Relevance" r
        WHERE r."itemType" = 'question' AND r."domain" > d."domain"
        ORDER BY r."domain" ASC
        LIMIT 1
      ) next_d
    ),
    ranked AS (
      SELECT top."itemId" AS id, top."percentile", top.rn
      FROM domains d
      ${cursorJoin}
      CROSS JOIN LATERAL (
        SELECT r."itemId", r."percentile", ROW_NUMBER() OVER (ORDER BY r."score" DESC) AS rn
        FROM "ItemYear4Relevance" r
        JOIN "Question" q ON q.id = r."itemId"
        ${figurePolicyJoin}
        WHERE r."itemType" = 'question'
          AND r."domain" = d."domain"
          AND r."sourceRotation" = ANY(${[...rotations]}::text[])
          AND r."globalPercentile" >= ${options.minPercentile}
          ${cursorFilter}
          ${questionFilter}
        ORDER BY r."score" DESC
        LIMIT ${perDomain}
      ) top
    )
    SELECT id
    FROM ranked
    ORDER BY rn ASC, "percentile" DESC
    LIMIT ${cap}
  `);
  return (rows ?? []).map((row) => row.id);
}
