/**
 * Unified scheduler: candidate queries
 *
 * The database reads behind the cluster fallback and the rotation-bank
 * question top-up. Moved out of unified-scheduler.ts unchanged.
 */

import type { AccessTier } from '@/lib/images/types';

import { prisma } from '@/lib/prisma';
import { getExcludedQuestionIds } from '@/lib/question-bank';
import { withDefaultQuestionServingPolicy } from '@/lib/questions/source-policy';
import { userIdCanAccessPrivateSources } from '@/lib/questions/private-access';
import { withoutRawPublicUsmleQuestions } from '@/lib/usmle/raw-question-boundary';
import { sessionCandidateItemWhere } from '@/lib/knowledge/session-candidate-scope';
import { targetModuleNodesForRotation } from '@/lib/cross-source-rotations';
import { imagePromptCardWhere, clipPromptCardWhere } from '@/lib/study/servable-pool';
import { mediaCandidateWhere } from '@/lib/study/media-review';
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
} from '@/lib/cards/read-repository.server';
import { cardDueForSelectionWhere } from '@/lib/knowledge/card-due-eligibility';
import type { UnifiedSessionSelectionDeterminism } from './unified-scheduler-types';
import { shuffleForSelection } from './unified-scheduler-config';
import { deckStrandMixFor, selectByDeckStrands } from '@/lib/study/deck-strand-mix';
import type { Year4MixWeights } from '@/lib/md4-program';

/** Question rows read for a strand-mixed deck: covers multi-source Year 4 pools. */
const STRAND_MIX_QUESTION_POOL = 3000;

export type ComposedDeckStrandCard = CardCandidate & {
  rotation: string;
  moduleNodes: string[];
  firstSightAtSelection: boolean;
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
}) {
  const locale = options.practiceLocale ?? 'au';
  const localeWhere = practiceLocaleWhere(locale);
  const tierGates = [
    imagePromptCardWhere(options.isCopyrightTier === true),
    clipPromptCardWhere(options.isCopyrightTier === true),
    mediaCandidateWhere(options.media, options.isCopyrightTier === true, options.imageTrust),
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

function toClusterCardCandidate(
  card: ClusterCardRow,
  firstSightAtSelection: boolean,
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
  const { andFilters, excludedTopicsNot } = buildCardFilterGates(options);
  const selectionNow = options.now ?? new Date();

  const [newCards, weakCards] = await Promise.all([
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
  },
): Promise<{ dueCards: ComposedDeckStrandCard[]; newCards: ComposedDeckStrandCard[] }> {
  const excludedIds = options.selectedCardIds.size > 0 ? [...options.selectedCardIds] : undefined;
  const { andFilters, excludedTopicsNot } = buildCardFilterGates(options);
  const selectionNow = options.now ?? new Date();
  const mappingMode = options.crossSourceMappingMode ?? 'adjacent';
  const allCross = options.crossSourceRotations ?? [];
  const excludedSources = options.excludeSourceRotations;
  const clinicalCross = excludedSources && excludedSources.size > 0
    ? allCross.filter((r) => !excludedSources.has(r))
    : [...allCross];

  const baseWhere = {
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

  const [dueRows, strandNewResults] = await Promise.all([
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
      orderBy: [{ retrievalStrength: 'asc' }],
      select: {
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

  const seenIds = new Set<string>(options.selectedCardIds);
  const dueCards: ComposedDeckStrandCard[] = [];
  for (const row of shuffleForSelection(
    dueRows.map((entry) => entry.card),
    options.selectionDeterminism,
    `composed-strand\0${rotation}\0due`,
  )) {
    if (seenIds.has(row.id)) continue;
    seenIds.add(row.id);
    dueCards.push(toClusterCardCandidate(row, false));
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
    const fallbackRows = await findManyCards(scope, {
      where: {
        OR: fallbackOr,
        ...baseWhere,
        progress: { none: { userId } },
      },
      select: CLUSTER_CARD_SELECT,
      orderBy: { complexity: 'asc' },
      take: newLimitPerStrand,
    });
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

export async function getUnseenScaffoldsForClusters(
  userId: string,
  rotation: string,
  clusterIds: string[],
  selectedCardIds: Set<string>,
  options: { media?: ReviewMedia; imageTrust?: AccessTier; isCopyrightTier?: boolean; week?: number } = {},
): Promise<CardCandidate[]> {
  if (clusterIds.length === 0) return [];

  const excludedIds = selectedCardIds.size > 0 ? [...selectedCardIds] : undefined;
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
      AND: [mediaCandidateWhere(options.media, options.isCopyrightTier === true, options.imageTrust)],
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
  const candidates = await prisma.question.findMany({
    where: withDefaultQuestionServingPolicy(
      withoutRawPublicUsmleQuestions({
        ...sessionCandidateItemWhere(
          rotation,
          options.crossSourceRotations ?? [],
          options.crossSourceMappingMode ?? 'adjacent',
        ),
        AND: [mediaCandidateWhere(options.media, options.isCopyrightTier === true, options.imageTrust)],
        contentState: { not: 'shelved' },
        ...(options.week !== undefined ? { week: options.week } : {}),
        ...(excludedIds.length > 0 ? { id: { notIn: excludedIds } } : {}),
        NOT: { topics: { hasSome: EXCLUDED_TOPICS } },
      }),
      { allowPrivateSources }
    ),
    select: {
      id: true,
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
    },
    take: poolSize,
    orderBy: { createdAt: 'desc' },
  });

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
  const selected = strandMix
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

  return selected.map((q) => ({
    id: q.id,
    rotation: q.rotation,
    moduleNodes: q.moduleNodes,
    sourceFile: q.sourceFile ?? null,
    topics: q.topics,
    variantGroupId: q.variantGroupId,
    variantType: q.variantType,
  }));
}
