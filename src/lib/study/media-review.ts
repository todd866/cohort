import { Prisma } from '@prisma/client';
import { publicClipWhere } from '@/lib/video/public-clips';
import { PUBLIC_CLIP_RIGHTS } from '@/lib/video/public-clip-catalog';
import type { ReviewMedia } from '@/lib/review/review-intent';
import type { AccessTier, ImageSidecar } from '@/lib/images/types';
import { lookupServingSidecar, servingFigureKeys } from '@/lib/figures/serving-index';
import { ACCESS_TIER_RANK, canView } from '@/lib/figures/trust';
import { isWithdrawnFigure, WITHDRAWN_FIGURE_KEYS } from '@/lib/figures/withdrawn-figures';
import {
  getOriginalFigure,
  ORIGINAL_FIGURE_PREFIX,
  originalFigureManifest,
  originalFigureSidecar,
} from '@/lib/figures/original-figure-manifest';
import {
  isLitflFigurePath,
  LITFL_FIGURE_PREFIX,
  LITFL_FILENAME_ASCII_REGEX,
} from '@/lib/figures/open-figure-access';
import {
  isInternalFigureKey,
  normalizeImageKey,
  RELATIVE_FIGURES_PREFIX_SQL_REGEX,
} from '@/lib/figures/image-key';
import { buildNormalizedImageKeySql } from '@/lib/figures/image-key-sql';
import {
  imageKeyIsPromptWithLookup,
  questionImageIsPromptWithLookup,
} from '@/lib/figures/prompt-policy';
import { logger } from '@/lib/logger';

/** Hard upper bound on SQL bind parameters for any request-path media candidate query. */
export const MEDIA_CANDIDATE_MAX_BINDS = 1000;

export interface MediaCandidateSqlClient {
  $queryRaw?: <T = unknown>(query: Prisma.Sql) => Promise<T>;
}

function pgEscapeConstantLiteral(value: string): string {
  const escaped = value
    .replaceAll('\\', '\\\\')
    .replaceAll("'", "''")
    .replace(/[\x01-\x1f\x7f]/g, (ch) => `\\x${ch.charCodeAt(0).toString(16).padStart(2, '0')}`)
    .replace(/[^\x20-\x7e]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return `E'${escaped}'`;
}

const REL_FIGURES_RE_SQL = Prisma.raw(pgEscapeConstantLiteral(RELATIVE_FIGURES_PREFIX_SQL_REGEX));
const LITFL_PREFIX_SQL = Prisma.raw(pgEscapeConstantLiteral(LITFL_FIGURE_PREFIX));
const LITFL_FILENAME_RE_SQL = Prisma.raw(pgEscapeConstantLiteral(LITFL_FILENAME_ASCII_REGEX));
const LITFL_SUBSTR_START_SQL = Prisma.raw(String(LITFL_FIGURE_PREFIX.length + 1));

const visibleFigures = new Map<AccessTier, { keys: string[]; set: ReadonlySet<string> }>();
const nonPromptHiddenFigures = new Map<AccessTier, string[]>();

function sidecarForCandidateKey(key: string | undefined): ImageSidecar | undefined {
  if (key?.startsWith(ORIGINAL_FIGURE_PREFIX)) {
    const figure = getOriginalFigure(key);
    return figure && originalFigureManifest
      ? originalFigureSidecar(figure, originalFigureManifest)
      : undefined;
  }
  return lookupServingSidecar(key);
}

function allIndexedAndOriginalKeys(): string[] {
  return [...new Set([
    ...servingFigureKeys(),
    ...(originalFigureManifest?.figures ?? []).map((figure) => `${ORIGINAL_FIGURE_PREFIX}${figure.id}.png`),
  ])];
}

/** Built once per trust tier/isolate from the resolver's serving projection. */
function visibleFigureKeys(trust: AccessTier) {
  let visible = visibleFigures.get(trust);
  if (!visible) {
    const keys = allIndexedAndOriginalKeys().filter((key) => {
      if (isWithdrawnFigure(key)) return false;
      // Originals use the reviewed manifest, even if an older index lists them.
      if (key.startsWith(ORIGINAL_FIGURE_PREFIX)) return Boolean(getOriginalFigure(key));
      const sidecar = lookupServingSidecar(key);
      return Boolean(sidecar && canView(sidecar, trust));
    });
    visible = { keys, set: new Set(keys) };
    visibleFigures.set(trust, visible);
  }
  return visible;
}

/** Visible `/figures/` keys for `trust` (indexed + active originals, excluding withdrawn). */
export function visibleFigureKeysForTrust(trust: AccessTier): readonly string[] {
  return visibleFigureKeys(trust).keys;
}

/**
 * Indexed/original `/figures/` keys that do NOT resolve for `trust` yet are NOT
 * legacy diagnostic prompts (`imageKeyIsPrompt` is false, e.g. `showWhen: 'after-reveal'`
 * or non-diagnostic diagrams). Hydration keeps legacy null-role questions carrying
 * these keys text-only rather than dropping them.
 */
export function nonPromptHiddenFigureKeysForTrust(trust: AccessTier): readonly string[] {
  let hidden = nonPromptHiddenFigures.get(trust);
  if (!hidden) {
    const visibleSet = visibleFigureKeys(trust).set;
    hidden = allIndexedAndOriginalKeys().filter(
      (key) => !visibleSet.has(key) && !imageKeyIsPromptWithLookup(key, sidecarForCandidateKey),
    );
    nonPromptHiddenFigures.set(trust, hidden);
  }
  return hidden;
}

/** Any withdrawn figure keys under the `/figures/litfl/` namespace. */
export function withdrawnLitflFigureKeys(): readonly string[] {
  return [...WITHDRAWN_FIGURE_KEYS].filter((key) => key.startsWith(LITFL_FIGURE_PREFIX));
}

/**
 * Exact PostgreSQL SQL predicate for a validated, non-withdrawn flat LITFL
 * figure path (`/figures/litfl/<filename>`).
 *
 * Uses the exact `LITFL_FILENAME_ASCII_REGEX` constant shared with
 * `isLitflFigurePath` and PostgreSQL's case-sensitive `~` operator so every
 * disallowed ASCII and Unicode character (including Unicode letters, emoji,
 * and case-fold traps such as `ſ` / `K`) gets the exact same verdict as JS.
 */
export function buildLitflCandidateImageSql(columnSql: Prisma.Sql): Prisma.Sql {
  const withdrawnLitfl = withdrawnLitflFigureKeys();
  const base = Prisma.sql`(
    starts_with(${columnSql}, ${LITFL_FIGURE_PREFIX})
    AND substr(${columnSql}, ${LITFL_FIGURE_PREFIX.length + 1}) ~ ${LITFL_FILENAME_ASCII_REGEX}
  )`;
  if (withdrawnLitfl.length === 0) return base;
  return Prisma.sql`(${base} AND NOT (lower(${columnSql}) = ANY(${[...withdrawnLitfl]}::text[])))`;
}

/**
 * Indexed PostgreSQL SQL predicate checking whether `alias` (`Card` or `Question`)
 * carries a deliverable video clip for the viewer tier.
 *
 * Mirrors `publicClipWhere()` (exact reviewed asset + source pins) for
 * non-copyright viewers and `deletedAt IS NULL AND source.rightsStatus = 'cleared'`
 * for copyright-tier viewers, using a single indexed `EXISTS` on `"VideoClip"`.
 */
export function buildDeliverableClipSql(
  alias: 'c' | 'q',
  isCopyrightTier: boolean,
): Prisma.Sql {
  const col = Prisma.raw(alias);
  if (isCopyrightTier) {
    return Prisma.sql`(
      ${col}."clipId" IS NOT NULL
      AND ${col}."clipId" <> ''
      AND EXISTS (
        SELECT 1
        FROM "VideoClip" vc
        JOIN "VideoSource" vs ON vs.id = vc."sourceId"
        WHERE vc.id = ${col}."clipId"
          AND vc."deletedAt" IS NULL
          AND vs."rightsStatus" = 'cleared'
      )
    )`;
  }
  if (PUBLIC_CLIP_RIGHTS.length === 0) {
    return Prisma.sql`FALSE`;
  }
  const publicArms = PUBLIC_CLIP_RIGHTS.map((entry) => {
    const startSecs = Number(entry.startSecs);
    const endSecs = Number(entry.endSecs);
    if (!Number.isFinite(startSecs) || !Number.isFinite(endSecs)) {
      throw new Error(`Invalid PUBLIC_CLIP_RIGHTS timing for clip ${entry.id}`);
    }
    return Prisma.sql`(
      vc.id = ${Prisma.raw(pgEscapeConstantLiteral(entry.id))}
      AND vc."sourceId" = ${Prisma.raw(pgEscapeConstantLiteral(entry.sourceId))}
      AND vc."r2Key" = ${Prisma.raw(pgEscapeConstantLiteral(entry.r2Key))}
      AND vc."posterR2Key" = ${Prisma.raw(pgEscapeConstantLiteral(entry.posterR2Key))}
      AND vc."startSecs" = ${Prisma.raw(String(startSecs))}
      AND vc."endSecs" = ${Prisma.raw(String(endSecs))}
      AND vc."audioStripped" = ${Prisma.raw(entry.audioStripped ? 'TRUE' : 'FALSE')}
      AND vs.url = ${Prisma.raw(pgEscapeConstantLiteral(entry.sourceUrl))}
      AND vs.licence = ${Prisma.raw(pgEscapeConstantLiteral(entry.licence))}
    )`;
  });
  return Prisma.sql`(
    ${col}."clipId" IS NOT NULL
    AND ${col}."clipId" <> ''
    AND EXISTS (
      SELECT 1
      FROM "VideoClip" vc
      JOIN "VideoSource" vs ON vs.id = vc."sourceId"
      WHERE vc.id = ${col}."clipId"
        AND vc."deletedAt" IS NULL
        AND vs."rightsStatus" = 'cleared'
        AND (${Prisma.join(publicArms, ' OR ')})
    )
  )`;
}

/**
 * Indexed PostgreSQL SQL predicate checking whether `alias` (`Card` or `Question`)
 * has an image eligible for `imageTrust` using the precomputed, indexed
 * `"normalizedImageKey"` column and `"FigureServingPolicy"` lookup table.
 *
 * Runs with ZERO `SELECT DISTINCT "imageUrl"` scans and ONE scalar bind
 * (`tierRank`), achieving exact parity with `matchesCandidateImage(imageUrl, imageTrust)`
 * across every viewer tier (`public`, `auth-required`, `copyright-required`).
 */
export function buildCandidateImageEligibilitySql(
  alias: 'c' | 'q',
  imageTrust: AccessTier,
  keyColumnSql?: Prisma.Sql,
): Prisma.Sql {
  const keySql = keyColumnSql ?? Prisma.sql`${Prisma.raw(alias)}."normalizedImageKey"`;
  const tierRank = ACCESS_TIER_RANK[imageTrust];
  // Correlated primary-key probes into `FigureServingPolicy_pkey` avoid
  // PostgreSQL's `hashed SubPlan` rewrite on `EXISTS` inside an `OR` (which
  // would otherwise scan and hash all 60k policy rows for a `LIMIT 10` query).
  return Prisma.sql`(
    ${keySql} IS NOT NULL
    AND (
      COALESCE((
        SELECT (fp."withdrawn" = false AND fp."minTierRank" <= ${tierRank}::smallint)
        FROM "FigureServingPolicy" fp
        WHERE fp."imageKey" = ${keySql}
      ), false)
      OR (
        starts_with(${keySql}, ${LITFL_PREFIX_SQL})
        AND substr(${keySql}, ${LITFL_SUBSTR_START_SQL}) ~ ${LITFL_FILENAME_RE_SQL}
        AND NOT COALESCE((
          SELECT wp."withdrawn"
          FROM "FigureServingPolicy" wp
          WHERE wp."imageKey" = lower(${keySql})
        ), false)
      )
      OR NOT (${keySql} ~ ${REL_FIGURES_RE_SQL})
    )
  )`;
}

/**
 * Combined indexed PostgreSQL SQL predicate for `media` (`image` | `video` | `any`)
 * on `Card` (`c`) or `Question` (`q`), using precomputed `"normalizedImageKey"`,
 * `"FigureServingPolicy"`, and deliverable `"VideoClip"`/`"VideoSource"` joins.
 */
export function buildCandidateMediaSql(
  alias: 'c' | 'q',
  media: ReviewMedia | undefined,
  isCopyrightTier: boolean,
  imageTrust: AccessTier = isCopyrightTier ? 'copyright-required' : 'auth-required',
  keyColumnSql?: Prisma.Sql,
): Prisma.Sql {
  if (!media) return Prisma.sql`TRUE`;
  if (media === 'image') {
    return buildCandidateImageEligibilitySql(alias, imageTrust, keyColumnSql);
  }
  if (media === 'video') {
    return buildDeliverableClipSql(alias, isCopyrightTier);
  }
  return Prisma.sql`(
    ${buildCandidateImageEligibilitySql(alias, imageTrust, keyColumnSql)}
    OR ${buildDeliverableClipSql(alias, isCopyrightTier)}
  )`;
}

/** True when `media` requires image eligibility filtering (`image` or `any`). */
export function mediaRequiresImageFilter(media: ReviewMedia | undefined): boolean {
  return media === 'image' || media === 'any';
}

function externalCandidateImageWhere() {
  const withdrawnLitfl = withdrawnLitflFigureKeys();
  if (withdrawnLitfl.length === 0) {
    return { NOT: { imageUrl: { startsWith: '/figures/' } } };
  }
  return {
    AND: [
      { NOT: { imageUrl: { startsWith: '/figures/' } } },
      {
        NOT: {
          OR: withdrawnLitfl.map((key) => {
            const r2Suffix = `.r2.dev/litfl/${key.slice(LITFL_FIGURE_PREFIX.length)}`;
            return {
              AND: [
                { imageUrl: { startsWith: 'https://pub-', mode: 'insensitive' as const } },
                {
                  OR: [
                    { imageUrl: { endsWith: r2Suffix, mode: 'insensitive' as const } },
                    { imageUrl: { contains: `${r2Suffix}?`, mode: 'insensitive' as const } },
                    { imageUrl: { contains: `${r2Suffix}#`, mode: 'insensitive' as const } },
                  ],
                },
              ],
            };
          }),
        },
      },
    ],
  };
}

export function matchesCandidateImage(imageUrl: string | null | undefined, trust: AccessTier): boolean {
  const normalized = normalizeImageKey(imageUrl);
  if (!normalized || isWithdrawnFigure(normalized)) return false;
  if (isLitflFigurePath(normalized)) return true;
  return !isInternalFigureKey(normalized) || visibleFigureKeys(trust).set.has(normalized);
}

/**
 * Mirrors live hydration (`questionImageIsPrompt && !resolved`): returns false
 * when a question requires its image as a prompt (explicit `imageRole === 'prompt'`,
 * deictic stem such as "shown below", or legacy null-role diagnostic/unindexed
 * figure) and that image does not resolve for `trust`.
 */
export function questionPromptImageEligibleForViewer(
  imageRole: string | null | undefined,
  imageUrl: string | null | undefined,
  trust: AccessTier,
  stem?: string | null,
): boolean {
  if (!questionImageIsPromptWithLookup(imageRole, imageUrl, sidecarForCandidateKey, stem)) {
    return true;
  }
  return matchesCandidateImage(imageUrl, trust);
}

export const FALLBACK_MEDIA_CACHE_TTL_MS = 10 * 1000;

export interface MediaCandidateKeyAdjustments {
  validLitflKeys: string[];
  extraAllowedKeys: string[];
  excludedKeys: string[];
}

interface FallbackAdjustmentCacheEntry {
  value: MediaCandidateKeyAdjustments;
  at: number;
}

let fallbackAdjustmentCache = new WeakMap<object, Map<string, FallbackAdjustmentCacheEntry>>();
let fallbackAdjustmentInFlight = new WeakMap<object, Map<string, Promise<MediaCandidateKeyAdjustments>>>();

/**
 * Parameterised PostgreSQL inspection query over raw `imageUrl` values ONLY
 * (never touching `normalizedImageKey` or `FigureServingPolicy`) used during
 * deploy-window / indexed-query fallbacks so Prisma `mediaCandidateWhere`
 * receives exact validated LITFL keys, query/fragment variants, and exclusions.
 */
export function buildMediaCandidateInspectionQuery(
  imageTrust: AccessTier,
  table: 'card' | 'question' | 'both' = 'both',
): Prisma.Sql {
  const distinctUrls = table === 'card'
    ? Prisma.sql`SELECT DISTINCT "imageUrl" FROM "Card" WHERE "imageUrl" IS NOT NULL AND "imageUrl" <> ''`
    : table === 'question'
      ? Prisma.sql`SELECT DISTINCT "imageUrl" FROM "Question" WHERE "imageUrl" IS NOT NULL AND "imageUrl" <> ''`
      : Prisma.sql`
          SELECT "imageUrl" FROM "Card" WHERE "imageUrl" IS NOT NULL AND "imageUrl" <> ''
          UNION
          SELECT "imageUrl" FROM "Question" WHERE "imageUrl" IS NOT NULL AND "imageUrl" <> ''
        `;
  const normalizedExpr = buildNormalizedImageKeySql(Prisma.sql`raw."imageUrl"`);
  const canonicalInvalidLitflExpr = Prisma.sql`(
    starts_with(norm."imageUrl", ${LITFL_PREFIX_SQL})
    AND norm."imageUrl" = norm."normalizedKey"
    AND NOT (substr(norm."normalizedKey", ${LITFL_SUBSTR_START_SQL}) ~ ${LITFL_FILENAME_RE_SQL})
  )`;
  if (imageTrust === 'copyright-required') {
    return Prisma.sql`
      WITH distinct_urls AS (${distinctUrls}),
      norm AS MATERIALIZED (
        SELECT raw."imageUrl", ${normalizedExpr} AS "normalizedKey"
        FROM distinct_urls raw
      )
      SELECT norm."imageUrl" AS "imageUrl"
      FROM norm
      WHERE (
        norm."normalizedKey" IS NULL
        OR starts_with(lower(norm."normalizedKey"), '/figures/')
      )
        AND NOT ${canonicalInvalidLitflExpr}
    `;
  }
  return Prisma.sql`
    WITH distinct_urls AS (${distinctUrls}),
    norm AS MATERIALIZED (
      SELECT raw."imageUrl", ${normalizedExpr} AS "normalizedKey"
      FROM distinct_urls raw
    )
    SELECT norm."imageUrl" AS "imageUrl"
    FROM norm
    WHERE (
      norm."normalizedKey" IS NULL
      OR starts_with(norm."normalizedKey", ${LITFL_PREFIX_SQL})
      OR (
        starts_with(lower(norm."normalizedKey"), '/figures/')
        AND (norm."imageUrl" <> norm."normalizedKey" OR NOT starts_with(norm."imageUrl", '/figures/'))
      )
    )
      AND NOT ${canonicalInvalidLitflExpr}
  `;
}

async function loadFallbackMediaCandidateAdjustments(
  db: MediaCandidateSqlClient | null | undefined,
  imageTrust: AccessTier,
  table: 'card' | 'question' | 'both' = 'both',
  now: number = Date.now(),
): Promise<MediaCandidateKeyAdjustments | null> {
  if (!db || typeof db.$queryRaw !== 'function') return null;

  const cacheKey = `${imageTrust}:${table}`;
  let byKey = fallbackAdjustmentCache.get(db);
  const cached = byKey?.get(cacheKey);
  if (cached && now >= cached.at && now - cached.at < FALLBACK_MEDIA_CACHE_TTL_MS) {
    return cached.value;
  }

  let pendingByKey = fallbackAdjustmentInFlight.get(db);
  const existing = pendingByKey?.get(cacheKey);
  if (existing) return existing;

  const loadPromise = (async (): Promise<MediaCandidateKeyAdjustments> => {
    const rows = await db.$queryRaw!<Array<{ imageUrl: string | null }>>(
      buildMediaCandidateInspectionQuery(imageTrust, table),
    );
    const validLitflKeys: string[] = [];
    const extraAllowedKeys: string[] = [];
    const excludedKeys: string[] = [];
    const visibleSet = imageTrust === 'copyright-required' ? null : visibleFigureKeys(imageTrust).set;

    for (const row of rows ?? []) {
      const raw = row?.imageUrl;
      if (typeof raw !== 'string' || raw.length === 0) continue;
      const eligible = matchesCandidateImage(raw, imageTrust);
      if (eligible) {
        const normalized = normalizeImageKey(raw);
        if (normalized && isLitflFigurePath(normalized)) {
          if (imageTrust !== 'copyright-required' || raw.toLowerCase().startsWith(LITFL_FIGURE_PREFIX)) {
            validLitflKeys.push(raw);
          }
        } else if (visibleSet && !visibleSet.has(raw) && raw.startsWith('/figures/')) {
          extraAllowedKeys.push(raw);
        }
      } else if (imageTrust === 'copyright-required') {
        if (!raw.toLowerCase().startsWith(LITFL_FIGURE_PREFIX) && !WITHDRAWN_FIGURE_KEYS.has(raw)) {
          excludedKeys.push(raw);
        }
      } else if (!raw.startsWith('/figures/')) {
        excludedKeys.push(raw);
      }
    }

    const result: MediaCandidateKeyAdjustments = {
      validLitflKeys,
      extraAllowedKeys,
      excludedKeys,
    };
    if (!byKey) {
      byKey = new Map();
      fallbackAdjustmentCache.set(db, byKey);
    }
    byKey.set(cacheKey, { value: result, at: now });
    return result;
  })();

  if (!pendingByKey) {
    pendingByKey = new Map();
    fallbackAdjustmentInFlight.set(db, pendingByKey);
  }
  pendingByKey.set(cacheKey, loadPromise);
  try {
    return await loadPromise;
  } finally {
    if (pendingByKey.get(cacheKey) === loadPromise) {
      pendingByKey.delete(cacheKey);
    }
  }
}

/**
 * Fallback Prisma `where` predicate for request-path callers when the indexed
 * `normalizedImageKey` + `FigureServingPolicy` path is unavailable (deploy
 * window or indexed-query error retry). Supplies validated LITFL keys,
 * non-canonical visible variants, and exclusions from raw `imageUrl` so the
 * fallback agrees with both `main` (never dropping LITFL) and the indexed SQL.
 */
export async function resolveFallbackMediaCandidateWhere(
  db: MediaCandidateSqlClient | null | undefined,
  media?: ReviewMedia,
  isCopyrightTier = false,
  imageTrust: AccessTier = isCopyrightTier ? 'copyright-required' : 'auth-required',
  table: 'card' | 'question' | 'both' = 'both',
  now: number = Date.now(),
) {
  if (!mediaRequiresImageFilter(media)) {
    return mediaCandidateWhere(media, isCopyrightTier, imageTrust);
  }
  try {
    const adjustments = await loadFallbackMediaCandidateAdjustments(db, imageTrust, table, now);
    if (adjustments) {
      return mediaCandidateWhere(media, isCopyrightTier, imageTrust, adjustments);
    }
  } catch (error) {
    logger.warn('fallback media candidate key inspection failed; falling back to non-blocking predicate', {
      error: error instanceof Error ? error.message : String(error),
      imageTrust,
      table,
    });
    if (imageTrust === 'copyright-required') {
      // Never block valid LITFL figures on copyright tier if inspection fails;
      // egress hydration still enforces LITFL grammar and withdrawals.
      const withdrawnKeys = [...WITHDRAWN_FIGURE_KEYS];
      const imageClause = {
        AND: [
          { imageUrl: { not: null } },
          { imageUrl: { not: '' } },
          ...(withdrawnKeys.length > 0 ? [{ NOT: { imageUrl: { in: withdrawnKeys } } }] : []),
        ],
      };
      if (media === 'image') return imageClause;
      return { OR: [imageClause, mediaCandidateWhere('video', isCopyrightTier, imageTrust)] };
    }
  }
  return mediaCandidateWhere(media, isCopyrightTier, imageTrust);
}

/** Test seam. */
export function resetFallbackMediaCandidateCacheForTests(): void {
  fallbackAdjustmentCache = new WeakMap<object, Map<string, FallbackAdjustmentCacheEntry>>();
  fallbackAdjustmentInFlight = new WeakMap<object, Map<string, Promise<MediaCandidateKeyAdjustments>>>();
}

/** Candidate predicate shared by Card and Question. Image access is proved by
 * the existing resolver at egress, never by the presence of a stored key. */
export function mediaCandidateWhere(
  media?: ReviewMedia,
  isCopyrightTier = false,
  imageTrust: AccessTier = isCopyrightTier ? 'copyright-required' : 'auth-required',
  options?: {
    validLitflKeys?: readonly string[];
    extraAllowedKeys?: readonly string[];
    excludedKeys?: readonly string[];
  },
) {
  return mediaWhere(media, isCopyrightTier, imageTrust, options);
}

/** Selected-ID hydration is already bounded. Recheck attachment presence here;
 * the caller resolves current images before delivery. Sending the full index
 * again would add thousands of binds to this point read. */
export function mediaAttachmentWhere(media?: ReviewMedia, isCopyrightTier = false) {
  return mediaWhere(media, isCopyrightTier, null);
}

function isValidatedLitflCandidate(key: string): boolean {
  const normalized = normalizeImageKey(key);
  return Boolean(normalized && isLitflFigurePath(normalized) && !isWithdrawnFigure(normalized));
}

function mediaWhere(
  media: ReviewMedia | undefined,
  isCopyrightTier: boolean,
  imageTrust: AccessTier | null,
  options?: {
    validLitflKeys?: readonly string[];
    extraAllowedKeys?: readonly string[];
    excludedKeys?: readonly string[];
  },
) {
  if (!media) return {};
  const image = () => {
    if (imageTrust === null) {
      return { AND: [{ imageUrl: { not: null } }, { imageUrl: { not: '' } }] };
    }
    const validatedLitfl = options?.validLitflKeys && options.validLitflKeys.length > 0
      ? [...new Set(options.validLitflKeys.filter(isValidatedLitflCandidate))]
      : [];
    const excludedKeys = options?.excludedKeys && options.excludedKeys.length > 0
      ? [...new Set(options.excludedKeys)]
      : [];
    if (imageTrust === 'copyright-required') {
      const withdrawnKeys = [...WITHDRAWN_FIGURE_KEYS];
      const nonLitflAllowed: Record<string, unknown>[] = [
        { NOT: { imageUrl: { startsWith: LITFL_FIGURE_PREFIX, mode: 'insensitive' as const } } },
        ...(withdrawnKeys.length > 0 ? [{ NOT: { imageUrl: { in: withdrawnKeys } } }] : []),
        ...(withdrawnLitflFigureKeys().length > 0
          ? [{ OR: [{ imageUrl: { startsWith: '/figures/' } }, externalCandidateImageWhere()] }]
          : []),
      ];
      return {
        AND: [
          { imageUrl: { not: null } },
          { imageUrl: { not: '' } },
          ...(excludedKeys.length > 0 ? [{ NOT: { imageUrl: { in: excludedKeys } } }] : []),
          ...(validatedLitfl.length > 0
            ? [{ OR: [{ imageUrl: { in: validatedLitfl } }, { AND: nonLitflAllowed }] }]
            : nonLitflAllowed),
        ],
      };
    }
    const validatedExtra = options?.extraAllowedKeys && options.extraAllowedKeys.length > 0
      ? options.extraAllowedKeys.filter((key) => matchesCandidateImage(key, imageTrust))
      : [];
    const extraKeys = [...validatedLitfl, ...validatedExtra];
    const allowedKeys = extraKeys.length > 0
      ? [...new Set([...visibleFigureKeys(imageTrust).keys, ...extraKeys])]
      : visibleFigureKeys(imageTrust).keys;
    return { AND: [
      { imageUrl: { not: null } }, { imageUrl: { not: '' } },
      ...(excludedKeys.length > 0 ? [{ NOT: { imageUrl: { in: excludedKeys } } }] : []),
      { OR: [
        { imageUrl: { in: allowedKeys } },
        externalCandidateImageWhere(),
      ] },
    ] };
  };
  const video = { AND: [
    { clipId: { not: null } }, { clipId: { not: '' } },
    { clip: { is: isCopyrightTier ? { deletedAt: null, source: { rightsStatus: 'cleared' } } : publicClipWhere() } },
  ] };
  if (media === 'image') return image();
  if (media === 'video') return video;
  if (media === 'any') return { OR: [image(), video] };
  return {};
}

/** Only fields produced by successful delivery resolution can qualify. */
export function matchesResolvedMedia(
  item: { imageUrl?: string | null; imageKey?: string | null; clip?: { url: string } | null },
  media?: ReviewMedia,
): boolean {
  if (!media) return true;
  const image = Boolean(item.imageUrl?.trim());
  const video = Boolean(item.clip?.url?.trim());
  return media === 'image' ? image : media === 'video' ? video : image || video;
}

/** Bound extra resolution work when inaccessible figures consume candidates. */
export function mediaCandidateLimit(size: number, media?: ReviewMedia): number {
  return media ? Math.min(300, size * 4) : size;
}
