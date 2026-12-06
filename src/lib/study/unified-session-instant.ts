import { orderSessionPrepCandidates, prepModalityBudgets } from './session-prep-allocation';
import { matchesResolvedMedia, mediaCandidateLimit } from './media-review';
import { passSetIntakeEnabled, preferPassSetFacts } from '@/lib/knowledge/pass-set';
import { passSetForPool } from '@/lib/knowledge/pass-set-inputs';
import { itemExcludedByMediaPreferences } from './review-media-preferences';
import { loadInstantMediaCandidateIds } from './media-review-candidates';
import { applyReviewChallengeWave } from './review-challenge';
import { nudgeInstantChallenge } from './review-challenge-instant';
import { NextResponse, after } from 'next/server';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { shuffle } from '@/lib/utils/shuffle';
import { getExcludedQuestionIds, getQuestionOptions, type DisplayOption } from '@/lib/question-bank';
import { getOpenIssueExclusions } from '@/lib/content-quality/open-issue-exclusions';
import {
  admitMasteredWithinBudget,
  freshnessTier,
  heldHarderSiblingIds,
  partitionByFreshness,
  resolveRetirementPolicy,
  retiredQuestionIds as computeRetiredQuestionIds,
  type QuestionFamiliarity,
} from '@/lib/knowledge/question-retirement';
import { loadHarderSiblingMap } from '@/lib/knowledge/harder-sibling-map.server';
import { guardRetiredAtEgress } from './instant-egress-retirement';
import { loadQuestionFamiliarity } from '@/lib/knowledge/bulk-candidates';
import {
  prioritizeLeastRecentlyServedContrastSiblings,
  questionSuppressionKey,
} from '@/lib/knowledge/variant-suppression';
import type { OptionCombination } from '@/lib/question-bank/types';
import type { UnifiedItem, SessionContext } from './unified-session-types';
import {
  filterCardsAtDueEgress,
  selectInstantQuestionCandidates,
  logExposures,
  orderEaseIn,
  selectRotatingVariants,
} from './unified-session-helpers';
import { logSessionDiagnostic } from './unified-session-diagnostics';
import { viewerMayServeImportedRung } from './imported-rung-access';
import { runSessionCacheRefresh } from './unified-session-cache-refresh';
import { enrichItemsWithWalkMetadata, tierFromComplexity, tierFromQuestionDifficulty } from '@/lib/audit/walk-metadata';
import { breakModalityRuns } from '@/lib/knowledge/modality-guard';
import { planPreemptiveScaffoldInsertions } from '@/lib/knowledge/preemptive-scaffold';
import {
  scoreOrderedPairwiseDistances,
  type EmbeddingItemTable,
  type EmbeddingItemIdColumn,
} from '@/lib/manifold/scoring';
import { questionImageIsPrompt, resolveImage } from '@/lib/figures/resolve';
import { resolveImageAlternatives } from '@/lib/figures/resolve-alternatives';
import {
  INSTANT_OVERDUE_FIRST_POLICY,
  dueCardCount,
  instantCardOrderMode,
  orderCardsOverdueFirst,
  type InstantCardProgress,
} from './instant-card-order';
import { writeLiveServeDecisions } from './serve-decision-write';
import { learnerItemPredictionFor } from './learner-item-prediction-load';
import { instantSelectionRecord, type InstantSelectionFacts } from './serve-selection';
import { shadowCardMetaFromSources, shadowDeliveredCards } from './repetition-slot-shadow';
import { loadCurrentSessionContent, sessionSourceKey, withCurrentSessionBody } from './current-session-content';
import { resolveClipsForSession } from '@/lib/video/clip-access';
import type { ClipPromptData } from '@/components/review/clip-role';
import { filterDuplicateCardVariantGroups } from './unified-session-cache-helpers';
import { isUsableQuestion } from '@/lib/question-validation';
import { filterDeliverableReinforcementCardRows } from '@/lib/usmle/reinforcement-card-delivery';
import { findManyCards, ownerPrivateOrSharedCardScope } from '@/lib/cards/read-repository.server';
import { buildClinicalThreadAnchors } from '@/lib/knowledge/concept-thread-history';
import { bindPracticeScaffoldDelivery, reconcileCompletedPracticeScaffolds } from '@/lib/practice-exam/follow-up-scaffold.server';
import { choosePracticeScaffoldTarget, prepareInstantPracticeScaffold } from './practice-scaffold-selection';
import { EXAM_ONLY_ROTATIONS, isNativeExamScaffold } from './exam-only-modules';
import { reviewLearningPolicy } from './review-learning-policy';
import { getReviewLearningGap } from './review-learning-gap.server';
import { orderByDeckStrands, sessionItemStrandIdentity, type StrandIdentity } from './deck-strand-mix';
import {
  CONCEPT_THREAD_MAX_AGE_MS,
  CONCEPT_THREAD_POLICY_VERSION,
  prepareConceptThreadMatcher,
  type ClinicalThreadAnchor,
  type ConceptThreadMatch,
} from '@/lib/knowledge/concept-thread-policy';

/** Bound on the variant-sibling point lookup so it cannot grow into a scan. */
const INSTANT_VARIANT_LOOKUP_CAP = 1500;

/**
 * Cap on card ids whose due clocks are read for the overdue-first order. Past
 * it the remaining cards are treated as unseen (the old shuffle), never as an
 * error. A point lookup on the (cardId, userId) unique index.
 */
const INSTANT_PROGRESS_LOOKUP_CAP = 4000;

const INSTANT_CONCEPT_THREAD_EVENT_LIMIT = 800;

interface InstantProgressRow {
  cardId: string;
  nextDueAt?: Date | null;
  suppressed?: boolean;
  flagged?: boolean;
  status?: string;
  leechSuppressedUntil?: Date | null;
}
const INSTANT_CONCEPT_THREAD_ANCHOR_LIMIT = 24;

/**
 * Fast path: no cache → return static cards instantly, compute manifold in background.
 * Next request will hit the freshly-populated cache (~50ms).
 * Guests also use this path — no point running the full manifold for cookie-tracked users.
 * Returns null if scheduler-only filters are active or not enough static content
 * (falls through to manifold). Difficulty and topic filters are safe on static
 * content because both are carried by the checked-in content map.
 * `feedMode=new-only` is also safe here: the 24h window is replaced with the
 * all-time CardProgress / QuestionResponse exclusion the manifold already uses,
 * so a new-only learner is not sent through a 20–30s live build just for having New-only on.
 *
 * CROSS-SOURCE REQUESTS ARE SERVED NATIVE-ONLY, NOT REFUSED. This lane used to
 * decline outright whenever another source (AnKing, Malleus) was blended in,
 * which meant the users who had configured the product most were the only ones
 * who never got the fast path: a cache miss sent them straight into the full
 * manifold build, which takes longer than the function limit allows and is
 * therefore killed. Serving this rotation's own cards immediately is strictly
 * better than serving nothing — a CAH user gets CAH — and the background
 * refresh below produces the properly blended queue for the next request.
 */
export function instantDeclineReason(ctx: SessionContext): string | null {
  if (ctx.noCache) return 'noCache';
  // `type=question` (MCQ-only review) is served here, not declined. Declining
  // it sent the request into the full manifold build that the function limit
  // kills, so the mode was unusable for exactly the rotations it is asked for.
  // The lane already builds its card and question pools separately, so honouring
  // it is a narrowing — no extra query, no extra work. `card`/`group` keep the
  // decline: neither has a question-free selection contract here yet.
  if (ctx.typeFilter && ctx.typeFilter !== 'question') return `type:${ctx.typeFilter}`;
  if (ctx.modulesFilter) return `modules:${ctx.modulesFilter}`;
  // A cluster scope is a hard promise ("these cards, none others"), not a
  // preference like topics. This lane builds its pools from the cached queue
  // rather than the scoped query, so it declines rather than risk serving
  // outside the square the learner clicked.
  if (ctx.clusterFilter) return `cluster:${ctx.clusterFilter}`;
  if (ctx.mode) return `mode:${ctx.mode}`;
  return null;
}

function requestedTopicSet(topicsFilter: string | null): Set<string> {
  return new Set(
    (topicsFilter ?? '')
      .split(',')
      .map((topic) => topic.trim().toLowerCase())
      .filter(Boolean),
  );
}

function matchesRequestedTopics(
  topics: readonly string[] | null | undefined,
  requestedTopics: ReadonlySet<string>,
): boolean {
  if (requestedTopics.size === 0) return true;
  return topics?.some((topic) => requestedTopics.has(topic.toLowerCase())) ?? false;
}

export async function tryInstantSession(
  ctx: SessionContext,
  options: { practiceScaffoldOnly?: boolean } = {},
): Promise<NextResponse | null> {

  // The instant pool has no personal topic allocation. Use the shared focused
  // cache/manifold builder, while preserving exact requested scaffold delivery.
  if (ctx.simulationFocus && !options.practiceScaffoldOnly) return null;
  const declineReason = instantDeclineReason(ctx);
  if (declineReason) {
    logSessionDiagnostic(ctx, {
      path: 'instant',
      itemCount: 0,
      totalMs: +(performance.now() - ctx.t0).toFixed(1),
      cacheState: 'skipped',
      extra: { declineReason },
    });
    return null;
  }

  const requestedTopics = requestedTopicSet(ctx.topicsFilter);
  const candidateLimit = mediaCandidateLimit(ctx.batchSize, ctx.media);
  const mediaIds = await loadInstantMediaCandidateIds(ctx);
  // MCQ-only review. Every card lane below is skipped rather than filtered out
  // afterwards — including the pre-emptive scaffold pass, which injects cards
  // AFTER the pool is built and would otherwise put cards in a card-free mode
  // (see .claude/rules/repetition-guards.md: every post-pool injector is its
  // own hole). Skipping the lanes also drops their queries, so this mode is
  // strictly cheaper than mixed, never slower.
  const learningPolicy = reviewLearningPolicy(ctx.reviewChallenge?.level);
  const questionsOnly = options.practiceScaffoldOnly
    || ctx.typeFilter === 'question'
    || learningPolicy.questionsOnly;

  // Lightweight exclusion: recently reviewed/exposed cards + answered questions (24h/48h).
  // Prevents serving the same cards after a page reload. Runs one indexed query — fast.
  const recentExcludedCardIds = new Set(ctx.clientExcludeCardSet);
  const recentExcludedQuestionIds = new Set(ctx.clientExcludeQuestionSet);

  // Flagged (open-issue) content must never be served — even on the fast path,
  // even to guests. The manifold/cache paths exclude it; the instant path used
  // to leak it, so flagging didn't actually stop serving the broken item.
  // Mirrors servable-pool's resilient fetch (empty sets on failure).
  const openIssue = await getOpenIssueExclusions().catch(() => ({
    cardIds: new Set<string>(),
    questionIds: new Set<string>(),
  }));
  for (const id of openIssue.questionIds) recentExcludedQuestionIds.add(id);

  // PHASE MARKS. `tInstantEnd - tAuthEnd` was one opaque block, and on
  // 2026-09-14 a slow session spent almost all of its time inside it unattributed — the
  // event said "the instant lane was slow" and nothing more. The same lane ran
  // fast minutes later with a LARGER exclusion set, so the exclusions
  // were not the cause and there was no way to ask what was. These four marks
  // split the block at its three real awaits, which is the minimum needed to
  // name a phase rather than a lane.
  const tOpenIssue = performance.now();

  // Hoisted: question selection needs this for both registered users and persisted
  // guests. Card progress and concept-thread history remain registered-only below.
  let questionFamiliarity = new Map<string, QuestionFamiliarity>();
  let harderSiblingMap: ReadonlyMap<string, string> = new Map();
  let conceptThreadAnchors: ClinicalThreadAnchor[] = [];
  const instantNowMs = Date.now();
  // Scaffold candidates are the rotation's complexity-1 cards. Computed before
  // the query block so their due clocks can be fetched in the same round trip.
  const scaffoldCandidateIds = questionsOnly ? [] : ctx.rotationContent.cardList
    .filter((card) => (
      (EXAM_ONLY_ROTATIONS.has(ctx.rotation)
        ? isNativeExamScaffold(ctx.rotation, card.topics)
        : card.complexity === 1)
      && (!learningPolicy.scaffoldsOnly || card.complexity === 1)
      && matchesRequestedTopics(card.topics, requestedTopics)
    ))
    .map((card) => card.id);
  // Variant siblings, computed here for the same reason: one bounded point
  // lookup in the same round trip tells us which siblings the learner has
  // already been served, so rotation can prefer a fresh one instead of drawing
  // at random. Capped so the lookup stays a point read as the corpus grows.
  const variantSiblingIds = questionsOnly ? [] : ctx.rotationContent.cardList
    .filter((card) => card.variantGroupId != null && matchesRequestedTopics(card.topics, requestedTopics))
    .map((card) => card.id)
    .slice(0, INSTANT_VARIANT_LOOKUP_CAP);
  // Overdue-first card order (instant-card-order.ts). Read once per request.
  // Registered learners only: guests have no progress and keep the shuffle. The
  // due clocks ride the existing variant-seen point read below, widened to the
  // lane's candidate card ids; no extra query.
  const cardOrderMode = instantCardOrderMode();
  const overdueFirstRequested = cardOrderMode === 'overdue-first' && !ctx.isGuest && !questionsOnly;
  const progressLookupIds = overdueFirstRequested
    ? [...new Set([
        ...variantSiblingIds,
        ...ctx.rotationContent.cardList
          .filter((card) => matchesRequestedTopics(card.topics, requestedTopics))
          .map((card) => card.id),
      ])].slice(0, INSTANT_PROGRESS_LOOKUP_CAP)
    : variantSiblingIds;
  let cardProgressById = new Map<string, InstantCardProgress>();
  // Keep guest scaffold due-state empty to preserve the existing card behavior.
  let scaffoldDueAt = new Map<string, Date | null>();
  // Same for variants: guests retain the previous random-sibling behaviour.
  let seenVariantCardIds: Set<string> = new Set();
  let guestQuestionHistoryUnavailable = false;

  {
    const cardCutoff = new Date(instantNowMs - 24 * 60 * 60 * 1000);
    const questionCutoff = new Date(instantNowMs - 48 * 60 * 60 * 1000);
    const conceptThreadCutoff = new Date(instantNowMs - CONCEPT_THREAD_MAX_AGE_MS);
    const rotationQuestionIds = ctx.rotationContent.questionList.map((q) => q.id);
    const historyPromise = Promise.all([
      prisma.learningEvent.findMany({
        where: {
          userId: ctx.userId,
          // Persisted guests can have question history even though their card and
          // concept progress remains anonymous/guest-specific.
          sourceType: ctx.isGuest ? 'question' : { in: ['card', 'question'] },
          eventType: { in: ['card_reviewed', 'mcq_attempted', 'content_exposed'] },
          timestamp: { gte: questionCutoff },
        },
        select: { sourceId: true, sourceType: true, timestamp: true },
      }),
      prisma.questionResponse.findMany({
        where: { userId: ctx.userId, createdAt: { gte: questionCutoff } },
        select: { questionId: true },
        distinct: ['questionId'],
      }),
      // Per-question exposure for this rotation, scoped to the rotation's ids so this
      // fast path stays fast. Replaces a mastered-only groupBy: familiarity
      // excludes first-correct questions under the default retirement policy
      // (question-retirement.ts), and this lane has NO ranking stage — it shuffles
      // — so the familiarity map also supplies freshness ordering and the cap.
      rotationQuestionIds.length > 0
        ? loadQuestionFamiliarity(
            prisma as unknown as Parameters<typeof loadQuestionFamiliarity>[0],
            ctx.userId,
            rotationQuestionIds,
          )
        : Promise.resolve(new Map()),
      !ctx.isGuest && ctx.feedMode === 'new-only'
        ? prisma.cardProgress.findMany({
            where: { userId: ctx.userId },
            select: { cardId: true },
          })
        : Promise.resolve([] as Array<{ cardId: string }>),
      ctx.feedMode === 'new-only'
        ? prisma.questionResponse.findMany({
            where: { userId: ctx.userId },
            select: { questionId: true },
            distinct: ['questionId'],
          })
        : Promise.resolve([] as Array<{ questionId: string }>),
      // Due clocks for this rotation's complexity-1 cards ONLY — the candidate
      // pool for the pre-emptive scaffold pass below. That pass runs after every
      // selection gate and draws from the raw static pool, so it bypasses the
      // SRS due-gate `bulk-candidates` applies at pool construction; a card the
      // learner already knows was therefore re-inserted as *teaching* material
      // every day, many times over a rotation.
      //
      // Bounded point lookup on the (cardId, userId) unique index, not a serve
      // history aggregation: 374 ids → 67ms server-side, measured against
      // production 2026-08-19. It joins this existing Promise.all, so it costs
      // no additional wall-clock. See .claude/rules/hot-path-latency.md.
      !ctx.isGuest && scaffoldCandidateIds.length > 0
        ? prisma.cardProgress.findMany({
            where: { userId: ctx.userId, cardId: { in: scaffoldCandidateIds } },
            select: { cardId: true, nextDueAt: true },
          })
        : Promise.resolve([] as Array<{ cardId: string; nextDueAt: Date | null }>),
      // Which variant siblings has this learner already been served? A bounded
      // point lookup on the (cardId, userId) unique index over ids we already
      // hold — not a serve-history aggregation — joining this Promise.all so it
      // adds no wall-clock. See .claude/rules/hot-path-latency.md.
      !ctx.isGuest && progressLookupIds.length > 0
        ? prisma.cardProgress.findMany({
            where: { userId: ctx.userId, cardId: { in: progressLookupIds } },
            // The due clock and the parked flags are what the overdue-first
            // order needs; they ride this existing read.
            select: {
              cardId: true, nextDueAt: true, suppressed: true, flagged: true,
              status: true, leechSuppressedUntil: true,
            },
          }).catch((error): InstantProgressRow[] => {
            // A missing due clock degrades the order to the plain shuffle; it
            // never fails the session (hot-path-latency.md). The egress
            // due-gate re-reads and fails closed on its own.
            logger.warn('instant: progress read failed; serving without overdue order', {
              error: error instanceof Error ? error.message : String(error),
            });
            return [];
          })
        : Promise.resolve([] as InstantProgressRow[]),
      !ctx.isGuest
        ? prisma.learningEvent.findMany({
          where: {
            userId: ctx.userId,
            rotation: ctx.rotation,
            sourceType: { in: ['card', 'question'] },
            eventType: { in: ['card_reviewed', 'mcq_attempted'] },
            origin: { in: ['cohort_web', 'cohort_offline'] },
            timestamp: { gte: conceptThreadCutoff, lte: new Date(instantNowMs) },
          },
          select: {
            id: true,
            sourceId: true,
            sourceType: true,
            eventType: true,
            timestamp: true,
            quality: true,
            isCorrect: true,
            conceptIds: true,
          },
          orderBy: [{ timestamp: 'desc' }, { id: 'asc' }],
          // This is the latency-sensitive static lane. Eight hundred recent
          // graded events are ample to prove the five-item cadence while keeping
          // history egress bounded; older/high-volume tails naturally defer to
          // the background unified scheduler on the next cached request.
          take: INSTANT_CONCEPT_THREAD_EVENT_LIMIT,
        }).catch(() => [] as Array<{
          id: string;
          sourceId: string;
          sourceType: string;
          eventType: string;
          timestamp: Date;
          quality: number | null;
          isCorrect: boolean | null;
          conceptIds: string[];
        }>)
        : Promise.resolve([] as Array<{
          id: string;
          sourceId: string;
          sourceType: string;
          eventType: string;
          timestamp: Date;
          quality: number | null;
          isCorrect: boolean | null;
          conceptIds: string[];
        }>),
      loadHarderSiblingMap(),
    ]);
    let historyResults: Awaited<typeof historyPromise>;
    try {
      historyResults = await historyPromise;
    } catch (error) {
      if (!ctx.isGuest) throw error;
      guestQuestionHistoryUnavailable = true;
      logger.warn('instant: guest question history unavailable; serving cards only');
      historyResults = [
        [],
        [],
        new Map<string, QuestionFamiliarity>(),
        [],
        [],
        [],
        [],
        [],
        new Map<string, string>(),
      ] as Awaited<typeof historyPromise>;
    }
    const [
      recentEvents,
      recentResponses,
      familiarity,
      allTimeSeenCards,
      allTimeSeenQuestions,
      scaffoldProgressRows,
      variantSeenRows,
      conceptThreadEvents,
      loadedHarderSiblingMap,
    ] = historyResults;
    harderSiblingMap = loadedHarderSiblingMap;
    for (const event of recentEvents) {
      if (event.sourceType === 'card' && event.timestamp >= cardCutoff) {
        recentExcludedCardIds.add(event.sourceId);
      }
      if (event.sourceType === 'question') {
        recentExcludedQuestionIds.add(event.sourceId);
      }
    }
    for (const r of recentResponses) {
      recentExcludedQuestionIds.add(r.questionId);
    }
    for (const row of allTimeSeenCards) {
      recentExcludedCardIds.add(row.cardId);
    }
    for (const row of allTimeSeenQuestions) {
      recentExcludedQuestionIds.add(row.questionId);
    }
    questionFamiliarity = familiarity;
    // `?? []` mirrors this lane's existing resilience contract (see the
    // openIssue catch above): a missing progress read degrades the scaffold
    // due-gate to "no gate", it never fails the session.
    scaffoldDueAt = new Map((scaffoldProgressRows ?? []).map((row) => [row.cardId, row.nextDueAt]));
    seenVariantCardIds = new Set((variantSeenRows ?? []).map((row) => row.cardId));
    if (overdueFirstRequested) {
      cardProgressById = new Map((variantSeenRows ?? []).map((row) => [row.cardId, {
        nextDueAt: row.nextDueAt ?? null,
        parked: Boolean(row.suppressed || row.flagged || row.status === 'retired'
          || (row.leechSuppressedUntil && row.leechSuppressedUntil.getTime() > instantNowMs)),
      }]));
    }
    if (!ctx.isGuest) conceptThreadAnchors = buildClinicalThreadAnchors({
      successfulEvents: conceptThreadEvents
        .filter(event => (
          (event.eventType === 'mcq_attempted' && event.sourceType === 'question' && event.isCorrect === true)
          || (event.eventType === 'card_reviewed' && event.sourceType === 'card' && (event.quality ?? -1) >= 3)
        ))
        .map(event => ({
          id: event.id,
          sourceType: event.sourceType,
          sourceId: event.sourceId,
          timestamp: event.timestamp,
          conceptIds: event.conceptIds,
        })),
      // Every graded item after the anchor is real intervening material. Do
      // not count `content_exposed` rows: they describe a returned batch, not
      // verified traversal through each item.
      exposures: conceptThreadEvents.map(event => ({
          sourceType: event.sourceType,
          sourceId: event.sourceId,
          timestamp: event.timestamp,
        })),
      questions: ctx.rotationContent.questionList.map(question => ({
        id: question.id,
        stem: question.stem,
        topics: question.topics,
        questionType: question.questionType,
        format: question.format,
        variantGroupId: question.variantGroupId,
      })),
      cards: ctx.rotationContent.cardList.map(card => ({
        id: card.id,
        front: card.front,
        topics: card.topics,
        variantGroupId: card.variantGroupId,
      })),
      nowMs: instantNowMs,
      maxAnchors: INSTANT_CONCEPT_THREAD_ANCHOR_LIMIT,
    });
  }

  // Apply the current policy (retire after the first correct answer by default;
  // MD3_PERMANENT_QUESTION_RETIREMENT=0 opts back into freshness-only ranking).
  // This applies to persisted guests as well as registered users: guest identity is
  // anonymous, but its question response history is still durable for the cookie.
  for (const questionId of computeRetiredQuestionIds(
    [...questionFamiliarity].filter(([, f]) => freshnessTier(f) === 2).map(([id]) => id),
    resolveRetirementPolicy()
  )) {
    recentExcludedQuestionIds.add(questionId);
  }
  // This lane has familiarity, not a correct-answer timestamp. A retired anchor
  // is not served again, so lastSeenAtMs on a mastered anchor is the correct time.
  const anchorCorrectAtMs = new Map<string, number>();
  for (const [questionId, exposure] of questionFamiliarity) {
    if (freshnessTier(exposure) === 2 && Number.isFinite(exposure.lastSeenAtMs)) {
      anchorCorrectAtMs.set(questionId, exposure.lastSeenAtMs);
    }
  }
  for (const questionId of heldHarderSiblingIds(
    harderSiblingMap,
    null,
    anchorCorrectAtMs,
    instantNowMs,
  )) {
    recentExcludedQuestionIds.add(questionId);
  }

  const globallyExcludedQuestionIds = await getExcludedQuestionIds();
  const reviewGap = learningPolicy.questionsOnly
    ? await getReviewLearningGap(ctx)
    : null;
  const tExclusions = performance.now();
  const staticCards = questionsOnly ? [] : ctx.rotationContent.cardList.filter(
    (card) => (!mediaIds || mediaIds.cards.has(card.id))
      && (ctx.weekFilter === null || card.week === ctx.weekFilter)
      && (!EXAM_ONLY_ROTATIONS.has(ctx.rotation) || isNativeExamScaffold(ctx.rotation, card.topics))
      && (!learningPolicy.scaffoldsOnly || card.complexity === 1)
      && !recentExcludedCardIds.has(card.id)
      && !openIssue.cardIds.has(card.id)
      && (!ctx.difficultyFilter || card.difficulty === ctx.difficultyFilter)
      && matchesRequestedTopics(card.topics, requestedTopics)
      // Image-as-prompt cards are copyright-tier only (useless without the image).
      && (ctx.imageTier === 'copyright' || !questionImageIsPrompt(card.imageRole, card.imageUrl))
      // Promoted AnKing/Malleus rungs are licensed material: copyright tier only.
      // Sits beside the image gate rather than inside it because the two
      // restrict for different reasons — one is unusable without a picture, the
      // other we are not entitled to show. A future change to either must not
      // silently relax the other.
      && viewerMayServeImportedRung(card, ctx.rotation, ctx.imageTier)
  );
  const staticQuestions = guestQuestionHistoryUnavailable
    ? []
    : selectInstantQuestionCandidates(
        ctx.rotationContent.questionList,
        {
          rotation: ctx.rotation,
          weekFilter: ctx.weekFilter,
          clientExcludeQuestionSet: recentExcludedQuestionIds,
          globallyExcludedQuestionIds,
        },
      ).filter((question) => (
        (!mediaIds || mediaIds.questions.has(question.id))
        && (!ctx.difficultyFilter || question.difficulty === ctx.difficultyFilter)
        && matchesRequestedTopics(question.topics, requestedTopics)
        && (!learningPolicy.questionsOnly
          || (reviewGap?.available === true && question.difficulty === 'hard' && reviewGap.questionIds.has(question.id)))
        && !learningPolicy.scaffoldsOnly
      ));

  // A silent null here costs the learner the full manifold build and leaves no
  // record of why. Seven days to 2026-09-14: 28 manifold serves of 10s+ and
  // ZERO logged decline reasons, because the only instrumented bail-out is
  // `instantDeclineReason` at the top and both of this lane's late exits
  // returned bare null. Log the pool sizes that produced the decision, not just
  // the fact of it — "empty after exclusions" and "empty corpus" need
  // different fixes and look identical from the manifold side.
  if (staticCards.length === 0 && staticQuestions.length === 0) {
    logSessionDiagnostic(ctx, {
      path: 'instant',
      itemCount: 0,
      totalMs: +(performance.now() - ctx.t0).toFixed(1),
      cacheState: 'miss',
      extra: {
        declineReason: 'empty-static-pool',
        rotationCardCount: ctx.rotationContent.cardList.length,
        excludedRecentCards: recentExcludedCardIds.size,
        excludedRecentQuestions: recentExcludedQuestionIds.size,
      },
    });
    return null;
  }

  // Mix cards and questions roughly 60/40 — or give the whole batch to
  // questions when the learner asked for MCQs only.
  let cardCount = questionsOnly
    ? 0
    : Math.min(Math.ceil(candidateLimit * learningPolicy.preferredCardShare), staticCards.length);
  const questionCount = Math.min(candidateLimit - cardCount, staticQuestions.length);
  if (ctx.media && !questionsOnly) cardCount = Math.min(candidateLimit - questionCount, staticCards.length);
  // Sibling suppression applied AFTER shuffle so a different cloze variant wins
  // across sessions. Filter-time suppression would deterministically pick the
  // first sibling in content-map order, killing rotation. Mirrors the live
  // scheduler (pickCardCandidate in unified-scheduler.ts).
  let shuffledCards = shuffle(staticCards);
  let randomizedQuestions = shuffle(staticQuestions);
  // Why a pick here is not a plain k-of-n draw, recorded with each delivered
  // row (serve-selection.ts). Bookkeeping only: nothing below reads it.
  const cardDrawReasons: string[] = [];
  const questionDrawReasons: string[] = [];
  const sameOrder = <T>(before: readonly T[], after: readonly T[]) => (
    before.length === after.length && before.every((entry, index) => entry === after[index])
  );
  if (ctx.media) { cardDrawReasons.push('media-window'); questionDrawReasons.push('media-window'); }
  if (staticCards.some((card) => card.variantGroupId != null)) cardDrawReasons.push('variant-groups-in-pool');
  if (staticQuestions.some((question) => questionSuppressionKey(question))) {
    questionDrawReasons.push('sibling-families-in-pool');
  }
  const challengeLevel = options.practiceScaffoldOnly ? 0 : (ctx.reviewChallenge?.level ?? 0);
  if (challengeLevel !== 0 && !ctx.isGuest) {
    cardDrawReasons.push('challenge-nudge');
    questionDrawReasons.push('challenge-nudge');
    // Bounded point reads of materialized progress/quality, never history scans.
    // Everything outside this short prefix keeps the control ordering.
    const cardPrefix = shuffledCards.slice(0, 300);
    const questionPrefix = randomizedQuestions.slice(0, 300);
    const cardIds = cardPrefix.map(item => item.id);
    const questionIds = questionPrefix.map(item => item.id);
    const [progress, cardQuality, questionQuality] = await Promise.all([
      cardIds.length ? prisma.cardProgress.findMany({
        where: { userId: ctx.userId, cardId: { in: cardIds } }, select: { cardId: true },
      }) : [],
      cardIds.length ? findManyCards(ownerPrivateOrSharedCardScope(ctx.userId), {
        where: { id: { in: cardIds } }, select: { id: true, facilityIndex: true, sampleSize: true },
      }) : [],
      questionIds.length ? prisma.question.findMany({
        where: { id: { in: questionIds } }, select: { id: true, facilityIndex: true, totalAttempts: true },
      }) : [],
    ]);
    const seen = new Set(progress.map(row => row.cardId));
    const seenGroups = new Set(cardPrefix.filter(item => seen.has(item.id)).map(item => item.variantGroupId).filter(Boolean));
    const eligibleCards = new Set(cardPrefix.filter(item => !seen.has(item.id)
      && (!item.variantGroupId || !seenGroups.has(item.variantGroupId))).map(item => item.id));
    const eligibleQuestions = new Set(questionPrefix.filter(item => !questionFamiliarity.has(item.id)).map(item => item.id));
    shuffledCards = [...nudgeInstantChallenge(cardPrefix, challengeLevel, eligibleCards,
      new Map(cardQuality.map(row => [row.id, { facilityIndex: row.facilityIndex, sampleSize: row.sampleSize ?? 0 }]))), ...shuffledCards.slice(300)];
    randomizedQuestions = [...nudgeInstantChallenge(questionPrefix, challengeLevel, eligibleQuestions,
      new Map(questionQuality.map(row => [row.id, { facilityIndex: row.facilityIndex, sampleSize: row.totalAttempts }]))), ...randomizedQuestions.slice(300)];
  }
  // A deck that prepares for two exams interleaves its strands before the
  // prefix is taken, so the batch carries both (deck-strand-mix.ts). Stable
  // within a strand: the shuffle and the challenge nudge still decide which
  // item of a strand comes first. A no-op for every other deck.
  const staticStrandIdentity = (item: { rotation: string; sourceFile?: string | null }): StrandIdentity => (
    { rotation: item.rotation, sourceFile: item.sourceFile ?? null }
  );
  const cardsBeforeStrands = shuffledCards;
  shuffledCards = orderByDeckStrands(shuffledCards, {
    deck: ctx.rotation,
    seed: `${ctx.sessionId}:cards`,
    year4Mix: ctx.year4Mix,
    identify: staticStrandIdentity,
  });
  if (!sameOrder(cardsBeforeStrands, shuffledCards)) cardDrawReasons.push('strand-mix');
  // This lane is a shuffle with no ranking stage, so the pass set is a stable
  // partition: its facts first, the rest after (pass-set.ts). The pass set is
  // built from the static content map, memoised per process: no query. A
  // scope the learner chose (topics, week, media, difficulty) is left alone.
  if (
    passSetIntakeEnabled()
    && requestedTopics.size === 0
    && ctx.weekFilter === null
    && (!ctx.media || ctx.media === 'any')
    && !ctx.difficultyFilter
  ) {
    const cardsBeforePassSet = shuffledCards;
    shuffledCards = preferPassSetFacts(
      shuffledCards,
      passSetForPool(ctx.rotationContent.cardList, ctx.rotation),
    );
    if (!sameOrder(cardsBeforePassSet, shuffledCards)) cardDrawReasons.push('pass-set-first');
  }
  // Overdue-first: seen, due cards lead (most overdue first); unseen and
  // not-due cards keep the order built above. Applied last so the shuffle,
  // challenge nudge, strand mix and pass-set partition still decide the order
  // of everything it does not move. Eligibility is unchanged. A learner with no
  // due progress gets the list back unchanged.
  const overdueFirstActive = overdueFirstRequested
    && dueCardCount(shuffledCards, cardProgressById, new Date(instantNowMs)) > 0;
  if (overdueFirstActive) {
    shuffledCards = orderCardsOverdueFirst(shuffledCards, cardProgressById, new Date(instantNowMs));
    cardDrawReasons.push('overdue-first');
  }
  const questionsBeforeStrands = randomizedQuestions;
  randomizedQuestions = orderByDeckStrands(randomizedQuestions, {
    deck: ctx.rotation,
    seed: `${ctx.sessionId}:questions`,
    year4Mix: ctx.year4Mix,
    identify: staticStrandIdentity,
  });
  if (!sameOrder(questionsBeforeStrands, randomizedQuestions)) questionDrawReasons.push('strand-mix');
  // One card per variant group, preferring a sibling this learner has never been
  // served. The previous loop took the first sibling in shuffle order, which
  // rotates by chance: with three siblings an already-seen one came back about a
  // third of the time.
  const prepKeys = new Set(ctx.sessionPrepBlend?.itemIds ?? []);
  const protectedDue = overdueFirstActive ? Math.min(cardCount, dueCardCount(shuffledCards, cardProgressById, new Date(instantNowMs))) : 0;
  const prepBudget = prepModalityBudgets(ctx.sessionPrepBlend?.share ?? 0,
    cardCount - protectedDue, questionCount,
    shuffledCards.filter(card => prepKeys.has(`card:${card.id}`) && !(overdueFirstActive && cardProgressById.has(card.id))).length,
    randomizedQuestions.filter(question => prepKeys.has(`question:${question.id}`) && freshnessTier(questionFamiliarity.get(question.id)) !== 2).length);
  shuffledCards = orderSessionPrepCandidates(shuffledCards, ctx.sessionPrepBlend, {
    size: cardCount, prepSeats: prepBudget.cards,
    key: card => `card:${card.id}`,
    // These seen/due cards were placed first above; prep cannot displace them.
    protected: card => overdueFirstActive && cardProgressById.has(card.id),
  });
  const selectedCards = selectRotatingVariants(shuffledCards, seenVariantCardIds, cardCount);
  // Shuffle for variety FIRST, then gate: admitMasteredWithinBudget preserves order
  // within each tier, so mastered questions sink while the fresh pool stays random.
  //
  // This lane has no ranking stage — it is a raw shuffle — so without this gate a
  // user with a large mastered set would get them back at the same rate as
  // never-seen ones the moment mastery stopped excluding. It runs on EVERY cache
  // miss and the cache is invalidated on EVERY grade (api/study/record/route.ts:81),
  // so it is a hot path during active study, not a guest-only path. Leaving it
  // ungated re-opened 15988863 ("instant fast-path was serving flagged + mastered
  // content"); caught by adversarial review before it shipped.
  // Question sibling suppression. This lane had NONE — seenVariantGroups above is
  // CARDS ONLY — so two members of a contrast family could be served in the same
  // session, on the hottest lane there is. Cards had it; questions were simply missed.
  // Scoped via questionSuppressionKey so it suppresses real families (contrast-set,
  // near-duplicate) without collapsing topic buckets. See variant-suppression.ts.

  // At Hardest, reserve unseen variants before considering previously missed
  // questions. The sibling guard below must see this order too.
  if (learningPolicy.questionsOnly) {
    questionDrawReasons.push('freshness-partition');
    randomizedQuestions = partitionByFreshness(randomizedQuestions, question => question.id, questionFamiliarity);
  }
  const unmasteredQuestions = randomizedQuestions.filter(
    (question) => freshnessTier(questionFamiliarity.get(question.id)) !== 2,
  );
  const masteredQuestions = randomizedQuestions.filter(
    (question) => freshnessTier(questionFamiliarity.get(question.id)) === 2,
  );
  if (masteredQuestions.length > 0) questionDrawReasons.push('mastered-budget');
  const seenQuestionGroups = new Set<string>();
  const suppressSiblings = (questions: typeof randomizedQuestions) =>
    prioritizeLeastRecentlyServedContrastSiblings(
      questions,
      (question) => question.id,
      questionFamiliarity,
    ).filter((question) => {
      const key = questionSuppressionKey(question);
      if (!key) return true;
      if (seenQuestionGroups.has(key)) return false;
      seenQuestionGroups.add(key);
      return true;
    });

  // This no-ranking lane's existing mastery contract is stronger than recency:
  // mastered questions are eligible only after distinct unmastered siblings cannot
  // fill the request. Suppress within the unmastered tier first, then add all-mastered
  // families behind it. That makes "least recent" explicit without letting an old
  // mastered sibling displace a usable unmastered one from the same family.
  // Exam misses never reorder broad-topic matches. Exact retests have their own
  // source-bound lane; these ordinary questions keep their existing eligibility.
  const siblingSafeQuestions = [
    ...suppressSiblings(unmasteredQuestions),
    ...suppressSiblings(masteredQuestions),
  ];

  const practiceScaffoldPreparation = prepareInstantPracticeScaffold(
    ctx, new Set(siblingSafeQuestions.map(question => question.id)),
    guestQuestionHistoryUnavailable ? null : questionFamiliarity, instantNowMs,
  );
  const practiceScaffoldTarget = choosePracticeScaffoldTarget(practiceScaffoldPreparation.targets, ctx.sessionId);
  if (practiceScaffoldPreparation.completed.length) {
    after(async () => {
      await reconcileCompletedPracticeScaffolds({ userId: ctx.userId, completed: practiceScaffoldPreparation.completed });
    });
  }
  // A readiness probe must not deliver an unrelated batch when the mapped
  // next step is unavailable. Exit before selection/delivery writes; the
  // caller can then offer another owned exact exam miss.
  if (options.practiceScaffoldOnly && !practiceScaffoldTarget) return null;
  if (practiceScaffoldTarget) questionDrawReasons.push('practice-scaffold');

  // The single reservation is drawn from the sibling-safe, unmastered pool.
  // It never restores a retired, flagged, recently served or excluded row.
  const prepOrderedQuestions = orderSessionPrepCandidates(siblingSafeQuestions, ctx.sessionPrepBlend, {
    size: questionCount, prepSeats: prepBudget.questions, key: question => `question:${question.id}`,
    protected: question => question.id === practiceScaffoldTarget?.questionId,
  });
  const practiceOrderedQuestions = practiceScaffoldTarget
    ? [...prepOrderedQuestions.filter(question => question.id === practiceScaffoldTarget.questionId),
      ...prepOrderedQuestions.filter(question => question.id !== practiceScaffoldTarget.questionId)]
    : prepOrderedQuestions;

  const selectedQuestions = admitMasteredWithinBudget(
    options.practiceScaffoldOnly
      ? practiceOrderedQuestions.filter(question => question.id === practiceScaffoldTarget?.questionId)
      : practiceOrderedQuestions,
    (q) => q.id,
    questionFamiliarity,
    questionCount,
    resolveRetirementPolicy(),
    { masteredServed: 0 },
  ).slice(0, questionCount);

  // On a cache miss, reserve at most one question for a mature clinical
  // thread. A winner may replace only a baseline-selected question in the
  // SAME authored-difficulty and freshness stratum. This preserves the fast
  // path's existing mastery/difficulty mix rather than letting a hard clinical
  // thread displace the easier item an ease-in batch would otherwise contain.
  let instantConceptThreadMatch: ConceptThreadMatch | null = null;
  let instantConceptThreadQuestionId: string | null = null;
  const questionStratum = (question: (typeof siblingSafeQuestions)[number]) => (
    `${freshnessTier(questionFamiliarity.get(question.id))}:${question.difficulty}`
  );
  const baselineStratumOrder = new Map<string, number>();
  for (let index = 0; index < selectedQuestions.length; index++) {
    const stratum = questionStratum(selectedQuestions[index]);
    if (!baselineStratumOrder.has(stratum)) baselineStratumOrder.set(stratum, index);
  }
  const conceptThreadMatcher = prepareConceptThreadMatcher(
    conceptThreadAnchors,
    instantNowMs,
  );
  if (!practiceScaffoldTarget && conceptThreadMatcher.anchorCount > 0 && baselineStratumOrder.size > 0) {
    const matched = siblingSafeQuestions
      .map((question, controlRank) => ({
        question,
        controlRank,
        stratum: questionStratum(question),
      }))
      // The reservation cannot cross the baseline difficulty/freshness mix, so
      // do not spend matcher work on candidates that could never replace a
      // selected seat.
      .filter(entry => baselineStratumOrder.has(entry.stratum))
      .map(entry => ({
        ...entry,
        match: conceptThreadMatcher.findMatch({
          id: entry.question.id,
          itemType: 'question',
          text: entry.question.stem,
          topics: entry.question.topics,
          questionType: entry.question.questionType,
          format: entry.question.format,
          conceptIds: [],
          variantGroupId: entry.question.variantGroupId,
        }),
      }))
      .filter((entry): entry is typeof entry & { match: ConceptThreadMatch } => (
        entry.match !== null
      ))
      .sort((left, right) => (
        (baselineStratumOrder.get(left.stratum) ?? Number.MAX_SAFE_INTEGER)
        - (baselineStratumOrder.get(right.stratum) ?? Number.MAX_SAFE_INTEGER)
        || left.match.targetPreference - right.match.targetPreference
        || left.controlRank - right.controlRank
      ));
    const winner = matched[0];
    if (winner) {
      instantConceptThreadMatch = winner.match;
      instantConceptThreadQuestionId = winner.question.id;
      if (!selectedQuestions.some(question => question.id === winner.question.id)) {
        const replacementIndex = selectedQuestions.findLastIndex(question => (
          questionStratum(question) === winner.stratum
        ));
        if (replacementIndex >= 0) {
          selectedQuestions[replacementIndex] = winner.question;
          questionDrawReasons.push('concept-thread-replacement');
        }
      }
    }
  }

  // Query attempt counts so the shuffle varies per re-encounter
  const instantAttemptCounts: Record<string, number> = {};
  const instantLastCorrectDisplayPositions: Record<string, number> = {};
  if (selectedQuestions.length > 0 && !ctx.isGuest) {
    const qIds = selectedQuestions.map((q) => q.id);
    const [responses, recentPositions] = await Promise.all([
      prisma.questionResponse.groupBy({
        by: ['questionId'],
        where: { userId: ctx.userId, questionId: { in: qIds } },
        _count: { id: true },
      }),
      prisma.questionResponse.findMany({
        where: {
          userId: ctx.userId,
          questionId: { in: qIds },
          correctDisplayPosition: { not: null },
        },
        orderBy: { createdAt: 'desc' },
        select: {
          questionId: true,
          correctDisplayPosition: true,
        },
      }),
    ]);
    for (const r of responses) {
      instantAttemptCounts[r.questionId] = r._count.id;
    }
    for (const r of recentPositions) {
      if (instantLastCorrectDisplayPositions[r.questionId] != null) continue;
      if (r.correctDisplayPosition == null) continue;
      instantLastCorrectDisplayPositions[r.questionId] = r.correctDisplayPosition;
    }
  }

  // Selection descriptors are hydrated from current rows at final egress,
  // where their current image key is resolved for the viewer's trust tier.
  const trustOverride = ctx.imageTier === 'copyright'
    ? 'copyright-required' as const
    : ctx.isGuest ? 'public' as const : 'auth-required' as const;

  async function hydrateInstantCard(
    c: (typeof ctx.rotationContent.cardList)[number],
    interventionReason?: UnifiedItem['interventionReason'],
  ): Promise<UnifiedItem | null> {
    // Assemble selection metadata here. Clinical bodies and images are
    // replaced together from current authorized rows at the final batch read.
    return {
      type: 'card',
      reviewChallenge: ctx.reviewChallenge,
      id: c.id,
      front: c.front,
      back: c.back,
      backs: (c.backs as string[] | null) ?? null,
      context: c.context ?? null,
      sourceComponent: c.sourceComponent,
      rotation: c.rotation || ctx.rotation,
      week: c.week ?? null,
      complexity: c.complexity,
      difficulty: c.difficulty,
      topics: c.topics,
      crosslinks: (c.crosslinks as UnifiedItem['crosslinks']) ?? null,
      clusterId: c.clusterId ?? null,
      variantGroupId: c.variantGroupId ?? null,
      variantIndex: c.variantIndex ?? null,
      variantType: c.variantType ?? null,
      imageUrl: null,
      imageKey: c.imageUrl ?? null,
      imageCaption: c.imageCaption ?? null,
      imageRole: c.imageRole ?? null,
      interventionReason,
      priority: 1,
      liked: false,
      flagged: false,
    };
  }

  const instantItems: UnifiedItem[] = [
    // Retain image identity in candidate metadata, then resolve only the
    // authorized current key after all scaffold insertions are selected.
    ...(await Promise.all(selectedCards.map((card) => hydrateInstantCard(card))))
      .filter((item): item is UnifiedItem => item !== null),
    ...(await Promise.all(selectedQuestions.map(async (q): Promise<UnifiedItem | null> => {
      const threadMatch = q.id === instantConceptThreadQuestionId
        ? instantConceptThreadMatch
        : null;
      return {
        type: 'question',
        reviewChallenge: ctx.reviewChallenge,
        id: q.id,
        stem: q.stem,
        context: q.context ?? null,
        imageUrl: null,
        imageKey: q.imageUrl ?? null,
        imageCaption: q.imageCaption ?? null,
        imageRole: q.imageRole ?? null,
        rotation: q.rotation || ctx.rotation,
        week: q.week ?? null,
        topics: q.topics,
        difficulty: q.difficulty,
        variantGroupId: q.variantGroupId,
        variantType: q.variantType,
        interventionReason: threadMatch ? 'concept_followup' : undefined,
        conceptThreadPolicyVersion: CONCEPT_THREAD_POLICY_VERSION,
        conceptThreadPolicyApplied: Boolean(threadMatch),
        ...(threadMatch ? {
          conceptThreadAnchorEventId: threadMatch.anchorEventId,
          conceptThreadAnchorItemId: threadMatch.anchorItemId,
          conceptThreadAnchorFacet: threadMatch.anchorFacet,
          conceptThreadTargetFacet: threadMatch.targetFacet,
          conceptThreadSharedTopic: threadMatch.sharedTopic,
          conceptThreadAgeMs: threadMatch.ageMs,
          conceptThreadInterveningExposures: threadMatch.interveningExposures,
        } : {}),
        priority: 1,
        liked: false,
        flagged: false,
      };
    }))).filter((item): item is UnifiedItem => item !== null),
  ];
  // Interleave cards and questions with an ease-in ramp (easy -> hard; the
  // instant lane IS a new user's first experience, and a shuffled batch once
  // led with a long, hard ethics vignette), then enforce the modality-run
  // cap so ordering doesn't trip the audit's modality-monotony pathology.
  const randomizedInstant = shuffle(instantItems);
  // A media window is larger than the delivered batch. Keep its random order
  // through current-body resolution, or easing the window in would select only
  // its easiest items. Sequence the surviving batch below instead.
  const modalityBoundInstant = ctx.media ? randomizedInstant
    : breakModalityRuns(orderEaseIn(randomizedInstant));

  // The instant lane used to bypass the manifold scheduler's pre-emptive
  // scaffold pass entirely. Reuse the same bounded planner, then hydrate each
  // chosen static C1 through this lane's signed-image boundary.
  const scaffoldInsertions = questionsOnly || ctx.media ? [] : planPreemptiveScaffoldInsertions(
    modalityBoundInstant,
    {
      rotation: ctx.rotation,
      candidateCards: staticCards,
    },
    {
      // Spread the pairing across equally-eligible C1 cards instead of always
      // taking the fixed-build-order head, and never re-teach a scaffold whose
      // due clock has not arrived.
      rotationSeed: ctx.sessionId,
      scaffoldDueAt,
    },
  );
  const insertionByIndex = new Map(
    scaffoldInsertions.map((insertion) => [insertion.afterIndex, insertion]),
  );
  const scaffoldPairedInstant: UnifiedItem[] = [];
  for (let i = 0; i < modalityBoundInstant.length; i++) {
    scaffoldPairedInstant.push(modalityBoundInstant[i]);
    const insertion = insertionByIndex.get(i);
    if (!insertion) continue;
    const source = ctx.rotationContent.cards[insertion.card.id];
    if (!source) continue;
    const scaffold = await hydrateInstantCard(source, 'preemptive_scaffold');
    if (scaffold) {
      scaffold.struggleIntervention = {
        strategy: 'preemptive', isScaffold: true, targetCardId: insertion.anchorItemId,
      };
      scaffoldPairedInstant.push(scaffold);
    }
  }
  // Pair insertion can lengthen an existing card run; retain the same final
  // modality guard used by the manifold lane.
  const shuffledInstant = ctx.media ? scaffoldPairedInstant : breakModalityRuns(scaffoldPairedInstant);

  // Timing note: tInstantEnd marks the end of SELECTION only. The tail below
  // (pairwise scoring, eligibility lookups, ServeDecision writes) is real
  // request-path work, so totalMs and the diagnostic are captured at the
  // response point — before 2026-08-19 they under-reported the exact path
  // being debugged (measured instant builds of 50-87s logged as less).
  const tInstantEnd = performance.now();

  // Compute manifold session in background for next request (skip for guests — no cache)
  if (!ctx.isGuest && !ctx.media) {
    after(async () => {
      await runSessionCacheRefresh(ctx, { recordOutcome: true, source: 'instant', leaseTtlMs: ctx.refreshLeaseTtlMs });
    });
  }

  // SQL-side similarityToPrior — no embedding bytes leave Postgres.
  const orderedForPairwise = shuffledInstant.map((it) => {
    const table: EmbeddingItemTable = it.type === 'question' ? 'question_embeddings' : 'card_embeddings';
    const column: EmbeddingItemIdColumn = it.type === 'question' ? 'question_id' : 'card_id';
    return { id: it.id, table, column };
  });
  const similarityToPriorMap = await scoreOrderedPairwiseDistances(orderedForPairwise);
  const tPairwise = performance.now();

  const taggedInstantRaw = shuffledInstant.map((item) => ({
    ...item,
    // Top-level walk fields (Phase 1 of scheduler-walk-audit)
    servedBy: 'instant' as const,
    clusterId: item.clusterId ?? null,
    poolSize: shuffledInstant.length,
    predictedRecall: null as number | null,
    difficultyTier: tierFromComplexity(item.complexity),
    // Existing decisionContext preserved for backward compat
    decisionContext: {
      servedBy: 'cached' as const,
      sessionType: 'review' as const,
      sessionId: ctx.sessionId,
      embeddingType: 'none' as const,
    },
  }));
  const taggedInstant = enrichItemsWithWalkMetadata(taggedInstantRaw, similarityToPriorMap);

  // The bundle supplies candidates only. Reuse the final question eligibility
  // read for its current body, and batch-read selected cards alongside the
  // existing lineage/due proofs. No per-item content or history queries.
  const taggedInstantCards = taggedInstant.filter((item) => item.type === 'card');
  // The delivery prediction's item facility comes with the current-body read
  // below (same rows, two more columns); nothing is read for it separately.
  const learnerItem = learnerItemPredictionFor(ctx);
  const [currentSources, eligibleInstantCards, instantCardDue] = await Promise.all([
    loadCurrentSessionContent({ ...ctx, crossSourceRotations: [] }, taggedInstant, { includeQuestionConcepts: true, includeCardConcepts: true }),
    filterDeliverableReinforcementCardRows(taggedInstantCards, {
      cardReadScope: ownerPrivateOrSharedCardScope(ctx.userId),
      logContext: { path: 'instant', userId: ctx.userId, rotation: ctx.rotation },
    }),
    filterCardsAtDueEgress(taggedInstantCards, {
      userId: ctx.userId, rotation: ctx.rotation, path: 'instant', isGuest: ctx.isGuest,
    }),
  ]);
  const reinforcementEligibleCardIds = new Set(eligibleInstantCards.map(card => card.id));
  // Clips resolve at egress like images, in one query for the batch, under the
  // same contract as hydration and the cached lane: a prompt clip that cannot be
  // served withholds its item, and a post-answer clip that cannot be served is
  // simply absent. This lane once resolved only images, so clip cards went out
  // with clipRole set and no video ("Video isn't attached", 2026-10-07).
  const clipIds = taggedInstant.flatMap((item) => {
    if (item.type !== 'card' && item.type !== 'question') return [];
    const source = currentSources.get(sessionSourceKey(item.type, item.id));
    return source?.clipId ? [source.clipId] : [];
  });
  const clipMap = await resolveClipsForSession(clipIds, { isCopyrightTier: ctx.imageTier === 'copyright' })
    .catch((error) => {
      logger.warn('instant: clip resolution failed; prompt clips withheld', { error: String(error) });
      return new Map<string, ClipPromptData>();
    });
  const currentItems = await Promise.all(taggedInstant.map(async (item): Promise<UnifiedItem | null> => {
    if (item.type !== 'card' && item.type !== 'question') return item;
    const source = currentSources.get(sessionSourceKey(item.type, item.id));
    if (!source) return null;
    if (ctx.weekFilter !== null && source.week !== ctx.weekFilter) return null;
    if (ctx.difficultyFilter && source.difficulty !== ctx.difficultyFilter) return null;
    if (!matchesRequestedTopics(source.topics, requestedTopics)) return null;
    if (source.type === 'question' && !isUsableQuestion(source)) return null;
    if (source.type === 'card' && (!reinforcementEligibleCardIds.has(item.id)
      || !instantCardDue.eligibleCardIds.has(item.id))) return null;

    let resolved: Awaited<ReturnType<typeof resolveImage>> = null;
    try {
      resolved = await resolveImage(source.imageUrl, null, trustOverride);
    } catch (error) {
      logger.warn('instant: current image resolution failed', { itemId: item.id, error: String(error) });
    }
    if (questionImageIsPrompt(source.imageRole, source.imageUrl, source.type === 'question' ? source.stem : source.front) && !resolved) return null;
    const clip = source.clipId ? clipMap.get(source.clipId) ?? null : null;
    if (source.clipRole === 'prompt' && !clip) return null;
    if (!matchesResolvedMedia({ imageUrl: resolved?.imageUrl, clip }, ctx.media)) return null;
    const current = {
      ...withCurrentSessionBody(item, source), ...(ctx.media ? { media: ctx.media } : {}), clip, rotation: source.rotation, week: source.week,
      imageUrl: resolved?.imageUrl ?? null, imageKey: resolved?.imageKey ?? null,
      imageCaption: source.imageCaption, imageRole: source.imageRole, imageMeta: resolved?.imageMeta,
      imageAlternatives: await resolveImageAlternatives(source, source.imageUrl, null, trustOverride),
    };
    if (source.type === 'card') {
      const cardPrimary = source.cardConcepts;
      return {
        ...current,
        ...(cardPrimary?.length === 1 ? { conceptId: cardPrimary[0].conceptId } : {}),
        difficultyTier: tierFromComplexity(source.complexity),
      };
    }
    const primary = source.concepts;
    return { ...current,
      options: getQuestionOptions({ id: source.id,
        options: source.options as Array<{ text: string; isCorrect: boolean }>,
        combinations: source.combinations as OptionCombination[] | null,
        correctVariants: source.correctVariants as string[] | null,
      }, instantAttemptCounts[source.id] ?? 0, {
        avoidCorrectDisplayPosition: instantLastCorrectDisplayPositions[source.id] ?? null,
      }) as DisplayOption[],
      ...(primary?.length === 1 ? { conceptId: primary[0].conceptId } : {}),
      difficultyTier: tierFromQuestionDifficulty(source.difficulty),
    };
  }));
  const currentVariantSafeItems = filterDuplicateCardVariantGroups(
    currentItems.filter((item): item is UnifiedItem => item !== null
      && !itemExcludedByMediaPreferences(item, ctx.mediaPreferences)),
  );
  // Spread the strands through the delivered order as well; a paired scaffold
  // stays behind its anchor. Native items carry their source file in the
  // content map, and companion items are told apart by rotation alone.
  const strandOrderedItems = orderByDeckStrands(currentVariantSafeItems, {
    deck: ctx.rotation,
    seed: ctx.sessionId,
    year4Mix: ctx.year4Mix,
    identify: (item) => sessionItemStrandIdentity(item, ctx.rotationContent, ctx.rotation),
    keepWithPrevious: (item) => item.struggleIntervention?.isScaffold === true,
    shareBasis: 'present',
  });
  const selectedCurrentItems = ctx.media
    ? orderEaseIn(strandOrderedItems.slice(0, ctx.batchSize)) : strandOrderedItems;
  const modalityOrderedItems = breakModalityRuns(practiceScaffoldTarget
    ? [...selectedCurrentItems.filter(item => item.type === 'question' && item.id === practiceScaffoldTarget.questionId),
      ...selectedCurrentItems.filter(item => item.type !== 'question' || item.id !== practiceScaffoldTarget.questionId)]
    : selectedCurrentItems);
  const orderedCurrentItems = practiceScaffoldTarget ? modalityOrderedItems
    : applyReviewChallengeWave(modalityOrderedItems, challengeLevel);
  const originalPriorIds = new Map(taggedInstant.map((item, index) => [item.id, taggedInstant[index - 1]?.id]));
  const unchangedPairSimilarities = new Map(orderedCurrentItems.flatMap((item, index) => {
    const similarity = similarityToPriorMap.get(item.id);
    return index > 0 && similarity != null && originalPriorIds.get(item.id) === orderedCurrentItems[index - 1].id
      ? [[item.id, similarity] as const] : [];
  }));
  const retirementGuard = guardRetiredAtEgress(
    enrichItemsWithWalkMetadata(orderedCurrentItems, unchangedPairSimilarities),
    questionFamiliarity,
    new Set(ctx.rotationContent.questionList.map((question) => question.id)),
    resolveRetirementPolicy(),
  );
  if (retirementGuard.dropped.length || retirementGuard.outOfScope.length) {
    logger.warn('instant: retirement egress guard', {
      rotation: ctx.rotation,
      dropped: retirementGuard.dropped,
      outOfScope: retirementGuard.outOfScope,
      practiceScaffold: practiceScaffoldTarget?.questionId ?? null,
      conceptThread: instantConceptThreadQuestionId,
    });
  }
  const egressSafeTaggedInstant = retirementGuard.items;
  // The late twin of the bail-out above: the pool was non-empty but nothing
  // survived ordering and egress tagging. Distinguish it in the telemetry —
  // reaching here means the lane did almost all of its work and then threw the
  // result away, which is a different (and more expensive) bug than declining early.
  if (egressSafeTaggedInstant.length === 0) {
    logSessionDiagnostic(ctx, {
      path: 'instant',
      itemCount: 0,
      totalMs: +(performance.now() - ctx.t0).toFixed(1),
      cacheState: 'miss',
      extra: {
        declineReason: 'empty-after-egress-tagging',
        orderedItemCount: orderedCurrentItems.length,
      },
    });
    return null;
  }

  // The pools the draw was made from, after every exclusion and filter above.
  const instantSelectionFacts: InstantSelectionFacts = {
    batchReasons: { card: cardDrawReasons, question: questionDrawReasons },
    eligiblePool: { card: staticCards.length, question: staticQuestions.length },
    requested: { card: cardCount, question: questionCount },
    ...(overdueFirstActive ? { cardPolicy: INSTANT_OVERDUE_FIRST_POLICY } : {}),
  };
  const shadowedInstant = shadowDeliveredCards(egressSafeTaggedInstant, {
    rotation: ctx.rotation,
    grades: instantCardDue.gradeByCardId,
    cardMeta: shadowCardMetaFromSources(currentSources.values()),
  });
  const taggedInstantWithDecisions = await writeLiveServeDecisions(shadowedInstant, {
    userId: ctx.userId,
    sessionId: ctx.sessionId,
    batchId: ctx.batchId,
    rotation: ctx.rotation,
    decisionPath: 'instant',
    queueReason: 'instant',
    learnerItem,
    selection: (item) => instantSelectionRecord(
      item,
      item.interventionReason === 'preemptive_scaffold' ? ['scaffold-insertion']
        : item.interventionReason === 'concept_followup' ? ['concept-thread']
          : [],
      instantSelectionFacts,
    ),
  });
  const scaffoldItem = practiceScaffoldTarget && taggedInstantWithDecisions.find(item =>
    item.type === 'question' && item.id === practiceScaffoldTarget.questionId);
  let scaffoldBound = false;
  if (scaffoldItem?.serveDecisionId && practiceScaffoldTarget) {
    const servedSource = currentSources.get(sessionSourceKey('question', scaffoldItem.id));
    const binding = await bindPracticeScaffoldDelivery({
      userId: ctx.userId, deliveryId: scaffoldItem.serveDecisionId, target: practiceScaffoldTarget,
      servedQuestionOptions: servedSource?.type === 'question' ? servedSource.options : null,
    });
    if (binding) {
      scaffoldBound = true;
      scaffoldItem.serveDecisionId = binding.deliveryId;
      ctx.verifiedPracticeScaffolds ??= new Map();
      ctx.verifiedPracticeScaffolds.set(binding.deliveryId, { questionId: scaffoldItem.id, provenance: binding.practiceReview });
    }
  }
  // A phase-bound selection must not quietly become an ordinary answer when
  // its binding fails. Keep the rest of the already eligible batch usable.
  const itemsForResponse = scaffoldItem && !scaffoldBound
    ? taggedInstantWithDecisions.filter(item => item !== scaffoldItem)
    : taggedInstantWithDecisions;
  if (options.practiceScaffoldOnly && !scaffoldBound) return null;
  if (scaffoldItem && !scaffoldBound && itemsForResponse.length === 0) {
    return NextResponse.json({ error: 'Could not prepare your follow-up. Please retry.' }, {
      status: 503, headers: { 'Cache-Control': 'private, no-store' },
    });
  }

  logExposures(itemsForResponse, {
    userId: ctx.userId, rotation: ctx.rotation, queueType: 'instant',
    batchId: ctx.batchId, sessionId: ctx.sessionId, anonymousSessionId: ctx.anonymousSessionId,
    feedMode: ctx.feedMode,
    cardDueAudit: instantCardDue.audit,
  });

  const tResponse = performance.now();
  const instantTiming = [
    `auth;dur=${(ctx.tAuthEnd - ctx.t0).toFixed(1)}`,
    `contentmap;dur=${ctx.tContentMapMs.toFixed(1)}`,
    `instant;dur=${(tInstantEnd - ctx.tAuthEnd - ctx.tContentMapMs).toFixed(1)}`,
    `tail;dur=${(tResponse - tInstantEnd).toFixed(1)}`,
    `total;dur=${(tResponse - ctx.t0).toFixed(1)}`,
  ].join(', ');

  logger.info('unified-session instant response (cache miss)', {
    userId: ctx.userId, rotation: ctx.rotation, items: itemsForResponse.length,
    totalMs: +(tResponse - ctx.t0).toFixed(1),
    tailMs: +(tResponse - tInstantEnd).toFixed(1),
  });

  logSessionDiagnostic(ctx, {
    path: 'instant',
    itemCount: itemsForResponse.length,
    totalMs: +(tResponse - ctx.t0).toFixed(1),
    cacheState: 'miss',
    exclusionCounts: {
      recentCards: recentExcludedCardIds.size,
      recentQuestions: recentExcludedQuestionIds.size,
      clientCards: ctx.clientExcludeCardSet.size,
      clientQuestions: ctx.clientExcludeQuestionSet.size,
    },
    extra: {
      tailMs: +(tResponse - tInstantEnd).toFixed(1),
      // Each is the SPAN of that phase, not a cumulative timestamp: a reader
      // should be able to spot the slow one without doing arithmetic.
      openIssueMs: +(tOpenIssue - ctx.tAuthEnd).toFixed(1),
      historyMs: +(tExclusions - tOpenIssue).toFixed(1),
      poolMs: +(tPairwise - tExclusions).toFixed(1),
      selectMs: +(tInstantEnd - tPairwise).toFixed(1),
    },
  });

  return NextResponse.json({
    items: itemsForResponse,
    stats: {
      totalItems: taggedInstantWithDecisions.length,
      version: 'instant',
      composition: {
        cards: taggedInstantWithDecisions.filter(i => i.type === 'card').length,
        questions: taggedInstantWithDecisions.filter(i => i.type === 'question').length,
        groups: 0,
        snippets: 0,
      },
    },
    availableFilters: { types: [], difficulties: [], topics: [] },
    sessionId: ctx.sessionId,
    batchId: ctx.batchId,
  }, { headers: { 'Server-Timing': instantTiming } });
}
