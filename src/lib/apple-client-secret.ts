import crypto from 'node:crypto';

export type AppleClientSecretEnv = Record<string, string | undefined>;

/** Apple accepts ES256 client secrets for at most 6 months; sign for 150 days. */
export const APPLE_CLIENT_SECRET_TTL_SECONDS = 150 * 24 * 60 * 60;

const APPLE_AUDIENCE = 'https://appleid.apple.com';

function encodeBase64UrlJson(value: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}

function normalizePem(raw: string): string {
  return raw.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').trim();
}

/**
 * Resolve Sign in with Apple's client secret synchronously.
 *
 * Uses `APPLE_SECRET` verbatim when set; otherwise signs a 150-day ES256 JWT
 * from `APPLE_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY`
 * using `node:crypto` with IEEE P1363 signature encoding.
 */
export function appleClientSecret(
  env: AppleClientSecretEnv = process.env,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): string | undefined {
  const staticSecret = env.APPLE_SECRET?.trim();
  if (staticSecret) return staticSecret;

  const clientId = env.APPLE_ID?.trim();
  const teamId = env.APPLE_TEAM_ID?.trim();
  const keyId = env.APPLE_KEY_ID?.trim();
  const rawPrivateKey = env.APPLE_PRIVATE_KEY?.trim();

  if (!clientId || !teamId || !keyId || !rawPrivateKey) {
    return undefined;
  }

  const iat = Math.floor(nowSeconds);
  const exp = iat + APPLE_CLIENT_SECRET_TTL_SECONDS;
  const header = encodeBase64UrlJson({ alg: 'ES256', kid: keyId });
  const payload = encodeBase64UrlJson({
    iss: teamId,
    iat,
    exp,
    aud: APPLE_AUDIENCE,
    sub: clientId,
  });
  const signingInput = `${header}.${payload}`;
  const key = normalizePem(rawPrivateKey);

  try {
    const signature = crypto
      .sign('sha256', Buffer.from(signingInput, 'utf8'), {
        key,
        dsaEncoding: 'ieee-p1363',
      })
      .toString('base64url');
    return `${signingInput}.${signature}`;
  } catch {
    return undefined;
  }
}

/** Decode a JWT payload without verification and return its numeric `exp` claim, or null. */
export function appleSecretExpiry(jwt: string | null | undefined): number | null {
  if (typeof jwt !== 'string') return null;
  const parts = jwt.split('.');
  if (parts.length !== 3 || !parts[1]) return null;
  try {
    const decoded = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as unknown;
    if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) return null;
    const exp = (decoded as { exp?: unknown }).exp;
    return typeof exp === 'number' && Number.isFinite(exp) ? exp : null;
  } catch {
    return null;
  }
}
