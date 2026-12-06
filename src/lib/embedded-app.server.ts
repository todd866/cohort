import { headers } from 'next/headers';
import {
  detectInAppBrowser,
  embeddedAppFromHeaders,
  type EmbeddedAppPlatform,
} from './embedded-app';

/**
 * Read embedded-app mode in a Server Component. Fails open to `null` when
 * called outside a Next.js request context (e.g. direct unit tests).
 */
export async function getServerEmbeddedApp(): Promise<EmbeddedAppPlatform | null> {
  try {
    return embeddedAppFromHeaders(await headers());
  } catch {
    return null;
  }
}

/**
 * Read in-app WebView identity from the incoming User-Agent header. Fails open
 * to `null` outside a Next.js request context.
 */
export async function getServerInAppBrowser(): Promise<string | null> {
  try {
    return detectInAppBrowser((await headers()).get('user-agent'));
  } catch {
    return null;
  }
}
