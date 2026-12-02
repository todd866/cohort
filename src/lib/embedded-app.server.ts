import { headers } from 'next/headers';
import { embeddedAppFromHeaders, type EmbeddedAppPlatform } from './embedded-app';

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
