import { universalRecallObjective, parseUniversalRecallEvidence } from './universal-recall';
import { prisma } from '@/lib/prisma';
import {
  computeNextDueAt,
  getDaysUntilExam,
  updateRetrievalStrength,
  updateStabilityDays,
} from '@/lib/manifold';
import { updateMasteryState, type CardStatus } from '@/lib/mastery';
import { updateUserStreak } from '@/lib/stats';
import {
  updateStruggleTracking,
  isCardStuck,
  addToStruggleRegion,
  removeFromStruggleRegion,
  isLeech,
  computeLeechSuppressionHours,
} from '@/lib/knowledge/struggle';
import { resolveIntervention } from '@/lib/knowledge/intervention';
import { findLeechAlternatives } from '@/lib/knowledge/leech-regeneration';
import {
  applyLearningEventDerivedState,
  createPreparedLearningEvent,
  getConceptIdsForCard,
  prepareLearningEvent,
  type PreparedLearningEvent,
} from '@/lib/learning';
import { getCoreSkillCap } from '@/lib/core-skills';
import { examDateForStabilityCap } from '@/lib/rotations';
import {
  courseDayOffsetMinutes,
  getCourseDayStart,
  getNextCourseDayStart,
} from '@/lib/study-day';
import { searchSimilar } from '@/lib/manifold';
import { invalidateClusterState } from '@/lib/manifold/clustering';
import { logger } from '@/lib/logger';
import { persistableConceptId } from '@/lib/knowledge/synthetic-concept';
import { SCAFFOLD_GAP_TYPES } from '@/lib/knowledge/scaffold-gap-types';
import { mergeDecisionContext, type DecisionContext } from '@/lib/scheduler-observability';
import { Prisma } from '@prisma/client';
import {
  buildRequestFingerprint,
  isPrismaErrorCode,
  readOperationReplay,
} from '@/lib/idempotency';
import { userIdCanAccessRequestedRotations } from '@/lib/personal-rotation-access';
import type { ReviewWriteContext } from '@/lib/review/review-write-observability';
import {
  dispatchPostCommit,
  type NamedPostCommitTask,
  type PostCommitScheduler,
} from '@/lib/review/post-commit';
import {
  findFirstCardLearningEvent,
  findManyCards,
  findUniqueCard,
  keepCardIdsVisibleTo,
  ownerPrivateOrSharedCardScope,
} from '@/lib/cards/read-repository.server';
import {
  MEMORY_PROJECTOR_VERSION,
  MEMORY_SEQUENCE_MAX,
  type ReviewMemoryWeight,
} from '@/lib/review/memory-projector';
import { calculateDecayedStrength } from '@/lib/knowledge/topic-heat';
import { targetStrengthFor } from './grade-strength';

const CARD_DUE_THRESHOLD = 0.4;
const LIGHT_RECOGNITION_TARGET_QUALITY = 2.5;
const LIGHT_RECOGNITION_ALPHA_FACTOR = 0.5;
const LIGHT_RECOGNITION_STABILITY_MULTIPLIER = 1.15;

export type CardReviewWeight = ReviewMemoryWeight;

export type RecordCardReviewInput = {
  userId: string;
  cardId: string;
  clientRequestId: string;
  quality: number;
  /** Light recognition (e.g. watch yes/no pass) applies a damped maintenance nudge without graduating. */
  reviewWeight?: CardReviewWeight;
  responseTimeMs?: number | null;
  confusedWith?: string | null;
  now?: Date;
  clientTimestampFingerprint?: string | null;
  metadata?: Record<string, unknown>;
  /** Server-authored concept selected for this exact delivery. Never trust a client value. */
  servedConceptId?: string | null;
  writeContext?: ReviewWriteContext;
  // Walk audit (Phase 1 of 2026-04-17-scheduler-walk-audit)
  sessionId?: string;
  batchId?: string;
  /** Request handlers pass Next's after(); non-request callers await inline. */
  schedulePostCommit?: PostCommitScheduler;
  /**
   * The card belongs to a deck another host serves (Cohort's module cards).
   * The review itself is recorded in full, but nothing that reaches md3's
   * cards runs: no similarity scaffolding (it would plant md3 cards as due),
   * no leech alternatives, struggle regions or cluster invalidation.
   */
  isolatedFromMd3?: boolean;
};

export type RecordCardReviewOk = {
  ok: true;
  progress: Awaited<ReturnType<typeof prisma.cardProgress.upsert>>;
  masteryUpdate: ReturnType<typeof updateMasteryState>;
};

export type CardReviewReceipt = {
  nextDueAt: string;
  stabilityDays: number;
  retrievalStrength: number;
  status: string;
  graduated: boolean;
  consecutiveCorrectFast: number;
  /** Historical offline event was retained but did not rewind live scheduler state. */
  staleSchedulerState?: boolean;
};

export type RecordCardReviewDuplicate = {
  ok: true;
  deduped: true;
  receipt: CardReviewReceipt | null;
};

export type RecordCardReviewResult =
  | RecordCardReviewOk
  | RecordCardReviewDuplicate
  | { ok: false; status: number; error: string };

export async function recordCardReview(
  input: RecordCardReviewInput
): Promise<RecordCardReviewResult> {
  const { userId, cardId, clientRequestId } = input;
  const objective = universalRecallObjective(cardId);
  const recallEvidence = objective ? parseUniversalRecallEvidence(cardId, input.metadata?.universalRecall) : null;
  if (objective && !recallEvidence) return { ok: false, status: 400, error: 'A whole-list recall attempt is required' };
  const quality = recallEvidence && (recallEvidence.assisted || recallEvidence.omittedComponentIds.length)
    ? Math.min(input.quality, 1) : input.quality;
  const isLightRecognition =
    input.reviewWeight === 'light_recognition' && quality >= LIGHT_RECOGNITION_TARGET_QUALITY;
  const isSuccess = isLightRecognition || quality >= 3;
  const persistedQuality = Math.round(quality);
  const responseTimeMs = input.responseTimeMs ?? undefined;
  const confusedWith = input.confusedWith ?? undefined;

  if (!userId) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  if (!cardId || quality === undefined) {
    return { ok: false, status: 400, error: 'cardId and quality are required' };
  }

  if (!clientRequestId) {
    return { ok: false, status: 400, error: 'clientRequestId is required' };
  }

  if (quality < 0 || quality > 5) {
    return { ok: false, status: 400, error: 'quality must be between 0 and 5' };
  }

  // Authorize from routing metadata before loading scheduling fields or
  // creating an idempotency marker. Unauthorized and missing IDs deliberately
  // share the same response.
  const cardScope = ownerPrivateOrSharedCardScope(userId);
  const cardAccess = await findUniqueCard(cardScope, {
    where: { id: cardId },
    select: {
      rotation: true,
      ownerUserId: true,
      studyDeck: { select: { schedulerAuthority: true } },
    },
  });

  if (
    !cardAccess ||
    (typeof cardAccess.ownerUserId === 'string'
      && cardAccess.studyDeck?.schedulerAuthority !== 'cohort') ||
    !await userIdCanAccessRequestedRotations(userId, [cardAccess.rotation])
  ) {
    return { ok: false, status: 404, error: 'Card not found' };
  }

  // The learner's stream and their date for this rotation ride beside the
  // card read: one query, no extra serial round trip on the grade path. A
  // failed lookup grades without an exam cap rather than failing the grade.
  const [card, learnerExam] = await Promise.all([
    findUniqueCard(cardScope, {
      where: { id: cardId, rotation: cardAccess.rotation },
      select: {
        id: true,
        complexity: true,
        rotation: true,
        clusterId: true,
        topics: true,
        week: true,
        variantGroupId: true,
        variantIndex: true,
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        track: true,
        rotations: { where: { rotation: cardAccess.rotation }, select: { examDate: true } },
      },
    }).catch(() => null),
  ]);

  if (!card) {
    return { ok: false, status: 404, error: 'Card not found' };
  }

  const now = input.now ?? new Date();
  const examDate = examDateForStabilityCap(
    card.rotation,
    learnerExam?.track,
    learnerExam?.rotations?.[0]?.examDate,
    now,
  );
  const writeContext: ReviewWriteContext = input.writeContext ?? {
    deviceBucket: 'unknown',
    transport: 'server',
    receivedAt: new Date(),
    timestampSource: input.now ? 'client_action' : 'server_received',
  };
  const requestFingerprint = buildRequestFingerprint('card_review', cardId, {
    quality,
    ...(isLightRecognition ? { reviewWeight: 'light_recognition' } : {}),
    ...(recallEvidence ? { universalRecall: recallEvidence } : {}),
    responseTimeMs: responseTimeMs ?? null,
    confusedWith: confusedWith ?? null,
    clientTimestamp: input.clientTimestampFingerprint !== undefined
      ? input.clientTimestampFingerprint
      : input.now?.toISOString() ?? null,
  });
  const basePreparedLearningEvent = await prepareCardLearningEvent({
    userId,
    cardId,
    rotation: card.rotation,
    week: card.week ?? undefined,
    clusterId: card.clusterId,
    variantGroupId: card.variantGroupId,
    variantIndex: card.variantIndex,
    quality: persistedQuality,
    responseMs: responseTimeMs ?? null,
    timestamp: now,
    externalMetadata: mergeDecisionContext({ ...input.metadata, ...(recallEvidence ? { universalRecall: recallEvidence } : {}) }, {
      ...(input.sessionId ? { sessionId: input.sessionId } : {}),
      ...(input.batchId ? { batchId: input.batchId } : {}),
    }),
    servedConceptId: input.servedConceptId,
    clientOperationId: clientRequestId,
    writeContext,
  });

  // Core writes and their completed idempotency receipt are atomic. A crash at
  // any point rolls back the marker, progress, and daily counters together.
  let core: {
    progress: Awaited<ReturnType<typeof prisma.cardProgress.upsert>>;
    receipt: CardReviewReceipt;
    masteryUpdate: ReturnType<typeof updateMasteryState>;
    struggleUpdate: ReturnType<typeof updateStruggleTracking>;
    preparedLearningEvent: PreparedLearningEvent;
    leechInfo: CardReviewTransition['leechInfo'];
    staleSchedulerState: boolean;
  };
  try {
    core = await prisma.$transaction(async (tx) => {
      const operation = await tx.syncOperation.create({
        data: {
          userId,
          clientOperationId: clientRequestId,
          operationType: 'card_review',
          status: 'pending',
          requestFingerprint,
        },
        select: { id: true },
      });

      // Serialize distinct logical grades for the same user/card before the
      // read that drives stability/mastery/views. A transaction isolation flag
      // alone would not help if this read remained outside the transaction.
      //
      // $executeRaw, not $queryRaw: pg_advisory_xact_lock returns `void`, and
      // the Prisma driver adapters (Neon in production, pg in integration) both
      // fail to deserialize a void column. $executeRaw runs the statement
      // without mapping a result set.
      await tx.$executeRaw`
        SELECT pg_advisory_xact_lock(hashtext(${userId}), hashtext(${cardId}))
      `;
      const existingProgress = await tx.cardProgress.findUnique({
        where: {
          cardId_userId: {
            cardId,
            userId,
          },
        },
      });

      const recordDailyStatsForReview = async () => {
        const day = new Date(now);
        day.setHours(0, 0, 0, 0);
        const txStats = await tx.dailyStats.upsert({
          where: { userId_date: { userId, date: day } },
          update: {
            cardsReviewed: { increment: 1 },
            cardsCorrect: isSuccess ? { increment: 1 } : undefined,
            studyTimeMs: responseTimeMs ? { increment: responseTimeMs } : undefined,
          },
          create: {
            userId,
            date: day,
            cardsReviewed: 1,
            cardsCorrect: isSuccess ? 1 : 0,
            pagesViewed: 0,
            studyTimeMs: responseTimeMs ?? 0,
            studyTimeMin: 0,
          },
        });
        if (responseTimeMs) {
          await tx.dailyStats.update({
            where: { id: txStats.id },
            data: { studyTimeMin: Math.ceil(txStats.studyTimeMs / 60000) },
          });
        }
      };

      // Offline sync can deliver an older logical review after a newer review
      // has already advanced this card. Preserve the historical immutable event
      // and its day-level accounting, but never apply it to current scheduler,
      // mastery, struggle, or leech state.
      if (existingProgress?.lastReview && now < existingProgress.lastReview) {
        const maximumStabilityDays = Math.min(
          getCoreSkillCap(card.rotation) ?? 60,
          getDaysUntilExam(card.rotation, now, examDate),
        );
        const preparedLearningEvent = withMemoryProjectionIdentity(
          withAdditionalLearningEventMetadata(
            basePreparedLearningEvent,
            {
              retrievalStrengthBefore: existingProgress.retrievalStrength,
              staleSchedulerState: true,
            },
          ),
          {
            writeTransport: writeContext.transport,
            disposition: 'history_only',
            memorySequence: null,
            maximumStabilityDays,
            maximumReviewIntervalDays: getCoreSkillCap(card.rotation),
            selfAssessmentOnly: Boolean(objective),
            studyDayBoundaryOffsetMinutes: courseDayOffsetMinutes(now),
            liked: existingProgress.liked,
            ...(isLightRecognition ? { reviewWeight: 'light_recognition' as const } : {}),
          },
        );
        await recordDailyStatsForReview();
        await createPreparedLearningEvent(tx, preparedLearningEvent);
        const masteryUpdate: ReturnType<typeof updateMasteryState> = {
          status: existingProgress.status as CardStatus,
          consecutiveCorrectFast: existingProgress.consecutiveCorrectFast,
          avgResponseTimeMs: existingProgress.avgResponseTimeMs,
          masteredAt: existingProgress.masteredAt,
        };
        const receipt: CardReviewReceipt = {
          nextDueAt: existingProgress.nextDueAt.toISOString(),
          stabilityDays: existingProgress.stabilityDays,
          retrievalStrength: existingProgress.retrievalStrength,
          status: existingProgress.status,
          graduated: existingProgress.masteredAt !== null,
          consecutiveCorrectFast: existingProgress.consecutiveCorrectFast,
          staleSchedulerState: true,
        };
        await tx.syncOperation.update({
          where: { id: operation.id },
          data: { status: 'completed', result: receipt },
        });
        return {
          progress: existingProgress,
          receipt,
          masteryUpdate,
          struggleUpdate: {
            recentFailCount: existingProgress.recentFailCount,
            recentFailWindowStart: existingProgress.recentFailWindowStart,
            lastFailedAt: existingProgress.lastFailedAt,
          },
          preparedLearningEvent,
          leechInfo: null,
          staleSchedulerState: true,
        };
      }

      const transition = computeCardReviewTransition({
        existingProgress,
        cardId,
        card,
        quality,
        reviewWeight: isLightRecognition ? 'light_recognition' : 'standard',
        responseTimeMs,
        confusedWith,
        now,
        examDate,
      });
      const {
        nextStabilityDays,
        newRetrievalStrength,
        confusedWithUpdated,
        masteryUpdate,
        struggleUpdate,
        todayStart,
        newViewsToday,
        leechUpdate,
        finalNextDueAt,
        maximumStabilityDays,
      } = transition;
      const latestAppliedEvent = await findFirstCardLearningEvent(cardScope, cardId, {
        where: {
          memoryDisposition: 'applied',
          memorySequence: { not: null },
        },
        orderBy: { memorySequence: 'desc' },
        select: { id: true, memorySequence: true },
      }, tx.learningEvent);
      const memorySequence = (latestAppliedEvent?.memorySequence ?? 0) + 1;
      if (
        !Number.isSafeInteger(memorySequence)
        || memorySequence <= 0
        || memorySequence > MEMORY_SEQUENCE_MAX
      ) {
        throw new Error('Card review memory sequence is out of range');
      }
      const preparedLearningEvent = withMemoryProjectionIdentity(
        withAdditionalLearningEventMetadata(
          basePreparedLearningEvent,
          { retrievalStrengthBefore: transition.currentStrength,
            ...(objective ? { universalRecallPriorReviewAt: existingProgress?.lastReview?.toISOString() ?? null } : {}),
          },
        ),
        {
          writeTransport: writeContext.transport,
          disposition: 'applied',
          memorySequence,
          maximumStabilityDays,
          maximumReviewIntervalDays: getCoreSkillCap(card.rotation),
          selfAssessmentOnly: Boolean(objective),
          studyDayBoundaryOffsetMinutes: courseDayOffsetMinutes(now),
          liked: existingProgress?.liked ?? false,
          ...(isLightRecognition ? { reviewWeight: 'light_recognition' as const } : {}),
        },
      );

      const txProgress = await tx.cardProgress.upsert({
        where: {
          cardId_userId: {
            cardId,
            userId,
          },
        },
        update: {
          stabilityDays: nextStabilityDays,
          nextDueAt: finalNextDueAt,
          lastReview: now,
          lastQuality: persistedQuality,
          totalReviews: { increment: 1 },
          correctCount: isSuccess ? { increment: 1 } : undefined,
          retrievalStrength: newRetrievalStrength,
          confusedWith: confusedWithUpdated,
          reviewContext: responseTimeMs ? { responseTimeMs } : undefined,
          status: masteryUpdate.status,
          consecutiveCorrectFast: masteryUpdate.consecutiveCorrectFast,
          avgResponseTimeMs: masteryUpdate.avgResponseTimeMs,
          masteredAt: masteryUpdate.masteredAt,
          // Struggle tracking
          recentFailCount: struggleUpdate.recentFailCount,
          recentFailWindowStart: struggleUpdate.recentFailWindowStart,
          lastFailedAt: struggleUpdate.lastFailedAt,
          // Daily view cap
          viewsToday: newViewsToday,
          viewsTodayDate: todayStart,
          // Leech suppression
          ...leechUpdate,
        },
        create: {
          cardId,
          userId,
          stabilityDays: nextStabilityDays,
          nextDueAt: finalNextDueAt,
          lastReview: now,
          lastQuality: persistedQuality,
          totalReviews: 1,
          correctCount: isSuccess ? 1 : 0,
          retrievalStrength: newRetrievalStrength,
          confusedWith: confusedWithUpdated,
          reviewContext: responseTimeMs ? { responseTimeMs } : undefined,
          status: masteryUpdate.status,
          consecutiveCorrectFast: masteryUpdate.consecutiveCorrectFast,
          avgResponseTimeMs: masteryUpdate.avgResponseTimeMs,
          masteredAt: masteryUpdate.masteredAt,
          // Struggle tracking
          recentFailCount: struggleUpdate.recentFailCount,
          recentFailWindowStart: struggleUpdate.recentFailWindowStart,
          lastFailedAt: struggleUpdate.lastFailedAt,
          // Daily view cap
          viewsToday: 1,
          viewsTodayDate: todayStart,
        },
      });

      await recordDailyStatsForReview();

      // Mode A: the immutable event is part of the same commit boundary as
      // progress, counters, and the completed idempotency receipt.
      const learningEvent = await createPreparedLearningEvent(tx, preparedLearningEvent);
      const progressCoverageWasComplete = existingProgress
        ? existingProgress.projectionVersion === MEMORY_PROJECTOR_VERSION
          && existingProgress.projectedThroughEventId === (latestAppliedEvent?.id ?? null)
        : memorySequence === 1;
      const persistedProgress = progressCoverageWasComplete
        ? await tx.cardProgress.update({
          where: { id: txProgress.id },
          data: {
            projectionVersion: MEMORY_PROJECTOR_VERSION,
            projectionOrigin: 'event_replay',
            projectedThroughEventId: learningEvent.id,
            projectedAt: now,
          },
        })
        : txProgress;

      const receipt: CardReviewReceipt = {
        nextDueAt: persistedProgress.nextDueAt.toISOString(),
        stabilityDays: persistedProgress.stabilityDays,
        retrievalStrength: persistedProgress.retrievalStrength,
        status: persistedProgress.status,
        graduated: masteryUpdate.masteredAt !== null,
        consecutiveCorrectFast: persistedProgress.consecutiveCorrectFast,
      };
      await tx.syncOperation.update({
        where: { id: operation.id },
        data: { status: 'completed', result: receipt },
      });

      return {
        progress: persistedProgress,
        receipt,
        masteryUpdate,
        struggleUpdate,
        preparedLearningEvent,
        leechInfo: transition.leechInfo,
        staleSchedulerState: false,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    if (!isPrismaErrorCode(error, 'P2002')) throw error;
    const replay = await readOperationReplay<CardReviewReceipt>({
      userId,
      clientRequestId,
      operationType: 'card_review',
      requestFingerprint,
    });
    if (replay.kind === 'completed') {
      return { ok: true, deduped: true, receipt: replay.result };
    }
    if (replay.kind === 'conflict') {
      return { ok: false, status: 409, error: 'clientRequestId was already used for a different review' };
    }
    if (replay.kind === 'incomplete') {
      return { ok: false, status: 503, error: 'Review is still being recorded; retry with the same clientRequestId' };
    }
    throw error;
  }
  const {
    progress,
    masteryUpdate,
    struggleUpdate,
    preparedLearningEvent,
    leechInfo,
    staleSchedulerState,
  } = core;

  if (staleSchedulerState) {
    await dispatchPostCommit({
      owner: 'card-review',
      context: { userId, cardId, clientRequestId },
      scheduler: input.schedulePostCommit,
      tasks: [
        { name: 'streak', run: () => updateUserStreak(userId) },
      ],
    });
    return { ok: true, progress, masteryUpdate };
  }

  const postCommitTasks: NamedPostCommitTask[] = [];

  if (leechInfo) {
    logger.info('Leech card suppressed', {
      cardId,
      userId,
      suppressionCount: leechInfo.suppressionCount,
      suppressionHours: leechInfo.suppressionHours,
      suppressedUntil: leechInfo.suppressedUntil.toISOString(),
    });
    postCommitTasks.push({
      name: 'leech-alternatives',
      run: () => findLeechAlternatives(userId, cardId),
    });
  }

  if (input.isolatedFromMd3) {
    postCommitTasks.length = 0;
    postCommitTasks.push(
      { name: 'streak', run: () => updateUserStreak(userId) },
      { name: 'derived-learning-state', run: () => applyLearningEventDerivedState(preparedLearningEvent) },
    );
    await dispatchPostCommit({
      owner: 'card-review',
      context: { userId, cardId, clientRequestId },
      scheduler: input.schedulePostCommit,
      tasks: postCommitTasks,
    });
    return { ok: true, progress, masteryUpdate };
  }

  postCommitTasks.push(
    { name: 'streak', run: () => updateUserStreak(userId) },
    {
      name: 'cluster-invalidation',
      run: () => invalidateClusterState(userId, card.clusterId ?? null),
    },
    {
      name: 'derived-learning-state',
      run: () => applyLearningEventDerivedState(preparedLearningEvent),
    },
    {
      name: 'struggle-region',
      run: () => updateStruggleRegions(
        userId,
        cardId,
        card.rotation,
        isLightRecognition ? 3 : quality,
        struggleUpdate.recentFailCount,
        responseTimeMs ?? undefined,
      ),
    },
  );

  // When wrong, show similar cards instead of same card again
  if (!isSuccess) {
    postCommitTasks.push({
      name: 'scaffolding-queue',
      run: () => queueScaffoldingCards(
        userId,
        {
          id: cardId,
          rotation: card.rotation,
          complexity: card.complexity,
          variantGroupId: card.variantGroupId,
          topics: (card.topics as string[]) ?? [],
        },
        now,
      ),
    });
  }

  await dispatchPostCommit({
    owner: 'card-review',
    context: { userId, cardId, clientRequestId },
    scheduler: input.schedulePostCommit,
    tasks: postCommitTasks,
  });

  return { ok: true, progress, masteryUpdate };
}

export type ExistingCardReviewProgress = {
  lastReview: Date | null;
  stabilityDays: number;
  retrievalStrength: number;
  totalReviews: number;
  correctCount: number;
  confusedWith: string[];
  status: string;
  consecutiveCorrectFast: number;
  avgResponseTimeMs: number | null;
  masteredAt: Date | null;
  recentFailCount: number;
  recentFailWindowStart: Date | null;
  viewsTodayDate: Date | null;
  viewsToday: number;
  leechSuppressionCount: number;
  liked: boolean;
  projectionVersion: number;
  projectedThroughEventId: string | null;
};

export type CardReviewTransition = {
  currentStrength: number;
  nextStabilityDays: number;
  newRetrievalStrength: number;
  confusedWithUpdated: string[];
  masteryUpdate: ReturnType<typeof updateMasteryState>;
  struggleUpdate: ReturnType<typeof updateStruggleTracking>;
  todayStart: Date;
  newViewsToday: number;
  leechUpdate: Record<string, unknown>;
  finalNextDueAt: Date;
  maximumStabilityDays: number;
  leechInfo: {
    suppressionCount: number;
    suppressionHours: number;
    suppressedUntil: Date;
  } | null;
};

/** Share of a long interval a due date may be moved by, either way. */
export const DUE_SPREAD_FRACTION = 0.15;

/**
 * Intervals shorter than this are left alone. The relearning floors live down
 * here — tomorrowStart, and one to three days after a failure — and spreading
 * a one-day interval would fight them for no benefit. The clumping this fixes
 * happens weeks out, not tomorrow.
 */
export const DUE_SPREAD_MINIMUM_DAYS = 3;

/**
 * Spread a due date deterministically by card identity.
 *
 * Every card graded in one sitting shares a lastReview, and cards of equal
 * strength and stability share an interval, so grinding a topic schedules the
 * whole topic to return on a single future day. That was survivable while a
 * topic-scoped session took tens of seconds to build. It stops being
 * survivable now it does not, because working through a whole topic becomes
 * the normal way to use the heatmap rather than a rarity.
 *
 * Keyed on the card id rather than anything random: a due date that moved on
 * every recompute would be worse than the clump it replaces.
 */
export function spreadDueDate(dueAt: Date, cardId: string, now: Date): Date {
  const intervalMs = dueAt.getTime() - now.getTime();
  const minimumMs = DUE_SPREAD_MINIMUM_DAYS * 24 * 60 * 60 * 1000;
  if (intervalMs < minimumMs) return dueAt;

  let h = 2166136261;
  for (let i = 0; i < cardId.length; i += 1) {
    h ^= cardId.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const unit = ((h >>> 0) % 100000) / 100000;
  const shiftMs = intervalMs * DUE_SPREAD_FRACTION * (unit * 2 - 1);
  return new Date(Math.max(dueAt.getTime() + shiftMs, now.getTime() + minimumMs));
}

/** The schedule change one grade makes. Shared with Anki reviews (anki-link/reviews.server.ts) so both sides agree. */
export function computeCardReviewTransition(input: {
  existingProgress: ExistingCardReviewProgress | null;
  cardId: string;
  card: { complexity: number; rotation: string };
  quality: number;
  reviewWeight?: CardReviewWeight;
  responseTimeMs?: number;
  confusedWith?: string;
  now: Date;
  /** This learner's upcoming exam for the card's rotation; null when they have none. */
  examDate: Date | null;
}): CardReviewTransition {
  const { existingProgress, cardId, card, quality, responseTimeMs, confusedWith, now, examDate } = input;
  const isLightRecognition =
    input.reviewWeight === 'light_recognition' && quality >= LIGHT_RECOGNITION_TARGET_QUALITY;
  const isSuccess = isLightRecognition || quality >= 3;
  const daysSinceLastReview = existingProgress?.lastReview
    ? (now.getTime() - existingProgress.lastReview.getTime()) / (1000 * 60 * 60 * 24)
    : 0;

  const currentStabilityDays = existingProgress?.stabilityDays ?? 3;
  const coreSkillCap = getCoreSkillCap(card.rotation);
  const maximumStabilityDays = Math.min(
    coreSkillCap ?? 60,
    getDaysUntilExam(card.rotation, now, examDate),
  );
  const baselineStability = Number.isFinite(currentStabilityDays) && currentStabilityDays > 0
    ? currentStabilityDays
    : 3;
  const nextStabilityDays = isLightRecognition
    ? Math.min(maximumStabilityDays, baselineStability * LIGHT_RECOGNITION_STABILITY_MULTIPLIER)
    : updateStabilityDays(
      currentStabilityDays,
      quality,
      card.rotation,
      now,
      coreSkillCap,
      examDate,
      card.complexity,
    );

  const currentStrength = existingProgress?.retrievalStrength ?? 0;
  const priorTotalReviews = existingProgress?.totalReviews ?? 0;
  let newRetrievalStrength: number;
  if (isLightRecognition) {
    const decayedStrength = calculateDecayedStrength(
      currentStrength,
      daysSinceLastReview,
      currentStabilityDays,
    );
    const targetStrength = Math.max(
      decayedStrength,
      targetStrengthFor(LIGHT_RECOGNITION_TARGET_QUALITY),
    );
    const baseAlpha = priorTotalReviews === 0
      ? 0.9
      : Math.min(0.7, Math.max(0.3, 0.7 / Math.sqrt(Math.max(1, priorTotalReviews))));
    newRetrievalStrength = decayedStrength
      + (targetStrength - decayedStrength) * (baseAlpha * LIGHT_RECOGNITION_ALPHA_FACTOR);
  } else {
    newRetrievalStrength = updateRetrievalStrength(
      currentStrength,
      quality,
      priorTotalReviews,
      daysSinceLastReview,
      currentStabilityDays,
      card.complexity,
    );
  }
  const computedNextDueAt = computeNextDueAt(
    newRetrievalStrength,
    now,
    nextStabilityDays,
    CARD_DUE_THRESHOLD,
    now,
  );
  const totalReviewsAfter = priorTotalReviews + 1;

  let confusedWithUpdated = existingProgress?.confusedWith ?? [];
  if (confusedWith && !isSuccess && !confusedWithUpdated.includes(confusedWith)) {
    confusedWithUpdated = [...confusedWithUpdated, confusedWith];
  }

  let masteryUpdate: ReturnType<typeof updateMasteryState>;
  if (isLightRecognition) {
    let avgResponseTimeMs = existingProgress?.avgResponseTimeMs ?? null;
    if (responseTimeMs !== undefined) {
      avgResponseTimeMs = avgResponseTimeMs === null
        ? responseTimeMs
        : Math.round(0.3 * responseTimeMs + 0.7 * avgResponseTimeMs);
    }
    masteryUpdate = {
      status: (existingProgress?.status as CardStatus) || 'learning',
      consecutiveCorrectFast: existingProgress?.consecutiveCorrectFast ?? 0,
      avgResponseTimeMs,
      masteredAt: existingProgress?.masteredAt ?? null,
      nextDueInDays: undefined,
    };
  } else {
    masteryUpdate = updateMasteryState(
      {
        status: (existingProgress?.status as CardStatus) || 'learning',
        consecutiveCorrectFast: existingProgress?.consecutiveCorrectFast ?? 0,
        avgResponseTimeMs: existingProgress?.avgResponseTimeMs ?? null,
        totalReviews: existingProgress?.totalReviews ?? 0,
        masteredAt: existingProgress?.masteredAt ?? null,
      },
      { quality, responseTimeMs: responseTimeMs ?? null, reviewedAt: now },
      { complexity: card.complexity },
      { totalReviews: totalReviewsAfter, retrievalStrength: newRetrievalStrength },
    );
  }
  if (universalRecallObjective(cardId)) {
    masteryUpdate.status = 'reviewing';
    masteryUpdate.masteredAt = null;
    masteryUpdate.consecutiveCorrectFast = 0;
    masteryUpdate.nextDueInDays = undefined;
  }
  const struggleUpdate = updateStruggleTracking(
    isLightRecognition ? 3 : quality,
    existingProgress?.recentFailCount ?? 0,
    existingProgress?.recentFailWindowStart ?? null,
    now,
  );

  // The course calendar day, not the server's: see getCourseDayStart.
  const todayStart = getCourseDayStart(now);
  const tomorrowStart = getNextCourseDayStart(todayStart);
  const existingViewsToday = existingProgress?.viewsTodayDate
    && existingProgress.viewsTodayDate >= todayStart
    ? existingProgress.viewsToday
    : 0;
  const newViewsToday = existingViewsToday + 1;

  const newCorrectCount = (existingProgress?.correctCount ?? 0) + (isSuccess ? 1 : 0);
  let leechUpdate: Record<string, unknown> = {};
  let leechInfo: CardReviewTransition['leechInfo'] = null;
  if (!isSuccess && isLeech(totalReviewsAfter, newCorrectCount)) {
    const priorSuppressions = existingProgress?.leechSuppressionCount ?? 0;
    const suppressionCount = priorSuppressions + 1;
    const suppressionHours = computeLeechSuppressionHours(priorSuppressions);
    // Count encounters for telemetry / alternative lookup; never park the card.
    leechUpdate = {
      leechSuppressionCount: suppressionCount,
      ...(suppressionHours > 0
        ? {
            leechSuppressedUntil: new Date(
              now.getTime() + suppressionHours * 60 * 60 * 1000,
            ),
          }
        : { leechSuppressedUntil: null }),
    };
    leechInfo = {
      suppressionCount,
      suppressionHours,
      suppressedUntil: suppressionHours > 0
        ? new Date(now.getTime() + suppressionHours * 60 * 60 * 1000)
        : new Date(now),
    };
  }

  let finalNextDueAt = masteryUpdate.nextDueInDays
    ? new Date(now.getTime() + masteryUpdate.nextDueInDays * 24 * 60 * 60 * 1000)
    : computedNextDueAt;
  if (newViewsToday >= 2 && finalNextDueAt < tomorrowStart) {
    finalNextDueAt = tomorrowStart;
  }
  if (!isSuccess) {
    const failCount = struggleUpdate.recentFailCount;
    const failPushbackDays = failCount >= 3 ? 3 : failCount >= 2 ? 2 : 1;
    const failFloor = new Date(tomorrowStart.getTime() + (failPushbackDays - 1) * 24 * 60 * 60 * 1000);
    if (finalNextDueAt < failFloor) finalNextDueAt = failFloor;
  }
  if (existingProgress?.liked && isSuccess) {
    const intervalMs = finalNextDueAt.getTime() - now.getTime();
    finalNextDueAt = new Date(now.getTime() + intervalMs * 0.7);
    if (finalNextDueAt < tomorrowStart) finalNextDueAt = tomorrowStart;
  }
  finalNextDueAt = spreadDueDate(finalNextDueAt, cardId, now);
  // Stability is not an interval: graduation and date spreading can exceed it.
  // Enforce the explicit maintenance policy on the date actually persisted.
  if (coreSkillCap !== undefined) {
    finalNextDueAt = new Date(Math.min(
      finalNextDueAt.getTime(), now.getTime() + coreSkillCap * 86400000,
    ));
  }

  return {
    currentStrength,
    nextStabilityDays,
    newRetrievalStrength,
    confusedWithUpdated,
    masteryUpdate,
    struggleUpdate,
    todayStart,
    newViewsToday,
    leechUpdate,
    finalNextDueAt,
    maximumStabilityDays,
    leechInfo,
  };
}

function withAdditionalLearningEventMetadata(
  prepared: PreparedLearningEvent,
  additions: Record<string, unknown>,
): PreparedLearningEvent {
  const existing = prepared.data.metadata;
  const metadata = existing && typeof existing === 'object' && !Array.isArray(existing)
    ? existing as unknown as Record<string, unknown>
    : {};
  return {
    ...prepared,
    data: {
      ...prepared.data,
      metadata: { ...metadata, ...additions } as Prisma.InputJsonValue,
    },
  };
}

function withMemoryProjectionIdentity(
  prepared: PreparedLearningEvent,
  input: {
    writeTransport: ReviewWriteContext['transport'];
    disposition: 'applied' | 'history_only';
    memorySequence: number | null;
    maximumStabilityDays: number;
    maximumReviewIntervalDays?: number;
    selfAssessmentOnly?: boolean;
    studyDayBoundaryOffsetMinutes: number;
    liked: boolean;
    reviewWeight?: 'light_recognition';
  },
): PreparedLearningEvent {
  return {
    ...prepared,
    data: {
      ...prepared.data,
      origin: input.writeTransport === 'mobile_sync' ? 'cohort_offline' : 'cohort_web',
      reviewKind: 'cohort_review',
      projectorVersion: MEMORY_PROJECTOR_VERSION,
      projectorMetadata: {
        policy: {
          version: MEMORY_PROJECTOR_VERSION,
          maximumStabilityDays: input.maximumStabilityDays,
          ...(input.selfAssessmentOnly ? { selfAssessmentOnly: true } : {}),
          ...(input.maximumReviewIntervalDays === undefined ? {} : {
            maximumReviewIntervalDays: input.maximumReviewIntervalDays,
          }),
          studyDayBoundaryOffsetMinutes: input.studyDayBoundaryOffsetMinutes,
        },
        preferenceSnapshot: { liked: input.liked },
        ...(input.reviewWeight ? { reviewWeight: input.reviewWeight } : {}),
      },
      memoryDisposition: input.disposition,
      memorySequence: input.memorySequence,
    },
  };
}

/**
 * Update struggle regions after a card review
 * - On failure: check if card is now stuck, add to region
 * - On success: remove from region, resolve interventions
 */
async function updateStruggleRegions(
  userId: string,
  cardId: string,
  rotation: string,
  quality: number,
  recentFailCount: number,
  responseTimeMs?: number
): Promise<void> {
  const isSuccess = quality >= 3;

  if (isSuccess) {
    // Remove from struggle region on success
    await removeFromStruggleRegion(userId, cardId, rotation);
    // Resolve any pending interventions
    await resolveIntervention(userId, cardId, quality, responseTimeMs ?? null);
  } else {
    // Check if card is now stuck
    const stuck = isCardStuck(recentFailCount, new Date());
    if (stuck.isStuck) {
      // Add to struggle region
      await addToStruggleRegion(
        userId,
        cardId,
        rotation,
        recentFailCount,
        responseTimeMs
      );
    }
  }
}

/**
 * Queue scaffolding content when a card is failed.
 *
 * Two-pronged scaffolding:
 * 1. Simpler cloze cards (existing) — build foundational recall
 * 2. Related MCQs with explanations (new) — teach WHY, not just WHAT
 *
 * The MCQ scaffolding is the key improvement: MCQ explanations provide
 * the teaching that a student needs after failing a cloze card. Without
 * this, the student just sees more tests without understanding.
 */
/** Neighbours this close are rewordings of the failed card (a moved blank scores ~0.997), not scaffolds. */
const SCAFFOLD_NEAR_DUPLICATE_SIMILARITY = 0.95;
/** Wide enough that excluding siblings and rewordings still leaves real candidates. */
const SCAFFOLD_NEIGHBOURS = 10;
const SCAFFOLD_MAX_QUEUED = 5;
const DEFAULT_CARD_COMPLEXITY = 2;

interface FailedCard {
  id: string;
  rotation: string;
  complexity: number | null;
  variantGroupId: string | null;
  topics: string[];
}

async function queueScaffoldingCards(
  userId: string,
  failed: FailedCard,
  now: Date,
): Promise<void> {
  const { id: failedCardId, rotation, topics: failedCardTopics } = failed;
  const search = await searchSimilar(failedCardId, SCAFFOLD_NEIGHBOURS);
  const similarCards = search.neighbours;

  if (similarCards.length === 0) {
    // Nothing near the failed card at all is the strongest case of missing content: no simpler
    // card on that ground, because no card on it. Only a search of the card's own embedding can
    // say so. The same empty list comes back when the card has no embedding yet (nothing was
    // searched) or from the topic fallback, and recording those would turn unknown into demand.
    if (search.source === 'embedding') {
      await recordNoSimplerScaffoldGap(failed, { nearestSimilarity: 0, similarCount: 0 });
    }
    return;
  }

  // A scaffold is a SIMPLER card on the same ground: strictly lower complexity, from this rotation,
  // and not the same fact reworded. Owner, 2026-10-02: "If I keep rating something as wrong it means
  // we need more scaffolding material ... it can be quite repetitive, unhelpfully". Until this date
  // findSimilar never returned complexity, so `complexity ?? 2 <= 2` passed every neighbour. Measured
  // on 20 recently failed cards from live reviews: 100 cards queued, 73 no simpler than the miss, 16
  // from another rotation, 5 siblings or rewordings, 6 genuine scaffolds; a missed catheter-position
  // card queued five more catheter-position cards at the same level. Now: 12 scaffolds, 12 logged gaps.
  const failedComplexity = failed.complexity ?? DEFAULT_CARD_COMPLEXITY;
  const candidateIds = similarCards
    .filter((c) => (c.complexity ?? DEFAULT_CARD_COMPLEXITY) < failedComplexity)
    .filter((c) => c.similarity < SCAFFOLD_NEAR_DUPLICATE_SIMILARITY)
    .filter((c) => !(failed.variantGroupId && c.variantGroupId === failed.variantGroupId))
    .filter((c) => c.rotation === undefined || c.rotation === rotation)
    .map((c) => c.cardId);
  // The search ranges over every learner's private cards too; only this learner's own count.
  const cardIds = (await keepCardIdsVisibleTo(userId, candidateIds)).slice(0, SCAFFOLD_MAX_QUEUED);

  // Neighbours, but none simpler and different: the scaffold is missing.
  const hasScaffoldCards = cardIds.length > 0;
  if (!hasScaffoldCards) {
    await recordNoSimplerScaffoldGap(failed, {
      nearestSimilarity: similarCards[0].similarity,
      similarCount: similarCards.length,
    });
  }

  // Queue related MCQs — these have explanations that teach the concept
  if (failedCardTopics.length > 0) {
    try {
      const { prependCardsToQueue } = await import('@/lib/study-queue');
      // Find MCQ-backed cards on the same topics (MCQs have explanations)
      const relatedMcqCards = await findManyCards(ownerPrivateOrSharedCardScope(userId), {
        where: {
          rotation,
          cardType: 'mcq',
          deletedAt: null,
          topics: { hasSome: failedCardTopics },
          id: { not: failedCardId },
        },
        select: { id: true },
        take: 2,
      });

      if (relatedMcqCards.length > 0) {
        await prependCardsToQueue(
          userId,
          rotation,
          relatedMcqCards.map(c => c.id),
          { reason: 'reinforcement', insertOffset: 3, maxItems: 2 }
        );
      }
    } catch (error) {
      // Non-critical — scaffolding cards still queue below
      logger.warn('Failed to queue related MCQ scaffolds', {
        userId,
        failedCardId,
        error: String(error),
      });
    }
  }

  if (cardIds.length === 0) {
    return;
  }

  // Queue simpler cloze cards as due now (but respect daily cap)
  await prisma.cardProgress.createMany({
    data: cardIds.map((cardId) => ({
      userId,
      cardId,
      nextDueAt: now,
    })),
    skipDuplicates: true,
  });

  // For existing progress records, just make them due now if not already seen today
  const todayStart = getCourseDayStart(now);

  await prisma.cardProgress.updateMany({
    where: {
      userId,
      cardId: { in: cardIds },
      // Only update if not already seen 2x today
      OR: [
        { viewsTodayDate: null },
        { viewsTodayDate: { lt: todayStart } },
        { viewsToday: { lt: 2 } },
      ],
    },
    data: {
      nextDueAt: now,
    },
  });
}

/**
 * Log a scaffold gap: a learner missed this card and nothing simpler on the same ground was found
 * to step down to. These accumulate as demand signals for content creation, keyed to the failed
 * card's concept so repeated misses on one fact add up to one authoring ask.
 *
 * This is AUTHORING demand (simpler teaching material is missing), so it has its own gap type and
 * candidateCount counts qualifying scaffolds, which is none. It used to carry the neighbour count,
 * and scaffold:needs reads candidateCount > 0 as "a scaffold exists, it just wasn't served" (a
 * consumption gap): every one of these rows would have read as not a defect.
 */
async function recordNoSimplerScaffoldGap(
  failed: FailedCard,
  search: { nearestSimilarity: number; similarCount: number },
): Promise<void> {
  const [conceptId = null] = await getConceptIdsForCard(failed.id).catch(() => [] as string[]);
  await prisma.contentGap.create({
    data: {
      rotation: failed.rotation,
      gapType: SCAFFOLD_GAP_TYPES.failedCard,
      nearestSimilarity: search.nearestSimilarity,
      candidateCount: 0,
      conceptId,
    },
  });

  logger.info('Scaffold gap detected', {
    failedCardId: failed.id, rotation: failed.rotation, topics: failed.topics,
    similarCount: search.similarCount, scaffoldableCount: 0,
  });
}

async function prepareCardLearningEvent(input: {
  userId: string;
  cardId: string;
  rotation: string;
  week?: number;
  clusterId: string | null;
  variantGroupId: string | null;
  variantIndex: number | null;
  quality: number;
  responseMs: number | null;
  timestamp: Date;
  externalMetadata?: Record<string, unknown>;
  servedConceptId?: string | null;
  clientOperationId: string;
  writeContext: ReviewWriteContext;
}): Promise<PreparedLearningEvent> {
  const servedConceptId = persistableConceptId(input.servedConceptId);
  let conceptIds: string[] = servedConceptId ? [servedConceptId] : [];
  if (conceptIds.length === 0) {
    try {
      conceptIds = await getConceptIdsForCard(input.cardId);
    } catch (error) {
      // Concept links are derived context. Preserve the immutable event even if
      // enrichment is temporarily unavailable.
      logger.warn('Failed to resolve card concepts for learning event', {
        cardId: input.cardId,
        error: String(error),
      });
    }
  }

  // Build metadata: clusterId for cluster-mastery, variantGroupId/Index for
  // variant-collapse audit, plus any caller-provided context.
  const internalMetadata: Record<string, unknown> = {};
  if (input.clusterId) internalMetadata.clusterId = input.clusterId;
  if (input.variantGroupId) internalMetadata.variantGroupId = input.variantGroupId;
  if (input.variantIndex !== null) {
    internalMetadata.variantIndex = input.variantIndex;
  }

  return prepareLearningEvent({
    userId: input.userId,
    eventType: 'card_reviewed',
    sourceType: 'card',
    sourceId: input.cardId,
    quality: input.quality,
    responseMs: input.responseMs ?? undefined,
    conceptIds,
    rotation: input.rotation,
    week: input.week,
    metadata: mergeDecisionContext(
      Object.keys(internalMetadata).length > 0 ? internalMetadata : undefined,
      input.externalMetadata as DecisionContext | undefined
    ),
    clientOperationId: input.clientOperationId,
    deviceBucket: input.writeContext.deviceBucket,
    writeTransport: input.writeContext.transport,
    receivedAt: input.writeContext.receivedAt,
    timestampSource: input.writeContext.timestampSource,
    timestamp: input.timestamp,
  });
}
