// Guardrail against running destructive Prisma operations against a non-local
// (i.e. production Neon) database. Added after the deep-dive audit found that
// `prisma-with-env.mjs` passed `--force-reset` / `--accept-data-loss` straight
// through with no protection, and the prod DATABASE_URL is loaded from
// .env.local — so a mistyped `npm run db:push -- --force-reset` could wipe prod.
// See also memory feedback_database_url_local_trap.
//
// Policy: destructive ops are allowed ONLY against a database on a loopback host
// on port 5432, unless the operator sets ALLOW_PROD_DESTRUCTIVE=1 to explicitly
// opt in. Unknown/garbage URLs are treated as non-local (fail safe).
//
// Port 5432 only, never "any loopback port": production is reached from the Macs
// through SSH tunnels on 127.0.0.1 (15432 and 15433 on the M5, 15434 and 15435 on
// the M2). A hostname-only check called those "local", and the reviewed
// fingerprint only caught the one spelling it was pinned from (scheme, host,
// role and database all had to match). Any other loopback port may be a tunnel,
// a forward or a local listener holding the credential, so it is not local.

const DESTRUCTIVE_FLAGS = ['--force-reset', '--accept-data-loss'];

/** The only port a disposable local database is expected on. */
export const LOCAL_DATABASE_PORT = '5432';

/**
 * True if the URL attests as the reviewed MD3 production target (pooled or
 * direct/unpooled). Lives beside the fingerprints so a target rotation updates
 * both guards at once; import kept lazy-free because both modules are .mjs.
 */
import {
  EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256,
  EXPECTED_PRODUCTION_DATABASE_UNPOOLED_TARGET_SHA256,
  fingerprintDatabaseTarget,
} from '../ops/verify-production-db-target.mjs';

export function isReviewedProductionDatabaseUrl(url) {
  try {
    const fingerprint = fingerprintDatabaseTarget(url);
    return (
      fingerprint === EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256
      || fingerprint === EXPECTED_PRODUCTION_DATABASE_UNPOOLED_TARGET_SHA256
    );
  } catch {
    return false;
  }
}

/** True if the prisma argv performs a destructive (data-losing) operation. */
export function isDestructive(args) {
  if (args.some((a) => DESTRUCTIVE_FLAGS.includes(a))) return true;
  // `db push` bypasses the reviewed migration history and can drop/reshape
  // production objects as the datamodel changes. It is allowed only for an
  // explicitly local disposable database (or the emergency override below).
  if (args[0] === 'db' && args[1] === 'push') return true;
  // `prisma migrate reset` drops and recreates the schema.
  if (args[0] === 'migrate' && args[1] === 'reset') return true;
  return false;
}

/**
 * True only if the DATABASE_URL clearly points at a loopback host on port 5432.
 * Fail safe: anything we can't parse as that is treated as remote.
 */
export function isLocalDatabaseUrl(url) {
  if (!url || typeof url !== 'string') return false;
  // The reviewed production target reaches this Mac through local SSH-tunnel
  // ports (127.0.0.1:15432/15433, VPS migration 895858ec0), so a hostname
  // check alone would classify PRODUCTION as a disposable local database and
  // a destructive prisma op would fail open. The reviewed fingerprints outrank
  // the host and port: anything attesting as the production target is production.
  if (isReviewedProductionDatabaseUrl(url)) return false;
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') return false;
  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase(); // strip IPv6 brackets
  const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  return isLoopback && (parsed.port || LOCAL_DATABASE_PORT) === LOCAL_DATABASE_PORT;
}

/**
 * Decide whether a prisma invocation should be blocked.
 * @param {{ args: string[], databaseUrl?: string, override?: boolean }} invocation
 * @returns {{ blocked: boolean, reason: string }}
 */
export function checkDestructiveSafety({ args, databaseUrl, override }) {
  if (!isDestructive(args)) return { blocked: false, reason: '' };
  if (override) return { blocked: false, reason: '' };
  if (isLocalDatabaseUrl(databaseUrl)) return { blocked: false, reason: '' };
  const op = args.join(' ');
  return {
    blocked: true,
    reason:
      `Refusing destructive prisma op (\`${op}\`) against a non-local database.\n` +
      `DATABASE_URL does not point at a local database on port ${LOCAL_DATABASE_PORT}. This guard exists to prevent wiping production.\n` +
      `If you really mean to do this against the current target, re-run with ALLOW_PROD_DESTRUCTIVE=1.`,
  };
}
