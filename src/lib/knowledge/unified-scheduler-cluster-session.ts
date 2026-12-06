/**
 * Unified scheduler: cluster-driven fallback
 *
 * Builds a session from manifold clusters for rotations that have no Concept
 * rows. Moved out of unified-scheduler.ts unchanged; constructUnifiedSession
 * calls constructClusterSession when a rotation has no concepts.
 */

import type { AccessTier } from '@/lib/images/types';

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { getClusterMastery } from '@/lib/manifold/clustering';
import { Prisma } from '@prisma/client';
import {
  buildCandidateMediaSql,
  mediaRequiresImageFilter,
  resolveFallbackMediaCandidateWhere,
} from '@/lib/study/media-review';
import { runWithIndexedMediaFallback } from '@/lib/figures/indexed-media-readiness.server';
import type { ReviewMedia } from '@/lib/review/review-intent';
import {
  sessionCandidateItemJoinSql,
  sessionCandidateItemWhere,
} from '@/lib/knowledge/session-candidate-scope';
import { batchLoadItemEmbeddings } from '@/lib/manifold';
import { loadQuestionFamiliarity } from './bulk-candidates';
import { questionSuppressionKey } from './variant-suppression';
import { orderByManifoldWalk, computeConceptPairingRate } from './manifold-walk';
import { injectPreemptiveScaffoldsFromPool } from './preemptive-scaffold';
import { breakModalityRuns } from './modality-guard';
import { classifyTeachingState, teachingArcFor } from '@/lib/scheduler/concept-teaching-state';
import {
  type UnifiedSessionItem,
  type UnifiedSessionResult,
  type UnifiedSessionSelectionDeterminism,
  type SessionPrepBlendPlan,
  conceptThreadPolicyReceipt,
} from './unified-scheduler-types';
import { enforceConceptTeachingCaps } from './unified-scheduler-scoring';
import {
  deckStrandMixFor,
  deckStrandOf,
  orderByDeckStrands,
  strandSeatTargets,
  type StrandIdentity,
} from '@/lib/study/deck-strand-mix';
import { targetModuleNodesForRotation } from '@/lib/cross-source-rotations';
import { MD4_DECK, type Year4MixWeights } from '@/lib/md4-program';
import {
  getCardsForCluster,
  getCardsForComposedDeckStrands,
  getQuestionsForRotation,
  getUnseenScaffoldsForClusters,
  getYear4RelevanceCards,
  type ComposedDeckStrandCard,
} from './unified-scheduler-queries';
import { loadYear4DomainWeights, loadYear4Relevance, year4RelevanceAvailable } from '@/lib/study/year4-relevance.server';
import {
  YEAR4_EXCLUDED_SOURCE_ROTATIONS,
  YEAR4_MAX_DUE_SHARE,
  YEAR4_RELEVANCE_MIN_PERCENTILE,
  orderYear4Candidates,
  year4Tagged,
} from '@/lib/study/year4-relevance-selection';
import { orderSessionPrepCandidates, prepModalityBudgets } from '@/lib/study/session-prep-allocation';
import type { ReviewChallengeLevel } from '@/lib/study/review-challenge';
import { reviewLearningPolicy } from '@/lib/study/review-learning-policy';

// =============================================================================
// Cluster-Driven Fallback (for rotations without Concept rows)
// =============================================================================

/** Complexity floor the cluster fallback applies to every card it considers. */
const CLUSTER_FALLBACK_MIN_COMPLEXITY = 2;

export function clusterQuestionCandidateCount(
  week: number | undefined,
  targetQuestionCount: number,
  requiredFirstSight: number,
): number {
  if (week !== undefined) return 0;
  return Math.max(targetQuestionCount, requiredFirstSight);
}

/**
 * Keep only the clusters that hold at least one card this session may serve.
 *
 * The cluster fallback queries per cluster per pass, so a widened cluster list
 * is a per-request cost: the GSSE corpus bootstraps into 132 clusters and a
 * neurosurgery session can reach barely a twelfth of the cards in them. One
 * grouped query answers "which clusters are worth visiting" up front, which
 * keeps the fallback's query count proportional to what it can actually use.
 */
export async function restrictToClustersWithEligibleCards<T extends { clusterId: string }>(
  clusters: readonly T[],
  scope: {
    rotation: string;
    crossSourceRotations: readonly string[];
    crossSourceMappingMode: 'adjacent' | 'open';
    /**
     * Mirror the complexity floor both per-cluster queries apply. Without it the
     * pre-filter admits clusters whose only reachable cards are scaffold-tier,
     * and the loop pays two queries to discover that. The GSSE corpus is almost
     * exactly half complexity-1, so this is not a marginal saving.
     */
    minComplexity?: number;
    exactComplexity?: number;
    media?: ReviewMedia;
    imageTrust?: AccessTier;
    isCopyrightTier?: boolean;
    week?: number;
  },
): Promise<T[]> {
  if (clusters.length === 0) return [];

  const clusterIds = clusters.map((cluster) => cluster.clusterId);
  const isCopyrightTier = scope.isCopyrightTier === true;
  const effectiveTrust: AccessTier = scope.imageTrust
    ?? (isCopyrightTier ? 'copyright-required' : 'auth-required');

  const eligible = await runWithIndexedMediaFallback(
    prisma,
    mediaRequiresImageFilter(scope.media),
    async () => {
      const scopeSql = sessionCandidateItemJoinSql(
        'c',
        scope.rotation,
        scope.crossSourceRotations,
        scope.crossSourceMappingMode,
      );
      const mediaSql = buildCandidateMediaSql('c', scope.media, isCopyrightTier, effectiveTrust);
      const rows = await prisma.$queryRaw<Array<{ clusterId: string | null }>>(Prisma.sql`
        SELECT DISTINCT c."clusterId" AS "clusterId"
        FROM "Card" c
        WHERE c."clusterId" = ANY(${clusterIds}::text[])
          AND (${scopeSql})
          AND c."deletedAt" IS NULL
          AND c."shelvedAt" IS NULL
          ${scope.week !== undefined ? Prisma.sql`AND c."week" = ${scope.week}` : Prisma.empty}
          ${scope.exactComplexity != null
            ? Prisma.sql`AND c."complexity" = ${scope.exactComplexity}`
            : scope.minComplexity != null
              ? Prisma.sql`AND c."complexity" >= ${scope.minComplexity}`
              : Prisma.empty}
          AND ${mediaSql}
      `);
      return new Set(
        (rows ?? [])
          .map((row) => row.clusterId)
          .filter((clusterId): clusterId is string => typeof clusterId === 'string'),
      );
    },
    async () => {
      const mediaGate = await resolveFallbackMediaCandidateWhere(
        prisma,
        scope.media,
        isCopyrightTier,
        effectiveTrust,
        'card',
      );
      const groups = await prisma.card.groupBy({
        by: ['clusterId'],
        where: {
          ...sessionCandidateItemWhere(
            scope.rotation,
            scope.crossSourceRotations,
            scope.crossSourceMappingMode,
          ),
          clusterId: { in: clusterIds },
          ...(scope.week !== undefined ? { week: scope.week } : {}),
          deletedAt: null,
          shelvedAt: null,
          ...(scope.exactComplexity != null
            ? { complexity: scope.exactComplexity }
            : scope.minComplexity != null
              ? { complexity: { gte: scope.minComplexity } }
              : {}),
          AND: [mediaGate],
        },
      });
      return new Set(
        groups
          .map((group) => group.clusterId)
          .filter((clusterId): clusterId is string => typeof clusterId === 'string'),
      );
    },
  );
  return clusters.filter((cluster) => eligible.has(cluster.clusterId));
}

async function constructMultiTargetComposedCandidates(
  userId: string,
  options: {
    rotation: string;
    size: number;
    targetCardCount: number;
    targetQuestionCount: number;
    requiredFirstSight: number;
    maxNewCards: number;
    selectedCardIds: Set<string>;
    selectedQuestionIds: Set<string>;
    selectedCardVariantGroups: Set<string>;
    selectedQuestionVariantGroups: Set<string>;
    selectedClusterIds: Set<string>;
    crossSourceRotations: readonly string[];
    crossSourceMappingMode: 'adjacent' | 'open';
    servingRotationSeed: string;
    strandMix: NonNullable<ReturnType<typeof deckStrandMixFor>>;
    year4Mix?: Year4MixWeights | null;
    week?: number;
    media?: ReviewMedia;
    imageTrust?: AccessTier;
    isCopyrightTier: boolean;
    practiceLocale: 'au' | 'us';
    selectionDeterminism?: UnifiedSessionSelectionDeterminism;
    prepIds: ReadonlySet<string>;
    prepWeakIds: ReadonlySet<string>;
    hasPrepBlend: boolean;
    cardComplexityScope: { minComplexity?: number; exactComplexity?: number };
    scaffoldsOnly: boolean;
  },
): Promise<{
  selectedItems: UnifiedSessionItem[];
  strandIdentityByKey: Map<string, StrandIdentity>;
  firstSightQuestionIds: Set<string>;
  clusterStates: Array<{
    clusterId: string;
    clusterName: string;
    mastery: number;
    cardCount: number;
    cardsReviewed: number;
    avgRetrieval: number;
    needsAttention: boolean;
    coverage: number;
    priority: number;
  }>;
}> {
  const {
    rotation,
    size,
    targetCardCount,
    targetQuestionCount,
    requiredFirstSight,
    selectedCardIds,
    selectedQuestionIds,
    selectedCardVariantGroups,
    selectedQuestionVariantGroups,
    selectedClusterIds,
    crossSourceRotations,
    crossSourceMappingMode,
    servingRotationSeed,
    strandMix,
    prepIds,
    prepWeakIds,
    hasPrepBlend,
  } = options;

  const positiveStrands = strandMix.strands
    .filter((strand) => strand.share > 0)
    .map((strand) => strand.id);
  const zeroShareRotations = new Set(
    crossSourceRotations.filter((sourceRotation) => {
      const baseStrand = deckStrandOf(strandMix, {
        rotation: sourceRotation,
        sourceFile: null,
        moduleNodes: [],
      });
      const withStrands = deckStrandOf(strandMix, {
        rotation: sourceRotation,
        sourceFile: null,
        moduleNodes: positiveStrands,
      });
      if (baseStrand !== withStrands) return false;
      const entry = strandMix.strands.find((strand) => strand.id === baseStrand);
      return (entry?.share ?? 0) <= 0;
    }),
  );
  const clinicalCross = crossSourceRotations.filter(
    (r) => !zeroShareRotations.has(r) && !(rotation === MD4_DECK && YEAR4_EXCLUDED_SOURCE_ROTATIONS.has(r)),
  );
  const questionCross = clinicalCross.length > 0 ? clinicalCross : crossSourceRotations;
  const allowNewCards = options.maxNewCards !== 0 || requiredFirstSight > 0;
  const newCardBudget = allowNewCards
    ? (options.maxNewCards === 0 ? requiredFirstSight : options.maxNewCards)
    : 0;

  const questionCandidateCount = options.scaffoldsOnly
    ? 0
    : clusterQuestionCandidateCount(
        options.week,
        options.media === undefined ? targetQuestionCount : size,
        requiredFirstSight,
      );

  // Year 4 Mix by embedding relevance once the corpus is scored; every other
  // composed deck, and Year 4 before scoring, keeps the strand-seat path.
  const year4Mode = rotation === MD4_DECK && targetCardCount > 0 && await year4RelevanceAvailable();
  const year4DomainWeights = year4Mode ? await loadYear4DomainWeights() : new Map<number, number>();
  const selectionNow = options.selectionDeterminism ? new Date(options.selectionDeterminism.nowMs) : new Date();

  const [{ dueCards, newCards }, questionLane, year4Cards] = await Promise.all([
    targetCardCount > 0
      ? getCardsForComposedDeckStrands(userId, rotation, positiveStrands, targetCardCount, {
          selectedCardIds,
          ...(options.week !== undefined ? { week: options.week } : {}),
          ...options.cardComplexityScope,
          crossSourceRotations,
          crossSourceMappingMode,
          excludeSourceRotations: zeroShareRotations,
          maxNewCards: newCardBudget,
          ...(year4Mode ? { dueOrderBy: 'nextDueAt' as const } : {}),
          media: options.media,
          imageTrust: options.imageTrust,
          isCopyrightTier: options.isCopyrightTier,
          practiceLocale: options.practiceLocale,
          now: options.selectionDeterminism
            ? new Date(options.selectionDeterminism.nowMs)
            : new Date(),
          ...(options.selectionDeterminism ? { selectionDeterminism: options.selectionDeterminism } : {}),
        })
      : Promise.resolve({ dueCards: [] as ComposedDeckStrandCard[], newCards: [] as ComposedDeckStrandCard[] }),
    questionCandidateCount > 0
      ? (async () => {
          const questionFamiliarity = await loadQuestionFamiliarity(
            prisma as unknown as Parameters<typeof loadQuestionFamiliarity>[0],
            userId,
          );
          const questions = await getQuestionsForRotation(userId, rotation, questionCandidateCount, {
            ...(options.week !== undefined ? { week: options.week } : {}),
            selectedQuestionIds,
            selectedQuestionVariantGroups,
            questionFamiliarity,
            masteredReentryCounter: { masteredServed: 0 },
            crossSourceRotations: questionCross,
            crossSourceMappingMode,
            media: options.media,
            imageTrust: options.imageTrust,
            isCopyrightTier: options.isCopyrightTier,
            year4Mix: options.year4Mix,
            ...(options.selectionDeterminism ? { selectionDeterminism: options.selectionDeterminism } : {}),
          });
          return { questionFamiliarity, questions };
        })()
      : Promise.resolve({
          questionFamiliarity: new Map<string, Awaited<ReturnType<typeof loadQuestionFamiliarity>> extends Map<string, infer V> ? V : never>(),
          questions: [] as Awaited<ReturnType<typeof getQuestionsForRotation>>,
        }),
    year4Mode
      ? getYear4RelevanceCards(userId, targetCardCount, {
          rotations: [MD4_DECK, ...clinicalCross],
          minPercentile: YEAR4_RELEVANCE_MIN_PERCENTILE,
          domainWeights: year4DomainWeights,
          selectedCardIds,
          ...(options.week !== undefined ? { week: options.week } : {}),
          ...options.cardComplexityScope,
          maxNewCards: newCardBudget,
          media: options.media,
          imageTrust: options.imageTrust,
          isCopyrightTier: options.isCopyrightTier,
          practiceLocale: options.practiceLocale,
          now: selectionNow,
        }).catch((error: unknown) => {
          logger.warn('scheduler: Year 4 relevance read failed; using strand seats', {
            error: error instanceof Error ? error.message : String(error),
          });
          return null;
        })
      : Promise.resolve(null),
  ]);

  const bucketedByStrand = new Map<string, ComposedDeckStrandCard[]>();
  const rankCandidates = (cards: readonly ComposedDeckStrandCard[]): ComposedDeckStrandCard[] => {
    if (!hasPrepBlend) return [...cards];
    return [...cards].sort((left, right) => {
      const score = (c: ComposedDeckStrandCard) => {
        if (!c.firstSightAtSelection) return 0;
        const key = `card:${c.id}`;
        if (!prepIds.has(key)) return 3;
        return prepWeakIds.has(key) ? 1 : 2;
      };
      return score(left) - score(right);
    });
  };

  for (const card of [...dueCards, ...rankCandidates(newCards)]) {
    if (card.firstSightAtSelection && !allowNewCards) continue;
    const strand = deckStrandOf(strandMix, card);
    const list = bucketedByStrand.get(strand) ?? [];
    list.push(card);
    bucketedByStrand.set(strand, list);
  }

  const selectedItems: UnifiedSessionItem[] = [];
  const strandIdentityByKey = new Map<string, StrandIdentity>();
  const cardsPerCluster = new Map<string, number>();
  let selectedCardCount = 0;
  let newCardsSelected = 0;
  const cardStrandCounts = new Map<string, number>();
  let cardStrandSeats = strandSeatTargets(strandMix, targetCardCount, `${servingRotationSeed}\0cards`);

  const canPickCandidate = (candidate: ComposedDeckStrandCard, maxPerCluster: number): boolean => {
    if (selectedCardIds.has(candidate.id)) return false;
    if (candidate.variantGroupId && selectedCardVariantGroups.has(candidate.variantGroupId)) return false;
    if (candidate.firstSightAtSelection && newCardsSelected >= newCardBudget) return false;
    if (candidate.clusterId && (cardsPerCluster.get(candidate.clusterId) ?? 0) >= maxPerCluster) return false;
    return true;
  };

  const takeCard = (picked: ComposedDeckStrandCard, strandId: string, year4RelevanceAdmitted = false) => {
    selectedCardIds.add(picked.id);
    if (picked.variantGroupId) selectedCardVariantGroups.add(picked.variantGroupId);
    if (picked.firstSightAtSelection) newCardsSelected += 1;
    if (picked.clusterId) {
      cardsPerCluster.set(picked.clusterId, (cardsPerCluster.get(picked.clusterId) ?? 0) + 1);
      selectedClusterIds.add(picked.clusterId);
    }
    cardStrandCounts.set(strandId, (cardStrandCounts.get(strandId) ?? 0) + 1);
    strandIdentityByKey.set(`card:${picked.id}`, {
      rotation: picked.rotation,
      sourceFile: picked.sourceFile,
      moduleNodes: picked.moduleNodes,
    });
    selectedItems.push({
      type: 'card',
      id: picked.id,
      conceptId: picked.clusterId ?? `strand:${strandId}`,
      conceptName: strandId,
      priority: picked.firstSightAtSelection ? 0.7 : 0.9,
      interventionReason: picked.firstSightAtSelection ? 'reinforcement' : 'weak_recall',
      rotation,
      topics: picked.topics,
      complexity: picked.complexity,
      clusterId: picked.clusterId,
      variantGroupId: picked.variantGroupId,
      variantIndex: picked.variantIndex,
      variantType: picked.variantType,
      firstSightAtSelection: picked.firstSightAtSelection,
      ...(year4RelevanceAdmitted ? { year4RelevanceAdmitted: true } : {}),
    });
    selectedCardCount += 1;
  };

  // Year 4 by relevance: due first, then unseen by relevance under the domain
  // cap and area floors (year4-relevance-selection.ts). Tag-scoped candidates
  // stay in the pool as a prior. Null when not in Year 4 relevance mode or
  // when the relevance read fails, so the strand-seat path below runs.
  let year4Order: Array<{ item: ComposedDeckStrandCard; area: string }> | null = null;
  if (year4Cards) {
    try {
      const dedupe = (cards: readonly ComposedDeckStrandCard[]) => {
        const byId = new Map<string, ComposedDeckStrandCard>();
        for (const card of cards) {
          const existing = byId.get(card.id);
          if (!existing || (!existing.nextDueAt && card.nextDueAt)) {
            byId.set(card.id, card);
          }
        }
        return [...byId.values()];
      };
      // Merge scored and tag-only due cards by due date (most overdue first) so
      // an older overdue tagged review is never starved by a newer scored one.
      const due = dedupe([...year4Cards.dueCards, ...dueCards]).sort((a, b) => {
        const aMs = a.nextDueAt ? a.nextDueAt.getTime() : Number.POSITIVE_INFINITY;
        const bMs = b.nextDueAt ? b.nextDueAt.getTime() : Number.POSITIVE_INFINITY;
        if (aMs === bMs) return 0;
        return aMs - bMs;
      });
      const dueIds = new Set(due.map((c) => c.id));
      const fresh = allowNewCards
        ? dedupe([...year4Cards.newCards, ...newCards]).filter((c) => !dueIds.has(c.id))
        : [];
      const relevance = await loadYear4Relevance('card', [...due, ...fresh].map((c) => c.id));
      year4Order = orderYear4Candidates([...due, ...fresh].map((card) => ({
        item: card,
        key: `card:${card.id}`,
        due: !card.firstSightAtSelection,
        relevance: relevance.get(card.id) ?? null,
        tagged: year4Tagged(card.rotation, card.moduleNodes),
        native: card.rotation === MD4_DECK,
        area: deckStrandOf(strandMix, card),
        groupKey: card.variantGroupId ? `vg:${card.variantGroupId}` : null,
      })), {
        limit: targetCardCount * 3,
        areaShares: new Map(strandMix.strands.filter((s) => s.share > 0).map((s) => [s.id, s.share])),
        domainWeights: year4DomainWeights,
        maxDueShare: YEAR4_MAX_DUE_SHARE,
      });
    } catch (error) {
      logger.warn('scheduler: Year 4 relevance ordering failed; using strand seats', {
        error: error instanceof Error ? error.message : String(error),
      });
      year4Order = null;
    }
  }

  if (year4Order) {
    for (let pass = 0; selectedCardCount < targetCardCount; pass++) {
      const maxPerCluster = 2 + pass;
      let addedThisPass = 0;
      for (const candidate of year4Order) {
        if (selectedCardCount >= targetCardCount) break;
        if (!canPickCandidate(candidate.item, maxPerCluster)) continue;
        takeCard(candidate.item, candidate.area, true);
        addedThisPass += 1;
      }
      if (addedThisPass === 0 && !year4Order.some((c) => canPickCandidate(c.item, Number.POSITIVE_INFINITY))) break;
    }
  }

  for (let pass = 0; !year4Order && selectedCardCount < targetCardCount; pass++) {
    const maxPerCluster = 2 + pass;
    let addedThisPass = 0;

    for (const strand of strandMix.strands) {
      if (selectedCardCount >= targetCardCount) break;
      const pool = bucketedByStrand.get(strand.id);
      if (!pool || pool.length === 0) continue;
      const seatLimit = cardStrandSeats.get(strand.id) ?? 0;

      while (
        selectedCardCount < targetCardCount
        && (cardStrandCounts.get(strand.id) ?? 0) < seatLimit
      ) {
        const picked = pool.find((candidate) => canPickCandidate(candidate, maxPerCluster));
        if (!picked) break;
        takeCard(picked, strand.id);
        addedThisPass += 1;
      }
    }

    if (addedThisPass === 0) {
      const remainingStrands = strandMix.strands.filter((strand) =>
        (bucketedByStrand.get(strand.id) ?? []).some((candidate) => canPickCandidate(candidate, maxPerCluster + 1)),
      );
      if (remainingStrands.length === 0) break;
      const remainingSeats = targetCardCount - selectedCardCount;
      const totalShare = remainingStrands.reduce((sum, strand) => sum + strand.share, 0);
      const redistributed = strandSeatTargets(
        {
          strands: remainingStrands.map((strand) => ({
            ...strand,
            share: totalShare > 0 ? strand.share / totalShare : 1 / remainingStrands.length,
          })),
        },
        remainingSeats,
        `${servingRotationSeed}\0redistribute\0${pass}`,
      );
      cardStrandSeats = new Map(strandMix.strands.map((strand) => [
        strand.id,
        (cardStrandCounts.get(strand.id) ?? 0) + (redistributed.get(strand.id) ?? 0),
      ]));
    }
  }

  const firstSightQuestionIds = new Set<string>();
  for (const q of questionLane.questions) {
    if (!questionLane.questionFamiliarity.has(q.id)) firstSightQuestionIds.add(q.id);
    strandIdentityByKey.set(`question:${q.id}`, {
      rotation: q.rotation,
      sourceFile: q.sourceFile,
      moduleNodes: q.moduleNodes,
    });
    selectedItems.push({
      type: 'question',
      id: q.id,
      conceptId: `question:${q.id}`,
      conceptName: 'Rotation probe',
      priority: 0.5,
      interventionReason: 'needs_retest',
      ...conceptThreadPolicyReceipt(),
      rotation: q.rotation,
      topics: q.topics,
      variantGroupId: q.variantGroupId,
      variantType: q.variantType,
      firstSightAtSelection: firstSightQuestionIds.has(q.id),
      ...(q.year4RelevanceAdmitted ? { year4RelevanceAdmitted: true } : {}),
    });
    const suppressKey = questionSuppressionKey(q);
    if (suppressKey) selectedQuestionVariantGroups.add(suppressKey);
  }

  return {
    selectedItems,
    strandIdentityByKey,
    firstSightQuestionIds,
    clusterStates: [],
  };
}

export async function constructClusterSession(
  userId: string,
  options: {
    rotation: string;
    size: number;
    cardRatio: number;
    maxNewCards: number;
    minFirstSightItems: number;
    excludeCardIds: string[];
    excludeQuestionIds: string[];
    selectionDeterminism?: UnifiedSessionSelectionDeterminism;
    practiceLocale?: 'au' | 'us';
    crossSourceRotations?: readonly string[];
    crossSourceMappingMode?: 'adjacent' | 'open';
    isCopyrightTier?: boolean;
    media?: ReviewMedia;
    imageTrust?: AccessTier;
    /** A week-scoped session (`?week=N`): visit and read only that week's cards. */
    week?: number;
    sessionPrepBlend?: SessionPrepBlendPlan;
    year4Mix?: Year4MixWeights | null;
    reviewChallenge?: ReviewChallengeLevel;
  }
): Promise<UnifiedSessionResult> {
  const {
    rotation,
    size,
    cardRatio,
    maxNewCards,
    minFirstSightItems,
    excludeCardIds,
    excludeQuestionIds,
    selectionDeterminism,
  } = options;

  const learningPolicy = reviewLearningPolicy(options.reviewChallenge);
  // Hardest (+2) admits only hard questions tied to a demonstrated concept gap.
  // A concept-less cluster-fallback rotation has no ConceptState gap evidence,
  // so returning arbitrary questions would fail the delivery difficulty boundary
  // with HTTP 503 instead of emitting a clean empty/exhausted 200 response.
  if (learningPolicy.questionsOnly) {
    logger.info('scheduler: cluster fallback has no concept gap evidence for Hardest (+2), returning empty', {
      rotation,
    });
    return {
      items: [],
      noveltyQuota: {
        required: Math.min(size, Math.max(0, Math.floor(minFirstSightItems))),
        selected: 0,
      },
      stats: {
        totalConcepts: 0,
        weakConcepts: 0,
        selectedConcepts: 0,
        cardCount: 0,
        questionCount: 0,
        averagePriority: 0,
      },
    };
  }
  const cardComplexityScope = learningPolicy.scaffoldsOnly
    ? { exactComplexity: 1 }
    : { minComplexity: CLUSTER_FALLBACK_MIN_COMPLEXITY };

  const crossSourceRotations = options.crossSourceRotations ?? [];
  const crossSourceMappingMode = options.crossSourceMappingMode ?? 'adjacent';
  const servingRotationSeed = selectionDeterminism
    ? `serving:${selectionDeterminism.seed}`
    : `serving:${userId}:${new Date().toISOString().slice(0, 13)}`;
  const targetCardCount = Math.ceil(size * cardRatio);
  const targetQuestionCount = size - targetCardCount;
  const requiredFirstSight = Math.min(
    size,
    Math.max(0, Math.floor(minFirstSightItems)),
  );
  const selectedItems: UnifiedSessionItem[] = [];
  const selectedCardIds = new Set<string>(excludeCardIds);
  const selectedQuestionIds = new Set<string>(excludeQuestionIds);
  const selectedCardVariantGroups = new Set<string>();
  const selectedQuestionVariantGroups = new Set<string>();
  const selectedClusterIds = new Set<string>();
  const strandMix = deckStrandMixFor(rotation, { year4Mix: options.year4Mix });
  const prepIds = new Set(options.sessionPrepBlend?.itemIds ?? []);
  const prepWeakIds = new Set(options.sessionPrepBlend?.weakItemIds ?? []);

  let clusterCountForStats = 0;
  let clusterStates: Array<{
    clusterId: string;
    clusterName: string;
    mastery: number;
    cardCount: number;
    cardsReviewed: number;
    avgRetrieval: number;
    needsAttention: boolean;
    coverage: number;
    priority: number;
  }> = [];
  let strandIdentityByKey = new Map<string, StrandIdentity>();
  const firstSightQuestionIds = new Set<string>();

  const isMultiTargetComposedDeck = strandMix !== null && targetModuleNodesForRotation(rotation).length > 1;
  let usedMultiTargetComposed = false;
  if (isMultiTargetComposedDeck && strandMix) {
    const composed = await constructMultiTargetComposedCandidates(userId, {
      rotation,
      size,
      targetCardCount,
      targetQuestionCount,
      requiredFirstSight,
      maxNewCards,
      selectedCardIds,
      selectedQuestionIds,
      selectedCardVariantGroups,
      selectedQuestionVariantGroups,
      selectedClusterIds,
      crossSourceRotations,
      crossSourceMappingMode,
      servingRotationSeed,
      strandMix,
      year4Mix: options.year4Mix,
      week: options.week,
      media: options.media,
      imageTrust: options.imageTrust,
      isCopyrightTier: options.isCopyrightTier === true,
      practiceLocale: options.practiceLocale ?? 'au',
      selectionDeterminism,
      prepIds,
      prepWeakIds,
      hasPrepBlend: Boolean(options.sessionPrepBlend),
      cardComplexityScope,
      scaffoldsOnly: learningPolicy.scaffoldsOnly,
    });
    if (composed.selectedItems.length > 0 || options.media !== undefined) {
      usedMultiTargetComposed = true;
      selectedItems.push(...composed.selectedItems);
      strandIdentityByKey = composed.strandIdentityByKey;
      for (const qid of composed.firstSightQuestionIds) firstSightQuestionIds.add(qid);
      clusterStates = composed.clusterStates;
      clusterCountForStats = selectedClusterIds.size;
    } else if (maxNewCards === 0 && requiredFirstSight === 0) {
      logger.warn('scheduler: cluster fallback produced empty session', { rotation });
      return {
        items: [],
        noveltyQuota: {
          required: Math.min(size, Math.max(0, Math.floor(minFirstSightItems))),
          selected: 0,
        },
        stats: {
          totalConcepts: 0,
          weakConcepts: 0,
          selectedConcepts: 0,
          cardCount: 0,
          questionCount: 0,
          averagePriority: 0,
        },
      };
    } else {
      // Degrade rather than returning an empty session: if the composed strand
      // fast path produced nothing while rotation-owned or strand-module cards
      // are servable via clusters, fall through to the standard cluster scan.
      logger.warn('scheduler: composed multi-target mix produced empty session, falling back to cluster scan', { rotation });
    }
  }
  if (!usedMultiTargetComposed) {
  // A view rotation (`neurosurg`) owns no cards and therefore no clusters of
  // its own — they are stamped with the host corpus. Ask for the companions too
  // or the fallback returns empty however much content the view can reach.
  const clusterScope = {
    ...(crossSourceRotations.length > 0
      ? { additionalRotations: crossSourceRotations }
      : {}),
  };
  const allClusters = selectionDeterminism
    ? await getClusterMastery(userId, rotation, {
        ...clusterScope,
        now: new Date(selectionDeterminism.nowMs),
      })
    : await getClusterMastery(userId, rotation, clusterScope);

  // Widening the search also widens the miss rate: the GSSE corpus bootstraps
  // into 132 clusters and only a fraction hold a neurosurgical plate. Resolve
  // which clusters actually carry an eligible card in ONE grouped query rather
  // than discovering it with a per-cluster query per pass on a request path.
  const clusters = crossSourceRotations.length > 0 || options.media !== undefined || options.week !== undefined || learningPolicy.scaffoldsOnly
    ? await restrictToClustersWithEligibleCards(allClusters, {
        week: options.week,
        rotation,
        crossSourceRotations,
        crossSourceMappingMode,
        ...cardComplexityScope,
        media: options.media, imageTrust: options.imageTrust,
        isCopyrightTier: options.isCopyrightTier === true,
      })
    : allClusters;
  // A media request can have eligible questions while no eligible card
  // cluster survives the card prefilter. Keep going so the question lane can
  // fill the session; ordinary mixed fallback retains its fail-closed empty
  // result when there are no card clusters.
  if (clusters.length === 0 && options.media === undefined) {
    // Cluster fallback found no clusters either → empty session. Logged so this
    // root cause is distinguishable from "user genuinely finished the rotation".
    logger.warn('scheduler: cluster fallback produced empty session', { rotation });
    return {
      items: [],
      noveltyQuota: {
        required: Math.min(size, Math.max(0, Math.floor(minFirstSightItems))),
        selected: 0,
      },
      stats: {
        totalConcepts: 0,
        weakConcepts: 0,
        selectedConcepts: 0,
        cardCount: 0,
        questionCount: 0,
        averagePriority: 0,
      },
    };
  }

  clusterCountForStats = clusters.length;
  clusterStates = clusters.map((cluster) => {
    const coverage = cluster.cardCount > 0 ? cluster.cardsReviewed / cluster.cardCount : 1;
    const mastery = cluster.mastery ?? 0;
    const priority = (1 - coverage) * 0.6 + (1 - mastery) * 0.4 + (cluster.needsAttention ? 0.1 : 0);
    return {
      ...cluster,
      coverage,
      priority,
    };
  });

  clusterStates.sort((a, b) => b.priority - a.priority);

  const cardsPerCluster = new Map<string, number>();

  let selectedCardCount = 0;

  // A deck that serves two exams (deck-strand-mix.ts) holds seats for each
  // strand while both have supply. A due review is never held back for the
  // mix; only first-sight cards wait for their strand's seats. When a whole
  // pass adds nothing, redistribute the remaining seats proportionally among
  // strands that still have eligible cards.
  let cardStrandSeats = strandMix ? strandSeatTargets(strandMix, targetCardCount) : null;
  const cardStrandCounts = new Map<string, number>();
  const cardStrandOpen = (candidate: {
    rotation: string;
    sourceFile: string | null;
    moduleNodes?: readonly string[] | null;
    firstSightAtSelection: boolean;
  }) => {
    if (!strandMix || !cardStrandSeats) return true;
    if (!candidate.firstSightAtSelection) return true;
    const strand = deckStrandOf(strandMix, candidate);
    return (cardStrandCounts.get(strand) ?? 0) < (cardStrandSeats.get(strand) ?? 0);
  };

  // Cluster question-bank ids are not the brief's Question ids. Reserve the
  // joint modality budget in eligible cards, rounding once like the instant lane.
  const prepSeats = prepModalityBudgets(options.sessionPrepBlend?.share ?? 0,
    targetCardCount, targetQuestionCount, [...prepIds].filter(id => id.startsWith('card:')).length, 0).cards;
  const prepByCluster = new Map<string, string[]>();
  for (const [id, cluster] of Object.entries(options.sessionPrepBlend?.cardClusters ?? {})) {
    if (prepIds.has(`card:${id}`)) prepByCluster.set(cluster, [...(prepByCluster.get(cluster) ?? []), id]);
  }

  const exhaustedClusterIds = new Set<string>();
  const clusterFullStrandOnly = new Map<string, Set<string>>();

  for (let pass = 0; selectedCardCount < targetCardCount; pass++) {
    const maxPerCluster = 2 + pass;
    let addedThisPass = 0;
    const availableCardStrands = new Set<string>();

    const remainingClusters = [...clusterStates];
    while (remainingClusters.length) {
      const prepPicked = selectedItems.filter(item => item.type === 'card' && prepIds.has(`card:${item.id}`)).length;
      const wantsPrep = Math.floor((selectedCardCount + 1) * prepSeats / Math.max(1, targetCardCount)) > prepPicked;
      const cluster = takeNextPrepCluster(remainingClusters, wantsPrep, prepByCluster, selectedCardIds)!;
      if (selectedCardCount >= targetCardCount) break;
      if (exhaustedClusterIds.has(cluster.clusterId)) continue;
      const knownStrands = clusterFullStrandOnly.get(cluster.clusterId);
      if (knownStrands && strandMix && cardStrandSeats) {
        const anyStrandOpen = [...knownStrands].some(
          (strand) => (cardStrandCounts.get(strand) ?? 0) < (cardStrandSeats!.get(strand) ?? 0),
        );
        if (!anyStrandOpen) {
          for (const strand of knownStrands) availableCardStrands.add(strand);
          continue;
        }
      }
      const already = cardsPerCluster.get(cluster.clusterId) ?? 0;
      if (already >= maxPerCluster) continue;

      const candidateOptions: Parameters<typeof getCardsForCluster>[4] = {
        selectedCardIds,
        ...(options.week !== undefined ? { week: options.week } : {}),
        ...cardComplexityScope,
        crossSourceRotations,
        crossSourceMappingMode,
        media: options.media, imageTrust: options.imageTrust,
        isCopyrightTier: options.isCopyrightTier === true,
        practiceLocale: options.practiceLocale ?? 'au',
        now: selectionDeterminism
          ? new Date(selectionDeterminism.nowMs)
          : new Date(),
        ...(selectionDeterminism ? { selectionDeterminism } : {}),
      };
      const candidates = await getCardsForCluster(userId, rotation, cluster.clusterId, 12, candidateOptions);
      // Read a bounded targeted pool as well: the ordinary first 12 rows must
      // not hide an eligible prep card. The exact same query gates still apply.
      const prepCardIds = prepByCluster.get(cluster.clusterId);
      if (wantsPrep && prepCardIds?.length) {
        const targeted = await getCardsForCluster(userId, rotation, cluster.clusterId, 12, {
          ...candidateOptions, onlyCardIds: prepCardIds, preferWeak: (options.sessionPrepBlend?.share ?? 0) >= 0.25 && prepPicked % 2 === 0,
        });
        const present = new Set(candidates.map(card => card.id));
        candidates.push(...targeted.filter(card => !present.has(card.id)));
      }
      if (candidates.length === 0) {
        exhaustedClusterIds.add(cluster.clusterId);
        continue;
      }

      const orderedCandidates = !options.sessionPrepBlend ? candidates : [...candidates].sort((left, right) => {
        const rank = (candidate: typeof left) => {
          // Due work stays ahead of discretionary first sights.
          if (!candidate.firstSightAtSelection) return 0;
          const key = `card:${candidate.id}`;
          if (prepIds.has(key) !== wantsPrep) return 3;
          return wantsPrep && prepWeakIds.has(key) ? 1 : 2;
        };
        return rank(left) - rank(right);
      });
      if (strandMix) {
        const clusterStrands = new Set<string>();
        let hasDueCandidate = false;
        for (const candidate of orderedCandidates) {
          if (!candidate.variantGroupId || !selectedCardVariantGroups.has(candidate.variantGroupId)) {
            const strand = deckStrandOf(strandMix, candidate);
            availableCardStrands.add(strand);
            clusterStrands.add(strand);
            if (!candidate.firstSightAtSelection) hasDueCandidate = true;
          }
        }
        // Only memoise strand-fullness when we read the entire cluster (<12)
        // and no due card exists (due cards bypass strand caps).
        if (candidates.length < 12 && !hasDueCandidate && clusterStrands.size > 0) {
          clusterFullStrandOnly.set(cluster.clusterId, clusterStrands);
        }
      }
      const picked = orderedCandidates.find(
        (candidate) => (!candidate.variantGroupId
          || !selectedCardVariantGroups.has(candidate.variantGroupId))
          && cardStrandOpen(candidate),
      );
      if (!picked) continue;
      if (strandMix) {
        const strand = deckStrandOf(strandMix, picked);
        cardStrandCounts.set(strand, (cardStrandCounts.get(strand) ?? 0) + 1);
        strandIdentityByKey.set(`card:${picked.id}`, {
          rotation: picked.rotation,
          sourceFile: picked.sourceFile,
          moduleNodes: picked.moduleNodes,
        });
      }
      selectedItems.push({
        type: 'card',
        id: picked.id,
        conceptId: cluster.clusterId,
        conceptName: cluster.clusterName,
        priority: cluster.priority,
        interventionReason: cluster.mastery < 0.6 ? 'weak_recall' : 'reinforcement',
        rotation,
        topics: picked.topics,
        complexity: picked.complexity,
        clusterId: picked.clusterId,
        variantGroupId: picked.variantGroupId,
        variantIndex: picked.variantIndex,
        variantType: picked.variantType,
        firstSightAtSelection: picked.firstSightAtSelection,
      });

      selectedCardIds.add(picked.id);
      if (picked.variantGroupId) selectedCardVariantGroups.add(picked.variantGroupId);
      selectedCardCount += 1;
      cardsPerCluster.set(cluster.clusterId, already + 1);
      selectedClusterIds.add(cluster.clusterId);
      addedThisPass += 1;
    }

    if (addedThisPass === 0) {
      if (strandMix && availableCardStrands.size > 0) {
        // Redistribute unavailable strands' seats by the remaining supply's
        // shares, rather than releasing every seat to the shuffled first card.
        const strands = strandMix.strands.filter((strand) => availableCardStrands.has(strand.id));
        const totalShare = strands.reduce((sum, strand) => sum + strand.share, 0);
        const remainingSeats = strandSeatTargets({
          strands: strands.map((strand) => ({ ...strand, share: strand.share / totalShare })),
        }, targetCardCount - selectedCardCount);
        cardStrandSeats = new Map(strandMix.strands.map((strand) => [
          strand.id,
          (cardStrandCounts.get(strand.id) ?? 0) + (remainingSeats.get(strand.id) ?? 0),
        ]));
        continue;
      }
      break;
    }
  }

  // Bank questions have no week column. A week-scoped deck must never spend
  // first-sight seats on unscoped bank questions that hydration will discard.
  // Foundations (-2) is strictly card-only (complexity 1).
  const questionCandidateCount = learningPolicy.scaffoldsOnly
    ? 0
    : clusterQuestionCandidateCount(
        options.week,
        options.media === undefined ? targetQuestionCount : size,
        requiredFirstSight,
      );
  if (questionCandidateCount > 0) {
    // This fallback path returns before bulkFetchCandidates, so it has no familiarity
    // map — load one. Without it selectVariantAwareQuestions would draw mastered and
    // fresh questions with equal probability (it is only never-answered-first WITHIN a
    // variant group; see the note in getQuestionsForRotation).
    const questionFamiliarity = await loadQuestionFamiliarity(
      prisma as unknown as Parameters<typeof loadQuestionFamiliarity>[0],
      userId,
    );
    const questions = await getQuestionsForRotation(userId, rotation, questionCandidateCount, {
      // Novelty may exceed the modality quota, never the hydration scope.
      ...(options.week !== undefined ? { week: options.week } : {}),
      selectedQuestionIds,
      selectedQuestionVariantGroups,
      questionFamiliarity,
      masteredReentryCounter: { masteredServed: 0 },
      crossSourceRotations,
      crossSourceMappingMode,
      media: options.media, imageTrust: options.imageTrust,
      isCopyrightTier: options.isCopyrightTier === true,
      year4Mix: options.year4Mix,
      ...(selectionDeterminism ? { selectionDeterminism } : {}),
    });

    for (const q of questions) {
      if (!questionFamiliarity.has(q.id)) firstSightQuestionIds.add(q.id);
      strandIdentityByKey.set(`question:${q.id}`, {
        rotation: q.rotation,
        sourceFile: q.sourceFile,
        moduleNodes: q.moduleNodes,
      });
      selectedItems.push({
        type: 'question',
        id: q.id,
        conceptId: `question:${q.id}`,
        conceptName: 'Rotation probe',
        priority: 0.5,
        interventionReason: 'needs_retest',
        ...conceptThreadPolicyReceipt(),
        rotation: q.rotation,
        topics: q.topics,
        variantGroupId: q.variantGroupId,
        variantType: q.variantType,
        firstSightAtSelection: firstSightQuestionIds.has(q.id),
        ...(q.year4RelevanceAdmitted ? { year4RelevanceAdmitted: true } : {}),
      });
      const suppressKey = questionSuppressionKey(q);
      if (suppressKey) selectedQuestionVariantGroups.add(suppressKey);
    }
  }
  }
  const clusterQuotaCandidates = [...selectedItems];

  // Cluster fallback has no shared bulk candidate snapshot, so gather enough
  // questions to let novelty cross the configured card/question ratio. Reserve
  // first-sight membership first, then preserve the fallback's original order
  // for the remaining seats.
  if (requiredFirstSight > 0 && selectedItems.length > size) {
    const firstSight = selectedItems
      .filter((item) => item.firstSightAtSelection)
      .slice(0, requiredFirstSight);
    const reserved = new Set(firstSight.map((item) => `${item.type}:${item.id}`));
    const prioritized = [
      ...firstSight,
      ...selectedItems.filter((item) => !reserved.has(`${item.type}:${item.id}`)),
    ].slice(0, size);
    selectedItems.splice(0, selectedItems.length, ...prioritized);
  }

  const clusterCardIds = selectedItems.filter((i) => i.type === 'card').map((i) => i.id);
  const clusterQuestionIds = selectedItems.filter((i) => i.type === 'question').map((i) => i.id);
  const clusterEmbeddings = await batchLoadItemEmbeddings(clusterCardIds, clusterQuestionIds);
  const clusterOrdered = orderByManifoldWalk(selectedItems, clusterEmbeddings);

  // Cluster-only rotations do not go through bulkFetchCandidates, so build the
  // smallest possible pool for the shared preemptive-scaffold pass here. Keep
  // C1 cards out of the anchor selection above, then pair only unseen C1 cards
  // from the exact clusters represented in this session. The caller's recent
  // and explicit exclusions are already present in selectedCardIds.
  // Same rotation seed contract as constructUnifiedSessionImpl: without it the
  // lowest-index eligible C1 becomes its cluster's permanent scaffold.
  const unseenClusterScaffolds = maxNewCards === 0 || learningPolicy.scaffoldsOnly
    ? []
    : await getUnseenScaffoldsForClusters(
        userId,
        rotation,
        [...selectedClusterIds],
        selectedCardIds,
        { media: options.media, imageTrust: options.imageTrust, isCopyrightTier: options.isCopyrightTier === true, week: options.week },
      );
  const scaffoldPaired = injectPreemptiveScaffoldsFromPool(
    clusterOrdered,
    {
      rotation,
      candidateCards: unseenClusterScaffolds,
    },
    {
      matchBy: 'cluster',
      rotationSeed: servingRotationSeed,
      // A review-only/crunch session must not grow by introducing pristine C1
      // cards after its anchor budget has already been assembled.
      maxPairings: maxNewCards === 0 ? 0 : undefined,
    },
  );

  // The shared scaffold candidate shape is intentionally minimal. Restore the
  // cloze-variant identity carried by the full cluster candidate so hydration,
  // sibling suppression, and walk audits see the same metadata as anchors.
  const scaffoldMetaById = new Map(unseenClusterScaffolds.map((card) => [card.id, card]));
  for (const item of scaffoldPaired) {
    if (item.type !== 'card' || item.interventionReason !== 'preemptive_scaffold') continue;
    const meta = scaffoldMetaById.get(item.id);
    if (!meta) continue;
    item.variantGroupId = meta.variantGroupId;
    item.variantIndex = meta.variantIndex;
    item.variantType = meta.variantType;
  }

  const clusterTeachingCaps = new Map(
    clusterStates.map((cluster) => [
      cluster.clusterId,
      teachingArcFor(classifyTeachingState({
        exposureCount: cluster.cardsReviewed,
        recallOnExamDay: cluster.mastery,
        confidence: cluster.mastery,
      })).targetItems,
    ]),
  );
  const teachingCapped = enforceConceptTeachingCaps(
    scaffoldPaired,
    (conceptId) => clusterTeachingCaps.get(conceptId) ?? 3,
  );
  const quotaReconciled = [...teachingCapped];
  const quotaKeys = new Set(quotaReconciled.map((item) => `${item.type}:${item.id}`));
  const quotaConceptCounts = new Map<string, number>();
  for (const item of quotaReconciled) {
    quotaConceptCounts.set(
      item.conceptId,
      (quotaConceptCounts.get(item.conceptId) ?? 0) + 1,
    );
  }
  let reconciledFirstSight = quotaReconciled
    .filter((item) => item.firstSightAtSelection).length;
  for (const candidate of clusterQuotaCandidates) {
    if (reconciledFirstSight >= requiredFirstSight) break;
    if (!candidate.firstSightAtSelection) continue;
    const key = `${candidate.type}:${candidate.id}`;
    if (quotaKeys.has(key)) continue;
    const conceptCap = clusterTeachingCaps.get(candidate.conceptId) ?? 3;
    if ((quotaConceptCounts.get(candidate.conceptId) ?? 0) >= conceptCap) continue;
    if (quotaReconciled.length >= size) {
      const replaceAt = quotaReconciled.findLastIndex(
        (item) => !item.firstSightAtSelection,
      );
      if (replaceAt < 0) break;
      const [removed] = quotaReconciled.splice(replaceAt, 1);
      quotaKeys.delete(`${removed.type}:${removed.id}`);
      quotaConceptCounts.set(
        removed.conceptId,
        Math.max(0, (quotaConceptCounts.get(removed.conceptId) ?? 1) - 1),
      );
    }
    quotaReconciled.push(candidate);
    quotaKeys.add(key);
    quotaConceptCounts.set(
      candidate.conceptId,
      (quotaConceptCounts.get(candidate.conceptId) ?? 0) + 1,
    );
    reconciledFirstSight += 1;
  }
  // Spread the strands through the batch (a no-op for a deck without a mix).
  // A paired scaffold stays directly behind its anchor.
  const strandOrdered = orderByDeckStrands(quotaReconciled, {
    deck: rotation,
    seed: servingRotationSeed,
    year4Mix: options.year4Mix,
    identify: (item) => strandIdentityByKey.get(`${item.type}:${item.id}`)
      ?? { rotation: item.rotation ?? rotation, sourceFile: scaffoldMetaById.get(item.id)?.sourceFile ?? null },
    keepWithPrevious: (item) => item.interventionReason === 'preemptive_scaffold',
    shareBasis: 'present',
  });
  const finalOrdered = breakModalityRuns(strandOrdered);
  const unseenScaffoldIds = new Set(unseenClusterScaffolds.map((card) => card.id));
  const quotaTaggedItems = finalOrdered.map((item) => ({
    ...item,
    firstSightAtSelection: item.firstSightAtSelection
      ?? unseenScaffoldIds.has(item.id)
      ?? firstSightQuestionIds.has(item.id),
  }));
  const prepOrderedItems = orderSessionPrepCandidates(quotaTaggedItems, options.sessionPrepBlend, {
    size,
    key: (item) => `${item.type}:${item.id}`,
    protected: (item) => item.interventionReason === 'failure_escalation'
      || item.interventionReason === 'needs_retest',
  });

  const avgPriority =
    prepOrderedItems.length > 0
      ? prepOrderedItems.reduce((sum, i) => sum + i.priority, 0) / prepOrderedItems.length
      : 0;
  const finalCardCount = prepOrderedItems.filter((item) => item.type === 'card').length;
  const finalQuestionCount = prepOrderedItems.filter((item) => item.type === 'question').length;
  const selectedFirstSight = prepOrderedItems.filter((item) => item.firstSightAtSelection).length;

  return {
    items: prepOrderedItems as UnifiedSessionItem[],
    noveltyQuota: {
      required: requiredFirstSight,
      selected: selectedFirstSight,
    },
    stats: {
      totalConcepts: clusterCountForStats,
      weakConcepts: usedMultiTargetComposed
        ? selectedClusterIds.size
        : clusterStates.filter((c) => c.priority > 0).length,
      selectedConcepts: selectedClusterIds.size,
      cardCount: finalCardCount,
      questionCount: finalQuestionCount,
      averagePriority: Math.round(avgPriority * 1000) / 1000,
      conceptPairingRate: computeConceptPairingRate(prepOrderedItems),
    },
  };
}

/** Consume each cluster once per pass, making a prep cluster reachable at a prep seat. */
export function takeNextPrepCluster<T extends { clusterId: string }>(
  remaining: T[], wantsPrep: boolean, prepByCluster: ReadonlyMap<string, readonly string[]>, excluded: ReadonlySet<string>,
): T | undefined {
  const prepIndex = wantsPrep ? remaining.findIndex(cluster => prepByCluster.get(cluster.clusterId)?.some(id => !excluded.has(id))) : -1;
  return remaining.splice(prepIndex >= 0 ? prepIndex : 0, 1)[0];
}
