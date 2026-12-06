'use client';

import Link from 'next/link';
import { rotationLabel } from '@/lib/rotation-labels';
import type { ReviewFilter, ReviewItemType, ReviewMedia } from '@/lib/review/review-intent';
import type { ReviewMode } from './ReviewModeSelector';
import type { ReviewFeedMode } from './hooks/useReviewFeedMode';
import { GuestSignInReminder } from './GuestSignInReminder';

interface SessionStats {
  total: number;
  correct: number;
}

interface NewRemaining {
  cards: number;
  questions: number;
}

interface SessionEmptyStateProps {
  reviewFilter?: ReviewFilter;
  topicScoped?: boolean;
  isExhausted: boolean;
  feedMode: ReviewFeedMode;
  /** MCQ-only review. Changes the noun, and the way back out. */
  itemType?: ReviewItemType;
  media?: ReviewMedia;
  newRemaining: NewRemaining | null | undefined;
  /** Set when called from the "items array empty" branch — shows a Refresh button. Otherwise omits it. */
  showRefresh?: boolean;
  /** Show session stats (only after at least one review). */
  stats?: SessionStats;
  /** Current explicit rotation focus. Null means the normal scheduled blend. */
  focusRotation?: string | null;
  /** Whether this review surface can enter dedicated focused practice. */
  canChooseFocus?: boolean;
  /** History is private-MD3 only; public/offline transports cannot enter it. */
  canBrowseHistory?: boolean;
  /** Guest remediation must preserve its post-sign-in destination. */
  isGuest?: boolean;
  /** Lifetime deliberate answers recorded for this guest browser. */
  guestAnswerCount?: number;
  /** Calendar replay: the supplied batch is the whole session. */
  replay?: boolean;
  /** Server explanation for an empty batch, when the rotation is not truly exhausted. */
  emptyReason?: string | null;
  onFetch: () => void;
  onFeedModeChange?: (next: ReviewFeedMode) => void;
  onReviewModeChange?: (next: ReviewMode) => void;
  onFocusRotationChange?: (next: string | null) => void;
}

interface SessionDebriefProps {
  itemType?: ReviewItemType;
  canBrowseHistory: boolean;
  stats: SessionStats;
  feedMode: ReviewFeedMode;
  focusRotation: string | null;
  canChooseFocus: boolean;
  isGuest: boolean;
  guestAnswerCount: number;
  emptyReason?: string | null;
  onFetch: () => void;
  onFeedModeChange?: (next: ReviewFeedMode) => void;
  onFocusRotationChange?: (next: string | null) => void;
}

function SessionDebrief({
  itemType,
  canBrowseHistory,
  stats,
  feedMode,
  focusRotation,
  canChooseFocus,
  isGuest,
  guestAnswerCount,
  emptyReason,
  onFetch,
  onFeedModeChange,
  onFocusRotationChange,
}: SessionDebriefProps) {
  const correct = Math.min(stats.total, Math.max(0, stats.correct));
  const misses = Math.max(0, stats.total - correct);
  const focusLabel = focusRotation ? rotationLabel(focusRotation) : null;
  const historyHref = (path: string) => isGuest
    ? `/auth/signin?source=session-remediation&callbackUrl=${encodeURIComponent(path)}`
    : path;
  const actionClass =
    'inline-flex min-h-11 w-full items-center justify-center rounded-xl px-4 py-2 text-sm font-medium transition-colors';
  const startScheduledBlock = () => {
    if (feedMode === 'new-only' && onFeedModeChange) {
      onFeedModeChange('mixed');
    } else {
      onFetch();
    }
  };
  const returnToSchedule = () => {
    if (feedMode === 'new-only') onFeedModeChange?.('mixed');
    onFocusRotationChange?.(null);
  };

  return (
    <section
      aria-labelledby="session-complete-title"
      className="mx-auto max-w-xl px-4 py-10"
    >
      <div className="rounded-2xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container-low)] p-5 sm:p-6">
        <div className="text-center">
          {!emptyReason && <p className="text-sm font-medium text-[var(--md-primary)]">Block finished</p>}
          <h2
            id="session-complete-title"
            className="mt-1 text-xl font-semibold text-[var(--md-on-surface)]"
          >
            {emptyReason || 'Session complete'}
          </h2>
        </div>

        <dl
          aria-label="Session result"
          className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,6rem),1fr))] gap-2 rounded-xl bg-[var(--md-surface)] py-3"
        >
          <div className="flex flex-col px-2 text-center">
            <dt className="order-2 mt-0.5 text-xs text-[var(--md-on-surface-variant)]">Reviewed</dt>
            <dd className="order-1 text-xl font-semibold text-[var(--md-on-surface)]">{stats.total}</dd>
          </div>
          <div className="flex flex-col px-2 text-center">
            <dt className="order-2 mt-0.5 text-xs text-[var(--md-on-surface-variant)]">Correct</dt>
            <dd className="order-1 text-xl font-semibold text-[var(--md-on-surface)]">{correct}</dd>
          </div>
          <div className="flex flex-col px-2 text-center">
            <dt className="order-2 mt-0.5 text-xs text-[var(--md-on-surface-variant)]">To revisit</dt>
            <dd className="order-1 text-xl font-semibold text-[var(--md-on-surface)]">{misses}</dd>
          </div>
        </dl>

        {misses > 0 && canBrowseHistory && (
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {itemType !== 'question' && (
              <Link href={historyHref('/study/history?type=card&filter=needs-review')}
                className={`${actionClass} bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:opacity-90`}>
                Cards to revisit
              </Link>
            )}
            <Link href={historyHref('/study/history?type=question&filter=incorrect')}
              className={`${actionClass} bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:opacity-90`}>
              Incorrect questions
            </Link>
          </div>
        )}
        {misses === 0 && (
          <p className="mt-5 text-center text-sm text-[var(--md-on-surface-variant)]">
            Nothing from this block needs remediation.
          </p>
        )}

        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {focusRotation ? (
            <button
              type="button"
              onClick={onFetch}
              className={`${actionClass} border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]`}
            >
              Another {focusLabel} block
            </button>
          ) : canChooseFocus ? (
            <Link
              href="/?filter=at-risk"
              className={`${actionClass} border border-[var(--md-outline-variant)] bg-[var(--md-surface)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]`}
            >
              Practice at-risk items
            </Link>
          ) : null}

          {focusRotation && onFocusRotationChange ? (
            <button
              type="button"
              onClick={returnToSchedule}
              className={`${actionClass} bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:opacity-90`}
            >
              Back to scheduled review
            </button>
          ) : (
            <button
              type="button"
              onClick={startScheduledBlock}
              className={`${actionClass} bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:opacity-90`}
            >
              Another scheduled block
            </button>
          )}
        </div>

        <GuestSignInReminder
          isGuest={isGuest}
          answerCount={guestAnswerCount}
          surface="session-end"
        />
      </div>
    </section>
  );
}

/**
 * Renders the "no items right now" UI.
 *
 * Three sub-states:
 *  - feedMode === 'new-only' && exhausted: scheduler may still have unseen items;
 *    distinguishes "truly out" (newRemaining is 0/null) from "scheduler couldn't pick".
 *  - exhausted (mixed): plain "session complete" / "no cards".
 *  - else: spinner (caller is responsible for triggering a fetch).
 */
/**
 * The way out of an empty deck.
 *
 * Reported 2026-09-12: the "session complete" state hid the ability to pick a
 * different rotation. Both terminal branches replaced the feed, and the focus
 * control lives in the feed's chrome — so the only control that could help
 * disappeared exactly when it became the only useful one. On a focused deck
 * with nothing due, Retry re-fetches the same empty deck and cannot succeed,
 * which is worse than offering nothing.
 *
 * Any deck can be legitimately empty: unembedded rotation, exhausted queue, a
 * filter that excludes everything. The escape must not be conditional on the
 * deck being non-empty.
 */
function EmptyStateEscape({
  focusRotation,
  onFocusRotationChange,
}: {
  focusRotation: string | null;
  onFocusRotationChange?: (next: string | null) => void;
}) {
  if (!focusRotation || !onFocusRotationChange) return null;
  return (
    <button
      type="button"
      onClick={() => onFocusRotationChange(null)}
      className="mt-4 block mx-auto rounded-lg px-4 py-2 text-sm font-medium bg-[var(--md-secondary-container)] text-[var(--md-on-secondary-container)] hover:opacity-90"
    >
      Back to scheduled review
    </button>
  );
}

export function SessionEmptyState({
  reviewFilter,
  topicScoped = false,
  canBrowseHistory = true,
  isExhausted,
  feedMode,
  itemType,
  media,
  newRemaining,
  showRefresh,
  stats,
  focusRotation = null,
  canChooseFocus = false,
  isGuest = false,
  guestAnswerCount = 0,
  replay = false,
  emptyReason,
  onFetch,
  onFeedModeChange,
  onReviewModeChange,
  onFocusRotationChange,
}: SessionEmptyStateProps) {
  const newRemainingTotal = newRemaining ? newRemaining.cards + newRemaining.questions : null;
  const guestReminder = (
    <div className="mx-auto max-w-md px-4">
      <GuestSignInReminder
        isGuest={isGuest}
        answerCount={guestAnswerCount}
        surface="session-end"
      />
    </div>
  );

  if (replay && isExhausted) {
    return (
      <p className="px-4 py-6 text-sm text-[var(--md-on-surface)]">
        Nothing left to review from that day
      </p>
    );
  }

  // Terminal fallback searched beyond this mode's pool. Its explanation wins
  // over mode-specific guesses such as "all caught up on new content".
  if (isExhausted && emptyReason) {
    if (stats && stats.total > 0) {
      return <SessionDebrief itemType={itemType} canBrowseHistory={canBrowseHistory}
        stats={stats} feedMode={feedMode} focusRotation={focusRotation}
        canChooseFocus={canChooseFocus} isGuest={isGuest} guestAnswerCount={guestAnswerCount}
        emptyReason={emptyReason}
        onFetch={onFetch} onFeedModeChange={onFeedModeChange}
        onFocusRotationChange={onFocusRotationChange} />;
    }
    return (
      <section className="mx-auto max-w-xl px-4 py-10 text-center">
        <h2 className="text-lg font-medium text-[var(--md-on-surface)]">{emptyReason}</h2>
        <button type="button" onClick={onFetch}
          className="mt-3 min-h-11 rounded-lg border border-[var(--md-outline-variant)] px-4 text-sm text-[var(--md-primary)]">
          Retry
        </button>
        <EmptyStateEscape focusRotation={focusRotation} onFocusRotationChange={onFocusRotationChange} />
        {guestReminder}
      </section>
    );
  }

  if (isExhausted && (reviewFilter === 'due' || reviewFilter === 'at-risk')) {
    return (
      <div className="text-center py-8">
        <p className="text-lg font-medium text-[var(--md-on-surface)] mb-2">
          {reviewFilter === 'due' ? 'No more due cards' : 'No more at-risk cards'} {topicScoped ? 'in this topic' : 'right now'}
        </p>
        {stats && stats.total > 0 && <p className="text-sm text-[var(--md-on-surface-variant)]">{stats.total} reviewed this session</p>}
        {onReviewModeChange && <button type="button" onClick={() => onReviewModeChange('new')}
          className="mt-3 min-h-11 rounded-lg border border-[var(--md-outline-variant)] px-4 text-sm text-[var(--md-primary)]">
          Learn new{topicScoped ? ' in this topic' : ''}
        </button>}
        {guestReminder}
      </div>
    );
  }

  // MCQ-only owns its own exhausted state: every branch below is written in
  // cards, and a learner who asked for questions should not be told they have
  // "reviewed all available cards". A thin rotation runs out of MCQs long
  // before it runs out of content, so the way back to Mixed is the point.
  if (isExhausted && (itemType === 'question' || media)) {
    const noun = itemType === 'question'
      ? 'MCQs'
      : media === 'image' ? 'image items' : media === 'video' ? 'video items' : 'media items';
    const emptyMessage = media === 'video'
      ? 'No video items available to you in this rotation'
      : `No more ${noun} ${media ? 'in this rotation' : 'right now'}`;
    return (
      <div className="text-center py-12">
        <p className="text-lg font-medium text-[var(--md-on-surface)] mb-2">
          {emptyMessage}
        </p>
        {stats && stats.total > 0 && (
          <p className="text-[var(--md-on-surface-variant)] mb-6">
            {stats.correct}/{stats.total} correct this session
          </p>
        )}
        {itemType === 'question' && canBrowseHistory && stats && stats.correct < stats.total && (
          <Link
            href={isGuest
              ? `/auth/signin?source=session-remediation&callbackUrl=${encodeURIComponent('/study/history?type=question&filter=incorrect')}`
              : '/study/history?type=question&filter=incorrect'}
            className="mb-4 inline-flex min-h-11 items-center rounded-xl bg-[var(--md-primary)] px-4 text-sm font-medium text-[var(--md-on-primary)]"
          >
            Incorrect questions
          </Link>
        )}
        <p className="text-sm text-[var(--md-on-surface-variant)]">
          {!media && <>You&apos;ve answered every question this rotation can serve you today. </>}
          Switch to{' '}
          <button
            onClick={() => onReviewModeChange?.('mixed')}
            className="underline hover:text-[var(--md-primary)]"
          >
            Mixed
          </button>{' '}
          to keep going.
        </p>
        {guestReminder}
      </div>
    );
  }

  if (isExhausted && stats && stats.total > 0) {
    return (
      <SessionDebrief
        itemType={itemType}
        canBrowseHistory={canBrowseHistory}
        stats={stats}
        emptyReason={emptyReason}
        feedMode={feedMode}
        focusRotation={focusRotation}
        canChooseFocus={canChooseFocus}
        isGuest={isGuest}
        guestAnswerCount={guestAnswerCount}
        onFetch={onFetch}
        onFeedModeChange={onFeedModeChange}
        onFocusRotationChange={onFocusRotationChange}
      />
    );
  }

  if (isExhausted && feedMode === 'new-only') {
    const trulyExhausted = newRemainingTotal === 0 || newRemainingTotal === null;
    return (
      <div className="text-center py-12">
        <p className="text-lg font-medium text-[var(--md-on-surface)] mb-2">
          {trulyExhausted ? 'All caught up on new content' : 'Nothing more right now'}
        </p>
        {stats && stats.total > 0 && (
          <p className="text-[var(--md-on-surface-variant)] mb-6">
            {stats.correct}/{stats.total} correct this session
          </p>
        )}
        <p className="text-sm text-[var(--md-on-surface-variant)] mb-6">
          {trulyExhausted ? (
            <>
              You&apos;ve reviewed every new card in this rotation. Switch to{' '}
              <button
                onClick={() => onFeedModeChange?.('mixed')}
                className="underline hover:text-[var(--md-primary)]"
              >
                Mixed
              </button>{' '}
              to keep going.
            </>
          ) : (
            <>
              The scheduler couldn&apos;t pick more new items this round
              {newRemainingTotal != null ? ` (${newRemainingTotal} unseen still in the pool)` : ''}.
              Try refreshing, or switch to{' '}
              <button
                onClick={() => onFeedModeChange?.('mixed')}
                className="underline hover:text-[var(--md-primary)]"
              >
                Mixed
              </button>
              .
            </>
          )}
        </p>
        {showRefresh && !trulyExhausted && (
          <button onClick={onFetch} className="text-[var(--md-primary)] text-sm hover:underline">
            Refresh
          </button>
        )}
        {guestReminder}
      </div>
    );
  }

  if (isExhausted) {
    if (showRefresh) {
      return (
        <div className="text-center py-12">
          <p className="text-lg font-medium text-[var(--md-on-surface)] mb-2">
            No cards available right now
          </p>
          <p className="text-sm text-[var(--md-on-surface-variant)] mb-6">
            Content may still be loading for your rotation. Check back soon.
          </p>
          <button onClick={onFetch} className="text-[var(--md-primary)] text-sm hover:underline">
            Retry
          </button>
          <EmptyStateEscape
            focusRotation={focusRotation}
            onFocusRotationChange={onFocusRotationChange}
          />
          {guestReminder}
        </div>
      );
    }
    return (
      <div className="text-center py-12">
        <p className="text-lg font-medium text-[var(--md-on-surface)] mb-2">
          {emptyReason || 'Session complete'}
        </p>
        {stats && stats.total > 0 && (
          <p className="text-[var(--md-on-surface-variant)] mb-6">
            {stats.correct}/{stats.total} correct
          </p>
        )}
        <p className="text-sm text-[var(--md-on-surface-variant)]">
          You&apos;ve reviewed all available cards. Come back later for more.
        </p>
        <EmptyStateEscape
          focusRotation={focusRotation}
          onFocusRotationChange={onFocusRotationChange}
        />
        {guestReminder}
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center min-h-[200px]">
      <div className="w-8 h-8 border-3 border-[var(--md-primary)] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
