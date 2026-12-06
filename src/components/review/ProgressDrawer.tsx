'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { RotationProgressBreakdown } from './hooks/useSessionProgress';
import { visibleProgressRotations } from './progress-rotation-filter';
import type { BookedExam } from '@/lib/study/booked-exam';
import type { StudyPlan } from '@/lib/study/study-plan';
import type { ReviewFeedMode } from '@/lib/review/feed-mode';
import { buildReviewHref } from '@/lib/review/review-intent';
import { plainTopicStatus } from '@/lib/study/study-readout';
import { useTopicReadiness } from './hooks/useTopicReadiness';
import { cardsToDoLabel, planCardsToDo } from './ProgressPill';
import { GuestSignInReminder } from './GuestSignInReminder';
import { useDismissLayer } from '@/components/shared/reviewDismissStack';

export const PROGRESS_SHEET_ID = 'review-progress-sheet';
const MAX_FOCUS_TOPICS = 4;
const SWIPE_UP_THRESHOLD_PX = 36;
const DESKTOP_SHEET_WIDTH_PX = 360;
const DESKTOP_BREAKPOINT_PX = 460;
const EDGE_GUTTER_PX = 8;

export interface FocusTopicTarget {
  rotation: string;
  clusterId: string;
  label: string;
}

interface ProgressDrawerProps {
  open: boolean;
  onClose?: () => void;
  /** Today's reviewed count — same source as ProgressPill so chip and sheet agree. */
  reviewed: number;
  target: number | null;
  /** Active study plan — same prop as ProgressPill. */
  plan?: StudyPlan | null;
  /** Per-rotation breakdown (null while loading). */
  perRotation: RotationProgressBreakdown[] | null;
  /** This session's review count (in-memory, not server). */
  sessionReviewed: number;
  /** This session's correct answer count (in-memory, not server). */
  sessionCorrect?: number;
  /** Legacy fallback when sessionCorrect is not passed directly. */
  sessionAccuracy?: number;
  /** The rotation currently in focus, so topic readiness matches the active deck. */
  currentRotation?: string | null;
  /** Scope-independent booked exam countdown. */
  bookedExam?: BookedExam | null;
  feedMode?: ReviewFeedMode;
  scoped?: boolean;
  /** True for an unauthenticated visitor: skips auth-only fetches and invents nothing. */
  isGuest?: boolean;
  /** Lifetime deliberate answers recorded for this guest browser (powers the quiet sign-in line). */
  guestAnswerCount?: number;
  /** Anchor chip element for positioning and keyboard focus return. */
  anchorRef?: RefObject<HTMLButtonElement | null>;
  /** Opens the daily study plan editor (cards a day). */
  onEditPlan?: () => void;
  /** Focuses review on a tapped topic from "Focus next". */
  onFocusTopic?: (topic: FocusTopicTarget) => void;
}

function formatCount(value: number): string {
  return Math.max(0, Math.round(value)).toLocaleString('en-US');
}

function formatDays(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`;
}

function sheetCardsToDoLabel(remaining: number): string {
  const base = cardsToDoLabel(remaining);
  return remaining <= 0 ? base : `${base} today`;
}

export function ProgressDrawer({
  open,
  onClose,
  reviewed,
  plan = null,
  perRotation,
  sessionReviewed,
  sessionCorrect,
  sessionAccuracy,
  currentRotation = null,
  bookedExam = null,
  feedMode = 'mixed',
  isGuest = false,
  guestAnswerCount = 0,
  anchorRef,
  onEditPlan,
  onFocusTopic,
}: ProgressDrawerProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const wasOpenRef = useRef(false);
  const returnFocusOnCloseRef = useRef(false);
  const [desktopLeft, setDesktopLeft] = useState<number | null>(null);

  const hasRotations = Boolean(perRotation && perRotation.length > 0);
  const rows = hasRotations
    ? visibleProgressRotations(perRotation!, currentRotation)
    : [];
  const primaryRow = rows[0] ?? null;
  const readinessRotation = currentRotation ?? primaryRow?.rotation ?? bookedExam?.rotation ?? null;
  const readiness = useTopicReadiness(open && !isGuest, readinessRotation);

  const activePlan = plan ?? (feedMode !== 'new-only' ? (primaryRow?.plan ?? null) : null);
  const todayCount = Math.max(0, Math.floor(reviewed));
  const daysToExam = primaryRow?.daysToExam != null && primaryRow.daysToExam > 0
    ? primaryRow.daysToExam
    : bookedExam?.daysToExam != null && bookedExam.daysToExam > 0
      ? bookedExam.daysToExam
      : null;

  const reviewedThisSession = Math.max(0, Math.floor(sessionReviewed));
  const rightThisSession = sessionCorrect != null
    ? Math.max(0, Math.floor(sessionCorrect))
    : reviewedThisSession > 0 && sessionAccuracy != null
      ? Math.round((sessionAccuracy / 100) * reviewedThisSession)
      : 0;

  const topics = !isGuest && readiness?.nextWork
    ? readiness.nextWork.slice(0, MAX_FOCUS_TOPICS)
    : [];
  const topicsLearntLabel = !isGuest && readiness && readiness.total > 0
    ? `${formatCount(readiness.ready)} of ${formatCount(readiness.total)} topics learnt`
    : null;

  const dismiss = useCallback((restoreFocus: boolean) => {
    returnFocusOnCloseRef.current = restoreFocus;
    onClose?.();
  }, [onClose]);

  useLayoutEffect(() => {
    if (!open) return;
    const updateAnchor = () => {
      const sheet = sheetRef.current;
      const anchor = anchorRef?.current;
      const parent = sheet?.offsetParent as HTMLElement | null;
      if (!anchor || !parent) {
        setDesktopLeft(null);
        return;
      }
      const viewportWidth = window.innerWidth;
      const parentRect = parent.getBoundingClientRect();
      const availableWidth = Math.min(viewportWidth, parentRect.width);
      if (availableWidth < DESKTOP_BREAKPOINT_PX) {
        setDesktopLeft(null);
        return;
      }
      const anchorRect = anchor.getBoundingClientRect();
      const rawLeft = anchorRect.left - parentRect.left;
      const maxLeft = Math.max(EDGE_GUTTER_PX, availableWidth - DESKTOP_SHEET_WIDTH_PX - EDGE_GUTTER_PX);
      setDesktopLeft(Math.max(EDGE_GUTTER_PX, Math.min(rawLeft, maxLeft)));
    };
    updateAnchor();
    window.addEventListener('resize', updateAnchor);
    return () => window.removeEventListener('resize', updateAnchor);
  }, [open, anchorRef]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      returnFocusOnCloseRef.current = false;
      sheetRef.current?.focus();
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      if (returnFocusOnCloseRef.current) {
        returnFocusOnCloseRef.current = false;
        anchorRef?.current?.focus();
      }
    }
  }, [open, anchorRef]);

  useDismissLayer(open, () => dismiss(true));

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (sheetRef.current?.contains(target)) return;
      if (anchorRef?.current?.contains(target)) return;
      dismiss(true);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [open, anchorRef, dismiss]);

  if (!open) return null;

  const handleEditPlan = () => {
    dismiss(false);
    if (onEditPlan) {
      onEditPlan();
    } else if (typeof window !== 'undefined') {
      window.location.assign(new URL('/onboarding?step=pace', window.location.origin).toString());
    }
  };

  const handleFocusTopic = (topic: FocusTopicTarget) => {
    dismiss(false);
    if (onFocusTopic) {
      onFocusTopic(topic);
    } else if (typeof window !== 'undefined') {
      const href = buildReviewHref({ rotation: topic.rotation, cluster: topic.clusterId });
      window.location.assign(new URL(href, window.location.origin).toString());
    }
  };

  const toDo = activePlan ? planCardsToDo(activePlan, todayCount) : null;
  const heroHeadline = activePlan && toDo != null
    ? sheetCardsToDoLabel(toDo)
    : `${formatCount(todayCount)} reviewed today`;
  const planSubline = activePlan
    ? `plan ${formatCount(activePlan.itemsPerDay)} a day · ${formatCount(activePlan.newFactsPerDay)} new, ${formatCount(activePlan.reviewsPerDay)} reviews`
    : null;
  const planButtonAria = [
    heroHeadline,
    planSubline,
    daysToExam != null ? `${formatDays(daysToExam)} to exam` : null,
    'Edit daily study plan',
  ].filter(Boolean).join('. ');

  const sessionText = reviewedThisSession > 0
    ? `${formatCount(reviewedThisSession)} reviewed · ${formatCount(rightThisSession)} right`
    : '0 reviewed';

  const canEditPlan = Boolean(activePlan || (!isGuest && onEditPlan));

  const topRowContent = (
    <div className="flex w-full items-center justify-between gap-3">
      <div className="min-w-0 text-left">
        <div className="text-[17px] font-semibold leading-snug tabular-nums text-[var(--md-on-surface)]">
          {heroHeadline}
        </div>
        {planSubline && (
          <div className="mt-0.5 text-xs tabular-nums text-[var(--md-on-surface-variant)]">
            {planSubline}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5 text-[var(--md-on-surface-variant)]">
        {daysToExam != null && (
          <span className="whitespace-nowrap text-xs tabular-nums">
            exam in {formatDays(daysToExam)}
          </span>
        )}
        {canEditPlan && (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m9 6 6 6-6 6" />
          </svg>
        )}
      </div>
    </div>
  );

  return (
    <>
      <div
        aria-hidden="true"
        data-testid="progress-sheet-backdrop"
        onClick={() => dismiss(true)}
        className="fixed inset-0 z-0 bg-[color-mix(in_srgb,var(--md-scrim)_14%,transparent)]"
      />
      <div
        ref={sheetRef}
        id={PROGRESS_SHEET_ID}
        role="dialog"
        aria-label="Study progress"
        data-progress-sheet=""
        data-review-overlay="open"
        data-anchored={desktopLeft != null ? '' : undefined}
        tabIndex={-1}
        style={desktopLeft != null ? ({ '--md-progress-sheet-left': `${desktopLeft}px` } as CSSProperties) : undefined}
        onTouchStart={(event) => {
          if (event.touches.length !== 1) return;
          if ((sheetRef.current?.scrollTop ?? 0) > 0) return;
          const touch = event.touches[0];
          touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={(event) => {
          const start = touchStartRef.current;
          touchStartRef.current = null;
          if (!start || event.changedTouches.length === 0) return;
          const touch = event.changedTouches[0];
          const dy = touch.clientY - start.y;
          const dx = touch.clientX - start.x;
          if (dy <= -SWIPE_UP_THRESHOLD_PX && Math.abs(dy) > Math.abs(dx)) {
            dismiss(true);
          }
        }}
        onTouchCancel={() => {
          touchStartRef.current = null;
        }}
        className={`absolute top-full z-20 mt-1.5 max-h-[min(62dvh,26rem)] max-w-[calc(100vw-1rem)] overflow-y-auto rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-bright)] px-3.5 py-2.5 text-[var(--md-on-surface)] shadow-xl outline-none ${
          desktopLeft == null ? 'sm:max-w-[24rem]' : ''
        }`}
      >
        {canEditPlan ? (
          <button
            type="button"
            onClick={handleEditPlan}
            aria-label={planButtonAria}
            className="flex min-h-11 w-full items-center rounded-lg px-1.5 py-1 -mx-1.5 text-left hover:bg-[var(--md-surface-container-high)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
          >
            {topRowContent}
          </button>
        ) : (
          <div className="flex min-h-10 items-center py-0.5">
            {topRowContent}
          </div>
        )}

        <div className="mt-1.5 flex items-baseline justify-between gap-3 border-t border-[var(--md-outline-soft)] pt-2 pb-1">
          <span className="text-xs text-[var(--md-on-surface-variant)]">
            This session
          </span>
          <span className="text-sm tabular-nums text-[var(--md-on-surface)]">
            {sessionText}
          </span>
        </div>

        <GuestSignInReminder
          isGuest={isGuest}
          answerCount={guestAnswerCount}
          surface="progress-drawer"
        />

        {(topics.length > 0 || topicsLearntLabel) && (
          <div className="mt-1.5 border-t border-[var(--md-outline-soft)] pt-2">
            <div className="mb-1 flex items-baseline justify-between gap-3">
              {topics.length > 0 ? (
                <span className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                  Focus next
                </span>
              ) : (
                <span className="text-xs font-medium text-[var(--md-on-surface-variant)]">
                  Topics
                </span>
              )}
              {topicsLearntLabel && (
                <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-[var(--md-on-surface-variant)]">
                  {topicsLearntLabel}
                </span>
              )}
            </div>
            {topics.length > 0 && (
              <ul className="divide-y divide-[var(--md-outline-soft)]">
                {topics.map((item) => {
                  const status = plainTopicStatus(item);
                  return (
                    <li key={item.clusterId}>
                      <button
                        type="button"
                        onClick={() => handleFocusTopic({
                          rotation: item.rotation,
                          clusterId: item.clusterId,
                          label: item.label,
                        })}
                        aria-label={`Focus ${item.label}, ${status}`}
                        className="grid min-h-9 w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-1.5 py-1.5 -mx-1.5 text-left hover:bg-[var(--md-surface-container-high)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
                      >
                        <span className="min-w-0 truncate text-[13px] text-[var(--md-on-surface)]">
                          {item.label}
                        </span>
                        <span
                          data-testid="progress-topic-status"
                          className="shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-[var(--md-on-surface-variant)]"
                        >
                          {status}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>
    </>
  );
}
