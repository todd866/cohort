'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { FlagImageInput, flagImageEvents, type FlagImageController } from '@/components/content/FlagImageInput';
import { REVIEW_FEEDBACK_DIALOG_MARKER } from '@/lib/review/review-actions';
import { useDismissLayer } from '@/components/shared/reviewDismissStack';

// Simplified flag system: F → type note (optional) → Enter to submit
// No categories — 45% of flags were "Other" anyway.

interface FlagOverlayProps {
  isOpen: boolean;
  error?: string | null;
  image?: FlagImageController;
  submitting?: boolean;
  flagMessage: string;
  onSubmit: () => void;
  onClose: () => void;
  onFlagMessageChange: (message: string) => void;
  returnFocusRef?: RefObject<HTMLElement | null>;
}

export function FlagOverlay({
  isOpen,
  image,
  error,
  submitting = false,
  flagMessage,
  onSubmit,
  onClose,
  onFlagMessageChange,
  returnFocusRef,
}: FlagOverlayProps) {
  const wasOpenRef = useRef(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useDismissLayer(isOpen, onClose);

  useEffect(() => {
    if (isOpen) {
      wasOpenRef.current = true;
      previousFocusRef.current = returnFocusRef?.current ?? (document.activeElement as HTMLElement | null);
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const target = returnFocusRef?.current ?? previousFocusRef.current;
      if (target?.isConnected) target.focus();
    }
  }, [isOpen, returnFocusRef]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
      <div
        role="dialog"
        aria-label="Flag content"
        aria-modal="true"
        data-review-overlay="open"
        {...{ [REVIEW_FEEDBACK_DIALOG_MARKER]: '' }}
        {...(image ? flagImageEvents(image) : {})}
        onKeyDown={(e) => {
          if (e.key !== 'Escape' || e.altKey || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }}
        className="bg-[var(--md-surface)] rounded-xl p-4 mx-4 max-w-sm w-full max-h-[90dvh] overflow-y-auto"
      >
        <textarea
          aria-label="What’s wrong?"
          disabled={submitting || Boolean(error)}
          autoFocus
          value={flagMessage}
          onChange={(e) => onFlagMessageChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              if (!submitting) onSubmit();
            }
          }}
          placeholder="What's wrong? (optional)"
          className="w-full p-3 rounded-lg bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] resize-none border-2 border-transparent focus:border-[var(--md-primary)] outline-none"
          rows={2}
        />
        {error && <p role="alert" className="text-sm text-[var(--md-error)]">{error}</p>}
        {image && <FlagImageInput image={image} disabled={submitting} />}
        <div className="flex gap-2 mt-3">
          <button
            onClick={onClose}
            className="flex-1 py-2 rounded-lg bg-[var(--md-surface-container-high)] hover:bg-[var(--md-surface-container-highest)] transition-colors text-sm"
          >
            Cancel
          </button>
          <button
            disabled={submitting}
            onClick={onSubmit}
            className="flex-1 py-2 rounded-lg bg-[var(--md-primary)] text-[var(--md-on-primary)] hover:opacity-90 transition-colors text-sm font-medium"
          >
            {submitting ? 'Sending…' : error ? 'Retry' : 'Flag'}
          </button>
        </div>
        <div className="text-xs text-[var(--md-on-surface-variant)] text-center mt-2 opacity-60">
          enter to submit · esc to cancel
        </div>
      </div>
    </div>
  );
}
