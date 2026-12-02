import crypto from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import { describeError } from './describe-error.mjs';

// SHA-256 of hostname|port|database|username for the reviewed MD3 production
// target. Credentials and query parameters are deliberately excluded, so
// password rotation does not change the attestation. The scheme is excluded
// too (2 Dec 2026 review): postgres:// and postgresql:// name the same
// endpoint, and hashing the spelling let the other one miss the fingerprint.
//
// 2026-11-27: production moved from Neon to standard Postgres on the VPS
// (895858ec0). The reviewed endpoints are the local SSH-tunnel ports on this
// Mac: 15432 (pooled app traffic) and 15433 (direct/unpooled migration lane).
// The hostname-equality guard below compares host AND port for the same
// reason: both tunnels share 127.0.0.1 and only the port separates the lanes.
// The M2 reaches the same server on 15434/15435; those are not attested here.
export const EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256 =
  'dfb50682ee6f7e0c5fd70a9f2f1ec86a23cf45a318493da2ae66936660be4716';
export const EXPECTED_PRODUCTION_DATABASE_UNPOOLED_TARGET_SHA256 =
  '20d2a2188ee0935fcd3fd78b8fca319e24967b48d3703e0554572170f1beb069';

export function fingerprintDatabaseTarget(databaseUrl) {
  let parsed;
  try {
    parsed = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL is not a valid URL');
  }
  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new Error('DATABASE_URL must use postgres:// or postgresql://');
  }
  const canonical = [
    parsed.hostname.toLowerCase(),
    parsed.port || '5432',
    parsed.pathname.replace(/^\//, ''),
    decodeURIComponent(parsed.username),
  ].join('|');
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

export function verifyProductionDatabaseTarget(
  databaseUrl,
  expectedFingerprint = EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256,
) {
  if (!databaseUrl) throw new Error('DATABASE_URL is required for production migration verification');
  const actual = fingerprintDatabaseTarget(databaseUrl);
  if (actual !== expectedFingerprint) {
    throw new Error('DATABASE_URL does not match the reviewed MD3 production database target');
  }
  return true;
}

export function verifyProductionDatabaseTargets({
  databaseUrl,
  databaseUrlUnpooled,
  expectedPooledFingerprint = EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256,
  expectedUnpooledFingerprint = EXPECTED_PRODUCTION_DATABASE_UNPOOLED_TARGET_SHA256,
}) {
  verifyProductionDatabaseTarget(databaseUrl, expectedPooledFingerprint);
  try {
    verifyProductionDatabaseTarget(databaseUrlUnpooled, expectedUnpooledFingerprint);
  } catch (error) {
    throw new Error(
      `DATABASE_URL_UNPOOLED does not match the reviewed direct production target: ${
        describeError(error)
      }`,
    );
  }
  const pooledEndpoint = new URL(databaseUrl);
  const unpooledEndpoint = new URL(databaseUrlUnpooled);
  if (
    pooledEndpoint.hostname === unpooledEndpoint.hostname
    && (pooledEndpoint.port || '5432') === (unpooledEndpoint.port || '5432')
  ) {
    throw new Error('DATABASE_URL_UNPOOLED must use the reviewed direct production target, not the pooled host');
  }
  return true;
}

function main() {
  dotenv.config({ path: path.resolve(process.cwd(), '.env.local'), quiet: true });
  dotenv.config({ path: path.resolve(process.cwd(), '.env'), quiet: true });
  if (process.env.DATABASE_URL_LOCAL?.trim()) {
    throw new Error('DATABASE_URL_LOCAL must be unset for a production migration');
  }
  verifyProductionDatabaseTargets({
    databaseUrl: process.env.DATABASE_URL,
    databaseUrlUnpooled: process.env.DATABASE_URL_UNPOOLED,
  });
  console.log('Production pooled application and direct migration target fingerprints verified.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(describeError(error));
    process.exit(1);
  }
}
