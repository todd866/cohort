import { applyQuestionRowVariant, type ServingJurisdiction } from '@/lib/jurisdiction-variant-serving';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { keepCardIdsVisibleTo } from '@/lib/cards/read-repository.server';
import { findCardsForQuestion } from '@/lib/manifold';
import { expandTopicSet, normalizeTopic } from '@/lib/topics';
import { updateUserStreak } from '@/lib/stats';
import {
  applyLearningEventDerivedState,
  createPreparedLearningEvent,
  recordLearningEvent,
  getConceptIdsForQuestion,
  prepareLearningEvent,
} from '@/lib/learning';
import { logger } from '@/lib/logger';
import { userIdCanAccessRequestedRotations } from '@/lib/personal-rotation-access';
import { prependCardsToQueue } from '@/lib/study-queue';
import { EXAM_ONLY_ROTATIONS } from '@/lib/study/exam-only-modules';
import { statementScaffoldTag } from '@/lib/study/statement-scaffolds';
import { queueStatementScaffoldsForMiss } from './statement-scaffold-queue';
import { coerceScorableOptions, type ScorableOption } from '@/lib/question-validation';
import { scoreQuestionAnswer, type StatementFeedback } from './score-question-answer';
import { gradeTypeX, responseFormatOfOptions } from '@/lib/question-bank/statement-items';
import { mergeDecisionContext, type DecisionContext } from '@/lib/scheduler-observability';
import {
  buildRequestFingerprint,
  isRetryableReviewTransactionError,
  readOperationReplay,
  REVIEW_TRANSACTION_MAX_ATTEMPTS,
  SERIALIZABLE_REVIEW_TRANSACTION,
} from '@/lib/idempotency';
import type { ReviewWriteContext } from '@/lib/review/review-write-observability';
import { persistableConceptId } from '@/lib/knowledge/synthetic-concept';
import { isRawPublicUsmleQuestionIdentity } from '@/lib/usmle/raw-question-boundary';
import {
  PUBLIC_USMLE_STORED_QUESTION_SELECT,
  publicUsmleServingFingerprint,
  publicUsmleServingStateFailures,
} from '@/lib/usmle/public-serving-fingerprint';
import {
  CHECKED_IN_OPEN_USMLE_RELEASE,
  CHECKED_IN_OPEN_USMLE_RELEASE_IDS,
} from '@/lib/usmle/public-release-bundle';

/**
 * An in-process capability for the answer-safe Step 1 delivery contract.
 * Public-USMLE rows must never be graded through a generic question-id route.
 * A Symbol is intentionally not representable in JSON or forgeable from a
 * request body; the canonical Step 1 server path passes this exact identity.
 *
 * @internal
 */
export const PUBLIC_USMLE_DELIVERY_WRITE_CAPABILITY = Symbol(
  'public-usmle-delivery-write-capability',
);

/** @internal In-process capability for the bounded practice-exam writer hook. */
export const QUESTION_ATTEMPT_TRANSACTION_CAPABILITY = Symbol(
  'question-attempt-transaction-capability',
);

export type QuestionAttemptTransaction = Omit<
  typeof prisma,
  '$connect' | '$disconnect' | '$on' | '$transaction' | '$extends'
>;

export type QuestionAttemptTransactionContext = {
  userId: string;
  questionId: string;
  clientRequestId: string;
  selectedOption: string | null;
  isCorrect: boolean;
  correctOption: string;
  skipped: boolean;
  now: Date;
  question: {
    rotation: string | null;
    week: number | null;
    context: string | null;
    options: unknown;
  };
};

export type QuestionAttemptTransactionHook = {
  capability: typeof QUESTION_ATTEMPT_TRANSACTION_CAPABILITY;
  fingerprintKey: string;
  readReplay?: () => Promise<RecordQuestionAttemptResult | null>;
  beforeWrite: (
    tx: QuestionAttemptTransaction,
    context: QuestionAttemptTransactionContext,
  ) => Promise<
    | {
        kind: 'continue';
        afterWrite: (receipt: QuestionAttemptReceipt) => Promise<void>;
      }
    | { kind: 'return'; result: RecordQuestionAttemptResult }
  >;
};

export type RecordQuestionAttemptInput = {
  userId: string;
  questionId: string;
  clientRequestId: string;
  selectedOption: string | null; // null = skipped (didn't know)
  responseTimeMs?: number | null;
  /** Pre-reveal self-assessment: 1=guessing through 4=obvious. */
  confidence?: number | null;
  sessionType?: string | null;
  correctDisplayPosition?: number; // 0-indexed position correct answer was shown
  selectedDisplayPosition?: number | null; // 0-indexed position user clicked (null for skip)
  now?: Date;
  clientTimestampFingerprint?: string | null;
  metadata?: Record<string, unknown>;
  /** Server-authored concept selected for this exact delivery. Never trust a client value. */
  servedConceptId?: string | null;
  writeContext?: ReviewWriteContext;
  // Walk audit (Phase 1 of 2026-04-17-scheduler-walk-audit)
  sessionId?: string;
  batchId?: string;
  /** @internal Available only to the opaque public-USMLE delivery path. */
  publicUsmleDeliveryCapability?: typeof PUBLIC_USMLE_DELIVERY_WRITE_CAPABILITY;
  /** @internal Checked-in source fingerprint bound to the opaque delivery. */
  publicUsmleExpectedServingFingerprint?: string;
  /** @internal Original (unshuffled) correct label bound to the opaque delivery. */
  publicUsmleExpectedCorrectOption?: string;
  /** @internal Source-bound routing context for the immutable event. */
  publicUsmleExpectedRotation?: string;
  /** @internal Source-bound week; null is a deliberate value. */
  publicUsmleExpectedWeek?: number | null;
  /** @internal Source-bound explanation for the canonical receipt. */
  publicUsmleExpectedContext?: string;
  /** @internal In-process transaction capability for bounded writers. */
  transactionHook?: QuestionAttemptTransactionHook;
  /**
   * The reviewed state variant recorded when this question was served
   * (ServeDecision payload). Grading overlays the same variant, so a `differs`
   * key is marked the way it was shown. Absent/null: the base question.
   */
  servingJurisdiction?: ServingJurisdiction | null;
};

type RecordQuestionAttemptBackgroundInput = Omit<RecordQuestionAttemptInput, 'clientRequestId'> & {
  isCorrect: boolean;
  /** The learner declined to answer; the event is written NOT GRADED. */
  skipped?: boolean;
  /** @internal Owned practice-scaffold attempts manage remediation themselves. */
  skipRemediation?: boolean;
  /**
   * The fast path writes the canonical LearningEvent immediately so fresh
   * exclusion data is available before background work finishes.
   */
  skipLearningEvent?: boolean;
};

export type RecordQuestionAttemptOk = {
  ok: true;
  isCorrect: boolean;
  /** True when the learner declined to answer. isCorrect is false then, but it
   *  is not a wrong answer. Optional because a replayed receipt stored before
   *  this field existed has no value for it. */
  skipped?: boolean;
  correctOption: string;
  attemptNumber: number;
  explanation: string | null;
  conceptMastery: Array<{
    conceptId: string;
    conceptName: string;
    mastery: number;
    confidence: number;
  }>;
  remediationCards: Array<{ cardId: string; front: string; similarity: number }>;
  /** Statement items only: marks, and the scaffold for every statement missed. */
  statementFeedback?: StatementFeedback;
};

export type QuestionAttemptReceipt = Pick<
  RecordQuestionAttemptOk,
  'isCorrect' | 'skipped' | 'correctOption' | 'attemptNumber' | 'explanation' | 'statementFeedback'
>;

/**
 * Marks on a graded statement set, for the learning-event quality column and
 * metadata.statementMarks. Undefined for single-best-answer. A K-type item is
 * 4 or 0. Type X is the count of statements judged correctly. A skip is not
 * graded and must not call this.
 */
function statementSetQuality(
  options: unknown,
  selectedOption: string,
  isCorrect: boolean,
): number | undefined {
  const format = responseFormatOfOptions(options);
  if (format === 'sba') return undefined;
  if (format === 'typeX') return gradeTypeX(options, selectedOption)?.marks;
  return isCorrect ? 4 : 0;
}

/**
 * The server grade owns statementMarks. Credit reads that field, so a caller
 * value is overwritten on a statement set and removed on every other answer.
 */
function metadataWithStatementMarks(
  metadata: Record<string, unknown> | undefined,
  marks: number | undefined,
): Record<string, unknown> | undefined {
  const supplied = metadata != null && Object.prototype.hasOwnProperty.call(metadata, 'statementMarks');
  if (marks === undefined && !supplied) return metadata;
  const next: Record<string, unknown> = { ...metadata };
  if (marks === undefined) delete next.statementMarks;
  else next.statementMarks = marks;
  return next;
}

/** Generic remediation cards follow a statement set only at 2/4 or worse. */
function queuesGenericRemediation(
  options: unknown,
  selectedOption: string | null,
  isCorrect: boolean,
): boolean {
  if (selectedOption === null || responseFormatOfOptions(options) === 'sba') return !isCorrect;
  const marks = statementSetQuality(options, selectedOption, isCorrect);
  if (marks === undefined) return !isCorrect;
  return marks <= 2;
}

export type RecordQuestionAttemptDuplicate = {
  ok: true;
  deduped: true;
  receipt: QuestionAttemptReceipt | null;
};

export type RecordQuestionAttemptResult =
  | RecordQuestionAttemptOk
  | RecordQuestionAttemptDuplicate
  | {
      ok: false;
      status: number;
      error: string;
      code?: 'question_content_changed';
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function validTransactionHook(
  value: unknown,
): value is QuestionAttemptTransactionHook {
  if (!isRecord(value)
    || value.capability !== QUESTION_ATTEMPT_TRANSACTION_CAPABILITY
    || typeof value.fingerprintKey !== 'string'
    || value.fingerprintKey.length === 0
    || typeof value.beforeWrite !== 'function') {
    return false;
  }
  return value.readReplay === undefined || typeof value.readReplay === 'function';
}

/**
 * Fast path: Grade the answer and record the response.
 * Does NOT compute concept mastery or remediation cards (those are deferred).
 */
export async function recordQuestionAttemptFast(
  input: RecordQuestionAttemptInput
): Promise<RecordQuestionAttemptResult> {
  const { userId, questionId, clientRequestId } = input;
  const selectedOption = input.selectedOption?.toUpperCase() ?? null; // null = skipped
  const now = input.now ?? new Date();
  const writeContext: ReviewWriteContext = input.writeContext ?? {
    deviceBucket: 'unknown',
    transport: 'server',
    receivedAt: new Date(),
    timestampSource: input.now ? 'client_action' : 'server_received',
  };
  const responseTimeMs = input.responseTimeMs ?? undefined;
  const confidence = input.confidence ?? undefined;
  const sessionType = input.sessionType ?? undefined;
  const isPublicUsmleDelivery =
    input.publicUsmleDeliveryCapability === PUBLIC_USMLE_DELIVERY_WRITE_CAPABILITY;
  const transactionHook = input.transactionHook;

  if (!userId) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  if (!questionId) {
    return {
      ok: false,
      status: 400,
      error: 'questionId is required',
    };
  }

  if (!clientRequestId) {
    return { ok: false, status: 400, error: 'clientRequestId is required' };
  }

  if (transactionHook !== undefined && !validTransactionHook(transactionHook)) {
    return { ok: false, status: 400, error: 'Question attempt transaction hook is invalid' };
  }

  if (
    confidence !== undefined
    && (!Number.isInteger(confidence) || confidence < 1 || confidence > 4)
  ) {
    return {
      ok: false,
      status: 400,
      error: 'confidence must be an integer from 1 to 4',
    };
  }

  const hasPublicUsmleBinding = input.publicUsmleDeliveryCapability !== undefined
    || input.publicUsmleExpectedServingFingerprint !== undefined
    || input.publicUsmleExpectedCorrectOption !== undefined
    || input.publicUsmleExpectedRotation !== undefined
    || input.publicUsmleExpectedWeek !== undefined
    || input.publicUsmleExpectedContext !== undefined;
  const expectedServingFingerprint = input.publicUsmleExpectedServingFingerprint;
  const expectedCorrectOption = input.publicUsmleExpectedCorrectOption?.trim().toUpperCase();
  const expectedRotation = input.publicUsmleExpectedRotation;
  const expectedWeek = input.publicUsmleExpectedWeek;
  const expectedContext = input.publicUsmleExpectedContext;
  if (transactionHook !== undefined && isPublicUsmleDelivery) {
    return {
      ok: false,
      status: 400,
      error: 'Public USMLE delivery and question attempt transaction hook are mutually exclusive',
    };
  }
  if (
    hasPublicUsmleBinding
    && (
      !isPublicUsmleDelivery
      || !expectedServingFingerprint
      || !/^[a-f0-9]{64}$/.test(expectedServingFingerprint)
      || !expectedCorrectOption
      || !/^[A-Z]$/.test(expectedCorrectOption)
      || !expectedRotation
      || expectedWeek === undefined
      || !expectedContext
    )
  ) {
    return { ok: false, status: 400, error: 'Public USMLE delivery binding is invalid' };
  }
  if (CHECKED_IN_OPEN_USMLE_RELEASE_IDS.has(questionId) && !isPublicUsmleDelivery) {
    return { ok: false, status: 404, error: 'Question not found' };
  }
  if (
    isPublicUsmleDelivery
    && (
      !CHECKED_IN_OPEN_USMLE_RELEASE_IDS.has(questionId)
      || CHECKED_IN_OPEN_USMLE_RELEASE.questionFingerprints[questionId]
        !== expectedServingFingerprint
    )
  ) {
    return {
      ok: false,
      status: 409,
      code: 'question_content_changed',
      error: 'Question content changed after delivery',
    };
  }

  // Hook callers need replay detection before the mutable question read. The
  // ordinary path keeps its established fingerprint exactly as before.
  const hookRequestFingerprint = transactionHook
    ? buildRequestFingerprint('mcq_response', questionId, {
        selectedOption,
        responseTimeMs: responseTimeMs ?? null,
        sessionType: sessionType ?? null,
        ...(confidence !== undefined ? { confidence } : {}),
        correctDisplayPosition: input.correctDisplayPosition ?? null,
        selectedDisplayPosition: input.selectedDisplayPosition ?? null,
        clientTimestamp: input.clientTimestampFingerprint !== undefined
          ? input.clientTimestampFingerprint
          : input.now?.toISOString() ?? null,
        transactionHookFingerprintKey: transactionHook.fingerprintKey,
      })
    : null;
  if (transactionHook?.readReplay) {
    const replay = await transactionHook.readReplay();
    if (replay !== null) return replay;
  }

  // Preserve the generic writer's established outer authorization/preparation
  // path. Protected Step 1 uses this read only for routing/event context; its
  // source-bound grade is revalidated under a row lock before any write.
  const storedQuestion = await prisma.question.findUnique({
    where: { id: questionId },
    select: {
      id: true,
      // The variant overlay's drift fingerprint covers the stem; same row.
      stem: true,
      options: true,
      statements: true,
      context: true,
      rotation: true,
      week: true,
      moduleNodes: true,
    },
  });
  // Same pure overlay as serving (current-session-content). The protected
  // public Step 1 path is source-bound and never carries a state variant.
  const question = storedQuestion && !isPublicUsmleDelivery
    ? applyQuestionRowVariant(storedQuestion, input.servingJurisdiction).row
    : storedQuestion;
  if (!question) {
    return isPublicUsmleDelivery
      ? {
          ok: false,
          status: 409,
          code: 'question_content_changed',
          error: 'Question content changed after delivery',
        }
      : { ok: false, status: 404, error: 'Question not found' };
  }
  if (!isPublicUsmleDelivery && isRawPublicUsmleQuestionIdentity(question)) {
    return { ok: false, status: 404, error: 'Question not found' };
  }
  const { context, rotation, week } = question;
  // Personal-deck ownership does not gate the public Step 1 release. `usmle-step1`
  // is registered as a personal deck, so this check rejected every anonymous
  // visitor on cohort.md — the read path served them a question and the write
  // path then answered 404, making the public product unusable by anyone but the
  // deck owner.
  //
  // This is not a loosening: reaching here with `isPublicUsmleDelivery` already
  // required the id to be in the checked-in open release with a matching serving
  // fingerprint (the 409 above), so the only rows it could ever have protected
  // are MIT/FOSS by construction. Private Step 1 content never takes this branch —
  // it has no public capability, and is failed closed above.
  if (!isPublicUsmleDelivery
    && !await userIdCanAccessRequestedRotations(userId, [rotation ?? ''])) {
    return { ok: false, status: 404, error: 'Question not found' };
  }

  let isCorrect: boolean;
  let correctOption: string;
  let statementFeedback: StatementFeedback | undefined;
  if (isPublicUsmleDelivery) {
    correctOption = expectedCorrectOption!;
    isCorrect = selectedOption !== null && selectedOption === correctOption;
  } else {
    if (!Array.isArray(question.options)) {
      return { ok: false, status: 500, error: 'Question options are invalid' };
    }
    const options: ScorableOption[] = coerceScorableOptions(question.options);
    if (options.length < 4) {
      return { ok: false, status: 500, error: 'Question options are incomplete' };
    }
    const score = scoreQuestionAnswer(options, selectedOption, question.statements);
    if (!score.ok) {
      return { ok: false, status: score.error.startsWith('Type X') ? 400 : 500, error: score.error };
    }
    correctOption = score.correctOption;
    isCorrect = score.isCorrect;
    statementFeedback = score.statementFeedback;
  }
  // A skip is a decision not to answer, not a wrong answer. QuestionResponse
  // keeps isCorrect false (non-null column; SKIP marks it) so its readers
  // filter on selectedOption; the LearningEvent, whose isCorrect is nullable,
  // records a skip as NOT GRADED so every event reader that filters or
  // averages isCorrect sees no skip at all. Measured 2026-09-15: 42% of
  // recorded wrong answers were skips, and the rate scaled with volume.
  const skipped = selectedOption === null;
  // Statement-set marks ride on quality and on metadata.statementMarks.
  // Credit reads statementMarks only, so an anatomy mcq_attempted quality
  // stays a 0–5 grade. isCorrect stays 4/4, so retirement and the harder-rung
  // gate still require a fully correct set. A skip stays ungraded.
  const statementQuality = !isPublicUsmleDelivery && !skipped && selectedOption !== null
    ? statementSetQuality(question.options, selectedOption, isCorrect)
    : undefined;
  const eventMetadata = metadataWithStatementMarks(
    skipped ? { ...input.metadata, skipped: true } : input.metadata,
    statementQuality,
  );

  const requestFingerprint = transactionHook
    ? hookRequestFingerprint!
    : buildRequestFingerprint('mcq_response', questionId, {
        selectedOption,
        responseTimeMs: responseTimeMs ?? null,
        sessionType: sessionType ?? null,
        // Preserve the pre-confidence fingerprint for existing callers that omit
        // the field, while binding every explicitly captured confidence value.
        ...(confidence !== undefined ? { confidence } : {}),
        correctDisplayPosition: input.correctDisplayPosition ?? null,
        selectedDisplayPosition: input.selectedDisplayPosition ?? null,
        clientTimestamp: input.clientTimestampFingerprint !== undefined
          ? input.clientTimestampFingerprint
          : input.now?.toISOString() ?? null,
        ...(isPublicUsmleDelivery ? {
          publicUsmleExpectedServingFingerprint: expectedServingFingerprint!,
          publicUsmleExpectedCorrectOption: expectedCorrectOption!,
        } : {}),
      });

  const walkContext: DecisionContext = {};
  if (input.sessionId) walkContext.sessionId = input.sessionId;
  if (input.batchId) walkContext.batchId = input.batchId;

  const servedConceptId = persistableConceptId(input.servedConceptId);
  let conceptIds: string[] = servedConceptId ? [servedConceptId] : [];
  if (conceptIds.length === 0) {
    try {
      conceptIds = await getConceptIdsForQuestion(questionId);
    } catch (error) {
      // Concept links are derived context; preserve the canonical attempt/event
      // pair even when enrichment is temporarily unavailable.
      logger.warn('Failed to resolve question concepts for learning event', {
        questionId,
        error: String(error),
      });
    }
  }
  // Prepare the immutable event before opening the short row-lock transaction.
  // For public Step 1, every mutable field comes from the signed delivery
  // binding and content version lookup is deliberately disabled. The locked
  // read below must match this complete snapshot before the first write.
  const preparedLearningEvent = await prepareLearningEvent({
    userId,
    eventType: 'mcq_attempted',
    sourceType: 'question',
    sourceId: questionId,
    isCorrect: skipped ? null : isCorrect,
    ...(statementQuality !== undefined ? { quality: statementQuality } : {}),
    responseMs: responseTimeMs,
    conceptIds,
    metadata: mergeDecisionContext(eventMetadata, walkContext),
    clientOperationId: clientRequestId,
    deviceBucket: writeContext.deviceBucket,
    writeTransport: writeContext.transport,
    receivedAt: writeContext.receivedAt,
    timestampSource: writeContext.timestampSource,
    rotation: isPublicUsmleDelivery ? expectedRotation : rotation ?? undefined,
    week: isPublicUsmleDelivery ? expectedWeek ?? undefined : week ?? undefined,
    timestamp: now,
    ...(isPublicUsmleDelivery ? {
      contentHash: expectedServingFingerprint!,
      skipContentVersionResolution: true,
    } : {}),
  });
  let receipt: QuestionAttemptReceipt | null = null;
  let lastTransactionError: unknown;

  for (let transactionAttempt = 1; transactionAttempt <= REVIEW_TRANSACTION_MAX_ATTEMPTS; transactionAttempt++) {
    try {
      const outcome = await prisma.$transaction(async (tx) => {
        const transactionContext = isPublicUsmleDelivery ? expectedContext! : context;
        let afterWrite: (receipt: QuestionAttemptReceipt) => Promise<void> = async () => {};
        if (transactionHook) {
          const hookDecision = await transactionHook.beforeWrite(
            tx as QuestionAttemptTransaction,
            {
              userId,
              questionId,
              clientRequestId,
              selectedOption,
              isCorrect,
              correctOption,
              skipped,
              now,
              question: {
                rotation: rotation ?? null,
                week: week ?? null,
                context: context ?? null,
                options: question.options,
              },
            },
          );
          if (hookDecision?.kind === 'return') {
            return { kind: 'return' as const, result: hookDecision.result };
          }
          if (hookDecision?.kind !== 'continue' || typeof hookDecision.afterWrite !== 'function') {
            throw new Error('Question attempt transaction hook returned an invalid decision');
          }
          afterWrite = hookDecision.afterWrite;
        }
        // Public Step 1 grading is delivery-bound. Lock before the full read so
        // no content update can cross the fingerprint check/write boundary.
        if (isPublicUsmleDelivery) {
          await tx.$queryRaw(
            Prisma.sql`SELECT "id" FROM "Question" WHERE "id" = ${questionId} FOR SHARE`,
          );
        }

        if (isPublicUsmleDelivery) {
          const lockedQuestion = await tx.question.findUnique({
            where: { id: questionId },
            select: PUBLIC_USMLE_STORED_QUESTION_SELECT,
          });
          if (
            !lockedQuestion
            || !isRawPublicUsmleQuestionIdentity(lockedQuestion)
            || publicUsmleServingStateFailures(lockedQuestion).length > 0
            || publicUsmleServingFingerprint(lockedQuestion) !== expectedServingFingerprint
            || lockedQuestion.rotation !== expectedRotation
            || lockedQuestion.week !== expectedWeek
            || lockedQuestion.context !== expectedContext
          ) {
            return {
              kind: 'failure' as const,
              result: {
                ok: false as const,
                status: 409,
                code: 'question_content_changed' as const,
                error: 'Question content changed after delivery',
              },
            };
          }
          if (!Array.isArray(lockedQuestion.options)) {
            return {
              kind: 'failure' as const,
              result: {
                ok: false as const,
                status: 409,
                code: 'question_content_changed' as const,
                error: 'Question content changed after delivery',
              },
            };
          }
          const lockedOptions: ScorableOption[] = coerceScorableOptions(
            lockedQuestion.options,
          );
          // Same scorer as the first pass, so no format can be scored one
          // way and verified another (statement items included).
          const lockedScore = scoreQuestionAnswer(lockedOptions, selectedOption, null);
          const lockedFormatIsSba = responseFormatOfOptions(lockedOptions) !== 'typeX';
          const lockedSelected = selectedOption === null || !lockedFormatIsSba
            ? true
            : lockedOptions.some((option) => option.label.trim().toUpperCase() === selectedOption);
          if (
            !lockedScore.ok
            || lockedScore.correctOption.trim().toUpperCase() !== expectedCorrectOption
            || !lockedSelected
            || lockedScore.isCorrect !== isCorrect
          ) {
            return {
              kind: 'failure' as const,
              result: {
                ok: false as const,
                status: 409,
                code: 'question_content_changed' as const,
                error: 'Question content changed after delivery',
              },
            };
          }
        }

        // Pending never commits independently: marker, response, and completed
        // receipt are one atomic unit.
        const operation = await tx.syncOperation.create({
          data: {
            userId,
            clientOperationId: clientRequestId,
            operationType: 'mcq_response',
            status: 'pending',
            requestFingerprint,
          },
          select: { id: true },
        });

        const previous = await tx.questionResponse.aggregate({
          where: { userId, questionId },
          _max: { attemptNumber: true },
        });
        const attemptNumber = (previous._max.attemptNumber ?? 0) + 1;

        await tx.questionResponse.create({
          data: {
            userId,
            questionId,
            selectedOption: selectedOption ?? 'SKIP', // Store SKIP for skipped questions
            isCorrect,
            responseTimeMs,
            confidence,
            sessionType,
            createdAt: now,
            attemptNumber,
            correctDisplayPosition: input.correctDisplayPosition,
            selectedDisplayPosition: input.selectedDisplayPosition,
          },
        });

        const day = new Date(now);
        day.setHours(0, 0, 0, 0);
        const stats = await tx.dailyStats.upsert({
          where: { userId_date: { userId, date: day } },
          update: {
            quizzesTaken: { increment: 1 },
            studyTimeMs: responseTimeMs ? { increment: responseTimeMs } : undefined,
          },
          create: {
            userId,
            date: day,
            quizzesTaken: 1,
            cardsReviewed: 0,
            cardsCorrect: 0,
            pagesViewed: 0,
            studyTimeMs: responseTimeMs ?? 0,
            studyTimeMin: 0,
          },
        });
        if (responseTimeMs) {
          await tx.dailyStats.update({
            where: { id: stats.id },
            data: { studyTimeMin: Math.ceil(stats.studyTimeMs / 60000) },
          });
        }

        // Mode A: the immutable event commits with the response and receipt.
        await createPreparedLearningEvent(tx, preparedLearningEvent);

        const completedReceipt: QuestionAttemptReceipt = {
          isCorrect,
          skipped,
          correctOption,
          attemptNumber,
          explanation: transactionContext,
          ...(statementFeedback ? { statementFeedback } : {}),
        };
        await afterWrite(completedReceipt);
        await tx.syncOperation.update({
          where: { id: operation.id },
          data: { status: 'completed', result: completedReceipt },
        });
        return {
          kind: 'success' as const,
          receipt: completedReceipt,
        };
      }, SERIALIZABLE_REVIEW_TRANSACTION);
      if (outcome.kind === 'failure' || outcome.kind === 'return') return outcome.result;
      receipt = outcome.receipt;
      break;
    } catch (error) {
      lastTransactionError = error;
      if (!isRetryableReviewTransactionError(error)) throw error;

      // A concurrent delivery answer may have committed while this transaction
      // retried. Its immutable receipt wins even if retry telemetry changed.
      if (transactionHook?.readReplay) {
        const deliveryReplay = await transactionHook.readReplay();
        if (deliveryReplay !== null) return deliveryReplay;
      }

      const replay = await readOperationReplay<QuestionAttemptReceipt>({
        userId,
        clientRequestId,
        operationType: 'mcq_response',
        requestFingerprint,
      });
      if (replay.kind === 'completed') {
        return { ok: true, deduped: true, receipt: replay.result };
      }
      if (replay.kind === 'conflict') {
        return { ok: false, status: 409, error: 'clientRequestId was already used for a different response' };
      }
      if (replay.kind === 'incomplete') {
        return { ok: false, status: 503, error: 'Response is still being recorded; retry with the same clientRequestId' };
      }
      // No marker means this was an attempt-number/serialization race. Retry
      // the max+1 allocation; the unique constraint remains authoritative.
      if (transactionAttempt === REVIEW_TRANSACTION_MAX_ATTEMPTS) throw error;
    }
  }

  if (!receipt) {
    throw lastTransactionError ?? new Error('Question response transaction failed');
  }

  // Mode B derived state is rebuildable and best-effort after the immutable
  // event and canonical response have committed.
  try {
    await applyLearningEventDerivedState(preparedLearningEvent);
  } catch (err) {
    logger.error('Failed to update derived question learning state', {
      userId,
      questionId,
      error: String(err),
    });
  }

  // A statement-set miss arms the scaffolds for the statements it got wrong
  // before the grade returns, not in after(): the learner's next refill can be
  // requested the moment they press Continue, and it must find them armed.
  // Committed grades only (a replay returned above); a skip is not graded; an
  // owned practice follow-up manages its own next step. Never fails the grade.
  // Armed on the server's clock, not the client's action time: a device clock
  // running fast would make the scaffold due in the server's future, and the
  // next refill would miss it.
  if (!receipt.isCorrect && !receipt.skipped && !transactionHook && !isPublicUsmleDelivery
    && statementScaffoldTag(rotation)
    && responseFormatOfOptions(question.options) !== 'sba') {
    try {
      await queueStatementScaffoldsForMiss({
        userId,
        question: { id: questionId, rotation, options: question.options, statements: question.statements },
        selectedOption,
        now: new Date(),
      });
    } catch (err) {
      logger.error('Failed to queue statement scaffolds', { userId, questionId, error: String(err) });
    }
  }

  return {
    ok: true,
    ...receipt,
    conceptMastery: [], // Computed in background
    remediationCards: [], // Computed in background
  };
}

/**
 * Background work: Update concept state, daily stats, and find remediation cards.
 * This runs after the response is sent to the user.
 */
export async function recordQuestionAttemptBackground(
  input: RecordQuestionAttemptBackgroundInput
): Promise<void> {
  const { userId, questionId, isCorrect } = input;
  const responseTimeMs = input.responseTimeMs ?? undefined;
  const now = input.now ?? new Date();

  try {
    // Fetch question for context
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      select: { id: true, rotation: true, week: true, topics: true, options: true },
    });

    if (!question) return;

    if (!input.skipLearningEvent) {
      // Snapshot predicted recall for observability before updating concept state
      const servedConceptId = persistableConceptId(input.servedConceptId);
      const conceptIds = servedConceptId
        ? [servedConceptId]
        : await getConceptIdsForQuestion(questionId);
      let predictedRecall: number | undefined;
      if (conceptIds.length > 0) {
        const conceptState = await prisma.conceptState.findFirst({
          where: { userId, conceptId: conceptIds[0] },
          select: { recallProbability: true },
        });
        predictedRecall = conceptState?.recallProbability ?? undefined;
      }

      // Update ConceptState via unified learning event (single write path)
      const bgWalkContext: DecisionContext = {};
      if (input.sessionId) bgWalkContext.sessionId = input.sessionId;
      if (input.batchId) bgWalkContext.batchId = input.batchId;

      const backgroundQuality = input.skipped || input.selectedOption == null
        ? undefined
        : statementSetQuality(question.options, input.selectedOption, isCorrect);
      await writeLearningEventForQuestion(
        userId,
        questionId,
        question.rotation,
        input.skipped ? null : isCorrect,
        responseTimeMs,
        now,
        mergeDecisionContext(
          metadataWithStatementMarks(
            { ...input.metadata, predictedRecall, ...(input.skipped ? { skipped: true } : {}) },
            backgroundQuality,
          ),
          bgWalkContext,
        ),
        { conceptIds, ...(backgroundQuality !== undefined ? { quality: backgroundQuality } : {}) },
      );
    }

    // DailyStats committed with the response/event/receipt in the fast path.
    // Streak is derived and can be recomputed, so it remains background work.
    await updateUserStreak(userId);

    // Queue related cards for a graded wrong answer. Skips are not graded, and
    // owned practice-scaffold attempts manage their own follow-up progression.
    // Exam-only modules are the exception: the fast path already armed the
    // scaffolds of the statements the learner got wrong, and their sessions
    // admit no other card, so a vector-similar card could never be served
    // there; it would only make an unrelated card due in another module.
    if (!input.skipped && !input.skipRemediation
      && queuesGenericRemediation(question.options, input.selectedOption, isCorrect)
      && !EXAM_ONLY_ROTATIONS.has(question.rotation)) {
      const remediationCardIds = await findAndQueueRemediationCards(userId, question, now);
      if (remediationCardIds.length > 0 && question.rotation) {
        await prependCardsToQueue(userId, question.rotation, remediationCardIds);
      }
    }
  } catch (error) {
    logger.error('Background question attempt processing failed', { error: String(error), userId });
  }
}

/**
 * Find related cards and queue them for review.
 * Wrong answers: queue immediately for remediation
 */
async function findAndQueueRemediationCards(
  userId: string,
  question: {
    id: string;
    rotation: string;
    topics: string[];
  },
  now: Date
): Promise<string[]> {
  const dueAt = now;
  let remediationCardIds: string[] = [];

  try {
    // Try vector similarity first
    const similarCards = await findCardsForQuestion(question.id, 5, 0.4);
    // The search ranges over every learner's private cards too; only this learner's own count.
    remediationCardIds = await keepCardIdsVisibleTo(userId, similarCards.filter((c) => !!c.front).map((c) => c.cardId));

    if (remediationCardIds.length > 0) {
      const metas = await prisma.card.findMany({
        where: { id: { in: remediationCardIds }, deletedAt: null },
        select: { id: true, complexity: true },
      });
      const byId = new Map(metas.map((m) => [m.id, m.complexity]));

      // Prefer simpler cards. Cap at 1 (was 5) — every wrong question used
      // to bump 5 cards' nextDueAt to "now," polluting the next session's
      // top-of-queue with up to 5×wrong-count items and starving coverage.
      // One scaffold per wrong question is enough; if user gets it wrong again,
      // we'll spawn another on the next attempt.
      remediationCardIds = remediationCardIds
        .sort((a, b) => (byId.get(a) ?? 2) - (byId.get(b) ?? 2))
        .slice(0, 1);
    }

    // Fallback to topic matching
    if (remediationCardIds.length === 0) {
      const TOPIC_STOPLIST = new Set([
        'management',
        'diagnosis',
        'interpretation',
        'mechanism',
        'calculation',
        'monitoring',
      ]);

      const rawTopics = (question.topics ?? [])
        .filter((t) => typeof t === 'string')
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && !t.startsWith('_'));

      const questionTopics = rawTopics.filter((t) => !TOPIC_STOPLIST.has(normalizeTopic(t)));
      const queryTopics = questionTopics.length > 0 ? expandTopicSet(questionTopics) : [];

      if (questionTopics.length > 0) {
        const candidateCards = await prisma.card.findMany({
          where: {
            rotation: question.rotation,
            deletedAt: null,
            topics: { hasSome: queryTopics },
          },
          select: {
            id: true,
            topics: true,
            complexity: true,
          },
          take: 40,
        });

        const qTopicSet = new Set(questionTopics.map(normalizeTopic).filter(Boolean));

        const scored = candidateCards
          .map((c) => {
            const cTopics = Array.isArray(c.topics) ? c.topics : [];
            const cTopicSet = new Set(cTopics.map(normalizeTopic).filter(Boolean));
            const intersection = [...cTopicSet].filter((t) => qTopicSet.has(t));
            const union = new Set([...qTopicSet, ...cTopicSet]);
            const jaccard = union.size === 0 ? 0 : intersection.length / union.size;
            const complexityBoost = c.complexity <= 1 ? 0.18 : c.complexity === 2 ? 0.08 : 0;
            return { id: c.id, score: Math.min(1, jaccard + complexityBoost), complexity: c.complexity };
          })
          .filter((c) => c.score >= 0.25)
          .sort((a, b) => {
            if (a.complexity !== b.complexity) return a.complexity - b.complexity;
            return b.score - a.score;
          })
          .slice(0, 1);

        remediationCardIds = scored.map((c) => c.id);
      }
    }

    // Queue related cards (the topic fallback above also reads every learner's cards).
    remediationCardIds = await keepCardIdsVisibleTo(userId, remediationCardIds);
    if (remediationCardIds.length > 0) {
      await prisma.cardProgress.createMany({
        data: remediationCardIds.map((cardId) => ({ userId, cardId, nextDueAt: dueAt })),
        skipDuplicates: true,
      });

      await prisma.cardProgress.updateMany({
        where: {
          userId,
          cardId: { in: remediationCardIds },
          suppressed: false,
          status: { not: 'retired' },
        },
        data: { nextDueAt: dueAt },
      });
    }
    return remediationCardIds;
  } catch (error) {
    logger.warn('Failed to find remediation cards', { error: String(error) });
  }
  return [];
}

async function writeLearningEventForQuestion(
  userId: string,
  questionId: string,
  rotation: string | undefined,
  /** Null = not graded (a skip). */
  isCorrect: boolean | null,
  responseMs: number | undefined,
  timestamp: Date,
  externalMetadata?: Record<string, unknown>,
  opts?: { week?: number; skipDbLookup?: boolean; conceptIds?: string[]; quality?: number },
): Promise<void> {
  const conceptIds = opts?.conceptIds ?? await getConceptIdsForQuestion(questionId);

  let resolvedRotation = rotation;
  let resolvedWeek = opts?.week;

  // Fetch rotation/week from DB only when not already provided (background path passes these;
  // fast path passes skipDbLookup=true to avoid a redundant round-trip)
  if (!opts?.skipDbLookup && (resolvedRotation === undefined || resolvedWeek === undefined)) {
    const question = await prisma.question.findUnique({
      where: { id: questionId },
      select: { week: true, rotation: true },
    });
    resolvedRotation = resolvedRotation ?? question?.rotation ?? undefined;
    resolvedWeek = resolvedWeek ?? question?.week ?? undefined;
  }

  await recordLearningEvent({
    userId,
    eventType: 'mcq_attempted',
    sourceType: 'question',
    sourceId: questionId,
    isCorrect,
    ...(opts?.quality !== undefined ? { quality: opts.quality } : {}),
    responseMs,
    conceptIds,
    rotation: resolvedRotation,
    week: resolvedWeek,
    metadata: externalMetadata,
    timestamp,
  });
}
