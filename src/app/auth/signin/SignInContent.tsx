'use client';

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Button } from '@/components/ui/Button';
import { useInteractionTracking } from '@/hooks/useTracking';
import { safeInternalCallback } from '@/lib/auth-callback';
import { detectInAppBrowser, isEmbeddedApp } from '@/lib/embedded-app';

const ERROR_MESSAGES: Record<string, string> = {
  Verification: 'That sign-in link has expired or was already used. Please request a new one.',
  AccessDenied: 'Access denied. Please try again or use a different sign-in method.',
  Configuration: 'There was a problem with the server. Please try again later.',
  Default: 'Something went wrong. Please try again.',
};

type SignInMethods = { google: boolean; apple: boolean; email: boolean };

function GoogleGlyph() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export default function SignInContent({
  methods,
  inAppBrowser = null,
}: {
  methods: SignInMethods;
  inAppBrowser?: string | null;
}) {
  const searchParams = useSearchParams();
  const { trackInteraction } = useInteractionTracking();
  const [clientInAppBrowser, setClientInAppBrowser] = useState<string | null>(null);
  const detectedInAppBrowser = inAppBrowser ?? clientInAppBrowser;
  const [email, setEmail] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [emailOpen, setEmailOpen] = useState(() => Boolean(inAppBrowser));
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const errorTrackedRef = useRef<string | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rawError = searchParams.get('error');
  const [errorMessage, setErrorMessage] = useState<string | null>(() => {
    if (!rawError) return null;
    return ERROR_MESSAGES[rawError] || ERROR_MESSAGES.Default;
  });
  const source = searchParams.get('source') ?? 'signin-page';
  const callbackUrl = safeInternalCallback(searchParams.get('callbackUrl'));

  useEffect(() => {
    if (inAppBrowser || isEmbeddedApp() || !methods.google) return;
    const detected = detectInAppBrowser(navigator.userAgent);
    if (!detected) return;
    setClientInAppBrowser(detected);
    setEmailOpen(true);
  }, [inAppBrowser, methods.google]);

  useEffect(() => {
    const resolvedInApp = inAppBrowser ?? (!isEmbeddedApp() && methods.google ? detectInAppBrowser(navigator.userAgent) : null);
    if (resolvedInApp) {
      trackInteraction('AuthFunnel', 'signin_view', source, { inAppBrowser: resolvedInApp });
    } else {
      trackInteraction('AuthFunnel', 'signin_view', source);
    }
  }, [inAppBrowser, methods.google, source, trackInteraction]);

  useEffect(() => {
    if (!rawError || errorTrackedRef.current === rawError) return;
    errorTrackedRef.current = rawError;
    trackInteraction('AuthFunnel', 'auth_error', source, {
      error: rawError,
      ...(detectedInAppBrowser ? { inAppBrowser: detectedInAppBrowser } : {}),
    });
  }, [detectedInAppBrowser, rawError, source, trackInteraction]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // The field is focusable only once the disclosure has rendered open.
  useEffect(() => {
    if (emailOpen) emailInputRef.current?.focus({ preventScroll: true });
  }, [emailOpen]);

  const handleCopyLink = async () => {
    if (typeof window === 'undefined' || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted WebView context.
    }
  };

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || loading) return;

    setLoading(true);
    setErrorMessage(null);
    trackInteraction('AuthFunnel', 'auth_start', source, {
      provider: 'email',
      ...(detectedInAppBrowser ? { inAppBrowser: detectedInAppBrowser } : {}),
    });
    try {
      const result = await signIn('email', { email, callbackUrl, redirect: false });
      if (!result?.ok || result.error) {
        trackInteraction('AuthFunnel', 'auth_error', source, {
          provider: 'email',
          error: result?.error ?? 'send_failed',
          ...(detectedInAppBrowser ? { inAppBrowser: detectedInAppBrowser } : {}),
        });
        setErrorMessage('Could not send magic link. Please try again.');
        return;
      }
      trackInteraction('AuthFunnel', 'email_sent', source, {
        provider: 'email',
        ...(detectedInAppBrowser ? { inAppBrowser: detectedInAppBrowser } : {}),
      });
      setEmailSent(true);
    } catch (error) {
      console.error('Email sign in error:', error);
      trackInteraction('AuthFunnel', 'auth_error', source, {
        provider: 'email',
        error: 'client_exception',
        ...(detectedInAppBrowser ? { inAppBrowser: detectedInAppBrowser } : {}),
      });
      setErrorMessage('Could not send magic link. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleProviderSignIn = async (provider: 'google' | 'apple') => {
    if (loading) return;
    setLoading(true);
    setErrorMessage(null);
    trackInteraction('AuthFunnel', 'auth_start', source, {
      provider,
      ...(detectedInAppBrowser ? { inAppBrowser: detectedInAppBrowser } : {}),
    });
    try {
      await signIn(provider, { callbackUrl });
    } catch {
      trackInteraction('AuthFunnel', 'auth_error', source, {
        provider,
        error: 'client_exception',
        ...(detectedInAppBrowser ? { inAppBrowser: detectedInAppBrowser } : {}),
      });
      setErrorMessage('Could not start sign-in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const allowGoogle = methods.google && !isEmbeddedApp() && !detectedInAppBrowser;
  const hasProvider = allowGoogle || methods.apple;
  if (emailSent) {
    return (
      <div className="min-h-[calc(100svh-var(--md-mobile-nav-height,6rem))] md:min-h-svh flex items-center justify-center px-6 py-8">
        <div className="max-w-sm w-full text-center">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[var(--md-primary-container)] flex items-center justify-center">
            <svg
              className="w-8 h-8 text-[var(--md-primary)]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-[var(--md-on-surface)] mb-2">
            Check your email
          </h1>
          <p className="text-[var(--md-on-surface-variant)] mb-4">
            We sent a magic link to <strong>{email}</strong>
          </p>
          <p className="text-sm text-[var(--md-on-surface-variant)]">
            Click the link in the email to sign in. The link expires in 24 hours.
          </p>
          <p className="text-sm text-[var(--md-on-surface-variant)] mt-2">
            <strong>On your phone?</strong> Make sure the link opens in Safari or Chrome, not your email app.
          </p>
          <button
            onClick={() => setEmailSent(false)}
            className="mt-6 text-sm text-[var(--md-primary)] hover:underline"
          >
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  const emailForm = (
    <form onSubmit={handleEmailSignIn} className="mb-6">
      <label
        htmlFor="email"
        className="block text-sm font-medium text-[var(--md-on-surface)] mb-2"
      >
        Email address
      </label>
      <input
        ref={emailInputRef}
        type="email"
        id="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        className="w-full px-4 py-3 rounded-xl border border-[var(--md-outline)] bg-[var(--md-surface)] text-[var(--md-on-surface)] placeholder:text-[var(--md-on-surface-variant)] focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)] focus:border-transparent"
        required
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
      />
      <Button
        type="submit"
        variant="filled"
        className="w-full mt-3 justify-center"
        disabled={loading || !email}
      >
        {loading ? 'Sending...' : 'Send magic link'}
      </Button>
    </form>
  );

  return (
    <div className="min-h-[calc(100svh-var(--md-mobile-nav-height,6rem))] md:min-h-svh flex items-center justify-center px-6 py-8">
      <div className="max-w-sm w-full">
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-[var(--md-on-surface)] mb-2">
            Sign in to md3
          </h1>

        </div>

        {errorMessage && (
          <div className="mb-6 p-4 rounded-xl bg-[var(--md-error-container)] text-[var(--md-on-error-container)] text-sm">
            {errorMessage}
          </div>
        )}

        {detectedInAppBrowser && methods.google && (
          <div
            role="note"
            className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface-container)] px-3.5 py-2.5 text-xs text-[var(--md-on-surface-variant)]"
          >
            <span>
              Opened in {detectedInAppBrowser}. Use email{methods.apple ? ' or Apple' : ''}, or open in Safari/Chrome for Google.
            </span>
            <button
              type="button"
              onClick={() => { void handleCopyLink(); }}
              className="min-h-9 shrink-0 rounded-lg border border-[var(--md-outline-variant)] px-2.5 text-xs font-medium text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--md-primary)]"
            >
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
        )}

        <div className="space-y-3">
          {allowGoogle && (
            <button
              type="button"
              className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-[#747775] bg-white px-4 font-medium text-[#1f1f1f] hover:bg-[#f8fafd] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
              disabled={loading}
              onClick={() => handleProviderSignIn('google')}
            >
              <GoogleGlyph /> Continue with Google
            </button>
          )}
          {methods.apple && (
            <Button variant={allowGoogle ? 'outlined' : 'filled'} size="lg" className="w-full justify-center" disabled={loading}
              onClick={() => handleProviderSignIn('apple')}>
              Continue with Apple
            </Button>
          )}
          {methods.email && hasProvider && (
            <Button variant="text" className="w-full justify-center" aria-expanded={emailOpen}
              aria-controls="email-signin" onClick={() => setEmailOpen(!emailOpen)}>
              Use email instead
            </Button>
          )}
          {methods.email && (!hasProvider || emailOpen) && <div id="email-signin">{emailForm}</div>}
          {!methods.email && !hasProvider && <p role="status">Sign-in is currently unavailable.</p>}
        </div>
      </div>
    </div>
  );
}
