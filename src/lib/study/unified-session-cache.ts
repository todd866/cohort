import { orderSessionPrepCandidates } from './session-prep-allocation';
import { batchExposureMayBeReoffered, presentationPrepCardIsEligible, presentationPrepCardReviewCutoff } from './presentation-prep-reoffer';
import { isAutomaticPresentationPrep, preparePresentationPrepCache } from './presentation-prep-cache';
import { simulationCacheMatches } from './simulation-focus';
import { itemMatchesReviewLearning } from './review-learning-item';
import { applyReviewChallengeWave } from './review-challenge';
import { NextResponse, after } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  CLIENT_REVIEW_BATCH_SIZE,
  type UnifiedItem,
  type SessionContext,
} from './unified-session-types';
import { queueNoveltyBudget } from './novelty-budget';
import { isComposedDeck } from '@/lib/personal-decks';
import { logSessionDiagnostic } from './unified-session-diagnostics';
import {
  buildCacheResponsePayload,
  filterClientExcludedCachedItems,
  filterDuplicateCardVariantGroups,
  getCacheFreshness,
  getCachePathLabel,
} from './unified-session-cache-helpers';
import {
  deleteSessionCache,
  readSessionCache,
} from './unified-session-cache-store';
import { runSessionCacheRefresh } from './unified-session-cache-refresh';
import { enrichItemsWithWalkMetadata } from '@/lib/audit/walk-metadata';
import { questionImageIsPrompt, resolveImage } from '@/lib/figures/resolve';
import { resolveImageAlternatives } from '@/lib/figures/resolve-alternatives';
import {
  applyCacheDelivery,
  loadSessionDeliveries,
  loadDeliveryParents,
} from './serve-decision-write';
import { getQuestionOptions, type DisplayOption } from '@/lib/question-bank';
import type { OptionCombination } from '@/lib/question-bank/types';
import {
  filterCardsAtDueEgress,
  logExposures,
} from './unified-session-helpers';
import { shadowCardMetaFromSources, shadowDeliveredCards } from './repetition-slot-shadow';
import { loadDeliveryConceptStates, stampDeliveryPredictions } from './delivery-prediction';
import { learnerItemKey, learnerItemPredictionFor } from './learner-item-prediction-load';
import { meetsRequiredTier } from '@/lib/content-access';
import {
  MASTERY_CORRECT_THRESHOLD,
  resolveRetirementPolicy,
  heldHarderSiblingIds,
  retiredQuestionIds as computeRetiredQuestionIds,
} from '@/lib/knowledge/question-retirement';
import { loadHarderSiblingMap } from '@/lib/knowledge/harder-sibling-map.server';
import { filterDeliverableReinforcementCardRows } from '@/lib/usmle/reinforcement-card-delivery';
import {
  ownerPrivateOrSharedCardScope,
} from '@/lib/cards/read-repository.server';
import { breakModalityRuns } from '@/lib/knowledge/modality-guard';
import { orderByDeckStrands, sessionItemStrandIdentity } from './deck-strand-mix';
import { isUsableQuestion } from '@/lib/question-validation';
import { loadCurrentSessionContent, sessionSourceKey as sourceKey, withCurrentSessionBody, type CurrentSessionSource } from './current-session-content';
import { resolveClipsForSession } from '@/lib/video/clip-access';
import { itemExcludedByMediaPreferences } from './review-media-preferences';
import { EXAM_ONLY_ROTATIONS, isNativeExamScaffold } from './exam-only-modules';
import { getReviewLearningGap } from './review-learning-gap.server';

type CachedQuestionSource = {
  id: string;
  options: unknown;
  combinations?: unknown;
  correctVariants?: unknown;
};

/**
 * A queue row can outlive a video rights change. Filter those videos before
 * cache-delivery ServeDecision/exposure writes, then remove the stale row so
 * the next request recomputes it. Final API egress performs the same rights
 * check again before signing, which closes the race after this lookup.
 */
async function filterRightsStaleCachedVideos(
  ctx: SessionContext,
  items: UnifiedItem[],
): Promise<UnifiedItem[]> {
  const cachedVideos = items.filter((item) => item.type === 'video');
  if (cachedVideos.length === 0) return items;

  const videoIds = [...new Set(cachedVideos.flatMap((item) =>
    typeof item.id === 'string' && item.id.trim().length > 0 ? [item.id] : [],
  ))];
  let deliverableIds = new Set<string>();
  if (videoIds.length > 0) {
    try {
      const deliverable = await prisma.video.findMany({
        where: {
          id: { in: videoIds },
          published: true,
          rightsStatus: 'cleared',
        },
        select: { id: true, requiredTier: true },
      });
      deliverableIds = new Set(
        deliverable
          .filter((video) => meetsRequiredTier(ctx.commitmentLevel, video.requiredTier))
          .map((video) => video.id),
      );
    } catch (error) {
      logger.error('Cached video rights lookup failed; dropping cached videos', {
        userId: ctx.userId,
        rotation: ctx.rotation,
        cachedVideoCount: cachedVideos.length,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const filtered = items.filter((item) =>
    item.type !== 'video'
      || (typeof item.id === 'string' && deliverableIds.has(item.id)),
  );
  const droppedVideoCount = items.length - filtered.length;
  if (droppedVideoCount === 0) return items;

  logger.warn('Dropped rights-stale videos before cached-session delivery', {
    userId: ctx.userId,
    rotation: ctx.rotation,
    cachedVideoCount: cachedVideos.length,
    droppedVideoCount,
  });
  try {
    await deleteSessionCache(ctx.userId, ctx.rotation);
  } catch (error) {
    logger.error('Failed to invalidate rights-stale video cache', {
      userId: ctx.userId,
      rotation: ctx.rotation,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return filtered;
}

/**
 * A cached Card payload already contains its answer. Re-resolve reinforcement
 * lineage from the current database before any delivery bookkeeping so stale
 * primary or relationless fact siblings cannot survive a parent cross-list.
 */
async function filterRawPublicUsmleCachedReinforcementCards(
  ctx: SessionContext,
  items: UnifiedItem[],
): Promise<UnifiedItem[]> {
  const candidateCards = items.filter((item) => item.type === 'card');
  if (candidateCards.length === 0) return items;

  const deliverableCards = await filterDeliverableReinforcementCardRows(candidateCards, {
    cardReadScope: ownerPrivateOrSharedCardScope(ctx.userId),
    logContext: { path: 'cache', userId: ctx.userId, rotation: ctx.rotation },
  });
  const deliverableIds = new Set(deliverableCards.map((card) => card.id));
  const filtered = items.filter(
    (item) => item.type !== 'card' || deliverableIds.has(item.id),
  );
  if (filtered.length === items.length) return items;

  try {
    await deleteSessionCache(ctx.userId, ctx.rotation);
  } catch (error) {
    logger.error('Failed to invalidate reinforcement-ineligible cache', {
      userId: ctx.userId,
      rotation: ctx.rotation,
      error: error instanceof Error ? error.message : String(error),
    });
  }
  return filtered;
}

function withHarderAnchorIds(
  questionIds: readonly string[],
  harderToAnchor: ReadonlyMap<string, string>,
): string[] {
  const ids = new Set(questionIds);
  for (const questionId of questionIds) {
    const anchorId = harderToAnchor.get(questionId);
    if (anchorId) ids.add(anchorId);
  }
  return [...ids];
}

async function filterRecentlySeenCachedItems(
  ctx: SessionContext,
  items: UnifiedItem[],
): Promise<UnifiedItem[]> {
  const cardIds = items.filter((item) => item.type === 'card').map((item) => item.id);
  const questionIds = items.filter((item) => item.type === 'question').map((item) => item.id);
  if (cardIds.length === 0 && questionIds.length === 0) return items;

  const now = Date.now();
  const cardCutoff = new Date(now - 24 * 60 * 60 * 1000);
  const questionCutoff = new Date(now - 48 * 60 * 60 * 1000);
  const sourceIds = [...cardIds, ...questionIds];
  const prep = isAutomaticPresentationPrep(ctx, new Date(now)) ? ctx.presentationPrepReoffer : null;
  const prepCardIds = cardIds.filter(id => prep?.cardIds?.includes(id));
  const prepIds = prep ? [...prep.questionIds, ...(prep.cardIds ?? [])] : [];

  // The anchor has usually retired out of this queue, so the one mastery
  // groupBy has to name it. The map is content and is already in memory after
  // the first read; events and recent responses still start immediately.
  const harderSiblingMapPromise = loadHarderSiblingMap();
  const [recentEvents, recentResponses, masteredQuestions, harderSiblingMap, prepIssues, prepProgress] = await Promise.all([
    prisma.learningEvent.findMany({
      where: {
        userId: ctx.userId,
        sourceId: { in: sourceIds },
        sourceType: { in: ['card', 'question'] },
        eventType: { in: ['card_reviewed', 'mcq_attempted', 'content_exposed'] },
        OR: [
          { timestamp: { gte: questionCutoff } },
          ...(ctx.presentationPrepReoffer ? [{ sourceId: { in: ctx.presentationPrepReoffer.questionIds }, eventType: 'mcq_attempted' }] : []),
        ],
      },
      select: { sourceId: true, sourceType: true, timestamp: true, eventType: true, metadata: true },
    }),
    questionIds.length > 0
      ? prisma.questionResponse.findMany({
          where: {
            userId: ctx.userId,
            questionId: { in: questionIds },
            OR: [{ createdAt: { gte: questionCutoff } },
              ...(ctx.presentationPrepReoffer ? [{ questionId: { in: ctx.presentationPrepReoffer.questionIds } }] : [])],
          },
          select: { questionId: true },
          distinct: ['questionId'],
        })
      : Promise.resolve([]),
    questionIds.length > 0
      ? harderSiblingMapPromise.then((siblingMap) => prisma.questionResponse.groupBy({
          by: ['questionId'],
          where: {
            userId: ctx.userId,
            questionId: { in: withHarderAnchorIds(questionIds, siblingMap) },
            isCorrect: true,
          },
          _count: { questionId: true },
          _max: { createdAt: true },
          having: {
            questionId: { _count: { gte: MASTERY_CORRECT_THRESHOLD } },
          },
        }))
      : Promise.resolve([]),
    harderSiblingMapPromise,
    prep ? prisma.contentIssue.findMany({ where: { targetId: { in: prepIds }, status: { in: ['open', 'in-progress'] } }, select: { targetId: true } }) : Promise.resolve([]),
    prepCardIds.length ? prisma.cardProgress.findMany({
      where: { userId: ctx.userId, cardId: { in: prepCardIds } },
      select: { cardId: true, nextDueAt: true, lastReview: true, suppressed: true, flagged: true, leechSuppressedUntil: true },
    }) : Promise.resolve([]),
  ]);

  const excludedCardIds = new Set<string>(prepIssues.map(issue => issue.targetId));
  for (const progress of prepProgress) {
    if (prep && !presentationPrepCardIsEligible(progress, prep, new Date(now))) excludedCardIds.add(progress.cardId);
  }
  const excludedQuestionIds = new Set<string>(prepIssues.map(issue => issue.targetId));

  for (const event of recentEvents) {
    const isPrepCard = prep?.cardIds?.includes(event.sourceId);
    const effectiveCardCutoff = isPrepCard ? presentationPrepCardReviewCutoff(prep!, new Date(now)) : cardCutoff;
    if (event.sourceType === 'card' && event.timestamp >= effectiveCardCutoff
      && !batchExposureMayBeReoffered(event, prep, new Date(now))) {
      excludedCardIds.add(event.sourceId);
    }
    if (event.sourceType === 'question' && !batchExposureMayBeReoffered(event, ctx.presentationPrepReoffer, new Date(now))) {
      excludedQuestionIds.add(event.sourceId);
    }
  }
  for (const response of recentResponses) {
    excludedQuestionIds.add(response.questionId);
  }
  // Mastery no longer excludes at delivery. This is a DELIVERY filter over a queue
  // the scheduler already selected — if selection stops retiring but delivery keeps
  // filtering, a deliberately-chosen question silently vanishes from the queue. All
  // four paths must share one policy (question-retirement.ts) or they drift, which
  // they already had.
  for (const questionId of computeRetiredQuestionIds(
    masteredQuestions.map((r) => r.questionId),
    resolveRetirementPolicy()
  )) {
    excludedQuestionIds.add(questionId);
  }
  const anchorCorrectAtMs = new Map<string, number>();
  for (const row of masteredQuestions) {
    const createdAt = row._max?.createdAt;
    if (createdAt instanceof Date && Number.isFinite(createdAt.getTime())) {
      anchorCorrectAtMs.set(row.questionId, createdAt.getTime());
    }
  }
  for (const questionId of heldHarderSiblingIds(harderSiblingMap, null, anchorCorrectAtMs, now)) {
    excludedQuestionIds.add(questionId);
  }

  return items.filter((item) => {
    // A miss on tomorrow's simulation stays in the queue inside the 24-hour
    // repeat window. The final due-egress read below drops it once it is held.
    if (item.type === 'card' && item.interventionReason === 'simulation_preparation'
      && !prepCardIds.includes(item.id)) return true;
    if (item.type === 'card') return !excludedCardIds.has(item.id);
    if (item.type === 'question') return !excludedQuestionIds.has(item.id);
    return true;
  });
}

type CachedSourceFingerprints = Map<string, string>;
function sourceFingerprint(source: CurrentSessionSource): string {
  return JSON.stringify(source);
}

async function invalidateChangedCachedSources(
  ctx: SessionContext,
  reason: string,
  details: Record<string, unknown>,
): Promise<void> {
  logger.warn(reason, { userId: ctx.userId, rotation: ctx.rotation, ...details });
  try {
    await deleteSessionCache(ctx.userId, ctx.rotation);
  } catch (error) {
    logger.error('Failed to invalidate source-stale session cache', {
      userId: ctx.userId,
      rotation: ctx.rotation,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Treat queue JSON as an untrusted hint. Current database rows provide the
 * authorization, routing, ownership and media contract. At final egress the
 * expected fingerprint closes races introduced by option/static hydration.
 */
async function revalidateCachedItemSources(
  ctx: SessionContext,
  items: UnifiedItem[],
  expectedFingerprints?: CachedSourceFingerprints,
  options: { resolveClips?: boolean } = {},
): Promise<{ items: UnifiedItem[]; fingerprints: CachedSourceFingerprints; sources: Map<string, CurrentSessionSource> }> {
  const sources = await loadCurrentSessionContent(ctx, items);
  const fingerprints: CachedSourceFingerprints = new Map();
  let deniedCount = 0;
  let persistentDriftCount = 0;

  // Cache rows can predate a clip being attached to their current Card or
  // Question. Re-read and re-sign clips from the current source rows just as
  // we do for images; retaining the serialized clip would otherwise deliver a
  // valid card with no prompt media (or with an obsolete signed URL). Prompt
  // clips fail closed when the rights/tier/deletion gate cannot resolve them.
  const clipIds = [...sources.values()]
    .map((source) => source.clipId)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);
  let clipMap = new Map<string, import('@/components/review/clip-role').ClipPromptData>();
  if (options.resolveClips !== false && clipIds.length > 0) {
    try {
      clipMap = await resolveClipsForSession(clipIds, {
        isCopyrightTier: ctx.imageTier === 'copyright',
      });
    } catch (error) {
      logger.warn('Cache clip rehydration failed; prompt clips will be withheld', {
        userId: ctx.userId,
        rotation: ctx.rotation,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const patched = items.flatMap((item): UnifiedItem[] => {
    if (item.type !== 'question' && item.type !== 'card') return [item];
    const key = sourceKey(item.type, item.id);
    const source = sources.get(key);
    if (!source || (source.type === 'question' && !isUsableQuestion(source))) {
      deniedCount += 1;
      return [];
    }
    const fingerprint = sourceFingerprint(source);
    if (expectedFingerprints && expectedFingerprints.get(key) !== fingerprint) {
      deniedCount += 1;
      return [];
    }
    fingerprints.set(key, fingerprint);

    const clip = source.clipId ? clipMap.get(source.clipId) ?? null : null;
    if (options.resolveClips !== false && source.clipRole === 'prompt' && !clip) {
      deniedCount += 1;
      return [];
    }

    const currentImageKey = source.imageUrl ?? null;
    const currentCaption = source.imageCaption ?? null;
    const currentRole = source.imageRole ?? null;
    if (!expectedFingerprints && (
      item.rotation !== source.rotation
      || (item.week ?? null) !== (source.week ?? null)
      || (item.imageKey ?? null) !== currentImageKey
      || (item.imageCaption ?? null) !== currentCaption
      || (item.imageRole ?? null) !== currentRole
      || (source.type === 'card'
        && item.sourceComponent != null
        && item.sourceComponent !== source.sourceComponent)
    )) {
      persistentDriftCount += 1;
    }

    return [{
      ...withCurrentSessionBody(item, source),
      rotation: source.rotation,
      week: source.week,
      ...(source.type === 'card' ? { sourceComponent: source.sourceComponent } : {}),
      imageKey: currentImageKey,
      // Signed URLs and client metadata are deliberately ephemeral. Refreshing
      // them is not persistent cache drift and must not invalidate healthy rows.
      imageUrl: null,
      imageCaption: currentCaption,
      imageRole: currentRole,
      imageMeta: undefined,
      // Replace, rather than merge, the cached clip. This clears withdrawn
      // context clips and prevents stale signed URLs from surviving egress.
      clip,
    } as UnifiedItem];
  });

  if (deniedCount > 0 || persistentDriftCount > 0) {
    await invalidateChangedCachedSources(
      ctx,
      'Dropped or repaired source-stale cached study items',
      { deniedCount, persistentDriftCount, finalPass: Boolean(expectedFingerprints) },
    );
  }
  return { items: patched, fingerprints, sources };
}

/**
 * Resolve cached image keys before any delivery decision or exposure is
 * recorded. A diagnostic prompt is part of the question itself, so a viewer
 * who cannot resolve it must never receive (or be counted as receiving) that
 * question.
 */
async function resolveCachedItemImages(
  ctx: SessionContext,
  items: UnifiedItem[],
  sources: Map<string, CurrentSessionSource>,
): Promise<UnifiedItem[]> {

  const trustOverride = ctx.imageTier === 'copyright'
    ? 'copyright-required' as const
    : 'auth-required' as const;
  const resolvedItems = await Promise.all(
    items.map(async (item) => {
      const key = item.imageKey ?? null;
      const source = item.type === 'card' || item.type === 'question'
        ? sources.get(sourceKey(item.type, item.id)) : undefined;

      const required = questionImageIsPrompt(item.imageRole, key);
      let resolved: Awaited<ReturnType<typeof resolveImage>> = null;
      try {
        resolved = await resolveImage(key, null, trustOverride);
      } catch (error) {
        logger.warn('cache: image re-resolution failed', { itemId: item.id, error: String(error) });
      }
      if (required && !resolved) {
        return null;
      }

      return {
        ...item,
        imageUrl: resolved?.imageUrl ?? null,
        imageMeta: resolved?.imageMeta,
        imageKey: resolved?.imageKey ?? null,
        imageAlternatives: source
          ? await resolveImageAlternatives(source, source.imageUrl, null, trustOverride)
          : undefined,
      } as UnifiedItem;
    }),
  );

  return resolvedItems.filter((item): item is UnifiedItem => item !== null);
}

async function refreshCachedQuestionOptions(
  ctx: SessionContext,
  items: UnifiedItem[],
  sources: Map<string, CurrentSessionSource>,
): Promise<UnifiedItem[]> {
  const questionIds = items
    .filter((item) => item.type === 'question')
    .map((item) => item.id);
  if (questionIds.length === 0 || ctx.isGuest) return items;

  const questionMap = new Map<string, CachedQuestionSource>(questionIds.flatMap(id => {
    const source = sources.get(sourceKey('question', id));
    return source?.type === 'question' ? [[id, source] as const] : [];
  }));
  if (questionMap.size === 0) return [];

  const attemptCounts: Record<string, number> = {};
  const lastCorrectDisplayPositions: Record<string, number> = {};
  const [responses, recentPositions] = await Promise.all([
    prisma.questionResponse.groupBy({
      by: ['questionId'],
      where: {
        userId: ctx.userId,
        questionId: { in: questionIds },
      },
      _count: { id: true },
    }),
    prisma.questionResponse.findMany({
      where: {
        userId: ctx.userId,
        questionId: { in: questionIds },
        correctDisplayPosition: { not: null },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        questionId: true,
        correctDisplayPosition: true,
      },
    }),
  ]);

  for (const response of responses) {
    attemptCounts[response.questionId] = response._count.id;
  }
  for (const response of recentPositions) {
    if (lastCorrectDisplayPositions[response.questionId] != null) continue;
    if (response.correctDisplayPosition == null) continue;
    lastCorrectDisplayPositions[response.questionId] = response.correctDisplayPosition;
  }

  return items.map((item) => {
    if (item.type !== 'question') return item;
    const question = questionMap.get(item.id);
    if (!question) return item;
    const displayOptions = getQuestionOptions(
      {
        id: question.id,
        options: (question.options as Array<{ text: string; isCorrect: boolean; explanation?: string }>) ?? [],
        combinations: (question.combinations as OptionCombination[]) ?? null,
        correctVariants: (question.correctVariants as string[]) ?? null,
      },
      attemptCounts[question.id] ?? 0,
      {
        avoidCorrectDisplayPosition: lastCorrectDisplayPositions[question.id] ?? null,
      },
    );
    return {
      ...item,
      options: displayOptions as DisplayOption[],
    };
  });
}

/**
 * A filter the learner chose. The service also sets `hasFilters` when another
 * source is blended in after the core gate, but that is an entitlement mix:
 * the queue is still this rotation's, and serving it is what tryCachedSession's
 * own comment has promised since 9b15ae898. Refusing it sent every blended request to the
 * instant shuffle, the one lane that reserves no first-sight seats.
 */
function isLearnerNarrowed(ctx: SessionContext): boolean {
  return Boolean(
    ctx.weekFilter != null
    || ctx.typeFilter
    || ctx.media
    || ctx.difficultyFilter
    || ctx.topicsFilter
    || ctx.clusterFilter
    || ctx.modulesFilter
    || ctx.mode
    || ctx.feedMode
    || ctx.reviewFilter,
  );
}

function isCrossSourceBlendOnly(ctx: SessionContext): boolean {
  // A composed deck gives its companion decks every seat, and the background
  // queue is built without companions, so its queue would strip the deck to
  // its native cards. It keeps the live build.
  if (isComposedDeck(ctx.rotation)) return false;
  return (ctx.crossSourceRotations?.length ?? 0) > 0 && !isLearnerNarrowed(ctx);
}

/**
 * Whether a served queue owes first sights it was never built to hold.
 *
 * The request does not wait for them: the queue is served either way. A queue
 * with no reservation stamp predates first-sight seats, and one stamped zero
 * was built when none were owed (or progress was unreadable), so each is
 * rebuilt once in the background with this request's progress. A queue built
 * under a positive reservation that still came up short ran out of servable
 * unseen supply; rebuilding it would produce the same queue on every request.
 */
export function cachedQueueOwesNoveltyRebuild(
  ctx: Pick<SessionContext, 'noveltyProgress'>,
  items: readonly UnifiedItem[],
): boolean {
  if (!ctx.noveltyProgress || items.length === 0) return false;
  const required = queueNoveltyBudget({
    queueSize: items.length,
    servedBatchSize: CLIENT_REVIEW_BATCH_SIZE,
    progress: ctx.noveltyProgress,
  }).minFirstSightItems;
  if (required === 0) return false;
  const firstSights = items.filter((item) => item.firstSightAtSelection === true).length;
  if (firstSights >= required) return false;
  const builtUnderReservation = items.some(
    (item) => typeof item.noveltyQuotaRequired === 'number' && item.noveltyQuotaRequired > 0,
  );
  return !builtUnderReservation;
}

/**
 * Try to serve from session cache. Returns null if no usable cache exists
 * (falls through to instant/manifold).
 */
export async function tryCachedSession(ctx: SessionContext): Promise<NextResponse | null> {
  if (
    ctx.media
    || (ctx.hasFilters && !isCrossSourceBlendOnly(ctx) && !isAutomaticPresentationPrep(ctx))
    || ctx.noCache
    || ctx.isGuest
    || !ctx.reviewChallenge
  ) return null;
  // Cross-source requests are NOT refused here. Refusing meant a user with
  // another source blended in could never read their own precomputed queue —
  // so warming it did nothing for them and every cache miss went to the full
  // manifold build, which cannot finish inside the function limit. Serving the
  // queue we have beats serving nothing; the background refresh keeps it
  // blended.


  const tCacheStart = performance.now();
  try {
    const presentationPrep = isAutomaticPresentationPrep(ctx);
    if (presentationPrep && !await preparePresentationPrepCache(ctx)) return null;
    const cacheRow = await readSessionCache(ctx.userId, ctx.rotation, ctx.reviewChallenge, ctx.mediaPreferences);

    if (cacheRow && Array.isArray(cacheRow.items) && cacheRow.items.length > 0) {
      const now = new Date();
      const { isFresh, isTooOld, ageMs } = getCacheFreshness(cacheRow.validUntil, now);

      if (isTooOld) {
        // Cache is ancient — delete it and fall through to fresh computation
        logger.warn('Session cache expired beyond max-age, discarding', {
          userId: ctx.userId, rotation: ctx.rotation, validUntil: cacheRow.validUntil.toISOString(),
          ageMs,
        });
        after(async () => {
          try {
            await deleteSessionCache(ctx.userId, ctx.rotation);
          } catch (err) {
            logger.error('Failed to delete stale cache', { userId: ctx.userId, rotation: ctx.rotation, error: String(err) });
          }
        });
        return null; // Fall through to fresh computation
      }

      const tCacheEnd = performance.now();

      let cachedItems = cacheRow.items as UnifiedItem[];
      if (presentationPrep && cachedItems.some(item => item.rotation !== ctx.rotation || item.week !== ctx.weekFilter
        || !(item.type === 'question' ? ctx.presentationPrepReoffer!.questionIds.includes(item.id)
          : item.type === 'card' && ctx.presentationPrepReoffer!.cardIds?.includes(item.id)))) return null;
      if (!simulationCacheMatches(cachedItems, ctx.simulationFocus)) return null;
      // A prepared queue must carry the current staged allocation. Rebuild in
      // the background; an unavailable personal plan leaves ordinary delivery.
      if (cachedItems.some(item => item.sessionPrepBlendFingerprint !== ctx.sessionPrepBlend?.fingerprint)) {
        after(async () => {
          await runSessionCacheRefresh(ctx, { recordOutcome: true, source: 'cache-stale', leaseTtlMs: ctx.refreshLeaseTtlMs });
        });
        return null;
      }
      const gap = ctx.reviewChallenge?.level === 2 ? await getReviewLearningGap(ctx) : null;
      if (gap && !gap.available) return null;
      cachedItems = cachedItems.filter(item => itemMatchesReviewLearning(item, ctx.reviewChallenge?.level ?? 0, gap?.questionIds));
      // The receipt above already refuses a queue built under another choice;
      // this keeps a request-level `hide=` (a toggle not yet saved) honest too.
      // It is also where review by voice takes effect: the same prepared queue,
      // less what cannot be asked and answered aloud.
      if (ctx.mediaPreferences) {
        cachedItems = cachedItems.filter(item => !itemExcludedByMediaPreferences(item, ctx.mediaPreferences));
      }
      // Queues built before the mixed exam policy may still contain ordinary
      // exam cards. Drop those rows at delivery; questions remain eligible and
      // the refresh path will rebuild a correctly tagged mixed queue.
      if (EXAM_ONLY_ROTATIONS.has(ctx.rotation)) {
        cachedItems = cachedItems.filter((item) => item.type !== 'card'
          || isNativeExamScaffold(ctx.rotation, item.topics));
      }
      cachedItems = await filterRightsStaleCachedVideos(ctx, cachedItems);
      // The first pass repairs text and image identity for option refresh. Clip
      // signing is deferred to final egress, avoiding two signed-URL batches
      // on every cache hit while retaining the final rights/tier/deletion gate.
      const initialSourceValidation = await revalidateCachedItemSources(ctx, cachedItems, undefined, { resolveClips: false });
      cachedItems = initialSourceValidation.items;
      cachedItems = await filterRawPublicUsmleCachedReinforcementCards(ctx, cachedItems);

      // Filter out items the client already has (prefetch dedup)
      if (ctx.hasClientExclusions) {
        cachedItems = filterClientExcludedCachedItems(
          cachedItems,
          ctx.clientExcludeCardSet,
          ctx.clientExcludeQuestionSet,
        );
      }

      cachedItems = await filterRecentlySeenCachedItems(ctx, cachedItems);
      const preVariantDedupeCount = cachedItems.length;
      cachedItems = filterDuplicateCardVariantGroups(cachedItems);
      const droppedSiblingCount = preVariantDedupeCount - cachedItems.length;
      if (droppedSiblingCount > 0) {
        logger.warn('Dropped cached card variant siblings before walk enrichment', {
          userId: ctx.userId,
          rotation: ctx.rotation,
          droppedSiblingCount,
        });
      }

      // If cache is empty after filtering, fall through to instant/manifold
      if (cachedItems.length === 0) {
        logger.info('unified-session cache hit but all items excluded', {
          userId: ctx.userId, rotation: ctx.rotation,
          excludedCards: ctx.clientExcludeCardSet.size,
          excludedQuestions: ctx.clientExcludeQuestionSet.size,
        });
        if (!isFresh) {
          after(async () => {
            await runSessionCacheRefresh(ctx, { recordOutcome: true, source: 'cache-empty', leaseTtlMs: ctx.refreshLeaseTtlMs });
          });
        }
        return null; // Fall through to instant/manifold paths
      }

      logger.info('unified-session cache hit', {
        userId: ctx.userId, rotation: ctx.rotation, isFresh,
        items: cachedItems.length,
        cacheMs: +(tCacheEnd - tCacheStart).toFixed(1),
      });

      if (!isFresh && !presentationPrep) {
        // Recorded like every other source: this is the main refresh path now
        // that the warm cron only builds missing queues.
        after(async () => {
          await runSessionCacheRefresh(ctx, { recordOutcome: true, source: 'cache-stale', leaseTtlMs: ctx.refreshLeaseTtlMs });
        });
      }

      const cachePath = getCachePathLabel(isFresh);


      // Phase 1.5/B: strip stale walk fields (from original caching session) and
      // re-enrich with current session ordering. clusterId is preserved because
      // it's a property of the card, not the serving session. Other walk fields
      // (positionInSession, similarityToPrior, predictedRecall, difficultyTier,
      // challenge/novelty policy context, poolSize, old servedBy) are replaced.
      const freshItems = cachedItems.map((item) => {
        const rest = { ...(item as UnifiedItem & Record<string, unknown>) };
        delete rest.servedBy;
        delete rest.positionInSession;
        delete rest.similarityToPrior;
        delete rest.predictedRecall;
        delete rest.predictedRecallModel;
        delete rest.predictedRecallSource;
        delete rest.predictedRecallStatus;
        delete rest.difficultyTier;
        delete rest.challengePolicyVersion;
        delete rest.challengeTargetTier;
        delete rest.challengeDistance;
        delete rest.challengePolicyApplied;
        delete rest.noveltyPolicyVersion;
        delete rest.recentNeighborSimilarity;
        delete rest.noveltyPenalty;
        delete rest.poolSize;
        return {
          ...rest,
          servedBy: 'cached' as const,
          poolSize: cachedItems.length,
          predictedRecall: null,
          predictedRecallModel: null,
          predictedRecallSource: null,
          predictedRecallStatus: null,
          difficultyTier: null,
        } as UnifiedItem;
      });

      // similarityToPrior is intentionally unset on cache reads — coherence
      // metrics for cached sessions are computed at write time, not read time.
      const enrichedCached = enrichItemsWithWalkMetadata(freshItems);

      const taggedCachedItemsRaw = enrichedCached.map((item) => ({
        ...item,
        decisionContext: {
          servedBy: 'cached' as const,
          sessionType: 'review' as const,
          sessionId: ctx.sessionId,
          embeddingType: 'none' as const,
        },
      })) as UnifiedItem[];

      // Apply the cache-delivery rule per item:
      // - Same-session: UPDATE parent in place (deliveryPath='cached', position).
      // - Cross-session: INSERT child row with parentDecisionId, returning child.id.
      // - Parent missing: drop the stale id rather than carry an orphan into the
      //   response (would cause /record to update-by-id and miss the fallback path).
      const taggedCachedItemsWithFreshQuestions = await refreshCachedQuestionOptions(
        ctx,
        taggedCachedItemsRaw,
        initialSourceValidation.sources,
      );
      // UserStudyQueue is a serialized snapshot. Re-read current Question/Card
      // media before minting any URL, then resolve from that current key. This
      // covers legacy queue rows written before imageRole existed and clears
      // stale signed URLs before any ServeDecision/exposure bookkeeping.
      const finalSourceValidation = await revalidateCachedItemSources(
        ctx,
        taggedCachedItemsWithFreshQuestions,
        initialSourceValidation.fingerprints,
      );
      const cachedItemsForFinalChecks = finalSourceValidation.items;
      // The learner-item delivery prediction is collected beside the parent
      // load below; its facility came with the source revalidation above.
      const learnerItem = learnerItemPredictionFor(ctx);
      const [reinforcementSafeCachedItems, cachedCardDue, deliveryConceptStates] = await Promise.all([
        filterRawPublicUsmleCachedReinforcementCards(
          ctx,
          cachedItemsForFinalChecks,
        ),
        filterCardsAtDueEgress(cachedItemsForFinalChecks, {
          userId: ctx.userId,
          rotation: ctx.rotation,
          path: 'cache',
          isGuest: ctx.isGuest,
        }),
        // Current concept state for a prediction computed for THIS delivery.
        // The queue's build-time prediction was stripped above and is recorded
        // separately, with its age, by applyCacheDelivery.
        loadDeliveryConceptStates(ctx.userId, cachedItemsForFinalChecks, { isGuest: ctx.isGuest }),
      ]);
      const imageResolvedCachedItems = await resolveCachedItemImages(
        ctx,
        reinforcementSafeCachedItems,
        finalSourceValidation.sources,
      );
      let egressSafeCachedItems = imageResolvedCachedItems.filter(
        (item) => item.type !== 'card' || cachedCardDue.eligibleCardIds.has(item.id),
      );
      egressSafeCachedItems = orderSessionPrepCandidates(egressSafeCachedItems, ctx.sessionPrepBlend, {
        size: ctx.batchSize,
        key: item => `${item.type}:${item.id}`,
        protected: item => (item.type === 'card' && item.firstSightAtSelection !== true)
          || item.interventionReason === 'failure_escalation'
          || item.interventionReason === 'needs_retest'
          || item.interventionReason === 'simulation_preparation'
          || item.interventionReason === 'preemptive_scaffold'
          || item.interventionReason === 'mcq_bridge_card',
      });
      // A concurrent actual answer must win over this explicit unanswered request.
      if (presentationPrep) egressSafeCachedItems = await filterRecentlySeenCachedItems(ctx, egressSafeCachedItems);
      // Invalidate on every card rejected by the due read, including one that
      // a concurrent reinforcement/media boundary also removed. Computing the
      // delta only after those filters let a parked row linger in the stored
      // queue and be reconsidered on every later hit.
      const notDueCardCount = cachedCardDue.droppedCardCount;
      if (notDueCardCount > 0) {
        logger.info('Dropped not-due cards before cached-session delivery', {
          userId: ctx.userId,
          rotation: ctx.rotation,
          notDueCardCount,
        });
        after(async () => {
          try {
            await deleteSessionCache(ctx.userId, ctx.rotation);
          } catch (error) {
            logger.error('Failed to invalidate cache containing not-due cards', {
              userId: ctx.userId,
              rotation: ctx.rotation,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        });
      }
      if (egressSafeCachedItems.length === 0) {
        logger.info('unified-session cache emptied by final question revalidation', {
          userId: ctx.userId,
          rotation: ctx.rotation,
        });
        return null;
      }

      // Client exclusions, current-source checks, image gating and exact due
      // clocks can remove the separators that made the cached walk modality-
      // safe when it was built. Re-run the existing order-only guard at the
      // final egress boundary, once eligibility is settled. A one-sided queue
      // is intentionally left untouched because no valid separator exists.
      // The same filters can bunch a strand-mixed deck's strands
      // (deck-strand-mix.ts); re-spread them first. A no-op for other decks.
      const strandOrderedCachedItems = orderByDeckStrands(egressSafeCachedItems, {
        deck: ctx.rotation,
        seed: ctx.sessionId,
        year4Mix: ctx.year4Mix,
        identify: (item) => sessionItemStrandIdentity(item, ctx.rotationContent, ctx.rotation),
        keepWithPrevious: (item) => item.struggleIntervention?.isScaffold === true,
        shareBasis: 'present',
      });
      const hasCachedCard = strandOrderedCachedItems.some((item) => item.type === 'card');
      const hasCachedQuestion = strandOrderedCachedItems.some((item) => item.type === 'question');
      const modalityOrderedCachedItems = hasCachedCard && hasCachedQuestion
        ? breakModalityRuns(strandOrderedCachedItems)
        : strandOrderedCachedItems;
      // Even when only one modality survives, a final filter may have left
      // gaps in the positions assigned before media/due revalidation.
      const modalitySafeCachedItems = enrichItemsWithWalkMetadata(applyReviewChallengeWave(modalityOrderedCachedItems, ctx.reviewChallenge.level));

      // A stale queue is already being rebuilt above, with the same progress.
      if (isFresh && !presentationPrep && cachedQueueOwesNoveltyRebuild(ctx, modalitySafeCachedItems)) {
        logger.info('unified-session cache owes first sights; rebuilding in background', {
          userId: ctx.userId,
          rotation: ctx.rotation,
          items: modalitySafeCachedItems.length,
          firstSights: modalitySafeCachedItems.filter((item) => item.firstSightAtSelection === true).length,
          unseenRemaining: ctx.noveltyProgress?.unseenRemaining ?? null,
        });
        after(async () => {
          await runSessionCacheRefresh(ctx, { recordOutcome: true, source: 'novelty-short', leaseTtlMs: ctx.refreshLeaseTtlMs });
        });
      }

      // One query for the batch: which items has this session already been
      // delivered? Empty on a first attempt; populated when the client retried.
      // Two queries for the whole batch instead of two PER ITEM.
      const tValidationEnd = performance.now();
      // The scheduler may already have shadowed a card into the queue JSON.
      // Cards that arrived without one (cluster fallback, or a build that
      // predated the stamp) get the shadow from the due-egress grade and the
      // proximity file. Either way the delivered write must receive it:
      // applyCacheDelivery rebuilds the payload and would otherwise drop it.
      const deliveredCachedItems = stampDeliveryPredictions(shadowDeliveredCards(modalitySafeCachedItems, {
        rotation: ctx.rotation,
        grades: cachedCardDue.gradeByCardId,
        cardMeta: shadowCardMetaFromSources(finalSourceValidation.sources.values()),
      }), deliveryConceptStates, new Date());
      if (presentationPrep && !isAutomaticPresentationPrep(ctx)) return null;
      const [deliveredInSession, parents, learnerItemPredictions] = await Promise.all([
        loadSessionDeliveries(ctx.userId, ctx.sessionId),
        loadDeliveryParents(
          deliveredCachedItems.map((item) => item.serveDecisionId).filter(Boolean) as string[],
        ),
        learnerItem.predict(deliveredCachedItems, new Date()).catch(() => null),
      ]);
      if (presentationPrep && !isAutomaticPresentationPrep(ctx)) return null;
      const taggedCachedItemsWithDecisions = await Promise.all(
        deliveredCachedItems.map(async (item, index) => {
          if (!item.serveDecisionId) return item;
          const { serveDecisionId } = await applyCacheDelivery({
            serveDecisionId: item.serveDecisionId,
            currentSessionId: ctx.sessionId,
            currentPosition: index,
            userId: ctx.userId,
            deliveredInSession,
            parents: parents ?? undefined,
            repetitionSlot: item.repetitionSlot ?? null,
            jurisdictionVariant: item.jurisdictionVariant ?? null,
            deliveryPrediction: item,
            extraPredictions: [learnerItemPredictions?.get(learnerItemKey(item))]
              .filter((prediction) => prediction != null),
          });
          if (!serveDecisionId) {
            const rest = { ...item };
            delete rest.serveDecisionId;
            return rest as UnifiedItem;
          }
          return { ...item, serveDecisionId } as UnifiedItem;
        }),
      );
      if (presentationPrep && !isAutomaticPresentationPrep(ctx)) return null;
      logExposures(taggedCachedItemsWithDecisions, {
        userId: ctx.userId,
        rotation: ctx.rotation,
        queueType: 'cached',
        batchId: ctx.batchId,
        sessionId: ctx.sessionId,
        anonymousSessionId: ctx.anonymousSessionId,
        feedMode: ctx.feedMode,
        cardDueAudit: cachedCardDue.audit,
      });

      const tResponse = performance.now();
      const totalMs = +(tResponse - ctx.t0).toFixed(1);
      const cacheTiming = [
        `auth;dur=${(ctx.tAuthEnd - ctx.t0).toFixed(1)}`,
        `identity;dur=${ctx.tIdentityMs.toFixed(1)}`,
        `contentmap;dur=${ctx.tContentMapMs.toFixed(1)}`,
        `cache;dur=${(tCacheEnd - tCacheStart).toFixed(1)}`,
        `validation;dur=${(tValidationEnd - tCacheEnd).toFixed(1)}`,
        `delivery;dur=${(tResponse - tValidationEnd).toFixed(1)}`,
        `total;dur=${totalMs.toFixed(1)}`,
      ].join(', ');
      // The final line for a cached session, as the manifold and instant paths
      // log theirs. The production watcher reads it for feed and latency health; without it
      // most live traffic (served from cache) was invisible to the watcher.
      logger.info('unified-session cache response', {
        userId: ctx.userId, rotation: ctx.rotation, isGuest: ctx.isGuest,
        items: taggedCachedItemsWithDecisions.length, totalMs, cacheState: isFresh ? 'hit' : 'stale',
      });
      logSessionDiagnostic(ctx, {
        path: cachePath,
        itemCount: taggedCachedItemsWithDecisions.length,
        totalMs,
        cacheMs: +(tCacheEnd - tCacheStart).toFixed(1),
        validationMs: +(tValidationEnd - tCacheEnd).toFixed(1),
        deliveryMs: +(tResponse - tValidationEnd).toFixed(1),
        cacheState: isFresh ? 'hit' : 'stale',
        exclusionCounts: {
          clientCards: ctx.clientExcludeCardSet.size,
          clientQuestions: ctx.clientExcludeQuestionSet.size,
        },
      });

      return NextResponse.json(
        buildCacheResponsePayload(taggedCachedItemsWithDecisions, isFresh, ctx.sessionId, ctx.batchId),
        { headers: { 'Server-Timing': cacheTiming } },
      );
    }
  } catch (err) {
    logger.warn('Session cache read failed, computing fresh', { userId: ctx.userId, rotation: ctx.rotation, error: String(err) });
  }

  return null;
}
