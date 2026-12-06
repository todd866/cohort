import { isLoopbackRequest, publicRequestUrl } from '@/lib/request-url';

export const EMBEDDED_APP_COOKIE = 'md3-embed';
export const EMBEDDED_APP_QUERY_PARAM = 'app';
export const EMBEDDED_APP_HEADER = 'x-md3-embed';
export const EMBEDDED_APP_DATA_ATTR = 'data-md3-embed';
export const EMBEDDED_APP_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export type EmbeddedAppPlatform = 'ios' | 'macos';

export type EmbeddedAppRequest = Pick<Request, 'url' | 'headers'> & {
  cookies?: { get(name: string): { value: string } | undefined };
};

export function parseEmbeddedApp(value: string | null | undefined): EmbeddedAppPlatform | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'ios' || normalized === 'macos') return normalized;
  return null;
}

export function parseEmbeddedAppFromCookieHeader(
  cookieHeader: string | null | undefined,
): EmbeddedAppPlatform | null {
  if (typeof cookieHeader !== 'string' || !cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const name = trimmed.slice(0, eq).trim();
    if (name !== EMBEDDED_APP_COOKIE) continue;
    const rawValue = trimmed.slice(eq + 1).trim();
    let decoded = rawValue;
    try {
      decoded = decodeURIComponent(rawValue);
    } catch {
      // Keep raw value if malformed percent-encoding.
    }
    const parsed = parseEmbeddedApp(decoded);
    if (parsed) return parsed;
  }
  return null;
}

/**
 * Read embedded-app mode from forwarded proxy header or incoming Cookie header.
 * The proxy header wins over a stale cookie on a fresh `?app=ios|macos` entry.
 */
export function embeddedAppFromHeaders(
  headers: Pick<Headers, 'get'>,
): EmbeddedAppPlatform | null {
  return (
    parseEmbeddedApp(headers.get(EMBEDDED_APP_HEADER))
    ?? parseEmbeddedAppFromCookieHeader(headers.get('cookie'))
  );
}

/**
 * Server-side detector for embedded native WKWebView requests.
 * Checks `?app=ios|macos` first (via publicRequestUrl), then the `md3-embed` cookie.
 */
export function embeddedAppFromRequest(
  request: EmbeddedAppRequest,
  env: Record<string, string | undefined> = process.env,
): EmbeddedAppPlatform | null {
  const fromQuery = parseEmbeddedApp(
    publicRequestUrl(request, env).searchParams.get(EMBEDDED_APP_QUERY_PARAM),
  );
  if (fromQuery) return fromQuery;
  const fromCookies = parseEmbeddedApp(request.cookies?.get(EMBEDDED_APP_COOKIE)?.value);
  if (fromCookies) return fromCookies;
  return parseEmbeddedAppFromCookieHeader(request.headers.get('cookie'));
}

/**
 * Use `Secure` for the embedded-app cookie over HTTPS and in non-loopback
 * production deployments, while allowing plain HTTP on developer loopback
 * (WebKit drops `Secure` cookies on `http://localhost`).
 */
export function embeddedAppCookieSecure(
  request: Pick<Request, 'url' | 'headers'>,
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (publicRequestUrl(request, env).protocol === 'https:') return true;
  return env.NODE_ENV === 'production' && !isLoopbackRequest(request, env);
}

export function embeddedAppCookieOptions(
  request: Pick<Request, 'url' | 'headers'>,
  env: Record<string, string | undefined> = process.env,
) {
  return {
    path: '/' as const,
    maxAge: EMBEDDED_APP_MAX_AGE_SECONDS,
    sameSite: 'lax' as const,
    secure: embeddedAppCookieSecure(request, env),
    httpOnly: false,
  };
}

/**
 * Client-side platform detector for embedded native WKWebView sessions.
 * Checks `?app=ios|macos`, the first-party `md3-embed` cookie, and the SSR
 * `data-md3-embed` attribute on `<html>`.
 */
export function embeddedAppPlatform(): EmbeddedAppPlatform | null {
  if (typeof window !== 'undefined') {
    try {
      const fromQuery = parseEmbeddedApp(
        new URLSearchParams(window.location.search).get(EMBEDDED_APP_QUERY_PARAM),
      );
      if (fromQuery) return fromQuery;
    } catch {
      // Ignore malformed location state.
    }
  }
  if (typeof document !== 'undefined') {
    const fromCookie = parseEmbeddedAppFromCookieHeader(document.cookie);
    if (fromCookie) return fromCookie;
    const fromAttr = parseEmbeddedApp(
      document.documentElement?.getAttribute(EMBEDDED_APP_DATA_ATTR),
    );
    if (fromAttr) return fromAttr;
  }
  return null;
}

/** True when running inside the native iOS or macOS WKWebView app. */
export function isEmbeddedApp(): boolean {
  return embeddedAppPlatform() !== null;
}

const IN_APP_BROWSER_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/FBAN|FBAV|FBIOS|FB_IAB|Messenger/i, 'Facebook / Messenger'],
  [/Instagram/i, 'Instagram'],
  [/WhatsApp/i, 'WhatsApp'],
  [/LinkedInApp/i, 'LinkedIn'],
  [/Snapchat/i, 'Snapchat'],
  [/\bLine\//i, 'LINE'],
  [/BytedanceWebview|Musical_ly|TikTok/i, 'TikTok'],
  [/MicroMessenger/i, 'WeChat'],
  [/\bTwitter\b/i, 'X'],
];

/**
 * Identify embedded third-party in-app WebViews (WhatsApp, Messenger, Instagram,
 * Android `; wv)`, iOS WebView without Safari) that Google OAuth rejects with
 * `403 disallowed_useragent`. Returns a short label or `null` for real browsers.
 */
export function detectInAppBrowser(userAgent: string | null | undefined): string | null {
  if (typeof userAgent !== 'string' || userAgent.length === 0) return null;
  for (const [pattern, label] of IN_APP_BROWSER_PATTERNS) {
    if (pattern.test(userAgent)) return label;
  }
  if (/Android/i.test(userAgent) && /;\s*wv\)/i.test(userAgent)) {
    return 'in-app browser';
  }
  if (
    /(iPhone|iPad|iPod)/i.test(userAgent)
    && /AppleWebKit/i.test(userAgent)
    && !/Safari\//i.test(userAgent)
    && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(userAgent)
  ) {
    return 'in-app browser';
  }
  return null;
}

/** True when running inside a social/messaging in-app browser on the client. */
export function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return detectInAppBrowser(navigator.userAgent) !== null;
}
