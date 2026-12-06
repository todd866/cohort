'use client';

import { useEffect, useRef } from 'react';
import {
  isEditableShortcutTarget,
  isInsideAiChat,
  isRenderedReviewElement,
} from '@/components/shared/keyboardTarget';

export const DEFAULT_DISMISS_PRIORITY = 0;
export const TOOLTIP_DISMISS_PRIORITY = 100;

export interface DismissLayerOptions {
  /**
   * Visual stacking tier. Higher tiers dismiss before lower tiers even when
   * opened earlier; within the same tier, layers dismiss LIFO (most recently
   * opened first). Tooltips float above dialogs (`z-index: 100`), so they use
   * `TOOLTIP_DISMISS_PRIORITY`.
   */
  priority?: number;
  /** Optional predicate checked before dismissing this layer. */
  canDismiss?: (event: KeyboardEvent) => boolean;
}

interface DismissEntry {
  id: number;
  priority: number;
  dismiss: (event: KeyboardEvent) => void;
  canDismiss?: (event: KeyboardEvent) => boolean;
}

let nextId = 1;
const stack: DismissEntry[] = [];
let attached = false;

function hasTopLayerModalDialog(): boolean {
  if (typeof document === 'undefined') return false;
  const dialogs = document.querySelectorAll('dialog[open]');
  for (const dialog of dialogs) {
    // Native showModal() dialogs live in the browser top layer above all
    // z-indexed overlays and handle their own Escape / cancel events.
    if (isRenderedReviewElement(dialog)) return true;
  }
  return false;
}

/**
 * Non-text `<input>` controls (sliders, checkboxes, radios, buttons) have no
 * native text-edit or popup Escape action, so the dismiss stack still owns
 * Escape in priority/LIFO order when one is focused (e.g. Difficulty's range
 * slider beneath a higher-priority hovered tooltip).
 */
const NON_ESCAPE_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'image',
  'radio',
  'range',
  'reset',
  'submit',
]);

function isOpenSelect(select: HTMLSelectElement): boolean {
  if (select.disabled || select.multiple || select.size > 1) return false;
  if (select.getAttribute('aria-expanded') === 'true') return true;
  try {
    return select.matches(':open');
  } catch {
    return false;
  }
}

function ownsFieldEscape(target: EventTarget | null): boolean {
  if (target instanceof Element) {
    const select = target.closest('select');
    if (select instanceof HTMLSelectElement) {
      // Only an open native dropdown picker owns Escape (closing just the
      // picker). A collapsed <select> or listbox has no native Escape action,
      // so the dismiss stack still closes the topmost overlay.
      return isOpenSelect(select);
    }
  }
  if (!isEditableShortcutTarget(target)) return false;
  if (target instanceof HTMLInputElement && NON_ESCAPE_INPUT_TYPES.has(target.type.toLowerCase())) {
    return false;
  }
  return true;
}

function handleEscapeCapture(event: KeyboardEvent) {
  if (event.key !== 'Escape') return;
  if (event.defaultPrevented || event.isComposing) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (stack.length === 0) return;
  if (hasTopLayerModalDialog()) return;

  const activeElement = typeof document !== 'undefined' ? document.activeElement : null;
  // Focused text-editable fields (textarea, text/search inputs, contenteditable),
  // open native <select> pickers, and the AI chat drawer own their own Escape
  // handling. Never steal Escape in the capture phase before it reaches them.
  if (
    ownsFieldEscape(event.target)
    || ownsFieldEscape(activeElement)
    || isInsideAiChat(event.target)
    || isInsideAiChat(activeElement)
  ) {
    return;
  }

  // Pick the highest-priority eligible layer, breaking ties LIFO (most recent).
  let winner: DismissEntry | null = null;
  for (let i = stack.length - 1; i >= 0; i--) {
    const entry = stack[i];
    if (entry.canDismiss && !entry.canDismiss(event)) continue;
    if (!winner || entry.priority > winner.priority) {
      winner = entry;
    }
  }
  if (!winner) return;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation();
  winner.dismiss(event);
}

function syncListener() {
  if (typeof window === 'undefined') return;
  if (stack.length > 0 && !attached) {
    window.addEventListener('keydown', handleEscapeCapture, true);
    attached = true;
  } else if (stack.length === 0 && attached) {
    window.removeEventListener('keydown', handleEscapeCapture, true);
    attached = false;
  }
}

/**
 * Registers an Escape-dismissible overlay on the shared review dismiss stack.
 * Returns a cleanup function that unregisters the layer.
 */
export function pushDismissLayer(
  dismiss: (event: KeyboardEvent) => void,
  options: DismissLayerOptions = {},
): () => void {
  const entry: DismissEntry = {
    id: nextId++,
    priority: options.priority ?? DEFAULT_DISMISS_PRIORITY,
    dismiss,
    canDismiss: options.canDismiss,
  };
  stack.push(entry);
  syncListener();
  return () => {
    const idx = stack.findIndex((item) => item.id === entry.id);
    if (idx !== -1) stack.splice(idx, 1);
    syncListener();
  };
}

/**
 * Registers a component's Escape dismissal while `active` is true, preserving
 * LIFO order across parent re-renders.
 */
export function useDismissLayer(
  active: boolean,
  onDismiss: (event: KeyboardEvent) => void,
  options: DismissLayerOptions = {},
): void {
  const dismissRef = useRef(onDismiss);
  const canDismissRef = useRef(options.canDismiss);
  const priority = options.priority ?? DEFAULT_DISMISS_PRIORITY;

  useEffect(() => {
    dismissRef.current = onDismiss;
    canDismissRef.current = options.canDismiss;
  });

  useEffect(() => {
    if (!active) return;
    return pushDismissLayer(
      (event) => dismissRef.current(event),
      {
        priority,
        canDismiss: (event) => (canDismissRef.current ? canDismissRef.current(event) : true),
      },
    );
  }, [active, priority]);
}
