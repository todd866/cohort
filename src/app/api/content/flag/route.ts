import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, requireAuthOrExistingGuest } from '@/lib/api-utils';
import { checkUserRateLimit } from '@/lib/rate-limit';
import { createContentFlag, MAX_FLAG_REQUEST_BYTES } from '@/lib/flags/create-content-flag.server';
import { isSameOriginImageRequest, FLAG_IMAGE_MAX_BYTES } from '@/lib/flags/image-contract';
import { offlineOwnerMismatchResponse } from '@/lib/offline/owner-mismatch';

const PRIVATE_HEADERS = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie',
} as const;

function privateResponse(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', PRIVATE_HEADERS['Cache-Control']);
  response.headers.append('Vary', 'Cookie');
  return response;
}

function json(body: unknown, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: { ...PRIVATE_HEADERS, ...headers },
  });
}

async function readBoundedJson(request: NextRequest): Promise<unknown> {
  const limit = request.headers.get('x-flag-image-upload') === '1' ? Math.ceil(FLAG_IMAGE_MAX_BYTES * 4 / 3) + 16_384 : MAX_FLAG_REQUEST_BYTES;
  const declaredLength = request.headers.get('content-length');
  if (
    declaredLength !== null
    && Number.isFinite(Number(declaredLength))
    && Number(declaredLength) > limit
  ) {
    throw new RangeError('Flag request is too large');
  }

  const reader = request.body?.getReader();
  if (!reader) return JSON.parse('');
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > limit) {
      await reader.cancel();
      throw new RangeError('Flag request is too large');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  if (totalBytes > MAX_FLAG_REQUEST_BYTES && (!isRecord(parsed) || !parsed.imageUpload)) throw new RangeError('Flag request is too large');
  return parsed;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * POST /api/content/flag
 * Record a flag on content - creates a proper issue ticket with audit trail.
 *
 * This route owns cookie identity only: the image-upload pre-gate, the
 * bounded body read, signed-in vs existing-guest selection and the offline
 * owner check. The body contract and every write live in
 * `@/lib/flags/create-content-flag.server`, shared with `POST /api/v1/me/flags`.
 */
export async function POST(request: NextRequest) {
  if (request.headers.get('x-flag-image-upload') === '1') {
    // Authorize and throttle before buffering the larger image body. This does
    // not mint a guest or replace target authorization below.
    if (!isSameOriginImageRequest(request)) return json({ error: 'Same-origin request required' }, 403);
    const uploadAuth = await requireAuthOrExistingGuest();
    if (uploadAuth.response) return privateResponse(uploadAuth.response);
    const uploadLimit = await checkUserRateLimit(uploadAuth.userId, 'flag-image-upload', 10, 60_000);
    if (!uploadLimit.ok) return json({ error: 'Try again shortly' }, 429);
  }
  let rawBody: unknown;
  try {
    rawBody = await readBoundedJson(request);
  } catch (error) {
    if (error instanceof RangeError) {
      return json({ error: 'Flag request is too large' }, 413);
    }
    // Preserve the private endpoint's auth-first behavior when there is no
    // parseable delivery capability to select the existing-guest path.
    const auth = await requireAuth();
    if (auth.response) return privateResponse(auth.response);
    return json({ error: 'Invalid request' }, 400);
  }

  const hasDeliveryIntent = isRecord(rawBody)
    && Object.prototype.hasOwnProperty.call(rawBody, 'deliveryId');
  let userId: string;
  let isAdmin = false;
  let reporterImageTier: string | null = null;
  let publicReporterAccountType: 'authenticated' | 'guest' | undefined;
  if (hasDeliveryIntent) {
    // Write routes may reuse an existing guest, but must never create one.
    const auth = await requireAuthOrExistingGuest();
    if (auth.response) return privateResponse(auth.response);
    userId = auth.userId;
    publicReporterAccountType = auth.isGuest ? 'guest' : 'authenticated';
    if (!auth.isGuest) {
      // The guest-aware helper intentionally exposes no trust role. Re-read the
      // authenticated session only for signed-in callers so admin-authored
      // public flags keep the same trust behavior as private flags. If identity
      // changed between reads, fail closed instead of attributing across users.
      const signedInAuth = await requireAuth();
      if (signedInAuth.response) return privateResponse(signedInAuth.response);
      if (signedInAuth.userId !== userId) {
        return json({ error: 'Authentication required' }, 401);
      }
      isAdmin = signedInAuth.isAdmin === true;
      reporterImageTier = signedInAuth.imageTier ?? null;
    }
  } else {
    // Existing private card/question/component/page behavior remains signed-in
    // only, including the reporter-trust decision for admins.
    const auth = await requireAuth();
    if (auth.response) return privateResponse(auth.response);
    userId = auth.userId;
    isAdmin = auth.isAdmin === true;
    reporterImageTier = auth.imageTier ?? null;
  }

  // A queued flag or image replayed after an account switch must not land on
  // the account whose cookie happens to be current.
  const ownerMismatch = offlineOwnerMismatchResponse(request, { id: userId });
  if (ownerMismatch) return privateResponse(ownerMismatch);

  const result = await createContentFlag({
    userId,
    isAdmin,
    reporterImageTier,
    publicReporterAccountType,
    body: rawBody,
    isSameOriginImageRequest: () => isSameOriginImageRequest(request),
  });
  return json(result.body, result.status, result.headers);
}
