/**
 * Shared three-readouts view model:
 *   1. How am I doing (content-level pass-set standing, honest recall range, weakest areas)
 *   2. How much more (minutes/day and pace status directly from StudyPlan)
 *   3. What work (next 3–5 topics with one-line reasons, read-only links)
 *
 * Pure and deterministic: no database, no clock, no second plan/readiness
 * calculation. Every number comes directly from StudyPlan (study-plan.ts) and
 * TopicHeat / TopicReadinessSummary (topic-heat.ts).
 */

import type { StudyPlan } from './study-plan';
import type { ProgressPoolBands } from './progress-pool';
import type {
  NextWorkTopic,
  TopicBand,
  TopicReadinessDetail,
  TopicReadinessSummary,
} from '@/lib/knowledge/topic-heat';

/** Minimum answers in a single topic before its recall estimate is reported. */
export const MIN_MEASURED_TOPIC_SEEN = 3;
/** Minimum total answers before claiming a standing recall range. */
export const MIN_TOTAL_ANSWERS_FOR_STANDING = 10;
/** Default number of upcoming topics surfaced in the What work readout. */
export const DEFAULT_NEXT_WORK_LIMIT = 5;

export interface TopicSignal {
  clusterId: string;
  rotation: string;
  label: string;
  band: TopicBand;
  score: number;
  itemCount: number;
  seenCount: number;
  lastAnsweredAt?: Date | string | null;
  dueCount?: number;
  unseenHighYieldCount?: number;
}

export interface TopicSignalSummary {
  measuredRangePct: [number, number] | null;
  measuredTopics: number;
  weakestAreas: TopicReadinessDetail[];
  nextWork: NextWorkTopic[];
}

export type ReadoutTone = 'good' | 'warn' | 'bad' | 'neutral';

export interface DoingReadout {
  tone: ReadoutTone;
  symbol: string;
  gaugeRatio: number | null;
  value: string;
  datum: string;
  enoughAnswers: boolean;
  securedFacts: number | null;
  totalFacts: number | null;
  securedPct: number | null;
  weakestAreas: TopicReadinessDetail[];
  detailLines: string[];
  ariaLabel: string;
}

export interface PaceReadout {
  tone: ReadoutTone;
  symbol: string;
  gaugeRatio: number | null;
  value: string;
  datum: string;
  unreachableNotice: string | null;
  detailLines: string[];
  ariaLabel: string;
}

export interface WorkTopicRow extends NextWorkTopic {
  /** Read-only topic browser URL, or null when unauthenticated or missing cluster metadata. */
  href: string | null;
}

export interface WorkReadout {
  items: WorkTopicRow[];
  emptyMessage: string | null;
  loading: boolean;
}

export interface StudyReadoutModel {
  rotation: string | null;
  rotationLabel: string;
  daysToExam: number | null;
  isGuest: boolean;
  scoped: boolean;
  doing: DoingReadout;
  pace: PaceReadout;
  work: WorkReadout;
}

export interface StudyReadoutInput {
  rotation: string | null;
  rotationLabel: string;
  isGuest?: boolean;
  daysToExam?: number | null;
  examDate?: string | null;
  todayReviewed?: number;
  plan?: StudyPlan | null;
  /** Optional pass-set counts when loaded alongside topic squares (e.g. profile). */
  passSet?: { size: number; secured: number; coverage?: number } | null;
  readiness?: TopicReadinessSummary | null;
  /** Whether the async topic readiness fetch is still pending. */
  readinessLoading?: boolean;
  /** Whether the async study plan fetch is still pending. */
  planLoading?: boolean;
  progressPool?: ProgressPoolBands | null;
  /** Optional topic squares directly when already loaded in memory. */
  squares?: readonly TopicSignal[] | null;
  scoped?: boolean;
}

function formatCount(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString('en-US');
}

function formatDays(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Plain learner-facing status for a topic row: due count, new, or not yet learnt. */
export function plainTopicStatus(
  item: Pick<NextWorkTopic, 'dueCount' | 'seenCount'>,
): string {
  if (item.dueCount > 0) return `${formatCount(item.dueCount)} due`;
  if (item.seenCount === 0) return 'new';
  return 'not yet learnt';
}

/** Read-only ContentBrowser route filtered to a single rotation and topic cluster. */
export function topicBrowserHref(rotation: string, clusterId: string): string {
  const params = new URLSearchParams({ rotation, cluster: clusterId });
  return `/study/browser?${params.toString()}`;
}

function toDetail(square: TopicSignal): TopicReadinessDetail {
  return {
    clusterId: square.clusterId,
    rotation: square.rotation,
    label: square.label,
    band: square.band,
    score: square.score,
    seenCount: square.seenCount,
    itemCount: square.itemCount,
    dueCount: square.dueCount ?? 0,
  };
}

/**
 * Derive honest recall range, weakest areas, and next 3–5 prioritized topics
 * directly from existing TopicHeat squares. Never invents an exam scalar.
 */
export function summarizeTopicSignals(
  squares: readonly TopicSignal[],
  limit: number = DEFAULT_NEXT_WORK_LIMIT,
): TopicSignalSummary {
  const measured = squares.filter((sq) => sq.seenCount >= MIN_MEASURED_TOPIC_SEEN);
  const scores = measured.map((sq) => Math.round(clamp01(sq.score) * 100));
  const measuredRangePct: [number, number] | null =
    scores.length > 0 ? [Math.min(...scores), Math.max(...scores)] : null;

  const weakestAreas = measured
    .filter((sq) => sq.band === 'cold' || sq.band === 'warm' || sq.score < 0.8)
    .sort((a, b) => a.score - b.score || b.itemCount - a.itemCount || a.label.localeCompare(b.label))
    .slice(0, 3)
    .map(toDetail);

  const weakestCandidates = squares
    .filter((sq) => sq.seenCount > 0 && (sq.band === 'cold' || (sq.seenCount >= MIN_MEASURED_TOPIC_SEEN && sq.score < 0.6)))
    .sort((a, b) => a.score - b.score || b.itemCount - a.itemCount || a.label.localeCompare(b.label));

  const dueCandidates = squares
    .filter((sq) => (sq.dueCount ?? 0) > 0 || (sq.band === 'warm' && sq.seenCount > 0))
    .sort((a, b) => (b.dueCount ?? 0) - (a.dueCount ?? 0) || a.score - b.score || a.label.localeCompare(b.label));

  const gainCandidates = squares
    .filter((sq) => sq.band !== 'fresh' && sq.itemCount > sq.seenCount)
    .sort((a, b) => {
      const aUnseen = a.band === 'unseen' ? 1 : 0;
      const bUnseen = b.band === 'unseen' ? 1 : 0;
      const aHy = a.unseenHighYieldCount ?? 0;
      const bHy = b.unseenHighYieldCount ?? 0;
      return (
        bHy - aHy
        || bUnseen - aUnseen
        || (b.itemCount - b.seenCount) - (a.itemCount - a.seenCount)
        || a.label.localeCompare(b.label)
      );
    });

  const picked: NextWorkTopic[] = [];
  const seenIds = new Set<string>();

  const pushWeakest = (sq: TopicSignal): boolean => {
    if (seenIds.has(sq.clusterId) || picked.length >= limit) return false;
    seenIds.add(sq.clusterId);
    const pct = Math.round(clamp01(sq.score) * 100);
    const due = sq.dueCount ?? 0;
    picked.push({
      clusterId: sq.clusterId,
      rotation: sq.rotation,
      label: sq.label,
      reason: 'weakest',
      reasonLabel: plainTopicStatus({ dueCount: due, seenCount: sq.seenCount }),
      reasonDetail: `${plainTopicStatus({ dueCount: due, seenCount: sq.seenCount })} (${sq.seenCount}/${sq.itemCount} seen)`,
      seenCount: sq.seenCount,
      itemCount: sq.itemCount,
      recallPct: pct,
      dueCount: due,
    });
    return true;
  };

  const pushDue = (sq: TopicSignal): boolean => {
    if (seenIds.has(sq.clusterId) || picked.length >= limit) return false;
    seenIds.add(sq.clusterId);
    const due = sq.dueCount ?? 0;
    const pct = Math.round(clamp01(sq.score) * 100);
    picked.push({
      clusterId: sq.clusterId,
      rotation: sq.rotation,
      label: sq.label,
      reason: 'due',
      reasonLabel: plainTopicStatus({ dueCount: due, seenCount: sq.seenCount }),
      reasonDetail:
        due > 0
          ? `${formatCount(due)} ${due === 1 ? 'review' : 'reviews'} due (${sq.seenCount}/${sq.itemCount} seen)`
          : `Not yet learnt (${sq.seenCount}/${sq.itemCount} seen)`,
      seenCount: sq.seenCount,
      itemCount: sq.itemCount,
      recallPct: pct,
      dueCount: due,
    });
    return true;
  };

  const pushGain = (sq: TopicSignal): boolean => {
    if (seenIds.has(sq.clusterId) || picked.length >= limit) return false;
    seenIds.add(sq.clusterId);
    const unseen = Math.max(0, sq.itemCount - sq.seenCount);
    const hy = sq.unseenHighYieldCount ?? 0;
    const due = sq.dueCount ?? 0;
    picked.push({
      clusterId: sq.clusterId,
      rotation: sq.rotation,
      label: sq.label,
      reason: 'gain',
      reasonLabel: plainTopicStatus({ dueCount: due, seenCount: sq.seenCount }),
      reasonDetail:
        hy > 0
          ? `${formatCount(hy)} high-yield unseen of ${formatCount(sq.itemCount)}`
          : `${formatCount(unseen)} unseen of ${formatCount(sq.itemCount)}`,
      seenCount: sq.seenCount,
      itemCount: sq.itemCount,
      recallPct: sq.seenCount > 0 ? Math.round(clamp01(sq.score) * 100) : null,
      dueCount: due,
    });
    return true;
  };

  const takeUpTo = (list: readonly TopicSignal[], count: number, fn: (sq: TopicSignal) => boolean) => {
    let added = 0;
    for (const sq of list) {
      if (added >= count || picked.length >= limit) break;
      if (fn(sq)) added += 1;
    }
  };

  // Balanced priority mix: weakest first, then due reviews, then biggest gain per minute.
  takeUpTo(weakestCandidates, 2, pushWeakest);
  takeUpTo(dueCandidates, 2, pushDue);
  takeUpTo(gainCandidates, 2, pushGain);

  // Fill any remaining slots up to `limit` in priority order.
  takeUpTo(weakestCandidates, limit, pushWeakest);
  takeUpTo(dueCandidates, limit, pushDue);
  takeUpTo(gainCandidates, limit, pushGain);

  return {
    measuredRangePct,
    measuredTopics: measured.length,
    weakestAreas,
    nextWork: picked,
  };
}

function buildDoingReadout(input: StudyReadoutInput, signals: TopicSignalSummary | null): DoingReadout {
  if (input.isGuest) {
    return {
      tone: 'neutral',
      symbol: '○',
      gaugeRatio: null,
      value: '—',
      datum: 'Not enough answers yet',
      enoughAnswers: false,
      securedFacts: null,
      totalFacts: null,
      securedPct: null,
      weakestAreas: [],
      detailLines: ['Sign in and answer items to see secured pass-set facts and weakest areas.'],
      ariaLabel: 'How am I doing: not enough answers yet',
    };
  }

  const plan = input.plan ?? null;
  const passSet = input.passSet ?? null;
  const readiness = input.readiness ?? null;
  const pool = input.progressPool ?? null;

  const totalFacts =
    passSet && passSet.size > 0
      ? passSet.size
      : plan && plan.passSetSize > 0
        ? plan.passSetSize
        : null;
  const securedFacts =
    passSet && passSet.size > 0
      ? passSet.secured
      : plan && plan.passSetSize > 0
        ? Math.round(clamp01(plan.securedShare) * plan.passSetSize)
        : null;
  const securedPct =
    totalFacts != null && totalFacts > 0 && securedFacts != null
      ? Math.round(clamp01(securedFacts / totalFacts) * 100)
      : null;

  const measuredRange = signals?.measuredRangePct ?? readiness?.measuredRangePct ?? null;
  const measuredTopics = signals?.measuredTopics ?? readiness?.measuredTopics ?? 0;
  const weakestAreas = signals?.weakestAreas ?? readiness?.weakestAreas ?? [];

  const totalSeenPool = pool ? pool.learned + pool.learning + pool.shaky : 0;
  const totalSeenSquares = input.squares
    ? input.squares.reduce((sum, sq) => sum + sq.seenCount, 0)
    : 0;
  const hasTopicProgress = readiness != null && (readiness.ready > 0 || readiness.slipping > 0);
  const enoughAnswers =
    (securedFacts != null && securedFacts > 0)
    || measuredTopics > 0
    || totalSeenPool >= MIN_TOTAL_ANSWERS_FOR_STANDING
    || totalSeenSquares >= MIN_TOTAL_ANSWERS_FOR_STANDING
    || hasTopicProgress;

  const rangeText = measuredRange
    ? measuredRange[0] === measuredRange[1]
      ? `${measuredRange[0]}% recall`
      : `${measuredRange[0]}–${measuredRange[1]}% recall`
    : null;

  const detailLines: string[] = [];
  if (totalFacts != null && securedFacts != null && securedPct != null) {
    const remaining = Math.max(0, totalFacts - securedFacts);
    detailLines.push(
      `${formatCount(securedFacts)} of ${formatCount(totalFacts)} pass-set facts secured (${securedPct}% pass set secured · ${formatCount(remaining)} remaining)`,
    );
  }
  if (readiness && readiness.total > 0) {
    const mid =
      readiness.needsReview != null
        ? `${formatCount(readiness.needsReview)} needs review · ${formatCount(readiness.learning ?? 0)} learning`
        : `${formatCount(readiness.slipping)} in progress`;
    detailLines.push(
      `Topics ${formatCount(readiness.ready)} ready · ${mid} · ${formatCount(readiness.unseen)} unseen`,
    );
  }
  if (!enoughAnswers) {
    detailLines.push('Answer at least 10 items across topics to establish a per-topic recall range.');
  } else if (weakestAreas.length > 0) {
    detailLines.push(
      `Weakest: ${weakestAreas.map((area) => `${area.label} (${Math.round(area.score * 100)}%, ${area.seenCount}/${area.itemCount})`).join(' · ')}`,
    );
  }

  // Case 1: Pass-set rotation
  if (totalFacts != null && securedFacts != null && securedPct != null) {
    const gaugeRatio = clamp01(securedFacts / totalFacts);
    const value = `${formatCount(securedFacts)}/${formatCount(totalFacts)}`;
    if (!enoughAnswers) {
      return {
        tone: 'neutral',
        symbol: '○',
        gaugeRatio: 0,
        value,
        datum: 'Not enough answers yet',
        enoughAnswers: false,
        securedFacts,
        totalFacts,
        securedPct,
        weakestAreas,
        detailLines,
        ariaLabel: `How am I doing: ${value} pass-set facts, not enough answers yet`,
      };
    }
    const tone: ReadoutTone =
      gaugeRatio >= 0.8 ? 'good' : gaugeRatio >= 0.35 ? 'warn' : 'bad';
    const symbol = tone === 'good' ? '●' : tone === 'warn' ? '▲' : '◆';
    const datum = rangeText
      ? `pass set · ${rangeText}`
      : `${securedPct}% pass set secured`;
    return {
      tone,
      symbol,
      gaugeRatio,
      value,
      datum,
      enoughAnswers: true,
      securedFacts,
      totalFacts,
      securedPct,
      weakestAreas,
      detailLines,
      ariaLabel: `How am I doing: ${value} pass-set facts secured, ${datum}`,
    };
  }

  // Case 2: Non-pass-set rotation with topic readiness
  if (readiness && readiness.total > 0) {
    const gaugeRatio = clamp01(readiness.ready / readiness.total);
    const value = `${formatCount(readiness.ready)}/${formatCount(readiness.total)}`;
    if (!enoughAnswers) {
      return {
        tone: 'neutral',
        symbol: '○',
        gaugeRatio: 0,
        value,
        datum: 'Not enough answers yet',
        enoughAnswers: false,
        securedFacts: null,
        totalFacts: null,
        securedPct: null,
        weakestAreas,
        detailLines,
        ariaLabel: `How am I doing: ${value} topics ready, not enough answers yet`,
      };
    }
    const tone: ReadoutTone =
      gaugeRatio >= 0.8 ? 'good' : gaugeRatio >= 0.35 ? 'warn' : 'bad';
    const symbol = tone === 'good' ? '●' : tone === 'warn' ? '▲' : '◆';
    const datum = rangeText ? `topics · ${rangeText}` : 'topics ready';
    return {
      tone,
      symbol,
      gaugeRatio,
      value,
      datum,
      enoughAnswers: true,
      securedFacts: null,
      totalFacts: null,
      securedPct: null,
      weakestAreas,
      detailLines,
      ariaLabel: `How am I doing: ${value} topics ready, ${datum}`,
    };
  }

  // Case 3: Pool-only fallback (before topic readiness finishes loading)
  if (pool && pool.total > 0 && enoughAnswers) {
    const gaugeRatio = clamp01(pool.learned / pool.total);
    const value = `${formatCount(pool.learned)}/${formatCount(pool.total)}`;
    return {
      tone: gaugeRatio >= 0.7 ? 'good' : 'neutral',
      symbol: gaugeRatio >= 0.7 ? '●' : '○',
      gaugeRatio,
      value,
      datum: 'items recalled',
      enoughAnswers: true,
      securedFacts: null,
      totalFacts: null,
      securedPct: null,
      weakestAreas,
      detailLines: [
        `${formatCount(pool.learned)} learned · ${formatCount(pool.learning)} learning · ${formatCount(pool.shaky)} shaky · ${formatCount(pool.unseen)} unseen`,
      ],
      ariaLabel: `How am I doing: ${value} items recalled`,
    };
  }

  return {
    tone: 'neutral',
    symbol: '○',
    gaugeRatio: null,
    value: '—',
    datum: 'Not enough answers yet',
    enoughAnswers: false,
    securedFacts: null,
    totalFacts: null,
    securedPct: null,
    weakestAreas: [],
    detailLines: detailLines.length > 0
      ? detailLines
      : ['Answer at least 10 items across topics to establish a per-topic recall range.'],
    ariaLabel: 'How am I doing: not enough answers yet',
  };
}

function buildPaceReadout(input: StudyReadoutInput): PaceReadout {
  if (input.isGuest) {
    return {
      tone: 'neutral',
      symbol: '○',
      gaugeRatio: null,
      value: '—',
      datum: 'Sign in for daily pace',
      unreachableNotice: null,
      detailLines: ['Daily card goals are calculated from your recent pace and exam date.'],
      ariaLabel: 'How much more: sign in for daily pace',
    };
  }

  const plan = input.plan ?? null;
  if (!plan) {
    return {
      tone: 'neutral',
      symbol: '○',
      gaugeRatio: null,
      value: '—',
      datum: input.planLoading ? 'Loading pace…' : 'No study plan yet',
      unreachableNotice: null,
      detailLines: [
        input.planLoading
          ? 'Loading daily study plan from your recent pace.'
          : 'Set an exam date or complete a few reviews to work out cards per day.',
      ],
      ariaLabel: `How much more: ${input.planLoading ? 'loading pace' : 'no study plan yet'}`,
    };
  }

  const days = input.daysToExam ?? null;
  const capacity = Math.max(1, Math.round(plan.capacityMinutes));
  const gaugeRatio = clamp01(plan.minutesPerDay / capacity);
  const value = `${formatCount(plan.itemsPerDay)} cards/d`;
  const todayReviewed = Math.max(0, Math.floor(input.todayReviewed ?? 0));

  const itemsBreakdown = `${formatCount(plan.itemsPerDay)} items (${formatCount(plan.newFactsPerDay)} new / ${formatCount(plan.reviewsPerDay)} reviews)`;
  const capacityLine = [
    `Today ${formatCount(todayReviewed)}/${formatCount(plan.itemsPerDay)}`,
    days != null ? formatDays(days) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const detailLines = [itemsBreakdown, capacityLine];

  if (plan.status === 'done') {
    const datum = 'Pass set secured';
    return {
      tone: 'good',
      symbol: '●',
      gaugeRatio: 1,
      value,
      datum,
      unreachableNotice: null,
      detailLines,
      ariaLabel: `How much more: ${value}, ${datum}`,
    };
  }

  if (plan.status === 'on-track') {
    const datum = 'On pace';
    return {
      tone: 'good',
      symbol: '●',
      gaugeRatio,
      value,
      datum,
      unreachableNotice: null,
      detailLines,
      ariaLabel: `How much more: ${value}, ${datum}`,
    };
  }

  if (plan.status === 'behind') {
    const shrunk = plan.shrunkTo;
    const datum = 'Behind · unreachable';
    const unreachableNotice =
      shrunk && plan.passSetSize > 0
        ? `Reachable at your recent pace: top ${formatCount(shrunk.facts)} of ${formatCount(plan.passSetSize)} pass-set facts, ${Math.round(shrunk.massShare * 100)}% of exam mass`
        : 'Full target unreachable at your recent pace';
    return {
      tone: 'warn',
      symbol: '▲',
      gaugeRatio: 1,
      value,
      datum,
      unreachableNotice,
      detailLines,
      ariaLabel: `How much more: ${value}, ${datum}. ${unreachableNotice}`,
    };
  }

  return {
    tone: 'neutral',
    symbol: '○',
    gaugeRatio,
    value,
    datum: 'Self-paced',
    unreachableNotice: null,
    detailLines,
    ariaLabel: `How much more: ${value}, self-paced`,
  };
}

function buildWorkReadout(input: StudyReadoutInput, signals: TopicSignalSummary | null): WorkReadout {
  if (input.isGuest) {
    return {
      items: [],
      emptyMessage: 'Sign in or answer items to see next topics',
      loading: false,
    };
  }

  const rawItems = signals?.nextWork ?? input.readiness?.nextWork ?? [];
  if (rawItems.length > 0) {
    const items: WorkTopicRow[] = rawItems.slice(0, DEFAULT_NEXT_WORK_LIMIT).map((item) => ({
      ...item,
      href: item.rotation && item.clusterId ? topicBrowserHref(item.rotation, item.clusterId) : null,
    }));
    return { items, emptyMessage: null, loading: false };
  }

  if (input.readinessLoading) {
    return { items: [], emptyMessage: null, loading: true };
  }

  if (input.readiness && input.readiness.total > 0 && input.readiness.ready >= input.readiness.total) {
    return { items: [], emptyMessage: 'All topics ready', loading: false };
  }

  return { items: [], emptyMessage: 'Not enough answers yet', loading: false };
}

/** Assemble the three readouts from existing shared plan and topic-readiness outputs. */
export function buildStudyReadoutModel(input: StudyReadoutInput): StudyReadoutModel {
  const signals = input.squares ? summarizeTopicSignals(input.squares) : null;
  const doing = buildDoingReadout(input, signals);
  const pace = buildPaceReadout(input);
  const work = buildWorkReadout(input, signals);

  return {
    rotation: input.rotation,
    rotationLabel: input.rotationLabel,
    daysToExam: input.daysToExam ?? null,
    isGuest: Boolean(input.isGuest),
    scoped: Boolean(input.scoped),
    doing,
    pace,
    work,
  };
}
