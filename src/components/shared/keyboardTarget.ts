export function isEditableShortcutTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target.isContentEditable) return true;
  const editable = target.closest('[contenteditable]');
  if (!editable) return false;
  const value = editable.getAttribute('contenteditable');
  return value === '' || value === 'true' || value === 'plaintext-only';
}

/**
 * Enter and Space already activate native/ARIA controls. Global review
 * shortcuts must defer to that behavior or keyboard users can focus an option,
 * press Enter, and accidentally trigger the page-level "skip" action instead.
 */
export function isInteractiveActivationTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest([
    'button',
    'a[href]',
    'summary',
    'select',
    '[role="button"]',
    '[role="link"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="switch"]',
    '[role="option"]',
    '[role="menuitem"]',
  ].join(', ')));
}

const REVIEW_OVERLAY_SELECTOR = [
  '[data-review-overlay="open"]',
  '[aria-modal="true"]',
  'dialog[open]',
].join(', ');

const RESPONSIVE_DISPLAY_CLASS = /(^|:)(block|inline|inline-block|flex|inline-flex|grid|inline-grid|table|inline-table|table-row|table-cell|contents|flow-root)$/;

function hasUnconditionalHiddenClass(node: Element): boolean {
  if (!node.classList.contains('hidden')) return false;
  for (const cls of node.classList) {
    if (cls !== 'hidden' && RESPONSIVE_DISPLAY_CLASS.test(cls)) return false;
  }
  return true;
}

/**
 * True only when `el` is actually rendered and visible to the learner.
 * Rejects disconnected nodes, `[hidden]` / `[inert]` / `[aria-hidden="true"]`
 * subtrees, closed `<dialog>` / `<details>` ancestors, `display: none` /
 * `visibility: hidden|collapse`, and elements without a layout box in real
 * browsers (or bare Tailwind `.hidden` in headless DOMs without CSS layout).
 */
export function isRenderedReviewElement(el: Element): boolean {
  if (!el.isConnected) return false;

  const hasLayoutEngine = typeof document !== 'undefined'
    && document.documentElement.getClientRects().length > 0;

  let node: Element | null = el;
  while (node && node !== document.documentElement) {
    if (
      node.hasAttribute('hidden')
      || node.hasAttribute('inert')
      || node.getAttribute('aria-hidden') === 'true'
    ) {
      return false;
    }
    if (node.tagName === 'DIALOG' && !(node as HTMLDialogElement).open) {
      return false;
    }
    if (node.tagName === 'DETAILS' && !(node as HTMLDetailsElement).open) {
      const summary = el.closest('summary');
      if (!summary || summary.parentElement !== node) return false;
    }
    if (!hasLayoutEngine && hasUnconditionalHiddenClass(node)) {
      return false;
    }
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
      const style = window.getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
        return false;
      }
    }
    node = node.parentElement;
  }

  const maybeCheckVisibility = (el as Element & {
    checkVisibility?: (options?: { checkVisibilityCSS?: boolean }) => boolean;
  }).checkVisibility;
  if (typeof maybeCheckVisibility === 'function') {
    if (!maybeCheckVisibility.call(el, { checkVisibilityCSS: true })) return false;
  } else if (hasLayoutEngine) {
    if (el.getClientRects().length === 0) return false;
  }

  return true;
}

/** True when `target` is inside a visible AI chat drawer (`[data-ai-chat]`). */
export function isInsideAiChat(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const chat = target.closest('[data-ai-chat]');
  return Boolean(chat && isRenderedReviewElement(chat));
}

/**
 * True while any visible review overlay owns the keyboard (more-options menu,
 * difficulty dialog, progress sheet, explicit TLA decode definition, connection
 * popover, keycap cheatsheet, picker menu, flag/browser/zoom modals, or the AI
 * chat drawer while focus is inside it). Passive hover tooltips and hidden or
 * unrendered elements never block review keys.
 */
export function hasOpenReviewOverlay(target: EventTarget | null = null): boolean {
  if (typeof document === 'undefined') return false;
  if (isInsideAiChat(target) || isInsideAiChat(document.activeElement)) return true;
  const overlays = document.querySelectorAll(REVIEW_OVERLAY_SELECTOR);
  for (const overlay of overlays) {
    if (!isRenderedReviewElement(overlay)) continue;
    return true;
  }
  return false;
}

/** Home-row twins of the number keys, so review works right-hand only
 *  (owner, 30 Oct 2026). Apostrophe is the fifth MCQ option. */
const HOME_ROW_NUMBERS: Record<string, number> = { j: 1, k: 2, l: 3, ';': 4, "'": 5 };

/** The number a review shortcut key stands for: 1-9 or its home-row twin, else NaN. */
export function shortcutNumber(key: string): number {
  if (/^[1-9]$/.test(key)) return Number(key);
  return HOME_ROW_NUMBERS[key.toLowerCase()] ?? Number.NaN;
}
