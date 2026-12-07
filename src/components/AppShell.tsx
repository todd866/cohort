'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isExperimentalPath } from '@/lib/experiments';
import { Navigation } from '@/components/Navigation';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { CohortHostProvider } from '@/components/CohortHostContext';
import {
  WebSignInMethodsProvider,
  type WebSignInMethods,
} from '@/components/WebSignInMethodsContext';

function SkipToMainContent() {
  return (
    <a
      href="#main-content"
      className="fixed left-3 top-3 z-[100] -translate-y-20 rounded-md bg-[var(--md-primary)] px-4 py-2 font-medium text-[var(--md-on-primary)] shadow-lg transition-transform focus:translate-y-0"
    >
      Skip to main content
    </a>
  );
}

export function AppShell({
  children,
  isCohortHost = false,
  googleSignIn = false,
  signInMethods,
}: {
  children: React.ReactNode;
  isCohortHost?: boolean;
  googleSignIn?: boolean;
  signInMethods?: WebSignInMethods;
}) {
  const pathname = usePathname();
  const isExperimental = isExperimentalPath(pathname);
  const isImmersiveLab = Boolean(
    pathname?.startsWith('/x/cockpit') ||
    pathname?.startsWith('/videos') ||
    pathname === '/textbook/stream'
  );
  const isReviewMode = Boolean(
    (pathname?.startsWith('/review') && pathname !== '/review') ||
    pathname?.startsWith('/study') ||
    // The Exam hub and a rotation's paper list keep the main navigation; the
    // paper page and bare /practice-exam (where sittings run, ?sitting=…) stay
    // immersive.
    (pathname?.startsWith('/practice') && !/^\/practice-exams\/?$|^\/practice-exam\/[^/]+\/?$/.test(pathname)) ||
    pathname?.endsWith('/study')
  );

  const shell = pathname === '/sim-practice' || pathname === '/onboarding' || pathname === '/calendar' ? (
    <div className="flex h-[100svh] min-h-0 flex-col">
      <SkipToMainContent /><ConnectionBanner /><Navigation isCohortHost={isCohortHost} googleSignIn={googleSignIn} />
      <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 pb-[var(--md-mobile-nav-height,5rem)] md:pb-0 md:pl-20">{children}</main>
    </div>
  ) : pathname === '/textbook/stream' ? (
    <div className="flex h-[100svh] min-h-0 flex-col">
      <SkipToMainContent />
      <ConnectionBanner offlineMessage="Prepared pages remain available" />
      <main id="main-content" tabIndex={-1} className="min-h-0 flex-1 overflow-auto">
        {children}
      </main>
    </div>
  ) : isImmersiveLab ? (
    <>
      <SkipToMainContent />
      <ConnectionBanner />
      <main id="main-content" tabIndex={-1} className="h-[100svh] overflow-hidden">
        {children}
      </main>
    </>
  ) : isReviewMode ? (
    <>
      <SkipToMainContent />
      <ConnectionBanner />
      <main id="main-content" tabIndex={-1} className="min-h-[100svh] flex flex-col">
        {children}
      </main>
    </>
  ) : !isExperimental ? (
    <>
      <SkipToMainContent />
      <ConnectionBanner />
      <Navigation isCohortHost={isCohortHost} googleSignIn={googleSignIn} />
      <main id="main-content" tabIndex={-1} className="md:pl-20 pb-[var(--md-mobile-nav-height,6rem)] md:pb-0 [--md-review-footer-bottom:var(--md-mobile-nav-height,5rem)] md:[--md-review-footer-bottom:0px]">
        {children}
      </main>
      {pathname === '/profile' && <footer className="md:pl-20 pb-[var(--md-mobile-nav-height,6rem)] md:pb-4 text-center text-xs text-[var(--md-on-surface-variant)]">
        {/* Never auto-prefetch: offline shell forbids stray RSC fetches, and
            legal pages are not on the critical navigation path. */}
        <Link
          className="hover:text-[var(--md-primary)] hover:underline"
          href="/privacy"
          prefetch={false}
        >
          Privacy
        </Link>
        <span aria-hidden="true" className="mx-2">&middot;</span>
        <Link
          className="hover:text-[var(--md-primary)] hover:underline"
          href="/terms"
          prefetch={false}
        >
          Terms
        </Link>
      </footer>}
    </>
  ) : (
    <>
      <SkipToMainContent />
      <ConnectionBanner />
      <div className="sticky top-0 z-50 border-b border-[var(--md-outline-variant)] bg-[var(--md-surface)]/90 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between">
          <div className="text-xs font-semibold tracking-wide text-[var(--md-on-surface-variant)]">
            Experimental
          </div>
          <Link
            href="/"
            prefetch={false}
            className="text-sm text-[var(--md-on-surface-variant)] hover:text-[var(--md-primary)]"
          >
            Back to md3
          </Link>
        </div>
      </div>
      <main id="main-content" tabIndex={-1} className="pb-10">
        {children}
      </main>
    </>
  );

  const resolvedSignInMethods: WebSignInMethods = signInMethods ?? {
    google: googleSignIn,
    apple: false,
    email: false,
  };

  return (
    <CohortHostProvider isCohortHost={isCohortHost}>
      <WebSignInMethodsProvider methods={resolvedSignInMethods}>
        {shell}
      </WebSignInMethodsProvider>
    </CohortHostProvider>
  );
}
