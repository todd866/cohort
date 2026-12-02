'use client';

import type { Ref } from 'react';
import { CHIP_SHAPE } from '@/components/shared/Chip';
import type { ProgressKind } from './progress-presentation';
import {
  BAND_LABEL,
  dailyBand,
  dailyGoals,
  type GoalBand,
} from '@/lib/study/daily-goals';
import type { StudyPlan } from '@/lib/study/study-plan';

interface ProgressPillProps {
  reviewed: number;
  target: number | null;
  onTap: () => void;
  kind?: ProgressKind;
  plan?: StudyPlan | null;
  daysToExam?: number | null;
  buttonRef?: Ref<HTMLButtonElement>;
  expanded?: boolean;
  controlsId?: string;
}

// The fill colour carries the band (src/lib/study/daily-goals.ts).
const BAND_FILL: Record<GoalBand, string> = {
  // Owner, 17 Oct: red, then yellow approaching the target, green at it, dark
  // green past it. A red fill, never a cross: learners read a cross as 'wrong'.
  red: 'bg-[color-mix(in_srgb,var(--md-error)_16%,transparent)]',
  yellow: 'bg-[color-mix(in_srgb,var(--md-warning)_22%,transparent)]',
  green: 'bg-[color-mix(in_srgb,var(--md-success)_22%,transparent)]',
  'dark-green': 'bg-[color-mix(in_srgb,var(--md-success)_45%,transparent)]',
};

/**
 * Cards still to do today, or 0 once today's plan is done. The chip says
 * "12 cards to do": learners want a count, never a time estimate (owner,
 * 30 Nov 2026, after "45 min", "N min left" and "N of M min today" all read
 * as durations). The native apps use the same words.
 */
export function planCardsToDo(plan: StudyPlan, reviewed: number): number {
  if (plan.status === 'done' || plan.itemsPerDay <= 0) return 0;
  return Math.max(0, plan.itemsPerDay - Math.max(0, reviewed));
}

export function cardsToDoLabel(n: number): string {
  return n <= 0 ? 'Done today' : `${n} ${n === 1 ? 'card' : 'cards'} to do`;
}

function formatPlanTooltip(plan: StudyPlan, daysToExam: number | null | undefined): string {
  const parts = [
    `${plan.itemsPerDay} cards a day (${plan.newFactsPerDay} new / ${plan.reviewsPerDay} reviews)`,
  ];
  if (plan.status === 'behind' && plan.shrunkTo) {
    parts.push(
      `top ${plan.shrunkTo.facts} of ${plan.passSetSize} pass-set facts, ${Math.round(plan.shrunkTo.massShare * 100)}% of exam mass`,
    );
  }
  if (plan.passSetSize > 0) {
    parts.push(`${Math.round(plan.securedShare * 100)}% pass set secured`);
  }
  if (daysToExam != null) {
    parts.push(`${daysToExam} ${daysToExam === 1 ? 'day' : 'days'} to exam`);
  }
  return parts.join(' · ');
}

export function ProgressPill({
  reviewed,
  target,
  onTap,
  kind = 'daily',
  plan = null,
  daysToExam = null,
  buttonRef,
  expanded,
  controlsId,
}: ProgressPillProps) {
  const activePlan = kind === 'daily' ? plan : null;

  if (activePlan) {
    const isDone = activePlan.status === 'done';
    const planGoals = !isDone ? dailyGoals(activePlan.itemsPerDay) : null;
    const band: GoalBand = isDone
      ? 'dark-green'
      : planGoals
        ? dailyBand(reviewed, planGoals)
        : 'dark-green';
    const fillWidth = isDone || !planGoals
      ? '100%'
      : `${Math.min(100, Math.round((reviewed / planGoals.target) * 100))}%`;
    const detail = formatPlanTooltip(activePlan, daysToExam);
    const toDo = planCardsToDo(activePlan, reviewed);
    const borderClass = activePlan.status === 'behind'
      ? 'border-[var(--md-warning)]'
      : 'border-[var(--md-outline-variant)]';

    return (
      <button
        ref={buttonRef}
        type="button"
        onClick={onTap}
        aria-label={detail}
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-controls={controlsId}
        title={detail}
        className={`${CHIP_SHAPE} relative shrink-0 min-w-[72px] @max-[26rem]/review-toolbar:min-w-0 @max-[26rem]/review-toolbar:px-[8px] justify-center overflow-hidden bg-[var(--md-surface)] ${borderClass}`}
      >
        <div
          className={`absolute inset-y-0 left-0 ${BAND_FILL[band]}`}
          style={{ width: fillWidth }}
        />

        <span className="relative flex items-center justify-center gap-1.5 text-[var(--md-on-surface)] tabular-nums">
          <span>{cardsToDoLabel(toDo)}</span>
        </span>
      </button>
    );
  }

  const goals = dailyGoals(kind === 'session' ? null : target);
  const band = goals ? dailyBand(reviewed, goals) : null;
  // The target is the only number shown; past it, the count alone and the
  // colour say how far (src/lib/study/daily-goals.ts).
  const toGo = goals != null && reviewed < goals.target;
  const fillWidth = goals ? `${toGo ? Math.round((reviewed / goals.target) * 100) : 100}%` : '0%';

  const label = kind === 'session'
    ? `This session: ${reviewed} reviewed. Open whole-course progress.`
    : kind === 'new'
    ? `New today: ${reviewed}${goals && band ? ` of ${goals.target}, ${BAND_LABEL[band]}` : ''}. Open whole-course progress.`
    : goals && band
    ? `Today ${reviewed} of ${goals.target} reviews, ${BAND_LABEL[band]}.`
    : `${reviewed} reviewed`;

  // Below 26rem the chip drops its minimum width and padding so a phone
  // toolbar (back, course, progress, connection, AI, flag, options) fits at
  // 360 px without clipping anything (15 Oct 2026).
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onTap}
      aria-label={label}
      aria-haspopup="dialog"
      aria-expanded={expanded}
      aria-controls={controlsId}
      className={`${CHIP_SHAPE} relative shrink-0 min-w-[72px] @max-[26rem]/review-toolbar:min-w-0 @max-[26rem]/review-toolbar:px-[8px] justify-center overflow-hidden bg-[var(--md-surface)] border-[var(--md-outline-variant)]`}
    >
      {band && (
        <div
          className={`absolute inset-y-0 left-0 ${BAND_FILL[band]}`}
          style={{ width: fillWidth }}
        />
      )}

      <span className="relative flex items-center justify-center gap-1.5 text-[var(--md-on-surface)] tabular-nums">
        {goals ? (
          <span>{kind === 'new' ? 'New ' : ''}{toGo ? `${reviewed}/${goals.target}` : reviewed}</span>
        ) : (
          // Narrower feeds share the no-target wording. "Session 18" read as
          // a label for the card (owner correction, 11 Nov 2026).
          <span>{kind === 'new' ? `New ${reviewed}` : `${reviewed} reviewed`}</span>
        )}
      </span>
    </button>
  );
}
