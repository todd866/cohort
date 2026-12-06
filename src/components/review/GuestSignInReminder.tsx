'use client';

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { signIn } from 'next-auth/react';
import { InlineMagicLink } from '@/components/ui/InlineMagicLink';
import { useWebSignInMethods, type WebSignInMethods } from '@/components/WebSignInMethodsContext';
import { useInteractionTracking } from '@/hooks/useTracking';
import { safeInternalCallback } from '@/lib/auth-callback';
import { detectInAppBrowser, isEmbeddedApp } from '@/lib/embedded-app';
import { useDismissLayer } from '@/components/shared/reviewDismissStack';

/** Minimum deliberate answers before offering to save guest progress. */
export const GUEST_SIGNIN_REMINDER_THRESHOLD = 30;
/** Dismissal cooldown: stay quiet for 7 days, then allow returning. */
export const GUEST_SIGNIN_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
export const GUEST_SIGNIN_DISMISS_KEY = 'md3:guest-signin-reminder:dismissed-at';
const GUEST_SIGNIN_DISMISS_EVENT = 'md3:guest-signin-reminder:dismissed';

export type GuestSignInReminderSurface = 'progress-drawer' | 'session-end' | 'review-inline';
type SignInProvider = 'apple' | 'google' | 'email';

export interface GuestSignInReminderProps {
  isGuest: boolean;
  answerCount: number;
  surface: GuestSignInReminderSurface;
  /** Optional explicit override; defaults to server capability flags from context. */
  methods?: WebSignInMethods;
  /** Optional explicit callback URL; defaults to the current page path + search + hash. */
  callbackUrl?: string;
}

// Where storage is denied, the dismissal lives for the tab: a remount of the
// drawer must not bring the reminder back.
let memoryDismissedAt: number | null = null;

/** Test-only: forget the in-tab dismissal between cases. */
export function resetGuestSignInDismissalMemory(): void {
  memoryDismissedAt = null;
}

function withinDismissWindow(at: number | null): boolean {
  return at !== null && Number.isFinite(at) && Date.now() - at < GUEST_SIGNIN_DISMISS_MS;
}

function getDismissedSnapshot(): boolean {
  if (typeof window === 'undefined') return true;
  let stored: number | null = null;
  try {
    const raw = window.localStorage.getItem(GUEST_SIGNIN_DISMISS_KEY);
    stored = raw ? Number.parseInt(raw, 10) : null;
  } catch {
    stored = null;
  }
  // Storage may read but refuse writes (quota, private mode): the in-tab
  // value still counts whenever storage holds nothing usable.
  return withinDismissWindow(stored) || withinDismissWindow(memoryDismissedAt);
}

function subscribeDismissed(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === GUEST_SIGNIN_DISMISS_KEY) callback();
  };
  const onLocal = () => callback();
  window.addEventListener('storage', onStorage);
  window.addEventListener(GUEST_SIGNIN_DISMISS_EVENT, onLocal);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(GUEST_SIGNIN_DISMISS_EVENT, onLocal);
  };
}

function persistDismissal(): void {
  try {
    window.localStorage.setItem(GUEST_SIGNIN_DISMISS_KEY, String(Date.now()));
  } catch {
    memoryDismissedAt = Date.now();
    // Storage-denied contexts still dismiss for the lifetime of this tab.
  }
  window.dispatchEvent(new Event(GUEST_SIGNIN_DISMISS_EVENT));
}

function currentPageCallback(override?: string): string {
  if (override) return safeInternalCallback(override);
  if (typeof window === 'undefined') return '/';
  return safeInternalCallback(
    `${window.location.pathname}${window.location.search}${window.location.hash}`,
  );
}

/**
 * The answer count the reminder judges. Zero where it must never show: signed-in
 * learners, unverified packs, and the Cohort host (the progress drawer is not
 * rendered there either). Otherwise the largest of the server's persisted count
 * and this session's own tallies, so a session started before the snapshot
 * arrived still counts.
 */
export function guestReminderAnswerCount({
  isGuest,
  allowUnverifiedPack,
  isCohortHost,
  serverCount,
  reviewed,
  statsTotal,
}: {
  isGuest: boolean;
  allowUnverifiedPack: boolean;
  isCohortHost: boolean;
  serverCount: number | null | undefined;
  reviewed: number | null | undefined;
  statsTotal: number;
}): number {
  if (!isGuest || allowUnverifiedPack || isCohortHost) return 0;
  return Math.max(serverCount ?? 0, reviewed ?? 0, statsTotal);
}

function formatAnswerCount(count: number): string {
  return Math.max(0, Math.floor(count)).toLocaleString('en-US');
}

function AppleGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M16.365 12.648c-.022-2.203 1.797-3.264 1.878-3.314-1.028-1.503-2.624-1.703-3.186-1.727-1.34-.136-2.64.801-3.324.801-.697 0-1.751-.786-2.884-.764-1.464.022-2.833.868-3.586 2.182-1.548 2.681-.393 6.625 1.093 8.793.742 1.064 1.61 2.253 2.748 2.21 1.112-.045 1.53-.71 2.874-.71 1.331 0 1.723.71 2.885.684 1.193-.02 1.946-1.074 2.668-2.144.859-1.227 1.204-2.434 1.22-2.496-.027-.012-2.362-.909-2.386-3.515ZM14.2 6.135c.601-.747 1.012-1.766.9-2.801-.87.037-1.954.596-2.576 1.326-.549.644-1.04 1.693-.912 2.7.977.075 1.981-.493 2.588-1.225Z" />
    </svg>
  );
}

function GoogleGlyph() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M12.24 10.285V14.4h6.806c-.275 1.765-2.056 5.174-6.806 5.174-4.095 0-7.439-3.389-7.439-7.574s3.345-7.574 7.439-7.574c2.33 0 3.891.989 4.785 1.849l3.254-3.138C18.189 1.186 15.479 0 12.24 0c-6.635 0-12 5.365-12 12s5.365 12 12 12c6.926 0 11.52-4.869 11.52-11.726 0-.788-.085-1.39-.189-1.989H12.24Z" />
    </svg>
  );
}

/**
 * Unobtrusive guest sign-in reminder rendered only inside existing low-friction
 * surfaces (progress drawer and session-end pause) once the guest has real
 * history (>= 30 answers). Expanding reveals enabled providers inline and
 * reuses the existing guest-progress claim on sign-in.
 */
export function GuestSignInReminder({
  isGuest,
  answerCount,
  surface,
  methods: methodsProp,
  callbackUrl,
}: GuestSignInReminderProps) {
  const contextMethods = useWebSignInMethods();
  const methods = methodsProp ?? contextMethods;
  const { trackInteraction } = useInteractionTracking();
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const shownTrackedRef = useRef(false);

  const dismissed = useSyncExternalStore(
    subscribeDismissed,
    getDismissedSnapshot,
    () => true,
  );
  const [localDismissed, setLocalDismissed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [loadingProvider, setLoadingProvider] = useState<'apple' | 'google' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inAppBrowser = !isEmbeddedApp() && typeof navigator !== 'undefined' ? detectInAppBrowser(navigator.userAgent) : null;
  const allowGoogle = methods.google && !isEmbeddedApp() && !inAppBrowser;
  const allowApple = methods.apple;
  const allowEmail = methods.email;
  const hasAnyProvider = allowApple || allowGoogle || allowEmail;
  const safeCount = Math.max(0, Math.floor(answerCount));
  const visible = isGuest
    && safeCount >= GUEST_SIGNIN_REMINDER_THRESHOLD
    && hasAnyProvider
    && !dismissed
    && !localDismissed;

  useEffect(() => {
    if (!visible || shownTrackedRef.current) return;
    shownTrackedRef.current = true;
    trackInteraction('GuestSignInReminder', 'shown', surface, {
      answerCount: safeCount,
    });
  }, [visible, surface, safeCount, trackInteraction]);

  if (expanded && !visible) setExpanded(false);
  const expandedVisible = visible && expanded;

  // Hierarchical Esc: dismisses the expanded provider list on the shared
  // stack before a parent overlay sheet (ProgressDrawer) receives Escape,
  // and returns focus to the disclosure button.
  useDismissLayer(expandedVisible, () => {
    setExpanded(false);
    triggerRef.current?.focus();
  });

  const recordProviderChoice = useCallback(
    (provider: SignInProvider) => {
      trackInteraction('GuestSignInReminder', 'provider_chosen', surface, {
        provider,
        answerCount: safeCount,
      });
      trackInteraction('AuthFunnel', 'auth_start', `guest-reminder-${surface}`, {
        provider,
      });
    },
    [safeCount, surface, trackInteraction],
  );

  const handleToggle = () => {
    setError(null);
    setExpanded((prev) => {
      const next = !prev;
      if (next) {
        trackInteraction('GuestSignInReminder', 'expanded', surface, {
          answerCount: safeCount,
        });
      }
      return next;
    });
  };

  const handleDismiss = () => {
    setExpanded(false);
    setLocalDismissed(true);
    persistDismissal();
    trackInteraction('GuestSignInReminder', 'dismissed', surface, {
      answerCount: safeCount,
    });
  };

  const handleOAuth = async (provider: 'apple' | 'google') => {
    if (loadingProvider !== null) return;
    setLoadingProvider(provider);
    setError(null);
    recordProviderChoice(provider);
    try {
      await signIn(provider, { callbackUrl: currentPageCallback(callbackUrl) });
    } catch {
      setError('Could not start sign-in. Try again.');
    } finally {
      setLoadingProvider(null);
    }
  };

  if (!visible) return null;

  const resolvedCallbackUrl = currentPageCallback(callbackUrl);
  const countLine = `${formatAnswerCount(safeCount)} answers saved on this browser only`;

  const providerPanel = expandedVisible && (
    <div id={panelId} className="mt-2 space-y-2 pb-1">
      {inAppBrowser && methods.google && (
        <p className="text-xs text-[var(--md-on-surface-variant)]">
          Google sign-in is blocked in {inAppBrowser} — use email{allowApple ? ' or Apple' : ''}.
        </p>
      )}
      {allowApple && (
        <button
          type="button"
          disabled={loadingProvider !== null}
          onClick={() => { void handleOAuth('apple'); }}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 text-sm font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] disabled:opacity-50"
        >
          <AppleGlyph />
          <span>{loadingProvider === 'apple' ? 'Continuing…' : 'Continue with Apple'}</span>
        </button>
      )}
      {allowGoogle && (
        <button
          type="button"
          disabled={loadingProvider !== null}
          onClick={() => { void handleOAuth('google'); }}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-2 text-sm font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)] disabled:opacity-50"
        >
          <GoogleGlyph />
          <span>{loadingProvider === 'google' ? 'Continuing…' : 'Continue with Google'}</span>
        </button>
      )}
      {allowEmail && (
        <InlineMagicLink
          compact
          callbackUrl={resolvedCallbackUrl}
          onStart={() => recordProviderChoice('email')}
        />
      )}
      {error && (
        <p role="alert" className="text-xs text-[var(--md-error)]">
          {error}
        </p>
      )}
    </div>
  );

  if (surface === 'review-inline') {
    return (
      <aside aria-label="Save your progress" className="mx-auto w-full max-w-2xl px-4 pt-2">
        <div
          data-testid="guest-signin-reminder"
          className="rounded-lg border border-[var(--md-outline-variant)] bg-[var(--md-surface)] px-3 py-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-xs text-[var(--md-on-surface-variant)]">
              <span className="tabular-nums font-medium text-[var(--md-on-surface)]">
                {formatAnswerCount(safeCount)}
              </span>{' '}
              saved on this browser
            </span>
            <div className="flex shrink-0 items-center gap-1">
              <button
                ref={triggerRef}
                type="button"
                onClick={handleToggle}
                aria-expanded={expandedVisible}
                aria-controls={panelId}
                className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--md-primary)] hover:bg-[var(--md-surface-container-high)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                aria-label="Dismiss sign-in reminder"
                title="Dismiss for 7 days"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-base text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
              >
                <span aria-hidden="true">{'\u00d7'}</span>
              </button>
            </div>
          </div>
          {providerPanel}
        </div>
      </aside>
    );
  }

  const wrapperClass = surface === 'progress-drawer'
    ? 'mt-1.5 border-t border-[var(--md-outline-soft)] pt-1.5'
    : 'mt-4 border-t border-[var(--md-outline-soft)] pt-3 text-left';

  return (
    <div data-testid="guest-signin-reminder" className={wrapperClass}>
      <div className="flex items-center justify-between gap-1">
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-expanded={expandedVisible}
          aria-controls={panelId}
          className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-1.5 py-1 -mx-1.5 text-left hover:bg-[var(--md-surface-container-high)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
        >
          <span className="min-w-0">
            <span className="block text-[13px] font-medium text-[var(--md-primary)]">
              Keep your progress — sign in
            </span>
            <span className="block text-xs tabular-nums text-[var(--md-on-surface-variant)]">
              {countLine}
            </span>
          </span>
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
            className="shrink-0 text-[var(--md-on-surface-variant)]"
          >
            {expandedVisible ? <path d="m18 15-6-6-6 6" /> : <path d="m6 9 6 6 6-6" />}
          </svg>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss sign-in reminder"
          title="Dismiss for 7 days"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-base text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)] hover:text-[var(--md-on-surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
        >
          <span aria-hidden="true">{'\u00d7'}</span>
        </button>
      </div>

      {providerPanel}
    </div>
  );
}
