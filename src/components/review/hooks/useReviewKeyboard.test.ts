/**
 * @vitest-environment jsdom
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useReviewKeyboard } from './useReviewKeyboard';
import { pushDismissLayer } from '@/components/shared/reviewDismissStack';
import type { ReviewItem } from './types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeCard(overrides: Partial<ReviewItem> = {}): ReviewItem {
  return { type: 'card', id: 'c1', rotation: 'critical-care', front: 'Q', back: 'A', ...overrides };
}

function makeQuestion(optionCount = 4, overrides: Partial<ReviewItem> = {}): ReviewItem {
  const labels = ['A', 'B', 'C', 'D', 'E'];
  return {
    type: 'question',
    id: 'q1',
    rotation: 'critical-care',
    stem: 'Which drug?',
    options: labels.slice(0, optionCount).map((l, i) => ({
      label: l,
      text: `Option ${l}`,
      isCorrect: i === 0,
    })),
    ...overrides,
  };
}

function defaultHandlers() {
  return {
    handleReveal: vi.fn(),
    handleCardGrade: vi.fn(),
    handleCardContinue: vi.fn(),
    handleSelectOption: vi.fn(),
    handleMcqSkip: vi.fn(),
    handleNext: vi.fn(),
    handleMcqGrade: vi.fn(),
    handleVideoRate: vi.fn(),
    handleVideoContinue: vi.fn(),
    handleGoBack: vi.fn(),
    handleOpenBrowser: vi.fn(),
    setFlagMode: vi.fn(),
    handleContentRating: vi.fn(),
    handleRevealAll: vi.fn(),
  };
}

function keyEvent(type: 'keydown' | 'keyup', key: string, target?: EventTarget | null, repeat = false, shiftKey = false) {
  const event = new KeyboardEvent(type, { key, bubbles: true, repeat, shiftKey });
  if (target) {
    Object.defineProperty(event, 'target', { value: target });
  }
  window.dispatchEvent(event);
}

/** A whole key press: down, then up. Number shortcuts act on release. */
function pressKey(key: string, target?: EventTarget | null, shiftKey = false) {
  keyEvent('keydown', key, target, false, shiftKey);
  keyEvent('keyup', key, target, false, shiftKey);
}

function renderKeyboard(overrides: Record<string, unknown> = {}) {
  const handlers = defaultHandlers();
  const opts = {
    currentItem: makeCard(),
    cardFullyRevealed: false,
    mcqResult: null,
    flagMode: false,
    ...handlers,
    ...overrides,
  };
  const result = renderHook(() => useReviewKeyboard(opts));
  return { ...handlers, result };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

/** Confidence 3 = "Good" in CONFIDENCE_TO_QUALITY. */
const GOOD_CONFIDENCE = 3;

describe('useReviewKeyboard', () => {
  // Owner, 1 Nov 2026: pressing a number shows its button pressed; holding it
  // keeps it pressed; the choice registers on release. J lights the same button
  // as 1, so the home-row twins teach themselves without a label.
  describe('press shows, release acts', () => {
    beforeEach(() => { delete document.documentElement.dataset.shortcutPressed; });

    it('marks the pressed number while held and grades only on release', () => {
      const h = renderKeyboard({ cardFullyRevealed: true });
      keyEvent('keydown', 'l');
      expect(document.documentElement.dataset.shortcutPressed).toBe('3');
      keyEvent('keydown', 'l', null, true);
      expect(h.handleCardGrade).not.toHaveBeenCalled();
      keyEvent('keyup', 'l');
      expect(h.handleCardGrade).toHaveBeenCalledTimes(1);
      expect(h.handleCardGrade).toHaveBeenCalledWith(3);
      expect(document.documentElement.dataset.shortcutPressed).toBeUndefined();
    });

    it('ignores the release of a different key, and cancels on blur', () => {
      const h = renderKeyboard({ cardFullyRevealed: true });
      keyEvent('keydown', '2');
      keyEvent('keyup', '3');
      expect(h.handleCardGrade).not.toHaveBeenCalled();
      window.dispatchEvent(new Event('blur'));
      expect(document.documentElement.dataset.shortcutPressed).toBeUndefined();
      keyEvent('keyup', '2');
      expect(h.handleCardGrade).not.toHaveBeenCalled();
    });

    it('selects an MCQ option on release of its home-row key', () => {
      const h = renderKeyboard({ currentItem: makeQuestion(5) });
      keyEvent('keydown', "'");
      expect(document.documentElement.dataset.shortcutPressed).toBe('5');
      expect(h.handleSelectOption).not.toHaveBeenCalled();
      keyEvent('keyup', "'");
      expect(h.handleSelectOption).toHaveBeenCalledWith('E');
    });
  });

  // Owner, 30 Oct 2026: "add jkl; as a 1234 adjunct ... right-hand-only reviewing".
  describe('home-row number keys', () => {
    it('grades a revealed card with j k l ; as 1 2 3 4', () => {
      const h = renderKeyboard({ cardFullyRevealed: true });
      for (const key of ['j', 'k', 'l', ';']) pressKey(key);
      expect(h.handleCardGrade.mock.calls.map(c => c[0])).toEqual([1, 2, 3, 4]);
    });

    it('picks MCQ options with j k l ; and apostrophe as 1 to 5', () => {
      const h = renderKeyboard({ currentItem: makeQuestion(5) });
      pressKey("'");
      expect(h.handleSelectOption).toHaveBeenCalledWith('E');
      const h2 = renderKeyboard({ currentItem: makeQuestion(5) });
      pressKey('k');
      expect(h2.handleSelectOption).toHaveBeenCalledWith('B');
    });

    it('rates confidence after an MCQ and rates a video with home-row keys', () => {
      const mcq = renderKeyboard({ currentItem: makeQuestion(4), mcqResult: { isCorrect: true, correctOption: 'A' } });
      pressKey(';');
      expect(mcq.handleMcqGrade).toHaveBeenCalledWith(4);
      const video = renderKeyboard({ currentItem: { type: 'video', id: 'v1', rotation: 'pwh' } });
      pressKey('j');
      expect(video.handleVideoRate).toHaveBeenCalledWith(1);
    });

    it('works with caps lock on, and does not grade a card that is not revealed', () => {
      const h = renderKeyboard({ cardFullyRevealed: true });
      pressKey('L');
      expect(h.handleCardGrade).toHaveBeenCalledWith(3);
      const hidden = renderKeyboard({ cardFullyRevealed: false });
      pressKey('j');
      expect(hidden.handleCardGrade).not.toHaveBeenCalled();
    });

    it('leaves apostrophe out of grading, which has only four grades', () => {
      const h = renderKeyboard({ cardFullyRevealed: true });
      pressKey("'");
      expect(h.handleCardGrade).not.toHaveBeenCalled();
    });
  });

  describe('held keys', () => {
    // 2026-09-26: a held key auto-repeated through hundreds of items at a fraction of a
    // second each — cards graded Again, MCQs answered A — and every one was recorded as
    // learning evidence. An auto-repeat is not a decision.
    function holdKey(key: string) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, repeat: true }));
    }

    it('ignores an auto-repeated grade key on a revealed card', () => {
      const { handleCardGrade } = renderKeyboard({ cardFullyRevealed: true });
      holdKey('1');
      expect(handleCardGrade).not.toHaveBeenCalled();
    });

    it('ignores an auto-repeated option key on an MCQ', () => {
      const { handleSelectOption } = renderKeyboard({ currentItem: makeQuestion() });
      holdKey('1');
      expect(handleSelectOption).not.toHaveBeenCalled();
    });

    it('still acts on the first, deliberate press', () => {
      const { handleCardGrade } = renderKeyboard({ cardFullyRevealed: true });
      pressKey('1');
      expect(handleCardGrade).toHaveBeenCalledWith(1);
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---- Input focus detection ----

  describe('input focus detection', () => {
    it('ignores keyboard events when an input element is focused', () => {
      const handleGoBack = vi.fn();
      const handleGoForward = vi.fn();
      const handleRewindEscape = vi.fn();
      const { handleReveal } = renderKeyboard({
        cardFullyRevealed: false,
        canGoBack: true,
        canGoForward: true,
        handleGoBack,
        handleGoForward,
        handleRewindEscape,
      });

      const input = document.createElement('input');
      document.body.appendChild(input);
      pressKey(' ', input);
      pressKey('z', input);
      pressKey('Z', input, true);
      pressKey('ArrowLeft', input);
      pressKey('ArrowRight', input);
      pressKey('Escape', input);

      expect(handleReveal).not.toHaveBeenCalled();
      expect(handleGoBack).not.toHaveBeenCalled();
      expect(handleGoForward).not.toHaveBeenCalled();
      expect(handleRewindEscape).not.toHaveBeenCalled();
      document.body.removeChild(input);
    });

    it('ignores keyboard events when a textarea element is focused', () => {
      const { handleReveal } = renderKeyboard({ cardFullyRevealed: false });

      const textarea = document.createElement('textarea');
      document.body.appendChild(textarea);
      pressKey(' ', textarea);

      expect(handleReveal).not.toHaveBeenCalled();
      document.body.removeChild(textarea);
    });

    it('ignores keyboard events from a contenteditable element', () => {
      const { handleReveal } = renderKeyboard({ cardFullyRevealed: false });

      const editor = document.createElement('div');
      editor.setAttribute('contenteditable', 'true');
      document.body.appendChild(editor);
      pressKey(' ', editor);

      expect(handleReveal).not.toHaveBeenCalled();
      document.body.removeChild(editor);
    });

    it('ignores keyboard events from inside a contenteditable element', () => {
      const { handleReveal } = renderKeyboard({ cardFullyRevealed: false });

      const editor = document.createElement('div');
      editor.setAttribute('contenteditable', 'plaintext-only');
      const child = document.createElement('span');
      editor.appendChild(child);
      document.body.appendChild(editor);
      pressKey(' ', child);

      expect(handleReveal).not.toHaveBeenCalled();
      document.body.removeChild(editor);
    });
  });

  it('opens shortcut help with ? but ignores it in editable fields and modals', () => {
    const handleOpenShortcuts = vi.fn();
    renderKeyboard({ handleOpenShortcuts });
    pressKey('?');
    expect(handleOpenShortcuts).toHaveBeenCalledOnce();

    const input = document.createElement('input');
    document.body.appendChild(input);
    pressKey('?', input);
    expect(handleOpenShortcuts).toHaveBeenCalledOnce();
    const modal = document.createElement('div');
    modal.setAttribute('aria-modal', 'true');
    document.body.appendChild(modal);
    pressKey('?');
    expect(handleOpenShortcuts).toHaveBeenCalledOnce();
    modal.remove();
    input.remove();
  });

  // ---- No current item ----

  describe('when no current item', () => {
    it('keeps history available after the last item, without grading', () => {
      const { handleReveal, handleCardGrade, handleGoBack } = renderKeyboard({
        currentItem: undefined,
      });

      pressKey(' ');
      pressKey('1');
      pressKey('z');

      expect(handleReveal).not.toHaveBeenCalled();
      expect(handleCardGrade).not.toHaveBeenCalled();
      expect(handleGoBack).toHaveBeenCalledOnce();
    });
  });

  // ---- Card type ----

  describe('card type', () => {
    it('space reveals card when not fully revealed', () => {
      const { handleReveal } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: false,
      });

      pressKey(' ');
      expect(handleReveal).toHaveBeenCalledOnce();
    });

    it('Enter reveals card when not fully revealed', () => {
      const { handleReveal } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: false,
      });

      pressKey('Enter');
      expect(handleReveal).toHaveBeenCalledOnce();
    });

    // Space used to advance without grading, and that was where most of the
    // scheduler's missing signal went: across every active learner, ~76% of
    // delivered cards were advanced with no grade at all, so the memory model
    // learned nothing from three cards in four. Space is a GRADE in Anki, which
    // is the muscle memory people arrive with. Skip moves to its own key.
    it('space grades Good when the card is fully revealed', () => {
      const { handleCardContinue, handleCardGrade, handleReveal } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
      });

      pressKey(' ');
      expect(handleCardGrade).toHaveBeenCalledWith(GOOD_CONFIDENCE);
      expect(handleCardContinue).not.toHaveBeenCalled();
      expect(handleReveal).not.toHaveBeenCalled();
    });

    it('Enter grades Good too, so both advance keys agree', () => {
      const { handleCardContinue, handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
      });

      pressKey('Enter');
      expect(handleCardGrade).toHaveBeenCalledWith(GOOD_CONFIDENCE);
      expect(handleCardContinue).not.toHaveBeenCalled();
    });

    it('falls back to advancing when the card cannot be graded right now', () => {
      // useGrading.grade() early-returns while a grade is saving/saved/queued
      // and never calls onGraded, which is what advances. Routing Space through
      // it without this fallback leaves the primary key dead on the main study
      // loop — worse than the silent-advance it replaced.
      const { handleCardContinue, handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
        cardGradeBlocked: true,
      });

      pressKey(' ');
      expect(handleCardContinue).toHaveBeenCalledOnce();
      expect(handleCardGrade).not.toHaveBeenCalled();
    });

    it('still advances on a number key when a grade is already in flight', () => {
      // saved/queued mean this card's grade is already recorded, so moving on
      // is the correct response rather than a dropped keystroke.
      const { handleCardContinue, handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
        cardGradeBlocked: true,
      });

      pressKey('3');
      expect(handleCardContinue).toHaveBeenCalledOnce();
      expect(handleCardGrade).not.toHaveBeenCalled();
    });

    it('s skips without grading — the path that must not pollute study data', () => {
      const { handleCardContinue, handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
      });

      pressKey('s');
      expect(handleCardContinue).toHaveBeenCalledOnce();
      expect(handleCardGrade).not.toHaveBeenCalled();
    });

    it('does not skip on s before the card is revealed — s is not a reveal key', () => {
      const { handleCardContinue, handleReveal } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: false,
      });

      pressKey('s');
      expect(handleCardContinue).not.toHaveBeenCalled();
      expect(handleReveal).not.toHaveBeenCalled();
    });

    it.each([1, 2, 3, 4])('number key %d grades card when revealed', (num) => {
      const { handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
      });

      pressKey(String(num));
      expect(handleCardGrade).toHaveBeenCalledWith(num);
    });

    it('number keys 1-4 do nothing when card is not revealed', () => {
      const { handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: false,
      });

      pressKey('1');
      pressKey('4');
      expect(handleCardGrade).not.toHaveBeenCalled();
    });

    it('number key 5 does nothing for cards (only 1-4 valid)', () => {
      const { handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
      });

      pressKey('5');
      expect(handleCardGrade).not.toHaveBeenCalled();
    });
  });

  // ---- Question type (MCQ) ----

  describe('question type', () => {
    describe('before answering (no mcqResult)', () => {
      it('number keys 1-4 select options A-D', () => {
        const { handleSelectOption } = renderKeyboard({
          currentItem: makeQuestion(4),
          mcqResult: null,
        });

        pressKey('1');
        expect(handleSelectOption).toHaveBeenCalledWith('A');

        pressKey('3');
        expect(handleSelectOption).toHaveBeenCalledWith('C');
      });

      it('number key 5 selects option E when 5 options exist', () => {
        const { handleSelectOption } = renderKeyboard({
          currentItem: makeQuestion(5),
          mcqResult: null,
        });

        pressKey('5');
        expect(handleSelectOption).toHaveBeenCalledWith('E');
      });

      it('number key 5 does nothing when only 4 options exist', () => {
        const { handleSelectOption } = renderKeyboard({
          currentItem: makeQuestion(4),
          mcqResult: null,
        });
        pressKey('5');
        expect(handleSelectOption).not.toHaveBeenCalledWith('E');
      });
    });

    describe('awaiting opaque confidence', () => {
      it('number keys 1-4 grade instead of re-selecting options', () => {
        const { handleMcqGrade, handleSelectOption } = renderKeyboard({
          currentItem: makeQuestion(4),
          mcqResult: null,
          awaitingConfidence: true,
        });

        pressKey('2');
        expect(handleMcqGrade).toHaveBeenCalledWith(2);
        expect(handleSelectOption).not.toHaveBeenCalled();
      });
    });

      it('space skips the MCQ', () => {
        const { handleMcqSkip } = renderKeyboard({
          currentItem: makeQuestion(),
          mcqResult: null,
        });

        pressKey(' ');
        expect(handleMcqSkip).toHaveBeenCalledOnce();
      });

      it('Enter skips the MCQ', () => {
        const { handleMcqSkip } = renderKeyboard({
          currentItem: makeQuestion(),
          mcqResult: null,
        });

        pressKey('Enter');
        expect(handleMcqSkip).toHaveBeenCalledOnce();
      });

      it.each(['Enter', ' '])('lets a focused option button handle %j natively', (key) => {
        const { handleMcqSkip } = renderKeyboard({
          currentItem: makeQuestion(),
          mcqResult: null,
        });
        const option = document.createElement('button');
        document.body.appendChild(option);

        pressKey(key, option);

        expect(handleMcqSkip).not.toHaveBeenCalled();
        document.body.removeChild(option);
      });

    describe('after answering (mcqResult present)', () => {
      const mcqResult = { isCorrect: true, correctOption: 'A' };

      it('space advances to next without confidence', () => {
        const { handleNext } = renderKeyboard({
          currentItem: makeQuestion(),
          mcqResult,
        });

        pressKey(' ');
        expect(handleNext).toHaveBeenCalledOnce();
      });

      it('Enter advances to next without confidence', () => {
        const { handleNext } = renderKeyboard({
          currentItem: makeQuestion(),
          mcqResult,
        });

        pressKey('Enter');
        expect(handleNext).toHaveBeenCalledOnce();
      });

      it.each([1, 2, 3, 4])('number key %d grades MCQ with confidence %d', (num) => {
        const { handleMcqGrade } = renderKeyboard({
          currentItem: makeQuestion(),
          mcqResult,
        });

        pressKey(String(num));
        expect(handleMcqGrade).toHaveBeenCalledWith(num);
      });
    });
  });

  describe('video type', () => {
    it.each([1, 2, 3, 4])('number key %d rates video', (num) => {
      const { handleVideoRate } = renderKeyboard({
        currentItem: { type: 'video', id: 'v1', rotation: 'critical-care', videoTitle: 'Video title' },
      });

      pressKey(String(num));
      expect(handleVideoRate).toHaveBeenCalledWith(num);
    });

    it('space continues video without rating', () => {
      const { handleVideoContinue, handleVideoRate } = renderKeyboard({
        currentItem: { type: 'video', id: 'v1', rotation: 'critical-care', videoTitle: 'Video title' },
      });

      pressKey(' ');
      expect(handleVideoContinue).toHaveBeenCalledOnce();
      expect(handleVideoRate).not.toHaveBeenCalled();
    });

    it('Enter continues video without rating', () => {
      const { handleVideoContinue, handleVideoRate } = renderKeyboard({
        currentItem: { type: 'video', id: 'v1', rotation: 'critical-care', videoTitle: 'Video title' },
      });

      pressKey('Enter');
      expect(handleVideoContinue).toHaveBeenCalledOnce();
      expect(handleVideoRate).not.toHaveBeenCalled();
    });
  });

  // ---- Flag mode ----

  // ---- Reveal all (a) ----

  describe('reveal-all shortcut', () => {
    it('opens every blank on a, while the card is still hidden', () => {
      const { handleRevealAll } = renderKeyboard({ cardFullyRevealed: false });
      pressKey('a');
      expect(handleRevealAll).toHaveBeenCalledTimes(1);
    });

    it('accepts the uppercase form', () => {
      const { handleRevealAll } = renderKeyboard({ cardFullyRevealed: false });
      pressKey('A');
      expect(handleRevealAll).toHaveBeenCalledTimes(1);
    });

    it('does not re-reveal an already fully revealed card', () => {
      const { handleRevealAll } = renderKeyboard({ cardFullyRevealed: true });
      pressKey('a');
      expect(handleRevealAll).not.toHaveBeenCalled();
    });

    it('leaves questions alone — they have no blanks to step through', () => {
      const { handleRevealAll } = renderKeyboard({ currentItem: makeQuestion() });
      pressKey('a');
      expect(handleRevealAll).not.toHaveBeenCalled();
    });

    it('does not fire in flag mode', () => {
      const { handleRevealAll } = renderKeyboard({ flagMode: true });
      pressKey('a');
      expect(handleRevealAll).not.toHaveBeenCalled();
    });
  });

  // ---- Content rating (G) and browser (B) ----

  describe('content rating shortcuts', () => {
    // The thumbs have existed since content-rating-v1 and recorded zero
    // ratings across every user. Everything else in review is keyboard-driven,
    // so the mouse-only affordance was the gap.
    it('rates the current item good on g', () => {
      const { handleContentRating } = renderKeyboard();
      pressKey('g');
      expect(handleContentRating).toHaveBeenCalledWith('good');
    });

    it('opens the browser on b without rating content', () => {
      const { handleContentRating, handleOpenBrowser } = renderKeyboard();
      pressKey('b');
      expect(handleOpenBrowser).toHaveBeenCalledOnce();
      expect(handleContentRating).not.toHaveBeenCalled();
    });

    it('accepts the uppercase forms', () => {
      const { handleContentRating, handleOpenBrowser } = renderKeyboard();
      pressKey('G');
      pressKey('B');
      expect(handleContentRating).toHaveBeenNthCalledWith(1, 'good');
      expect(handleOpenBrowser).toHaveBeenCalledOnce();
      expect(handleContentRating).toHaveBeenCalledTimes(1);
    });

    it('does not open the browser while typing, in a modal, or with browser modifiers', () => {
      const { handleOpenBrowser } = renderKeyboard();
      const input = document.createElement('input');
      document.body.appendChild(input);
      pressKey('b', input);
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      const modal = document.createElement('div');
      modal.setAttribute('aria-modal', 'true');
      document.body.appendChild(modal);
      pressKey('b');
      expect(handleOpenBrowser).not.toHaveBeenCalled();
      input.remove();
      modal.remove();
    });

    it('rates a question as well as a card', () => {
      const { handleContentRating } = renderKeyboard({ currentItem: makeQuestion() });
      pressKey('g');
      expect(handleContentRating).toHaveBeenCalledWith('good');
    });

    it('stays out of the way in flag mode, where the textarea owns the keys', () => {
      const { handleContentRating } = renderKeyboard({ flagMode: true });
      pressKey('g');
      pressKey('b');
      expect(handleContentRating).not.toHaveBeenCalled();
    });

    it('does not fire while typing in an input', () => {
      const input = document.createElement('input');
      document.body.appendChild(input);
      const { handleContentRating } = renderKeyboard();
      pressKey('g', input);
      expect(handleContentRating).not.toHaveBeenCalled();
      input.remove();
    });

    it('does nothing when there is no current item', () => {
      const { handleContentRating } = renderKeyboard({ currentItem: undefined });
      pressKey('g');
      expect(handleContentRating).not.toHaveBeenCalled();
    });
  });

  describe('flag mode', () => {
    it('F key enters flag mode', () => {
      const { setFlagMode } = renderKeyboard({ flagMode: false });

      pressKey('f');
      expect(setFlagMode).toHaveBeenCalledWith(true);
    });

    it('uppercase F also enters flag mode', () => {
      const { setFlagMode } = renderKeyboard({ flagMode: false });

      pressKey('F');
      expect(setFlagMode).toHaveBeenCalledWith(true);
    });

    it('all keys are ignored in flag mode (textarea handles input)', () => {
      const handleGoBack = vi.fn();
      const handleGoForward = vi.fn();
      const { handleReveal, handleCardGrade, setFlagMode } = renderKeyboard({
        flagMode: true,
        cardFullyRevealed: true,
        canGoBack: true,
        canGoForward: true,
        handleGoBack,
        handleGoForward,
      });

      pressKey(' ');
      pressKey('f');
      pressKey('1');
      pressKey('z');
      pressKey('Z', null, true);
      pressKey('Escape');

      expect(handleReveal).not.toHaveBeenCalled();
      expect(handleCardGrade).not.toHaveBeenCalled();
      expect(setFlagMode).not.toHaveBeenCalled();
      expect(handleGoBack).not.toHaveBeenCalled();
      expect(handleGoForward).not.toHaveBeenCalled();
    });
  });

  // ---- Go back (Z key) ----

  describe('go back', () => {
    it('Z key triggers handleGoBack', () => {
      const { handleGoBack } = renderKeyboard();

      pressKey('z');
      expect(handleGoBack).toHaveBeenCalledOnce();
    });

    it('uppercase Z also triggers handleGoBack', () => {
      const { handleGoBack } = renderKeyboard();

      pressKey('Z');
      expect(handleGoBack).toHaveBeenCalledOnce();
    });

    it('Shift+Z steps forward and leaves the back handler alone', () => {
      const handleGoBack = vi.fn();
      const handleGoForward = vi.fn();
      renderKeyboard({ handleGoBack, handleGoForward, canGoForward: true });

      pressKey('Z', null, true);
      expect(handleGoForward).toHaveBeenCalledOnce();
      expect(handleGoBack).not.toHaveBeenCalled();
    });

    it('Left goes back only when history exists, and Right goes forward only while rewound', () => {
      const handleGoBack = vi.fn();
      const handleGoForward = vi.fn();
      const idle = renderKeyboard({ handleGoBack, handleGoForward });
      pressKey('ArrowLeft');
      pressKey('ArrowRight');
      expect(handleGoBack).not.toHaveBeenCalled();
      expect(handleGoForward).not.toHaveBeenCalled();
      idle.result.unmount();

      renderKeyboard({ handleGoBack, handleGoForward, canGoBack: true, canGoForward: true });
      pressKey('ArrowLeft');
      pressKey('ArrowRight');
      expect(handleGoBack).toHaveBeenCalledOnce();
      expect(handleGoForward).toHaveBeenCalledOnce();
    });

    it('leaves arrows to a focused video, slider, listbox or chat, and still rewinds those with Z', () => {
      const handleGoBack = vi.fn();
      const handleGoForward = vi.fn();
      renderKeyboard({ handleGoBack, handleGoForward, canGoBack: true, canGoForward: true });

      const video = document.createElement('video');
      const slider = document.createElement('div');
      slider.setAttribute('role', 'slider');
      const chat = document.createElement('div');
      chat.setAttribute('data-ai-chat', '');
      const chatButton = document.createElement('button');
      chat.appendChild(chatButton);
      document.body.append(video, slider, chat);

      pressKey('ArrowLeft', video);
      pressKey('ArrowRight', slider);
      pressKey('z', chatButton);
      expect(handleGoBack).not.toHaveBeenCalled();
      expect(handleGoForward).not.toHaveBeenCalled();

      pressKey('z', video);
      expect(handleGoBack).toHaveBeenCalledOnce();
      video.remove();
      slider.remove();
      chat.remove();
    });

    it('Escape returns to the live item, and an open dialog takes that Escape first', () => {
      const handleRewindEscape = vi.fn();
      renderKeyboard({ canGoForward: true, handleRewindEscape });
      pressKey('Escape');
      expect(handleRewindEscape).toHaveBeenCalledOnce();

      const dialog = document.createElement('dialog');
      dialog.setAttribute('open', '');
      document.body.appendChild(dialog);
      pressKey('Escape');
      expect(handleRewindEscape).toHaveBeenCalledOnce();
      dialog.remove();
    });
  });

  // ---- F key takes priority over card/question handling ----

  describe('key priority', () => {
    it('F key enters flag mode even when card is revealed (does not grade)', () => {
      const { setFlagMode, handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
      });

      pressKey('f');
      expect(setFlagMode).toHaveBeenCalledWith(true);
      expect(handleCardGrade).not.toHaveBeenCalled();
    });

    it('Z key triggers go back even when card is revealed (does not grade)', () => {
      const { handleGoBack, handleCardGrade } = renderKeyboard({
        currentItem: makeCard(),
        cardFullyRevealed: true,
      });

      pressKey('z');
      expect(handleGoBack).toHaveBeenCalledOnce();
      expect(handleCardGrade).not.toHaveBeenCalled();
    });

    it('Cmd+/ and Ctrl+/ open shortcuts when idle, and stay quiet in inputs or when disabled', () => {
      const handleOpenShortcuts = vi.fn();
      const first = renderKeyboard({ handleOpenShortcuts });
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', metaKey: true, bubbles: true }));
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', ctrlKey: true, bubbles: true }));
      expect(handleOpenShortcuts).toHaveBeenCalledTimes(2);

      const input = document.createElement('input');
      document.body.appendChild(input);
      const inputEvent = new KeyboardEvent('keydown', { key: '/', metaKey: true, bubbles: true });
      Object.defineProperty(inputEvent, 'target', { value: input });
      window.dispatchEvent(inputEvent);
      expect(handleOpenShortcuts).toHaveBeenCalledTimes(2);
      input.remove();
      first.result.unmount();

      renderKeyboard({ handleOpenShortcuts, disabled: true });
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', metaKey: true, bubbles: true }));
      expect(handleOpenShortcuts).toHaveBeenCalledTimes(2);
    });
  });

  // ---- Shift+Enter never acts as Enter ----

  describe('Shift+Enter guard', () => {
    it('does not reveal an unrevealed card on Shift+Enter', () => {
      const { handleReveal } = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: false });
      pressKey('Enter', null, true);
      expect(handleReveal).not.toHaveBeenCalled();
    });

    it('does not grade or continue a revealed card on Shift+Enter', () => {
      const { handleCardGrade, handleCardContinue } = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: true });
      pressKey('Enter', null, true);
      expect(handleCardGrade).not.toHaveBeenCalled();
      expect(handleCardContinue).not.toHaveBeenCalled();
    });

    it('does not skip an unanswered MCQ on Shift+Enter', () => {
      const { handleMcqSkip } = renderKeyboard({ currentItem: makeQuestion(4), mcqResult: null });
      pressKey('Enter', null, true);
      expect(handleMcqSkip).not.toHaveBeenCalled();
    });

    it('does not advance an answered MCQ on Shift+Enter', () => {
      const { handleNext } = renderKeyboard({
        currentItem: makeQuestion(4),
        mcqResult: { isCorrect: true, correctOption: 'A' },
      });
      pressKey('Enter', null, true);
      expect(handleNext).not.toHaveBeenCalled();
    });

    it('does not continue a video on Shift+Enter', () => {
      const { handleVideoContinue } = renderKeyboard({
        currentItem: { type: 'video', id: 'v1', rotation: 'critical-care', videoTitle: 'Video title' },
      });
      pressKey('Enter', null, true);
      expect(handleVideoContinue).not.toHaveBeenCalled();
    });
  });

  // ---- Overlay isolation: every review overlay x key family ----

  describe('overlay isolation', () => {
    interface MountedOverlay {
      target: HTMLElement | null;
      cleanup: () => void;
    }

    const OVERLAYS: readonly { name: string; mount: () => MountedOverlay }[] = [
      {
        name: 'more options menu',
        mount: () => {
          const panel = document.createElement('div');
          panel.id = 'review-mobile-options';
          panel.setAttribute('role', 'dialog');
          panel.setAttribute('aria-label', 'Review options');
          panel.setAttribute('data-review-overlay', 'open');
          panel.tabIndex = -1;
          document.body.appendChild(panel);
          panel.focus();
          return { target: panel, cleanup: () => panel.remove() };
        },
      },
      {
        name: 'progress drawer/sheet',
        mount: () => {
          const sheet = document.createElement('div');
          sheet.id = 'review-progress-sheet';
          sheet.setAttribute('role', 'dialog');
          sheet.setAttribute('aria-label', 'Study progress');
          sheet.setAttribute('data-review-overlay', 'open');
          sheet.tabIndex = -1;
          document.body.appendChild(sheet);
          sheet.focus();
          return { target: sheet, cleanup: () => sheet.remove() };
        },
      },
      {
        name: 'TLA decode tooltip',
        mount: () => {
          const tip = document.createElement('span');
          tip.setAttribute('role', 'tooltip');
          tip.setAttribute('data-review-overlay', 'open');
          tip.className = 'term-tooltip-bubble';
          tip.textContent = 'diabetic ketoacidosis';
          document.body.appendChild(tip);
          return { target: document.body, cleanup: () => tip.remove() };
        },
      },
      {
        name: 'connection popover',
        mount: () => {
          const pop = document.createElement('span');
          pop.setAttribute('role', 'dialog');
          pop.setAttribute('aria-label', 'Connection');
          pop.setAttribute('data-review-overlay', 'open');
          document.body.appendChild(pop);
          return { target: document.body, cleanup: () => pop.remove() };
        },
      },
      {
        name: 'chat drawer when focused',
        mount: () => {
          const wrapper = document.createElement('div');
          wrapper.setAttribute('data-ai-chat', '');
          wrapper.setAttribute('data-ai-chat-docked', '');
          const section = document.createElement('section');
          section.setAttribute('role', 'dialog');
          section.setAttribute('aria-label', 'AI');
          const msg = document.createElement('p');
          msg.tabIndex = -1;
          msg.textContent = 'AI reply';
          section.appendChild(msg);
          wrapper.appendChild(section);
          document.body.appendChild(wrapper);
          msg.focus();
          return { target: msg, cleanup: () => wrapper.remove() };
        },
      },
      {
        name: 'keycap cheatsheet',
        mount: () => {
          const dialog = document.createElement('div');
          dialog.setAttribute('role', 'dialog');
          dialog.setAttribute('aria-modal', 'true');
          dialog.setAttribute('aria-label', 'Review shortcuts');
          dialog.tabIndex = -1;
          document.body.appendChild(dialog);
          dialog.focus();
          return { target: dialog, cleanup: () => dialog.remove() };
        },
      },
    ];

    describe.each(OVERLAYS)('while $name is open', ({ mount }) => {
      it('blocks reveal and skip keys (Space, Enter, a, s)', () => {
        const overlay = mount();
        try {
          const unrevealed = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: false });
          for (const key of [' ', 'Enter', 'a', 'A']) pressKey(key, overlay.target);
          expect(unrevealed.handleReveal).not.toHaveBeenCalled();
          expect(unrevealed.handleRevealAll).not.toHaveBeenCalled();
          unrevealed.result.unmount();

          const revealed = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: true });
          for (const key of [' ', 'Enter', 's', 'S']) pressKey(key, overlay.target);
          expect(revealed.handleCardGrade).not.toHaveBeenCalled();
          expect(revealed.handleCardContinue).not.toHaveBeenCalled();
          revealed.result.unmount();

          const mcq = renderKeyboard({ currentItem: makeQuestion(4), mcqResult: null });
          for (const key of [' ', 'Enter']) pressKey(key, overlay.target);
          expect(mcq.handleMcqSkip).not.toHaveBeenCalled();
          mcq.result.unmount();
        } finally {
          overlay.cleanup();
        }
      });

      it('blocks Shift+Enter across card, MCQ, and video states', () => {
        const overlay = mount();
        try {
          const card = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: false });
          pressKey('Enter', overlay.target, true);
          expect(card.handleReveal).not.toHaveBeenCalled();
          card.result.unmount();

          const revealed = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: true });
          pressKey('Enter', overlay.target, true);
          expect(revealed.handleCardGrade).not.toHaveBeenCalled();
          expect(revealed.handleCardContinue).not.toHaveBeenCalled();
          revealed.result.unmount();

          const mcq = renderKeyboard({ currentItem: makeQuestion(4), mcqResult: null });
          pressKey('Enter', overlay.target, true);
          expect(mcq.handleMcqSkip).not.toHaveBeenCalled();
          mcq.result.unmount();
        } finally {
          overlay.cleanup();
        }
      });

      it('blocks grade keys 1-4 and home-row twins without arming shortcutPressed', () => {
        const overlay = mount();
        try {
          delete document.documentElement.dataset.shortcutPressed;
          const card = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: true });
          for (const key of ['1', '2', '3', '4', 'j', 'k', 'l', ';']) {
            keyEvent('keydown', key, overlay.target);
            expect(document.documentElement.dataset.shortcutPressed).toBeUndefined();
            keyEvent('keyup', key, overlay.target);
          }
          expect(card.handleCardGrade).not.toHaveBeenCalled();
          expect(card.handleCardContinue).not.toHaveBeenCalled();
          card.result.unmount();

          const mcq = renderKeyboard({
            currentItem: makeQuestion(4),
            mcqResult: { isCorrect: true, correctOption: 'A' },
          });
          for (const key of ['1', '2', '3', '4', 'j', 'k', 'l', ';']) pressKey(key, overlay.target);
          expect(mcq.handleMcqGrade).not.toHaveBeenCalled();
          mcq.result.unmount();
        } finally {
          overlay.cleanup();
        }
      });

      it('blocks MCQ option keys 1-5 and home-row twins without arming shortcutPressed', () => {
        const overlay = mount();
        try {
          delete document.documentElement.dataset.shortcutPressed;
          const mcq = renderKeyboard({ currentItem: makeQuestion(5), mcqResult: null });
          for (const key of ['1', '2', '3', '4', '5', 'j', 'k', 'l', ';', "'"]) {
            keyEvent('keydown', key, overlay.target);
            expect(document.documentElement.dataset.shortcutPressed).toBeUndefined();
            keyEvent('keyup', key, overlay.target);
          }
          expect(mcq.handleSelectOption).not.toHaveBeenCalled();
          mcq.result.unmount();
        } finally {
          overlay.cleanup();
        }
      });

      it('blocks review meta, rewind, and shortcut-help keys (f, g, b, z, Shift+Z, arrows, ?, Cmd+/, Esc rewind)', () => {
        const overlay = mount();
        try {
          const handleGoForward = vi.fn();
          const handleRewindEscape = vi.fn();
          const handleOpenShortcuts = vi.fn();
          const h = renderKeyboard({
            currentItem: makeCard(),
            cardFullyRevealed: false,
            canGoBack: true,
            canGoForward: true,
            handleGoForward,
            handleRewindEscape,
            handleOpenShortcuts,
          });
          for (const key of ['f', 'g', 'b', 'z', 'ArrowLeft', 'ArrowRight', '?', 'Escape']) {
            pressKey(key, overlay.target);
          }
          pressKey('Z', overlay.target, true);
          const metaSlash = new KeyboardEvent('keydown', { key: '/', metaKey: true, bubbles: true });
          if (overlay.target) Object.defineProperty(metaSlash, 'target', { value: overlay.target });
          window.dispatchEvent(metaSlash);

          expect(h.setFlagMode).not.toHaveBeenCalled();
          expect(h.handleContentRating).not.toHaveBeenCalled();
          expect(h.handleOpenBrowser).not.toHaveBeenCalled();
          expect(h.handleGoBack).not.toHaveBeenCalled();
          expect(handleGoForward).not.toHaveBeenCalled();
          expect(handleRewindEscape).not.toHaveBeenCalled();
          expect(handleOpenShortcuts).not.toHaveBeenCalled();
          h.result.unmount();
        } finally {
          overlay.cleanup();
        }
      });
    });

    it('still allows review keys when the AI chat drawer is hidden or docked and unfocused', () => {
      const wrapper = document.createElement('div');
      wrapper.setAttribute('data-ai-chat', '');
      wrapper.setAttribute('data-ai-chat-docked', '');
      const section = document.createElement('section');
      section.setAttribute('role', 'dialog');
      section.setAttribute('aria-label', 'AI');
      wrapper.appendChild(section);
      document.body.appendChild(wrapper);

      const h = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: false });
      pressKey(' ', document.body);
      expect(h.handleReveal).toHaveBeenCalledTimes(1);

      wrapper.hidden = true;
      pressKey('a', document.body);
      expect(h.handleRevealAll).toHaveBeenCalledTimes(1);

      h.result.unmount();
      wrapper.remove();
    });

    it('never blocks review keys for passive hover tooltips or non-rendered / hidden overlays', () => {
      const h = renderKeyboard({ currentItem: makeCard(), cardFullyRevealed: true });

      // 1. Passive hover tooltip (role="tooltip" without explicit data-review-overlay="open").
      const hoverTip = document.createElement('span');
      hoverTip.setAttribute('role', 'tooltip');
      hoverTip.className = 'term-tooltip-bubble';
      hoverTip.textContent = 'diabetic ketoacidosis';
      document.body.appendChild(hoverTip);
      pressKey('3', document.body);
      expect(h.handleCardGrade).toHaveBeenCalledTimes(1);
      hoverTip.remove();

      // 2. Overlay nested inside a CSS `hidden` ancestor.
      const cssHidden = document.createElement('div');
      cssHidden.className = 'hidden';
      const nestedDialog = document.createElement('div');
      nestedDialog.setAttribute('role', 'dialog');
      nestedDialog.setAttribute('data-review-overlay', 'open');
      cssHidden.appendChild(nestedDialog);
      document.body.appendChild(cssHidden);
      pressKey('3', document.body);
      expect(h.handleCardGrade).toHaveBeenCalledTimes(2);
      cssHidden.remove();

      // 3. Overlay inside a `display: none` ancestor.
      const displayNone = document.createElement('div');
      displayNone.style.display = 'none';
      const innerModal = document.createElement('div');
      innerModal.setAttribute('aria-modal', 'true');
      displayNone.appendChild(innerModal);
      document.body.appendChild(displayNone);
      pressKey('3', document.body);
      expect(h.handleCardGrade).toHaveBeenCalledTimes(3);
      displayNone.remove();

      // 4. Overlay inside a closed `<dialog>` ancestor.
      const closedDialog = document.createElement('dialog');
      const dialogChild = document.createElement('div');
      dialogChild.setAttribute('data-review-overlay', 'open');
      closedDialog.appendChild(dialogChild);
      document.body.appendChild(closedDialog);
      pressKey('3', document.body);
      expect(h.handleCardGrade).toHaveBeenCalledTimes(4);
      closedDialog.remove();

      // 5. Overlay with no layout box when layout rects are present (real browser behavior).
      const boxless = document.createElement('div');
      boxless.setAttribute('data-review-overlay', 'open');
      document.body.appendChild(boxless);
      const docRects = vi.spyOn(document.documentElement, 'getClientRects').mockReturnValue(
        [{ width: 1280, height: 800 }] as unknown as DOMRectList,
      );
      const boxRects = vi.spyOn(boxless, 'getClientRects').mockReturnValue([] as unknown as DOMRectList);
      pressKey('3', document.body);
      expect(h.handleCardGrade).toHaveBeenCalledTimes(5);
      docRects.mockRestore();
      boxRects.mockRestore();
      boxless.remove();

      h.result.unmount();
    });

    it('lets focused editable fields (input, textarea, open select, contenteditable) and [data-ai-chat] keep Escape, while a collapsed select dismisses', () => {
      const dismiss = vi.fn();
      const unregister = pushDismissLayer(dismiss);

      const input = document.createElement('input');
      const textarea = document.createElement('textarea');
      const openSelect = document.createElement('select');
      const origMatches = openSelect.matches.bind(openSelect);
      openSelect.matches = (selector: string) => (selector === ':open' ? true : origMatches(selector));
      const collapsedSelect = document.createElement('select');
      const editable = document.createElement('div');
      editable.setAttribute('contenteditable', '');
      editable.tabIndex = 0;
      const chat = document.createElement('div');
      chat.setAttribute('data-ai-chat', '');
      const chatBtn = document.createElement('button');
      chat.appendChild(chatBtn);

      const elements = [input, textarea, openSelect, collapsedSelect, editable, chat];
      for (const el of elements) document.body.appendChild(el);

      try {
        for (const target of [input, textarea, openSelect, editable, chatBtn]) {
          target.focus();
          const received = vi.fn();
          target.addEventListener('keydown', received);
          const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
          target.dispatchEvent(event);
          target.removeEventListener('keydown', received);

          expect(received).toHaveBeenCalledTimes(1);
          expect(event.defaultPrevented).toBe(false);
          expect(dismiss).not.toHaveBeenCalled();
        }

        collapsedSelect.focus();
        const collapsedEvent = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        collapsedSelect.dispatchEvent(collapsedEvent);
        expect(collapsedEvent.defaultPrevented).toBe(true);
        expect(dismiss).toHaveBeenCalledTimes(1);
      } finally {
        unregister();
        for (const el of elements) el.remove();
      }
    });
  });
});
