/**
 * Pass-set study plan — required minutes per day to secure a rotation's pass set.
 *
 * Pure and deterministic: no database, no clock (`now` is an explicit input).
 * Only looks forward from today's remaining work and days left, so a missed day
 * re-spreads remaining facts across the remaining days instead of piling up
 * yesterday's shortfall.
 *
 * REVIEW MODEL
 * ------------
 * A newly introduced fact is reviewed at expanding inter-review intervals of
 * 1, 3, 7, 14, 30, and 60 days — cumulative offsets 1, 4, 11, 25, 55, and 115
 * days after introduction. Only reviews falling strictly before exam day
 * (`introDay + offset < horizonDays`) are counted:
 *
 *   - Unseen fact: 1 initial exposure plus the expected follow-up reviews it
 *     generates when introductions are spread uniformly across `studyDays`
 *     (`daysToExam - consolidationBufferDays`, or 21 days when self-paced).
 *   - In-progress fact (seen, not yet secured): on average halfway through its
 *     review schedule, so it costs half (`0.5×`) of the schedule's reviews that
 *     fall strictly before `horizonDays`.
 *   - Today's due reviews: spread over at most 3 days (`min(3, horizonDays)`).
 *
 * WORKLOAD & TIME
 * ---------------
 *   itemsPerDay   = ceil((unseen + inProgressWork + generatedReviews) / studyDays
 *                        + dueReviewsToday / dueSpreadDays)
 *   weightedSec   = (1 - mcqShare) * secondsPerCloze + mcqShare * secondsPerMcq
 *   minutesPerDay = ceil(itemsPerDay * weightedSec / 60)
 *
 * CAPACITY & SHRINK
 * -----------------
 * Realistic daily capacity is the learner's median active-day minutes over the
 * last 14 days (45 minutes for a new learner). When an exam-bound plan exceeds
 * `1.25 × capacityMinutes`, status is `'behind'` and the plan shrinks to the
 * longest rank-order prefix of not-yet-secured pass-set facts whose workload
 * fits within `capacityMinutes`, reporting the covered pass-set fact count and
 * exam-mass share in `shrunkTo`.
 */

/** Minimum timed samples before learner median RT replaces defaults. Matches daily-target.ts. */
export const MIN_RT_SAMPLE = 8;

/** Expanding inter-review intervals (days) for a newly introduced fact. */
export const NEW_FACT_REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30, 60] as const;

/** Cumulative offsets (days after introduction) derived from the expanding intervals. */
const CUMULATIVE_REVIEW_OFFSETS_DAYS: readonly number[] = (() => {
  const offsets: number[] = [];
  let sum = 0;
  for (const interval of NEW_FACT_REVIEW_INTERVALS_DAYS) {
    sum += interval;
    offsets.push(sum);
  }
  return offsets;
})();

/** Average share of the remaining review schedule still owed by an in-progress fact. */
export const IN_PROGRESS_REVIEW_FRACTION = 0.5;
/** Default consolidation buffer before an exam (clamped to at most 1/3 of daysToExam). */
export const DEFAULT_CONSOLIDATION_BUFFER_DAYS = 3;
/** Forward planning horizon for self-paced study (no exam deadline). */
export const SELF_PACED_HORIZON_DAYS = 21;
/** Default learner pace for cloze/card items when RT sample < MIN_RT_SAMPLE. */
export const DEFAULT_SECONDS_PER_CLOZE = 20;
/** Default learner pace for MCQ items when RT sample < MIN_RT_SAMPLE. */
export const DEFAULT_SECONDS_PER_MCQ = 60;
/** Default share of served items that are MCQs. */
export const DEFAULT_MCQ_SHARE = 0.3;
/** Default daily capacity (minutes) for a new learner with no active-day history. */
export const DEFAULT_NEW_LEARNER_CAPACITY_MINUTES = 45;
/** Threshold above capacity at which an exam-bound plan is marked 'behind' and shrunk. */
export const BEHIND_CAPACITY_MULTIPLIER = 1.25;
/** Maximum days over which today's due reviews are spread. */
export const MAX_DUE_SPREAD_DAYS = 3;

export type StudyPlanStatus =
  | 'done'
  | 'on-track'
  | 'behind'
  | 'self-paced'
  | 'no-pass-set';

export interface StudyPlanFact {
  factKey: string;
  mass: number;
  secured: boolean;
  seen: boolean;
}

export interface StudyPlanShrink {
  /** Pass-set facts secured by the shrunk plan (already secured + kept prefix). */
  facts: number;
  /** Share of pass-set exam mass secured by those facts (0..1). */
  massShare: number;
}

export interface StudyPlanInput {
  /** Reference timestamp supplied by caller (no internal clock reads). */
  now: Date;
  passSetFactCount: number;
  securedFactCount: number;
  unseenPassSetFactCount: number;
  inProgressPassSetFactCount: number;
  /** Pass-set facts in rank order (highest yield first), used when shrinking. */
  passSetFacts: readonly StudyPlanFact[];
  /** Days until exam; null means self-paced (21-day horizon, never 'behind'). */
  daysToExam: number | null;
  /** ISO exam date string passed through to the output; null when self-paced. */
  examDate?: string | null;
  /** Consolidation buffer days before exam (default 3, clamped to <= floor(daysToExam / 3)). */
  consolidationBufferDays?: number;
  /** Learner median seconds per cloze/card item (default 20 if null or sample < MIN_RT_SAMPLE). */
  secondsPerCloze?: number | null;
  /** Number of timed cloze reviews backing secondsPerCloze. */
  clozeRtSampleCount?: number;
  /** Learner median seconds per MCQ item (default 60 if null or sample < MIN_RT_SAMPLE). */
  secondsPerMcq?: number | null;
  /** Number of timed MCQ attempts backing secondsPerMcq. */
  mcqRtSampleCount?: number;
  /** Share of served items that are MCQs (default 0.3). */
  mcqShare?: number;
  /** Median minutes on active days in the last 14 days; null for a new learner. */
  recentDailyMinutes: number | null;
  /** Reviews already due today. */
  dueReviewsToday: number;
  /** Optional unseen pool count for rotations without a pass set ('no-pass-set'). */
  fallbackUnseenPoolCount?: number;
}

export interface StudyPlan {
  minutesPerDay: number;
  itemsPerDay: number;
  newFactsPerDay: number;
  reviewsPerDay: number;
  status: StudyPlanStatus;
  securedShare: number;
  passSetSize: number;
  capacityMinutes: number;
  shrunkTo: StudyPlanShrink | null;
  examDate: string | null;
}

interface WorkloadBreakdown {
  minutesPerDay: number;
  itemsPerDay: number;
  newFactsPerDay: number;
  reviewsPerDay: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function resolveMedianSeconds(
  value: number | null | undefined,
  sampleCount: number | undefined,
  fallback: number,
): number {
  if (sampleCount != null && sampleCount < MIN_RT_SAMPLE) return fallback;
  if (value == null || !Number.isFinite(value) || value <= 0) return fallback;
  return value;
}

/**
 * Expected follow-up reviews generated before `horizonDays` by a new fact
 * introduced uniformly over days `0 .. studyDays - 1`.
 */
function expectedReviewsPerNewFact(horizonDays: number, studyDays: number): number {
  let totalValidIntroDays = 0;
  for (const offset of CUMULATIVE_REVIEW_OFFSETS_DAYS) {
    const validDays = Math.max(0, Math.min(studyDays, horizonDays - offset));
    totalValidIntroDays += validDays;
  }
  return totalValidIntroDays / studyDays;
}

/**
 * Expected remaining reviews before `horizonDays` for a fact already in progress
 * on day 0: half of the schedule's reviews that fall strictly before `horizonDays`.
 */
function expectedReviewsPerInProgressFact(horizonDays: number): number {
  let count = 0;
  for (const offset of CUMULATIVE_REVIEW_OFFSETS_DAYS) {
    if (offset < horizonDays) count += 1;
  }
  return count * IN_PROGRESS_REVIEW_FRACTION;
}

/**
 * A day is always doable. Owner, 29 Nov 2026, on a "933 min" pill: the daily
 * figure never exceeds the learner's recent daily minutes, on every branch. A
 * due backlog that does not fit spreads over later days instead of piling onto
 * today; new facts keep their share first, reviews fill the rest.
 */
export function computeStudyPlan(input: StudyPlanInput): StudyPlan {
  const plan = computeStudyPlanUncapped(input);
  if (plan.minutesPerDay <= plan.capacityMinutes || plan.itemsPerDay <= 0) return plan;
  const secondsPerItem = (plan.minutesPerDay * 60) / plan.itemsPerDay;
  const capItems = Math.max(1, Math.floor((plan.capacityMinutes * 60) / secondsPerItem));
  const newFactsPerDay = Math.min(plan.newFactsPerDay, capItems);
  const reviewsPerDay = Math.max(0, capItems - newFactsPerDay);
  return {
    ...plan,
    itemsPerDay: newFactsPerDay + reviewsPerDay,
    newFactsPerDay,
    reviewsPerDay,
    minutesPerDay: Math.min(plan.capacityMinutes, Math.ceil(((newFactsPerDay + reviewsPerDay) * secondsPerItem) / 60)),
  };
}

function computeStudyPlanUncapped(input: StudyPlanInput): StudyPlan {
  // Explicitly accept `now` as part of the pure signature without reading wall-clock time.
  void input.now;

  const passSetSize = Math.max(0, Math.floor(input.passSetFactCount));
  const securedFactCount = Math.max(0, Math.min(passSetSize, Math.floor(input.securedFactCount)));
  const unseen = Math.max(0, Math.floor(input.unseenPassSetFactCount));
  const inProgress = Math.max(0, Math.floor(input.inProgressPassSetFactCount));
  const dueReviewsToday = Math.max(0, Math.floor(input.dueReviewsToday));
  const examDate = input.daysToExam == null ? null : (input.examDate ?? null);

  const secondsPerCloze = resolveMedianSeconds(
    input.secondsPerCloze,
    input.clozeRtSampleCount,
    DEFAULT_SECONDS_PER_CLOZE,
  );
  const secondsPerMcq = resolveMedianSeconds(
    input.secondsPerMcq,
    input.mcqRtSampleCount,
    DEFAULT_SECONDS_PER_MCQ,
  );
  const mcqShare =
    input.mcqShare != null && Number.isFinite(input.mcqShare)
      ? clamp01(input.mcqShare)
      : DEFAULT_MCQ_SHARE;
  const weightedSeconds = (1 - mcqShare) * secondsPerCloze + mcqShare * secondsPerMcq;

  const capacityMinutes =
    input.recentDailyMinutes != null
    && Number.isFinite(input.recentDailyMinutes)
    && input.recentDailyMinutes > 0
      ? input.recentDailyMinutes
      : DEFAULT_NEW_LEARNER_CAPACITY_MINUTES;

  const isSelfPaced = input.daysToExam == null;
  const horizonDays = isSelfPaced
    ? SELF_PACED_HORIZON_DAYS
    : Math.max(1, Math.floor(input.daysToExam!));

  const requestedBuffer =
    input.consolidationBufferDays != null && Number.isFinite(input.consolidationBufferDays)
      ? Math.max(0, Math.floor(input.consolidationBufferDays))
      : DEFAULT_CONSOLIDATION_BUFFER_DAYS;
  const effectiveBuffer = isSelfPaced
    ? 0
    : Math.min(requestedBuffer, Math.floor(horizonDays / 3));
  const studyDays = Math.max(1, horizonDays - effectiveBuffer);
  const dueSpreadDays = Math.max(1, Math.min(MAX_DUE_SPREAD_DAYS, horizonDays));

  const reviewsPerNew = expectedReviewsPerNewFact(horizonDays, studyDays);
  const reviewsPerInProgress = expectedReviewsPerInProgressFact(horizonDays);

  const computeWorkload = (unseenCount: number, inProgressCount: number): WorkloadBreakdown => {
    const rawNewPerDay = unseenCount / studyDays;
    const rawGeneratedReviews =
      (unseenCount * reviewsPerNew + inProgressCount * reviewsPerInProgress) / studyDays;
    const rawDuePerDay = dueReviewsToday / dueSpreadDays;
    const rawTotal = rawNewPerDay + rawGeneratedReviews + rawDuePerDay;

    const itemsPerDay = rawTotal > 0 ? Math.ceil(rawTotal) : 0;
    const newFactsPerDay =
      rawNewPerDay > 0 ? Math.min(itemsPerDay, Math.ceil(rawNewPerDay)) : 0;
    const reviewsPerDay = Math.max(0, itemsPerDay - newFactsPerDay);
    const minutesPerDay =
      itemsPerDay > 0 ? Math.ceil((itemsPerDay * weightedSeconds) / 60) : 0;

    return { minutesPerDay, itemsPerDay, newFactsPerDay, reviewsPerDay };
  };

  // No pass set: due reviews plus a bounded pool-based estimate when supplied.
  if (passSetSize === 0) {
    const duePerDay = dueReviewsToday > 0 ? Math.ceil(dueReviewsToday / dueSpreadDays) : 0;
    const fallbackPool = Math.max(0, Math.floor(input.fallbackUnseenPoolCount ?? 0));
    const capacityItems = Math.max(1, Math.floor((capacityMinutes * 60) / weightedSeconds));
    const poolNewBudget = Math.max(0, capacityItems - duePerDay);
    const rawPoolNew = fallbackPool > 0 ? Math.ceil(fallbackPool / studyDays) : 0;
    const newFactsPerDay = Math.min(rawPoolNew, poolNewBudget);
    const itemsPerDay = newFactsPerDay + duePerDay;
    const minutesPerDay =
      itemsPerDay > 0 ? Math.ceil((itemsPerDay * weightedSeconds) / 60) : 0;

    return {
      minutesPerDay,
      itemsPerDay,
      newFactsPerDay,
      reviewsPerDay: duePerDay,
      status: 'no-pass-set',
      securedShare: 0,
      passSetSize: 0,
      capacityMinutes,
      shrunkTo: null,
      examDate,
    };
  }

  const securedShare = clamp01(securedFactCount / passSetSize);

  // Every pass-set fact is secured: maintenance via due reviews only.
  if (securedFactCount >= passSetSize && unseen === 0 && inProgress === 0) {
    const dueWorkload = computeWorkload(0, 0);
    return {
      ...dueWorkload,
      status: 'done',
      securedShare: 1,
      passSetSize,
      capacityMinutes,
      shrunkTo: null,
      examDate,
    };
  }

  const fullWorkload = computeWorkload(unseen, inProgress);

  if (isSelfPaced) {
    return {
      ...fullWorkload,
      status: 'self-paced',
      securedShare,
      passSetSize,
      capacityMinutes,
      shrunkTo: null,
      examDate: null,
    };
  }

  if (fullWorkload.minutesPerDay <= capacityMinutes * BEHIND_CAPACITY_MULTIPLIER) {
    return {
      ...fullWorkload,
      status: 'on-track',
      securedShare,
      passSetSize,
      capacityMinutes,
      shrunkTo: null,
      examDate,
    };
  }

  // Behind: shrink to the longest rank-order prefix of not-yet-secured facts
  // whose plan fits within `capacityMinutes`.
  const facts = input.passSetFacts;
  const remaining = facts.filter((f) => !f.secured);
  const alreadySecuredCount =
    facts.length > 0 ? facts.length - remaining.length : securedFactCount;
  const totalMass = facts.reduce((sum, f) => sum + Math.max(0, f.mass), 0);
  const securedMass = facts
    .filter((f) => f.secured)
    .reduce((sum, f) => sum + Math.max(0, f.mass), 0);

  const prefixUnseen = new Array<number>(remaining.length + 1).fill(0);
  const prefixInProgress = new Array<number>(remaining.length + 1).fill(0);
  const prefixMass = new Array<number>(remaining.length + 1).fill(0);
  for (let i = 0; i < remaining.length; i++) {
    const fact = remaining[i];
    prefixUnseen[i + 1] = prefixUnseen[i] + (fact.seen ? 0 : 1);
    prefixInProgress[i + 1] = prefixInProgress[i] + (fact.seen ? 1 : 0);
    prefixMass[i + 1] = prefixMass[i] + Math.max(0, fact.mass);
  }

  let lo = 0;
  let hi = remaining.length;
  let bestK = 0;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const candidate = computeWorkload(prefixUnseen[mid], prefixInProgress[mid]);
    if (candidate.minutesPerDay <= capacityMinutes) {
      bestK = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  const shrunkWorkload = computeWorkload(prefixUnseen[bestK], prefixInProgress[bestK]);
  const keptFacts = Math.min(passSetSize, alreadySecuredCount + bestK);
  const keptMass = securedMass + prefixMass[bestK];
  const massShare =
    totalMass > 0
      ? clamp01(keptMass / totalMass)
      : passSetSize > 0
        ? clamp01(keptFacts / passSetSize)
        : 0;

  return {
    ...shrunkWorkload,
    status: 'behind',
    securedShare,
    passSetSize,
    capacityMinutes,
    shrunkTo: {
      facts: keptFacts,
      massShare,
    },
    examDate,
  };
}
