import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { webSignInMethods } from '@/lib/web-sign-in-methods.server';
import { safeInternalCallback } from '@/lib/auth-callback';
import { parseEmbeddedApp } from '@/lib/embedded-app';
import { getServerEmbeddedApp, getServerInAppBrowser } from '@/lib/embedded-app.server';
import SignInContent from './SignInContent';

type SignInSearch = Record<string, string | string[] | undefined>;

const SIGNIN_PATH = '/auth/signin';

/**
 * Where a learner who already has a session is sent. Only an origin-relative
 * path leaves this page, and never the sign-in page itself: a callback that
 * pointed back here would redirect to itself.
 */
function signedInDestination(raw: string | null): string {
  const target = safeInternalCallback(raw);
  const pathname = new URL(target, 'https://md3.invalid').pathname;
  if (pathname.replace(/\/+$/, '') === SIGNIN_PATH) return '/';
  return target;
}

/**
 * The session check runs here and only here. The rest of the app already sends
 * a signed-out learner to this page, so no other path pays for the lookup.
 */
export default async function SignInPage({ searchParams }: { searchParams: Promise<SignInSearch> }) {
  const params = await searchParams;
  const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

  // A reported failure is for the learner at this page, signed in or not: a
  // provider refusal or an expired link must stay visible.
  if (!first(params.error)) {
    let userId: string | undefined;
    try {
      userId = (await auth())?.user?.id;
    } catch {
      // An unreadable session is not a valid one. Show the form rather than an error page.
    }
    if (userId) redirect(signedInDestination(first(params.callbackUrl) ?? null));
  }

  const embedded = parseEmbeddedApp(first(params.app)) ?? (await getServerEmbeddedApp());
  const inAppBrowser = embedded ? null : await getServerInAppBrowser();
  const baseMethods = webSignInMethods();
  // Google OAuth refuses embedded WKWebView user agents (disallowed_useragent).
  const methods = embedded ? { ...baseMethods, google: false } : baseMethods;

  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center px-6">
          <p className="text-[var(--md-on-surface-variant)]">Loading...</p>
        </div>
      }
    >
      <SignInContent methods={methods} {...(inAppBrowser ? { inAppBrowser } : {})} />
    </Suspense>
  );
}

/** A cached copy of this page would hand one learner's redirect to the next. */
export const dynamic = 'force-dynamic';
