/**
 * Unified scheduler: candidate queries
 *
 * The database reads behind the cluster fallback and the rotation-bank
 * question top-up. Moved out of unified-scheduler.ts unchanged.
 */

import { Prisma } from '@prisma/client';
import type { AccessTier } from '@/lib/images/types';

import { prisma } from '@/lib/prisma';
import { getExcludedQuestionIds } from '@/lib/question-bank';
import {
  PRIVATE_SOURCE_FILE_PREFIX,
  withDefaultQuestionServingPolicy,
} from '@/lib/questions/source-policy';
import { getAllowedLegacyQuestionIds } from '@/lib/questions/legacy-allowlist';
import { userIdCanAccessPrivateSources } from '@/lib/questions/private-access';
import {
  USMLE_STEP1_ROTATIONS,
  withoutRawPublicUsmleQuestions,
} from '@/lib/usmle/raw-question-boundary';
import { USMLE_STEP1_PUBLIC_MODULE } from '@/lib/usmle/public-corpus';
import { CHECKED_IN_OPEN_USMLE_RELEASE_IDS } from '@/lib/usmle/public-release-bundle';
import {
  sessionCandidateItemJoinSql,
  sessionCandidateItemWhere,
} from '@/lib/knowledge/session-candidate-scope';
import { targetModuleNodesForRotation } from '@/lib/cross-source-rotations';
import { imagePromptCardWhere, clipPromptCardWhere } from '@/lib/study/servable-pool';
import {
  buildCandidateMediaSql,
  buildDeliverableClipSql,
  matchesCandidateImage,
  mediaAttachmentWhere,
  mediaCandidateWhere,
  mediaRequiresImageFilter,
  questionPromptImageEligibleForViewer,
  resolveFallbackMediaCandidateWhere,
} from '@/lib/study/media-review';
import {
  runGuardedIndexedMediaAttempt,
  runWithIndexedMediaFallback,
} from '@/lib/figures/indexed-media-readiness.server';
import type { ReviewMedia } from '@/lib/review/review-intent';
import { selectVariantAwareQuestions } from '@/lib/question-variants';
import { EXCLUDED_TOPICS } from './bulk-candidates';
import { practiceLocaleWhere } from '@/lib/study/practice-locale';
import { questionSuppressionKey } from './variant-suppression';
import {
  admitMasteredWithinBudget,
  countMastered,
  resolveRetirementPolicy,
  type QuestionFamiliarity,
  type ReentryCounter,
} from './question-retirement';
import type { CardCandidate } from './candidate-ranking';
import {
  findManyCards,
  ownerPrivateOrSharedCardScope,
  scopedCardProgressWhere,
  scopedCardSqlPredicate,
} from '@/lib/cards/read-repository.server';
import { cardDueForSelectionWhere } from '@/lib/knowledge/card-due-eligibility';
import type { UnifiedSessionSelectionDeterminism } from './unified-scheduler-types';
import { shuffleForSelection } from './unified-scheduler-config';
import { deckStrandMixFor, selectByDeckStrands } from '@/lib/study/deck-strand-mix';
import { MD4_DECK, type Year4MixWeights } from '@/lib/md4-program';
import {
  findDueRelevantCardIds,
  findRelevantQuestionIds,
  findUnseenRelevantCardIds,
  loadYear4DomainWeights,
  loadYear4Relevance,
  runWithYear4RelevanceFallback,
} from '@/lib/study/year4-relevance.server';
import {
  YEAR4_EXCLUDED_SOURCE_ROTATIONS,
  YEAR4_NATIVE_ROTATIONS,
  YEAR4_RELEVANCE_MIN_PERCENTILE,
  orderYear4Candidates,
  year4AreaModel,
  year4PerDomainLimit,
  year4Tagged,
} from '@/lib/study/year4-relevance-selection';

/** Question rows read for a strand-mixed deck: covers multi-source Year 4 pools. */
const STRAND_MIX_QUESTION_POOL = 3000;

export type ComposedDeckStrandCard = CardCandidate & {
  rotation: string;
  moduleNodes: string[];
  firstSightAtSelection: boolean;
  nextDueAt?: Date | null;
};

const CLUSTER_CARD_SELECT = {
  id: true,
  rotation: true,
  moduleNodes: true,
  clusterId: true,
  similarCards: true,
  topics: true,
  sourceFile: true,
  importance: true,
  complexity: true,
  variantGroupId: true,
  variantIndex: true,
  variantType: true,
} as const;

type ClusterCardRow = {
  id: string;
  rotation: string;
  moduleNodes: string[];
  clusterId: string | null;
  similarCards: unknown;
  topics: string[];
  sourceFile: string | null;
  importance: number;
  complexity: number;
  variantGroupId: string | null;
  variantIndex: number | null;
  variantType: string | null;
};

function buildCardFilterGates(options: {
  onlyCardIds?: readonly string[];
  practiceLocale?: 'au' | 'us';
  isCopyrightTier?: boolean;
  media?: ReviewMedia;
  imageTrust?: AccessTier;
  /** True only for bounded ID hydration after SQL has already applied media eligibility. */
  useAttachmentOnlyMedia?: boolean;
  mediaGateOverride?: Record<string, unknown>;
}) {
  const locale = options.practiceLocale ?? 'au';
  const localeWhere = practiceLocaleWhere(locale);
  const isCopyright = options.isCopyrightTier === true;
  const effectiveTrust: AccessTier = options.imageTrust
    ?? (isCopyright ? 'copyright-required' : 'auth-required');
  const mediaGate = options.mediaGateOverride
    ?? (options.useAttachmentOnlyMedia && mediaRequiresImageFilter(options.media)
      ? mediaAttachmentWhere(options.media, isCopyright)
      : mediaCandidateWhere(options.media, isCopyright, effectiveTrust));
  const tierGates = [
    imagePromptCardWhere(isCopyright),
    clipPromptCardWhere(isCopyright),
    mediaGate,
  ].filter((gate) => Object.keys(gate).length > 0);
  return {
    andFilters: [
      localeWhere,
      ...tierGates,
      ...(options.onlyCardIds ? [{ id: { in: [...options.onlyCardIds] } }] : []),
    ],
    excludedTopicsNot: { topics: { hasSome: [...EXCLUDED_TOPICS] } },
  };
}

const CLUSTER_CARD_SELECT_SQL = Prisma.raw(`
  c.id,
  c.rotation,
  c."moduleNodes",
  c."clusterId",
  c."similarCards",
  c.topics,
  c."sourceFile",
  c.importance,
  c.complexity,
  c."variantGroupId",
  c."variantIndex",
  c."variantType"
`);

function buildCardBaseSqlFilter(
  userId: string,
  options: {
    selectedCardIds?: Set<string>;
    onlyCardIds?: readonly string[];
    minComplexity?: number;
    exactComplexity?: number;
    practiceLocale?: 'au' | 'us';
    isCopyrightTier?: boolean;
    media?: ReviewMedia;
    imageTrust?: AccessTier;
    week?: number;
  },
): Prisma.Sql {
  const locale = options.practiceLocale ?? 'au';
  const isCopyright = options.isCopyrightTier === true;
  const effectiveTrust: AccessTier = options.imageTrust
    ?? (isCopyright ? 'copyright-required' : 'auth-required');
  const scopeSql = scopedCardSqlPredicate(ownerPrivateOrSharedCardScope(userId), 'c');
  const parts: Prisma.Sql[] = [
    scopeSql,
    Prisma.sql`c."deletedAt" IS NULL`,
    Prisma.sql`c."shelvedAt" IS NULL`,
    Prisma.sql`NOT (c."topics" && ${[...EXCLUDED_TOPICS]}::text[])`,
    Prisma.sql`(c."practiceLocale" IS NULL OR c."practiceLocale" = ${locale})`,
  ];
  if (!isCopyright) {
    parts.push(Prisma.sql`(c."imageRole" IS NULL OR c."imageRole" <> 'prompt')`);
    parts.push(Prisma.sql`(c."clipRole" IS NULL OR c."clipRole" <> 'prompt' OR ${buildDeliverableClipSql('c', false)})`);
  }
  if (options.media) {
    parts.push(buildCandidateMediaSql('c', options.media, isCopyright, effectiveTrust));
  }
  if (options.week !== undefined) {
    parts.push(Prisma.sql`c."week" = ${options.week}`);
  }
  if (options.exactComplexity != null) {
    parts.push(Prisma.sql`c."complexity" = ${options.exactComplexity}`);
  } else if (options.minComplexity != null) {
    parts.push(Prisma.sql`c."complexity" >= ${options.minComplexity}`);
  }
  if (options.onlyCardIds) {
    parts.push(Prisma.sql`c.id = ANY(${[...options.onlyCardIds]}::text[])`);
  }
  if (options.selectedCardIds && options.selectedCardIds.size > 0) {
    parts.push(Prisma.sql`c.id <> ALL(${[...options.selectedCardIds]}::text[])`);
  }
  return Prisma.join(parts, '\n        AND ');
}

function buildQuestionServingPolicySql(allowPrivateSources: boolean): Prisma.Sql {
  const legacyAllowIds = [...getAllowedLegacyQuestionIds()];
  const openUsmleIds = [...CHECKED_IN_OPEN_USMLE_RELEASE_IDS];
  const usmleRotations = [...USMLE_STEP1_ROTATIONS];
  const defaultAllowedSql = Prisma.sql`(
    (q."sourceFile" IS NULL OR NOT (q."sourceFile" LIKE '%.epub'))
    AND strpos(q.id, ':epub-') = 0
  )`;
  const legacySql = legacyAllowIds.length > 0
    ? Prisma.sql`(${defaultAllowedSql} OR q.id = ANY(${legacyAllowIds}::text[]))`
    : defaultAllowedSql;
  const parts: Prisma.Sql[] = [
    Prisma.sql`q."contentState" NOT IN ('shelved', 'retired', 'raw')`,
    Prisma.sql`q.explanation IS NOT NULL`,
    legacySql,
    Prisma.sql`NOT (q.rotation = ANY(${usmleRotations}::text[]))`,
    Prisma.sql`NOT (${USMLE_STEP1_PUBLIC_MODULE} = ANY(q."moduleNodes"))`,
  ];
  if (openUsmleIds.length > 0) {
    parts.push(Prisma.sql`NOT (q.id = ANY(${openUsmleIds}::text[]))`);
  }
  if (!allowPrivateSources) {
    parts.push(Prisma.sql`(q."sourceFile" IS NULL OR NOT starts_with(q."sourceFile", ${PRIVATE_SOURCE_FILE_PREFIX}))`);
  }
  return Prisma.join(parts, '\n        AND ');
}

function toClusterCardCandidate(
  card: ClusterCardRow,
  firstSightAtSelection: boolean,
  nextDueAt?: Date | null,
): ComposedDeckStrandCard {
  return {
    id: card.id,
    // The card's own source partition: a composed deck's companion cards
    // carry their home rotation, which strand membership reads.
    rotation: card.rotation,
    moduleNodes: card.moduleNodes,
    clusterId: card.clusterId,
    similarCards: card.similarCards,
    topics: card.topics,
    sourceFile: card.sourceFile,
    importance: card.importance,
    complexity: card.complexity,
    variantGroupId: card.variantGroupId,
    variantIndex: card.variantIndex,
    variantType: card.variantType,
    firstSightAtSelection,
    ...(nextDueAt !== undefined ? { nextDueAt } : {}),
  };
}

// =============================================================================
// Helper Functions
// =============================================================================



export async function getCardsForCluster(
  userId: string,
  rotation: string,
  clusterId: string,
  maxCandidates: number,
  options: {
    selectedCardIds: Set<string>;
    /** A prep candidate read narrows supply without weakening any gate. */
    onlyCardIds?: readonly string[];
    preferWeak?: boolean;
    minComplexity?: number;
    exactComplexity?: number;
    now?: Date;
    selectionDeterminism?: UnifiedSessionSelectionDeterminism;
    media?: ReviewMedia;
    imageTrust?: AccessTier;
    isCopyrightTier?: boolean;
    practiceLocale?: 'au' | 'us';
    crossSourceRotations?: readonly string[];
    crossSourceMappingMode?: 'adjacent' | 'open';
    /** A week-scoped session (`?week=N`) reads only that week's cards. */
    week?: number;
  },
): Promise<Array<CardCandidate & { rotation: string; moduleNodes: string[]; firstSightAtSelection: boolean }>> {
  const excludedIds = options.selectedCardIds.size > 0 ? [...options.selectedCardIds] : undefined;
  // Same topics gate every other read path applies — without it the cluster
  // fallback can serve _needs-image / _incomplete-data cards.
  // Prompt-media gates, the same ones the concept path applies in
  // bulkFetchCandidates. They live in the AND arm because each returns its own
  // `OR` key, which would clobber the rotation scope's `OR` if spread alongside.
  const selectionNow = options.now ?? new Date();
  const isCopyright = options.isCopyrightTier === true;
  const effectiveTrust: AccessTier = options.imageTrust
    ?? (isCopyright ? 'copyright-required' : 'auth-required');

  const [newCards, weakCards] = await runWithIndexedMediaFallback(
    prisma,
    mediaRequiresImageFilter(options.media),
    async () => {
      const scopeSql = sessionCandidateItemJoinSql(
        'c',
        rotation,
        options.crossSourceRotations ?? [],
        options.crossSourceMappingMode ?? 'adjacent',
      );
      const cardFilterSql = buildCardBaseSqlFilter(userId, options);
      const [newRows, weakRows] = await Promise.all([
        prisma.$queryRaw<ClusterCardRow[]>(Prisma.sql`
          SELECT ${CLUSTER_CARD_SELECT_SQL}
          FROM "Card" c
          WHERE (${scopeSql})
            AND c."clusterId" = ${clusterId}
            AND ${cardFilterSql}
            AND NOT EXISTS (
              SELECT 1 FROM "CardProgress" p WHERE p."cardId" = c.id AND p."userId" = ${userId}
            )
          ORDER BY c.complexity ASC
          LIMIT ${Math.floor(maxCandidates)}
        `),
        prisma.$queryRaw<ClusterCardRow[]>(Prisma.sql`
          SELECT ${CLUSTER_CARD_SELECT_SQL}
          FROM "CardProgress" cp
          JOIN "Card" c ON c.id = cp."cardId"
          WHERE cp."userId" = ${userId}
            AND cp.suppressed = false
            AND cp.flagged = false
            AND cp.status <> 'retired'
            AND cp."nextDueAt" <= ${selectionNow}
            AND (${scopeSql})
            AND c."clusterId" = ${clusterId}
            AND ${cardFilterSql}
          ORDER BY cp."retrievalStrength" ASC
          LIMIT ${Math.floor(maxCandidates)}
        `),
      ]);
      return [newRows ?? [], (weakRows ?? []).map((card) => ({ card }))] as const;
    },
    async () => {
      const fallbackMediaGate = await resolveFallbackMediaCandidateWhere(
        prisma,
        options.media,
        isCopyright,
        effectiveTrust,
        'card',
      );
      const { andFilters, excludedTopicsNot } = buildCardFilterGates({
        ...options,
        mediaGateOverride: fallbackMediaGate,
      });
      return Promise.all([
        findManyCards(ownerPrivateOrSharedCardScope(userId), {
          where: {
            // The same scope the concept path uses, so a card a companion corpus
            // declared for this view is reachable here too. Rotation equality alone
            // serves nothing at all for a view rotation that owns no cards.
            ...sessionCandidateItemWhere(
              rotation,
              options.crossSourceRotations ?? [],
              options.crossSourceMappingMode ?? 'adjacent',
            ),
            clusterId,
            ...(options.week !== undefined ? { week: options.week } : {}),
            deletedAt: null,
            shelvedAt: null,
            AND: andFilters,
            ...(excludedIds ? { id: { notIn: excludedIds } } : {}),
            ...(options.exactComplexity != null
              ? { complexity: options.exactComplexity }
              : options.minComplexity != null
                ? { complexity: { gte: options.minComplexity } }
                : {}),
            progress: { none: { userId } },
            NOT: excludedTopicsNot,
          },
          select: CLUSTER_CARD_SELECT,
          orderBy: { complexity: 'asc' },
          take: maxCandidates,
        }),
        prisma.cardProgress.findMany({
          where: scopedCardProgressWhere(
            ownerPrivateOrSharedCardScope(userId),
            {
              userId,
              suppressed: false,
              flagged: false,
              status: { notIn: ['retired'] },
              ...cardDueForSelectionWhere(selectionNow),
            },
            {
              ...sessionCandidateItemWhere(
                rotation,
                options.crossSourceRotations ?? [],
                options.crossSourceMappingMode ?? 'adjacent',
              ),
              clusterId,
              ...(options.week !== undefined ? { week: options.week } : {}),
              deletedAt: null,
              shelvedAt: null,
              AND: andFilters,
              ...(excludedIds ? { id: { notIn: excludedIds } } : {}),
              ...(options.exactComplexity != null
                ? { complexity: options.exactComplexity }
                : options.minComplexity != null
                  ? { complexity: { gte: options.minComplexity } }
                  : {}),
              NOT: excludedTopicsNot,
            },
          ),
          orderBy: [{ retrievalStrength: 'asc' }],
          select: {
            card: {
              select: CLUSTER_CARD_SELECT,
            },
          },
          take: maxCandidates,
        }),
      ]);
    },
  );

  const combined = [
    ...shuffleForSelection(
      newCards,
      options.selectionDeterminism,
      `cluster-card\0${clusterId}\0new`,
    ),
    ...shuffleForSelection(
      weakCards.map((row) => row.card),
      options.selectionDeterminism,
      `cluster-card\0${clusterId}\0weak`,
    ),
  ];
  const firstSightCardIds = new Set(newCards.map((card) => card.id));
  if (options.preferWeak) combined.sort((a, b) => Number(firstSightCardIds.has(a.id)) - Number(firstSightCardIds.has(b.id)));
  const seen = new Set<string>();
  const selected: Array<CardCandidate & { rotation: string; moduleNodes: string[]; firstSightAtSelection: boolean }> = [];

  for (const card of combined) {
    if (selected.length >= maxCandidates) break;
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    if (options.selectedCardIds.has(card.id)) continue;
    selected.push(toClusterCardCandidate(card, firstSightCardIds.has(card.id)));
  }

  return selected;
}

/**
 * The gates every composed-deck card read applies (week, live, locale, prompt
 * media, complexity, excluded topics, already-selected ids).
 */
function composedCardBaseWhere(options: {
  selectedCardIds: Set<string>;
  onlyCardIds?: readonly string[];
  minComplexity?: number;
  exactComplexity?: number;
  media?: ReviewMedia;
  imageTrust?: AccessTier;
  isCopyrightTier?: boolean;
  practiceLocale?: 'au' | 'us';
  week?: number;
  useAttachmentOnlyMedia?: boolean;
  mediaGateOverride?: Record<string, unknown>;
}) {
  const excludedIds = options.selectedCardIds.size > 0 ? [...options.selectedCardIds] : undefined;
  const { andFilters, excludedTopicsNot } = buildCardFilterGates(options);
  return {
    ...(options.week !== undefined ? { week: options.week } : {}),
    deletedAt: null,
    shelvedAt: null,
    AND: andFilters,
    ...(excludedIds ? { id: { notIn: excludedIds } } : {}),
    ...(options.exactComplexity != null
      ? { complexity: options.exactComplexity }
      : options.minComplexity != null
        ? { complexity: { gte: options.minComplexity } }
        : {}),
    NOT: excludedTopicsNot,
  };
}

/**
 * Fetch bounded due + per-strand unseen cards for a multi-target composed deck
 * (such as `year4`) in one parallel batch rather than iterating every cluster.
 */
export async function getCardsForComposedDeckStrands(
  userId: string,
  rotation: string,
  strandIds: readonly string[],
  targetCardCount: number,
  options: {
    selectedCardIds: Set<string>;
    onlyCardIds?: readonly string[];
    minComplexity?: number;
    exactComplexity?: number;
    now?: Date;
    selectionDeterminism?: UnifiedSessionSelectionDeterminism;
    media?: ReviewMedia;
    imageTrust?: AccessTier;
    isCopyrightTier?: boolean;
    practiceLocale?: 'au' | 'us';
    crossSourceRotations?: readonly string[];
    crossSourceMappingMode?: 'adjacent' | 'open';
    week?: number;
    excludeSourceRotations?: ReadonlySet<string>;
    maxNewCards?: number;
    dueOrderBy?: 'retrievalStrength' | 'nextDueAt';
  },
): Promise<{ dueCards: ComposedDeckStrandCard[]; newCards: ComposedDeckStrandCard[] }> {
  const selectionNow = options.now ?? new Date();
  const mappingMode = options.crossSourceMappingMode ?? 'adjacent';
  const allCross = options.crossSourceRotations ?? [];
  const excludedSources = options.excludeSourceRotations;
  const clinicalCross = excludedSources && excludedSources.size > 0
    ? allCross.filter((r) => !excludedSources.has(r))
    : [...allCross];

  const scope = ownerPrivateOrSharedCardScope(userId);
  const dueLimit = Math.max(targetCardCount * 5, 40);
  const newLimitPerStrand = Math.max(targetCardCount * 2, 16);
  const includeNew = options.maxNewCards !== 0;
  // Always query the deck's own native rotation (and companion cards tagging
  // it directly) alongside its clinical strands. Otherwise a composed deck
  // whose strands are distinct slugs from `rotation` (e.g. `year4`) never
  // fetches its own native cards — and returns empty whenever
  // `crossSourceRotations` is empty (such as cache/offline-pack builds).
  const queryTargets = strandIds.includes(rotation)
    ? [...strandIds]
    : [...strandIds, rotation];

  const isCopyright = options.isCopyrightTier === true;
  const effectiveTrust: AccessTier = options.imageTrust
    ?? (isCopyright ? 'copyright-required' : 'auth-required');
  const dueOrderSql = options.dueOrderBy === 'nextDueAt'
    ? Prisma.raw(`cp."nextDueAt" ASC`)
    : Prisma.raw(`cp."retrievalStrength" ASC`);

  const [dueRows, strandNewResults]: [
    Array<{ nextDueAt: Date; card: ClusterCardRow }>,
    Array<{ strandId: string; rows: ClusterCardRow[] }>,
  ] = await runWithIndexedMediaFallback(
    prisma,
    mediaRequiresImageFilter(options.media),
    async () => {
      const cardFilterSql = buildCardBaseSqlFilter(userId, options);
      return Promise.all([
        prisma.$queryRaw<Array<ClusterCardRow & { nextDueAt: Date | string }>>(Prisma.sql`
          SELECT cp."nextDueAt" AS "nextDueAt", ${CLUSTER_CARD_SELECT_SQL}
          FROM "CardProgress" cp
          JOIN "Card" c ON c.id = cp."cardId"
          WHERE cp."userId" = ${userId}
            AND cp.suppressed = false
            AND cp.flagged = false
            AND cp.status <> 'retired'
            AND cp."nextDueAt" <= ${selectionNow}
            AND (${sessionCandidateItemJoinSql('c', rotation, clinicalCross, mappingMode)})
            AND ${cardFilterSql}
          ORDER BY ${dueOrderSql}
          LIMIT ${Math.floor(dueLimit)}
        `).then((rows) =>
          (rows ?? []).map((row) => ({
            nextDueAt: row.nextDueAt instanceof Date ? row.nextDueAt : new Date(row.nextDueAt),
            card: row as ClusterCardRow,
          })),
        ),
        includeNew
          ? Promise.all(
              queryTargets.map(async (strandId) => {
                const armSqls: Prisma.Sql[] = [];
                if (strandId === rotation || clinicalCross.includes(strandId)) {
                  armSqls.push(Prisma.sql`c.rotation = ${strandId}`);
                }
                if (clinicalCross.length > 0) {
                  armSqls.push(
                    Prisma.sql`(c.rotation = ANY(${clinicalCross}::text[]) AND ${strandId} = ANY(c."moduleNodes"))`,
                  );
                }
                if (armSqls.length === 0) return { strandId, rows: [] as ClusterCardRow[] };
                const rows = await prisma.$queryRaw<ClusterCardRow[]>(Prisma.sql`
                  SELECT ${CLUSTER_CARD_SELECT_SQL}
                  FROM "Card" c
                  WHERE (${Prisma.join(armSqls, ' OR ')})
                    AND ${cardFilterSql}
                    AND NOT EXISTS (
                      SELECT 1 FROM "CardProgress" p WHERE p."cardId" = c.id AND p."userId" = ${userId}
                    )
                  ORDER BY c.complexity ASC
                  LIMIT ${Math.floor(newLimitPerStrand)}
                `);
                return { strandId, rows: rows ?? [] };
              }),
            )
          : Promise.resolve([] as Array<{ strandId: string; rows: ClusterCardRow[] }>),
      ]);
    },
    async () => {
      const fallbackMediaGate = await resolveFallbackMediaCandidateWhere(
        prisma,
        options.media,
        isCopyright,
        effectiveTrust,
        'card',
      );
      const baseWhere = composedCardBaseWhere({
        ...options,
        mediaGateOverride: fallbackMediaGate,
      });
      return Promise.all([
        prisma.cardProgress.findMany({
          where: scopedCardProgressWhere(
            scope,
            {
              userId,
              suppressed: false,
              flagged: false,
              status: { notIn: ['retired'] },
              ...cardDueForSelectionWhere(selectionNow),
            },
            {
              ...sessionCandidateItemWhere(rotation, clinicalCross, mappingMode),
              ...baseWhere,
            },
          ),
          orderBy: options.dueOrderBy === 'nextDueAt' ? [{ nextDueAt: 'asc' }] : [{ retrievalStrength: 'asc' }],
          select: {
            nextDueAt: true,
            card: { select: CLUSTER_CARD_SELECT },
          },
          take: dueLimit,
        }),
        includeNew
          ? Promise.all(
              queryTargets.map(async (strandId) => {
                const orArms: Array<
                  | { rotation: string }
                  | { rotation: { in: string[] }; moduleNodes: { has: string } }
                > = [];
                if (strandId === rotation || clinicalCross.includes(strandId)) {
                  orArms.push({ rotation: strandId });
                }
                if (clinicalCross.length > 0) {
                  orArms.push({ rotation: { in: clinicalCross }, moduleNodes: { has: strandId } });
                }
                if (orArms.length === 0) return { strandId, rows: [] as ClusterCardRow[] };
                const rows = await findManyCards(scope, {
                  where: {
                    OR: orArms,
                    ...baseWhere,
                    progress: { none: { userId } },
                  },
                  select: CLUSTER_CARD_SELECT,
                  orderBy: { complexity: 'asc' },
                  take: newLimitPerStrand,
                });
                return { strandId, rows };
              }),
            )
          : Promise.resolve([] as Array<{ strandId: string; rows: ClusterCardRow[] }>),
      ]);
    },
  );

  const seenIds = new Set<string>(options.selectedCardIds);
  const dueCards: ComposedDeckStrandCard[] = [];
  const orderedDueRows = options.dueOrderBy === 'nextDueAt'
    ? dueRows
    : shuffleForSelection(
        dueRows,
        options.selectionDeterminism,
        `composed-strand\0${rotation}\0due`,
      );
  for (const entry of orderedDueRows) {
    if (seenIds.has(entry.card.id)) continue;
    seenIds.add(entry.card.id);
    dueCards.push(toClusterCardCandidate(entry.card, false, entry.nextDueAt ?? null));
  }

  const newCards: ComposedDeckStrandCard[] = [];
  for (const { strandId, rows } of strandNewResults) {
    for (const row of shuffleForSelection(
      rows,
      options.selectionDeterminism,
      `composed-strand\0${rotation}\0new\0${strandId}`,
    )) {
      if (seenIds.has(row.id)) continue;
      seenIds.add(row.id);
      newCards.push(toClusterCardCandidate(row, true));
    }
  }

  if (dueCards.length === 0 && newCards.length === 0 && excludedSources && excludedSources.size > 0) {
    return getCardsForComposedDeckStrands(userId, rotation, strandIds, targetCardCount, {
      ...options,
      excludeSourceRotations: undefined,
    });
  }

  // Degrade if the weighted positive strands yielded no cards (e.g. a custom
  // mix zero-weighted every strand that still has supply): query the full
  // rotation + entitled strand-module scope in one bounded pass.
  if (dueCards.length === 0 && newCards.length === 0 && includeNew) {
    const targetModules = targetModuleNodesForRotation(rotation);
    const directStrandRotations = allCross.filter((source) => targetModules.includes(source));
    const scopeWhere = sessionCandidateItemWhere(rotation, allCross, mappingMode);
    const fallbackOr = [
      ...scopeWhere.OR,
      ...(directStrandRotations.length > 0 ? [{ rotation: { in: directStrandRotations } }] : []),
    ];
    const fallbackRows = await runWithIndexedMediaFallback(
      prisma,
      mediaRequiresImageFilter(options.media),
      async () => {
        const cardFilterSql = buildCardBaseSqlFilter(userId, options);
        const rows = await prisma.$queryRaw<ClusterCardRow[]>(Prisma.sql`
          SELECT ${CLUSTER_CARD_SELECT_SQL}
          FROM "Card" c
          WHERE (
            (${sessionCandidateItemJoinSql('c', rotation, allCross, mappingMode)})
            ${directStrandRotations.length > 0 ? Prisma.sql`OR c.rotation = ANY(${directStrandRotations}::text[])` : Prisma.empty}
          )
            AND ${cardFilterSql}
            AND NOT EXISTS (
              SELECT 1 FROM "CardProgress" p WHERE p."cardId" = c.id AND p."userId" = ${userId}
            )
          ORDER BY c.complexity ASC
          LIMIT ${Math.floor(newLimitPerStrand)}
        `);
        return rows ?? [];
      },
      async () => {
        const fallbackMediaGate = await resolveFallbackMediaCandidateWhere(
          prisma,
          options.media,
          isCopyright,
          effectiveTrust,
          'card',
        );
        const baseWhere = composedCardBaseWhere({
          ...options,
          mediaGateOverride: fallbackMediaGate,
        });
        return findManyCards(scope, {
          where: {
            OR: fallbackOr,
            ...baseWhere,
            progress: { none: { userId } },
          },
          select: CLUSTER_CARD_SELECT,
          orderBy: { complexity: 'asc' },
          take: newLimitPerStrand,
        });
      },
    );
    for (const row of shuffleForSelection(
      fallbackRows,
      options.selectionDeterminism,
      `composed-strand\0${rotation}\0fallback`,
    )) {
      if (seenIds.has(row.id)) continue;
      seenIds.add(row.id);
      newCards.push(toClusterCardCandidate(row, true));
    }
  }

  return { dueCards, newCards };
}

/**
 * Year 4 Mix by relevance: due and unseen cards from `rotations` (the deck and
 * its entitled clinical companions) that clear the Year 4 relevance threshold,
 * whatever their tags. Ids come from ItemYear4Relevance; the rows are re-read
 * through the same scoped repository and gates as every other composed read.
 * Due cards are most overdue first; unseen cards are most relevant first.
 */
export async function getYear4RelevanceCards(
  userId: string,
  targetCardCount: number,
  options: Parameters<typeof composedCardBaseWhere>[0] & {
    rotations: readonly string[];
    minPercentile: number;
    domainWeights?: ReadonlyMap<number, number>;
    now?: Date;
    maxNewCards?: number;
  },
): Promise<{ dueCards: ComposedDeckStrandCard[]; newCards: ComposedDeckStrandCard[] }> {
  if (targetCardCount <= 0 || options.rotations.length === 0) return { dueCards: [], newCards: [] };
  const now = options.now ?? new Date();
  const includeNew = options.maxNewCards !== 0;
  const dueFetchLimit = Math.max(targetCardCount * 5, 40);
  const newFetchLimit = Math.max(targetCardCount * 6, 60);
  const maxPages = 3;
  const sqlFilters = {
    ...(options.week !== undefined ? { week: options.week } : {}),
    ...(options.minComplexity !== undefined ? { minComplexity: options.minComplexity } : {}),
    ...(options.exactComplexity !== undefined ? { exactComplexity: options.exactComplexity } : {}),
    ...(options.media !== undefined ? { media: options.media } : {}),
    ...(options.isCopyrightTier !== undefined ? { isCopyrightTier: options.isCopyrightTier } : {}),
    ...(options.imageTrust !== undefined ? { imageTrust: options.imageTrust } : {}),
    ...(options.practiceLocale !== undefined ? { practiceLocale: options.practiceLocale } : {}),
  };

  const scope = ownerPrivateOrSharedCardScope(userId);
  const baseWhere = composedCardBaseWhere({ ...options, useAttachmentOnlyMedia: true });
  const rotationIn = { rotation: { in: [...options.rotations] } };
  // `id IN` for the relevance lookup sits in AND so it cannot clobber the
  // `id NOT IN` exclusion that baseWhere may carry.
  const withIds = (ids: readonly string[]) => ({
    ...baseWhere,
    ...rotationIn,
    AND: [...baseWhere.AND, { id: { in: [...ids] } }],
  });

  const collectDue = async (): Promise<ComposedDeckStrandCard[]> => {
    const collected: ComposedDeckStrandCard[] = [];
    const seenExcluded = new Set<string>(options.selectedCardIds);
    for (let page = 0; page < maxPages && collected.length < targetCardCount; page++) {
      const dueIds = await findDueRelevantCardIds(userId, options.rotations, {
        minPercentile: options.minPercentile,
        limit: dueFetchLimit,
        now,
        ...sqlFilters,
        ...(seenExcluded.size > 0 ? { excludeCardIds: [...seenExcluded] } : {}),
      });
      if (dueIds.length === 0) break;
      for (const id of dueIds) seenExcluded.add(id);
      const dueRows = await prisma.cardProgress.findMany({
        where: scopedCardProgressWhere(
          scope,
          {
            userId,
            suppressed: false,
            flagged: false,
            status: { notIn: ['retired'] },
            ...cardDueForSelectionWhere(now),
          },
          withIds(dueIds),
        ),
        select: { nextDueAt: true, card: { select: CLUSTER_CARD_SELECT } },
        take: dueIds.length,
      });
      const dueById = new Map(dueRows.map((row) => [row.card.id, row]));
      for (const id of dueIds) {
        const entry = dueById.get(id);
        if (entry) collected.push(toClusterCardCandidate(entry.card, false, entry.nextDueAt ?? null));
      }
      if (dueIds.length < dueFetchLimit) break;
    }
    return collected;
  };

  const collectNew = async (): Promise<ComposedDeckStrandCard[]> => {
    if (!includeNew) return [];
    const collected: ComposedDeckStrandCard[] = [];
    const seenExcluded = new Set<string>(options.selectedCardIds);
    // findUnseenRelevantCardIds caps each domain at perDomain before the outer
    // LIMIT. When only one domain matches (e.g. video clips), a page of size
    // perDomain (< newFetchLimit) can still have eligible cards past that cap,
    // whereas strictly fewer than perDomain proves no domain hit its cap.
    const newPerDomainLimit = year4PerDomainLimit(newFetchLimit);
    for (let page = 0; page < maxPages && collected.length < targetCardCount; page++) {
      const newIds = await findUnseenRelevantCardIds(userId, options.rotations, {
        minPercentile: options.minPercentile,
        limit: newFetchLimit,
        domainWeights: options.domainWeights,
        ...sqlFilters,
        ...(seenExcluded.size > 0 ? { excludeCardIds: [...seenExcluded] } : {}),
      });
      if (newIds.length === 0) break;
      for (const id of newIds) seenExcluded.add(id);
      const newRows = await findManyCards(scope, {
        where: { ...withIds(newIds), progress: { none: { userId } } },
        select: CLUSTER_CARD_SELECT,
        take: newIds.length,
      });
      const newById = new Map(newRows.map((row) => [row.id, row]));
      for (const id of newIds) {
        const row = newById.get(id);
        if (row) collected.push(toClusterCardCandidate(row, true));
      }
      if (newIds.length < newPerDomainLimit) break;
    }
    return collected;
  };

  const [dueCards, newCards] = await runGuardedIndexedMediaAttempt(
    prisma,
    () => Promise.all([collectDue(), collectNew()]),
    async () => [[], []] as [ComposedDeckStrandCard[], ComposedDeckStrandCard[]],
    { rethrowOnFailure: true },
  );
  return { dueCards, newCards };
}

export async function getUnseenScaffoldsForClusters(
  userId: string,
  rotation: string,
  clusterIds: string[],
  selectedCardIds: Set<string>,
  options: { media?: ReviewMedia; imageTrust?: AccessTier; isCopyrightTier?: boolean; week?: number } = {},
): Promise<CardCandidate[]> {
  if (clusterIds.length === 0) return [];

  const excludedIds = selectedCardIds.size > 0 ? [...selectedCardIds] : undefined;
  const isCopyright = options.isCopyrightTier === true;
  const effectiveTrust: AccessTier = options.imageTrust
    ?? (isCopyright ? 'copyright-required' : 'auth-required');
  return runWithIndexedMediaFallback(
    prisma,
    mediaRequiresImageFilter(options.media),
    async () => {
      const scopeSql = scopedCardSqlPredicate(ownerPrivateOrSharedCardScope(userId), 'c');
      const mediaSql = buildCandidateMediaSql('c', options.media, isCopyright, effectiveTrust);
      const rows = await prisma.$queryRaw<CardCandidate[]>(Prisma.sql`
        SELECT
          c.id,
          c."clusterId",
          c."similarCards",
          c.topics,
          c."sourceFile",
          c.importance,
          c.complexity,
          c."variantGroupId",
          c."variantIndex",
          c."variantType"
        FROM "Card" c
        WHERE ${scopeSql}
          AND c.rotation = ${rotation}
          AND c."clusterId" = ANY(${clusterIds}::text[])
          AND c.complexity = 1
          AND c."deletedAt" IS NULL
          AND c."shelvedAt" IS NULL
          ${options.week !== undefined ? Prisma.sql`AND c."week" = ${options.week}` : Prisma.empty}
          ${excludedIds ? Prisma.sql`AND c.id <> ALL(${excludedIds}::text[])` : Prisma.empty}
          AND NOT EXISTS (
            SELECT 1 FROM "CardProgress" p WHERE p."cardId" = c.id AND p."userId" = ${userId}
          )
          AND NOT (c."topics" && ${[...EXCLUDED_TOPICS]}::text[])
          AND ${mediaSql}
        ORDER BY c.importance DESC, c."createdAt" ASC
      `);
      return rows ?? [];
    },
    async () => {
      const mediaGate = await resolveFallbackMediaCandidateWhere(
        prisma,
        options.media,
        isCopyright,
        effectiveTrust,
        'card',
      );
      return findManyCards(ownerPrivateOrSharedCardScope(userId), {
        where: {
          rotation,
          ...(options.week !== undefined ? { week: options.week } : {}),
          clusterId: { in: clusterIds },
          complexity: 1,
          deletedAt: null,
          shelvedAt: null,
          ...(excludedIds ? { id: { notIn: excludedIds } } : {}),
          progress: { none: { userId } },
          NOT: { topics: { hasSome: [...EXCLUDED_TOPICS] } },
          AND: [mediaGate],
        },
        select: {
          id: true,
          clusterId: true,
          similarCards: true,
          topics: true,
          sourceFile: true,
          importance: true,
          complexity: true,
          variantGroupId: true,
          variantIndex: true,
          variantType: true,
        },
        orderBy: [{ importance: 'desc' }, { createdAt: 'asc' }],
      });
    },
  );
}

export async function getQuestionsForRotation(
  userId: string,
  rotation: string,
  limit: number,
  options: {
    selectedQuestionIds: Set<string>;
    selectedQuestionVariantGroups?: Set<string>;
    /**
     * Per-user question exposure. Supply it (with the counter) or this lane will
     * draw mastered and never-seen questions with equal probability — see below.
     */
    questionFamiliarity?: Map<string, QuestionFamiliarity>;
    masteredReentryCounter?: ReentryCounter;
    /** Server-authorized source partitions for composed rotations only. */
    crossSourceRotations?: readonly string[];
    crossSourceMappingMode?: 'adjacent' | 'open';
    selectionDeterminism?: UnifiedSessionSelectionDeterminism;
    media?: ReviewMedia;
    imageTrust?: AccessTier;
    isCopyrightTier?: boolean;
    week?: number;
    year4Mix?: Year4MixWeights | null;
  }
): Promise<Array<{
  id: string;
  rotation: string;
  moduleNodes: string[];
  sourceFile: string | null;
  topics: string[];
  variantGroupId: string | null;
  variantType: string | null;
  year4RelevanceAdmitted?: boolean;
}>> {
  if (limit <= 0) return [];

  const excludedIds = options.selectedQuestionIds.size > 0 ? [...options.selectedQuestionIds] : [];
  const globallyExcluded = await getExcludedQuestionIds();
  if (globallyExcluded.size > 0) {
    excludedIds.push(...globallyExcluded);
  }
  // A deck with a strand mix (deck-strand-mix.ts) needs both strands in the
  // pool, and a newest-first window of a few dozen rows can hold only one. Its
  // whole question pool is a few hundred narrow rows, so read it all.
  const strandMix = deckStrandMixFor(rotation, { year4Mix: options.year4Mix });
  const poolSize = strandMix
    ? Math.max(STRAND_MIX_QUESTION_POOL, limit * 10)
    : Math.max(30, limit * 10);

  const allowPrivateSources = await userIdCanAccessPrivateSources(userId);
  const viewerImageTrust: AccessTier = options.imageTrust
    ?? (options.isCopyrightTier === true ? 'copyright-required' : 'auth-required');
  // Year 4 Mix by relevance: also read the most Year-4-relevant questions from
  // the deck and its companions whatever their tags (tags remain a prior),
  // routed through the shared readiness + single-flight recovery guard.
  const year4Rotations = [MD4_DECK, ...(options.crossSourceRotations ?? [])].filter(
    (r) => !YEAR4_EXCLUDED_SOURCE_ROTATIONS.has(r),
  );
  const nativeQuestionRotations = YEAR4_NATIVE_ROTATIONS.filter((r) => year4Rotations.includes(r));
  const { year4Mode, domainWeights, relevantQuestionIds } = await runWithYear4RelevanceFallback(
    rotation === MD4_DECK,
    async () => {
      const weights = await loadYear4DomainWeights().catch(() => undefined);
      return {
        year4Mode: true,
        domainWeights: weights,
        relevantQuestionIds: await findRelevantQuestionIds(year4Rotations, {
          minPercentile: YEAR4_RELEVANCE_MIN_PERCENTILE,
          limit: Math.min(poolSize, 1500),
          ...(weights && weights.size > 0 ? { domainWeights: weights } : {}),
          ...(options.week !== undefined ? { week: options.week } : {}),
          ...(options.media !== undefined ? { media: options.media } : {}),
          imageTrust: viewerImageTrust,
          ...(excludedIds.length > 0 ? { excludeQuestionIds: excludedIds } : {}),
        }),
      };
    },
    async () => ({ year4Mode: false, domainWeights: undefined, relevantQuestionIds: [] as string[] }),
  );
  const isCopyright = options.isCopyrightTier === true;
  const relevantQuestionMediaGate = mediaRequiresImageFilter(options.media)
    ? mediaAttachmentWhere(options.media, isCopyright)
    : mediaCandidateWhere(options.media, isCopyright, viewerImageTrust);
  const questionWhere = (scopeWhere: object, mediaGate: Record<string, unknown>) => withDefaultQuestionServingPolicy(
    withoutRawPublicUsmleQuestions({
      ...scopeWhere,
      AND: [mediaGate],
      contentState: { not: 'shelved' },
      ...(options.week !== undefined ? { week: options.week } : {}),
      ...(excludedIds.length > 0 ? { id: { notIn: excludedIds } } : {}),
      NOT: { topics: { hasSome: EXCLUDED_TOPICS } },
    }),
    { allowPrivateSources }
  );
  const questionSelect = {
    id: true,
    stem: true,
    rotation: true,
    moduleNodes: true,
    topics: true,
    variantGroupId: true,
    variantType: true,
    difficulty: true,
    facilityIndex: true,
    totalAttempts: true,
    source: true,
    sourceFile: true,
    imageUrl: true,
    imageRole: true,
  } as const;
  type SelectedQuestionRow = {
    id: string;
    stem: string | null;
    rotation: string;
    moduleNodes: string[];
    topics: string[];
    variantGroupId: string | null;
    variantType: string | null;
    difficulty: string;
    facilityIndex: number | null;
    totalAttempts: number;
    source: string;
    sourceFile: string | null;
    imageUrl: string | null;
    imageRole: string | null;
  };
  const [taggedCandidates, relevantCandidates, nativeCandidates] = await Promise.all([
    runWithIndexedMediaFallback(
      prisma,
      mediaRequiresImageFilter(options.media),
      async () => {
        const rows = await prisma.$queryRaw<SelectedQuestionRow[]>(Prisma.sql`
          SELECT
            q.id,
            q.stem,
            q.rotation,
            q."moduleNodes",
            q.topics,
            q."variantGroupId",
            q."variantType",
            q.difficulty,
            q."facilityIndex",
            q."totalAttempts",
            q.source,
            q."sourceFile",
            q."imageUrl",
            q."imageRole"
          FROM "Question" q
          WHERE (${sessionCandidateItemJoinSql(
            'q',
            rotation,
            options.crossSourceRotations ?? [],
            options.crossSourceMappingMode ?? 'adjacent',
          )})
            AND ${buildQuestionServingPolicySql(allowPrivateSources)}
            AND ${buildCandidateMediaSql('q', options.media, isCopyright, viewerImageTrust)}
            ${options.week !== undefined ? Prisma.sql`AND q."week" = ${options.week}` : Prisma.empty}
            ${excludedIds.length > 0 ? Prisma.sql`AND q.id <> ALL(${excludedIds}::text[])` : Prisma.empty}
            AND NOT (q."topics" && ${[...EXCLUDED_TOPICS]}::text[])
          ORDER BY q."createdAt" DESC
          LIMIT ${Math.floor(poolSize)}
        `);
        return rows ?? [];
      },
      async () => {
        const taggedQuestionMediaGate = await resolveFallbackMediaCandidateWhere(
          prisma,
          options.media,
          isCopyright,
          viewerImageTrust,
          'question',
        );
        return prisma.question.findMany({
          where: questionWhere(
            sessionCandidateItemWhere(
              rotation,
              options.crossSourceRotations ?? [],
              options.crossSourceMappingMode ?? 'adjacent',
            ),
            taggedQuestionMediaGate,
          ),
          select: questionSelect,
          take: poolSize,
          orderBy: { createdAt: 'desc' },
        });
      },
    ),
    relevantQuestionIds.length > 0
      ? prisma.question.findMany({
          where: questionWhere(
            {
              rotation: { in: year4Rotations },
              OR: [{ id: { in: relevantQuestionIds } }],
            },
            relevantQuestionMediaGate,
          ),
          select: questionSelect,
          take: relevantQuestionIds.length,
        })
      : Promise.resolve([]),
    year4Mode && nativeQuestionRotations.length > 0
      ? prisma.question.findMany({
          where: questionWhere(
            { rotation: { in: nativeQuestionRotations } },
            relevantQuestionMediaGate,
          ),
          select: questionSelect,
          take: Math.max(limit * 4, 100),
          orderBy: { createdAt: 'desc' },
        })
      : Promise.resolve([]),
  ]);
  const combinedRelevant = [...nativeCandidates, ...relevantCandidates];
  const mergedCandidates = combinedRelevant.length > 0
    ? [...new Map([...combinedRelevant, ...taggedCandidates].map((q) => [q.id, q])).values()]
    : taggedCandidates;
  // In Year 4 relevance mode, reuse the web question rule for prompt images
  // (explicit imageRole='prompt', deictic stem such as "shown below", and
  // legacy null-role diagnostic/unindexed prompts) across every tier —
  // including copyright-required — so neither under-tiered nor universally
  // unresolvable required prompts can consume ranked slots before hydration.
  const candidates = year4Mode
    ? mergedCandidates.filter((q) =>
        questionPromptImageEligibleForViewer(q.imageRole, q.imageUrl, viewerImageTrust, q.stem)
        && (options.media !== 'image' || matchesCandidateImage(q.imageUrl, viewerImageTrust)),
      )
    : options.media === 'image'
      ? mergedCandidates.filter((q) => matchesCandidateImage(q.imageUrl, viewerImageTrust))
      : mergedCandidates;

  const candidatesAfterSessionVariantFilter = options.selectedQuestionVariantGroups
    ? candidates.filter((q) => {
        const key = questionSuppressionKey(q);
        return !key || !options.selectedQuestionVariantGroups!.has(key);
      })
    : candidates;

  // Gate mastered questions BEFORE selection. selectVariantAwareQuestions is
  // never-answered-first only WITHIN a variant group: solo questions are keyed
  // `__single:${id}` (question-variants.ts:55) so that filter is vacuous for them,
  // and the cross-group pick is `shuffle(selected)` (:97). So it is NOT
  // freshness-first across the pool — an earlier comment here claimed it was, and
  // that was the stated basis for leaving this lane ungated. With mastery no longer
  // excluded upstream, that would draw mastered and fresh with equal probability and,
  // once fresh candidates run out, hand back a whole session of mastered questions —
  // the flood the cap exists to prevent.
  const familiarity = options.questionFamiliarity;
  const counter = options.masteredReentryCounter;
  const admitted = familiarity && counter
    ? admitMasteredWithinBudget(
        candidatesAfterSessionVariantFilter,
        (q) => q.id,
        familiarity,
        limit,
        resolveRetirementPolicy(),
        counter,
      )
    : candidatesAfterSessionVariantFilter;

  // With a strand mix, let the variant selector pick one question per family
  // across the whole admitted pool, then take `limit` of them by strand.
  const variantLimit = strandMix ? admitted.length : limit;
  const variantSelected = options.selectionDeterminism
    ? await selectVariantAwareQuestions(
        admitted,
        userId,
        variantLimit,
        48,
        familiarity,
        options.selectionDeterminism,
      )
    : await selectVariantAwareQuestions(
        admitted,
        userId,
        variantLimit,
        48,
        familiarity,
      );
  const questionSeed = options.selectionDeterminism
    ? `serving:${options.selectionDeterminism.seed}\0questions`
    : `serving:${userId}:${new Date().toISOString().slice(0, 13)}\0questions`;
  const year4Relevance = year4Mode && strandMix
    ? await loadYear4Relevance('question', variantSelected.map((q) => q.id)).catch(() => null)
    : null;
  const selected = year4Relevance && strandMix
    ? (() => {
        const year4Areas = year4AreaModel(options.year4Mix);
        return orderYear4Candidates(variantSelected.map((q) => ({
          item: q,
          key: `question:${q.id}`,
          due: false,
          relevance: year4Relevance.get(q.id) ?? null,
          tagged: year4Tagged(q.rotation, q.moduleNodes),
          native: q.rotation === MD4_DECK,
          area: year4Areas.areaOf({ rotation: q.rotation, sourceFile: q.sourceFile, moduleNodes: q.moduleNodes }),
          groupKey: questionSuppressionKey(q),
        })), {
          limit,
          areaShares: year4Areas.areaShares,
          ...(domainWeights && domainWeights.size > 0 ? { domainWeights } : {}),
        }).map((candidate) => candidate.item);
      })()
    : strandMix
      ? selectByDeckStrands(variantSelected, limit, {
          deck: rotation,
          seed: questionSeed,
          year4Mix: options.year4Mix,
          identify: (q) => ({ rotation: q.rotation, sourceFile: q.sourceFile, moduleNodes: q.moduleNodes }),
        })
      : variantSelected;
  if (familiarity && counter) {
    // Increment on what was actually SERVED, not what was admitted.
    counter.masteredServed += countMastered(selected, (q) => q.id, familiarity);
  }
  for (const q of selected) {
    options.selectedQuestionIds.add(q.id);
    const key = questionSuppressionKey(q);
    if (key) options.selectedQuestionVariantGroups?.add(key);
  }

  const admittedByYear4Relevance = Boolean(year4Relevance && strandMix);
  return selected.map((q) => ({
    id: q.id,
    rotation: q.rotation,
    moduleNodes: q.moduleNodes,
    sourceFile: q.sourceFile ?? null,
    topics: q.topics,
    variantGroupId: q.variantGroupId,
    variantType: q.variantType,
    ...(admittedByYear4Relevance ? { year4RelevanceAdmitted: true } : {}),
  }));
}
