import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Analytics } from "@vercel/analytics/next";
import localFont from "next/font/local";
import "./globals.css";
import "katex/dist/katex.min.css";
import { sessionPreloadBootstrap } from "@/lib/review/session-preload";
import { swRegistrationBootstrap } from "@/lib/offline/sw-registration";
import { Providers } from "@/components/Providers";
import { webSignInMethods } from "@/lib/web-sign-in-methods.server";
import { AppShell } from "@/components/AppShell";
import { OfflineShellWarm } from "@/components/OfflineShellWarm";
import { buildWebManifest } from "@/lib/offline/manifest";
import { detectInstitutionFromHostname } from "@/lib/institution";
import { hasGuestUserCookie } from "@/lib/guest-user-cookie";
import { isVercelAnalyticsEnabled } from "@/lib/analytics-config";
import { FirstTouchCapture } from "@/components/FirstTouchCapture";
import { StandaloneTitle } from "@/components/StandaloneTitle";
import { embeddedAppFromHeaders } from "@/lib/embedded-app";
import { MD3_ICON_VERSION } from "@/lib/brand/md3-mark";
import { COHORT_ICON_VERSION } from "@/lib/brand/cohort-mark";

/**
 * Self-hosted instead of `geist/font/*`, and deliberately NOT preloaded.
 *
 * Vercel appends a deployment id to every asset. Next preloaded the font at the
 * CURRENT deployment id, while the `@font-face` inside the CSS still carried the
 * PREVIOUS one (an unchanged CSS chunk restored from Next's build cache keeps
 * its baked-in `?dpl`). Two URLs, identical bytes: Chrome downloaded both and
 * warned "preloaded using link preload but not used" — 137.7 KB wasted on every
 * cold load, 18% of the page's transfer.
 *
 * Owning the files removes the mismatch. `preload: false` means the font is
 * discovered when the (render-blocking) CSS parses, which costs nothing here,
 * and only one copy is ever fetched. `adjustFontFallback` keeps a metric-matched
 * fallback so the swap does not shift layout — CLS must stay 0.
 */
const geistSans = localFont({
  src: "./fonts/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
});

export async function generateMetadata(): Promise<Metadata> {
  const headersList = await headers();
  const host = headersList.get("host") ?? "";
  const institution = detectInstitutionFromHostname(host);
  const embeddedApp = embeddedAppFromHeaders(headersList);

  const isCohort = institution === "usmle";
  const title = isCohort ? "cohort.md" : "md3";
  const description = isCohort
    ? "USMLE Step 1 preparation with free practice questions, explanations, and targeted review."
    : "Clinical learning platform for medical students";

  return {
    title,
    description,
    keywords: isCohort
      ? ["USMLE", "Step 1", "medical education", "spaced repetition", "USMLE prep", "clinical vignettes"]
      : ["medicine", "medical school", "clinical rotations", "spaced repetition", "medical education"],
    openGraph: { title, description, type: "website" },
    // Installable to the homescreen on the plain website; omitted inside the
    // native WKWebView app so the page does not advertise PWA installation.
    ...(embeddedApp
      ? {}
      : {
          manifest: "/manifest.webmanifest",
          appleWebApp: { capable: true, title, statusBarStyle: "default" as const },
        }),
    icons: {
      // iOS ignores the manifest for Add to Home Screen and reads this instead.
      apple: isCohort ? `/icons/cohort-apple-touch.png?v=${COHORT_ICON_VERSION}` : `/icons/md3-apple-touch.png?v=${MD3_ICON_VERSION}`,
    },
  };
}

export async function generateViewport(): Promise<Viewport> {
  const headersList = await headers();
  // Read the brand colour from the manifest builder rather than repeating the
  // literal: an installed app's theme colour and its manifest disagreeing would
  // show as a seam between the splash screen and the status bar.
  const { theme_color } = buildWebManifest(headersList.get("host") ?? "");
  return {
    themeColor: theme_color,
    // The installed app runs without browser chrome, so the status bar area is
    // ours to paint.
    viewportFit: "cover",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const headersList = await headers();
  const isCohortHost = detectInstitutionFromHostname(headersList.get("host") ?? "") === "usmle";
  const embeddedApp = embeddedAppFromHeaders(headersList);
  // Pure cookie read, no database work. This layout is already dynamic, so
  // answering "could anything need importing?" here costs nothing and lets the
  // client skip a no-op authenticated round trip on every steady-state load.
  const guestClaimPending = await hasGuestUserCookie();
  const baseSignInMethods = webSignInMethods();
  const signInMethods = {
    ...baseSignInMethods,
    google: baseSignInMethods.google && !embeddedApp,
  };

  return (
    <html lang="en" suppressHydrationWarning data-md3-embed={embeddedApp ?? undefined} className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        {/*
          The deploy that rendered this page. When a new service worker takes
          control, the page reloads only if the worker is from a different build
          (src/lib/offline/sw-registration.ts).
        */}
        <meta name="md3-build" content={process.env.MD3_BUILD_SHA ?? ''} />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const theme = localStorage.getItem('theme');
                if (theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                  document.documentElement.classList.add('dark');
                }
              } catch (e) {}
            `,
          }}
        />
        {/*
          One-release cleanup for the retired session preload. The old head
          request could write ServeDecision/exposure rows even when React later
          rejected its response. This script only removes legacy browser state.
        */}
        <script dangerouslySetInnerHTML={{ __html: sessionPreloadBootstrap() }} />
        {embeddedApp ? null : (
          <script
            dangerouslySetInnerHTML={{ __html:
              process.env.NODE_ENV === 'production'
                ? swRegistrationBootstrap()
                : "try{var sw=navigator.serviceWorker;if(sw&&typeof sw.getRegistrations==='function'){sw.getRegistrations().then(function(r){r.forEach(function(reg){reg.unregister()})}).catch(function(){})}}catch(e){}"
            }}
          />
        )}
      </head>
      <body
        className="antialiased min-h-screen"
      >
        <Providers guestClaimPending={guestClaimPending}>
          <AppShell isCohortHost={isCohortHost} googleSignIn={signInMethods.google} signInMethods={signInMethods}>{children}</AppShell>
          {/* Inside Providers: it reads the session to bind the offline pack to
              an account, and useSession outside the provider is undefined. */}
          <OfflineShellWarm isCohortHost={isCohortHost} embeddedApp={Boolean(embeddedApp)} />
          {/* Capture only after the provider has installed the identity barrier. */}
          {isCohortHost ? null : <FirstTouchCapture />}
        </Providers>
        <StandaloneTitle brand={isCohortHost ? "cohort.md" : "md3"} embeddedApp={Boolean(embeddedApp)} />
        {isVercelAnalyticsEnabled() ? <Analytics /> : null}
      </body>
    </html>
  );
}
