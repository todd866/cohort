'use client';
import type { ReactNode, Ref } from 'react';
import { PadGlyph } from './PadGlyph';
import { useIsPhoneViewport } from './useIsPhoneViewport';

/** Shared fixed footer shell used by ReviewActionBar and ConfidenceButtons. */
export const REVIEW_FOOTER_CLASSES =
  'fixed left-0 right-0 md:left-20 z-50 p-4 border-t border-[var(--md-outline-soft)] bg-[var(--md-surface)] shadow-[0_-10px_28px_rgba(21,35,46,0.08)] safe-area-pb';

/** Phone-only (< md) fixed footer shell; stays static inline on desktop/wide screens. */
export const REVIEW_MOBILE_FOOTER_CLASSES =
  'review-mobile-footer max-md:fixed max-md:left-0 max-md:right-0 max-md:z-50 max-md:p-4 max-md:border-t max-md:border-[var(--md-outline-soft)] max-md:bg-[var(--md-surface)] max-md:shadow-[0_-10px_28px_rgba(21,35,46,0.08)] safe-area-pb';

/** The same fixed action position before and after answering on every host. */
export function ReviewActionBar({children, onClick, disabled = false, ariaLabel, padMark}: {children: ReactNode; onClick: () => void; disabled?: boolean; ariaLabel?: string; padMark?: 'bottom'}) {
  return <div data-review-footer className="fixed left-0 right-0 md:left-20 z-50 p-4 border-t border-[var(--md-outline-soft)] bg-[var(--md-surface)] shadow-[0_-10px_28px_rgba(21,35,46,0.08)] safe-area-pb" style={{bottom: 'var(--md-review-footer-bottom, 0px)'}}>
    <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel} className="review-choice max-w-2xl mx-auto w-full flex min-h-[52px] items-center justify-center gap-2 py-3 rounded-lg border border-[var(--md-outline-soft)] bg-[var(--md-surface-container-high)] hover:bg-[var(--md-surface-container-highest)] text-[var(--md-on-surface)] font-medium transition-colors disabled:cursor-wait disabled:opacity-60">{children}{padMark ? <PadGlyph mark={padMark} /> : null}</button>
  </div>;
}

/**
 * Pins primary reveal/submit/next controls to the bottom above the tab bar on
 * phones (< md), while preserving desktop inline placement. No animation on
 * state swaps; keeps the same bar footprint as ConfidenceButtons mode="footer".
 */
export function MobileReviewFooter({
  children,
  className = '',
  wrapperRef,
}: {
  children: ReactNode;
  className?: string;
  wrapperRef?: Ref<HTMLDivElement>;
}) {
  const isPhone = useIsPhoneViewport();
  return (
    <div
      ref={wrapperRef}
      data-review-footer={isPhone ? '' : undefined}
      className={`${REVIEW_MOBILE_FOOTER_CLASSES}${className ? ` ${className}` : ''}`}
      style={{ bottom: 'var(--md-review-footer-bottom, 0px)' }}
    >
      {children}
    </div>
  );
}
