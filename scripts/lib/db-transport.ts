import { isNeonDatabaseUrl, type ResolvedDatabaseTarget } from '../../src/lib/database-target';
import { resolveNeonConnectionTimeoutMs } from '../../src/lib/neon-connection-timeout';
import {
  EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256,
  EXPECTED_PRODUCTION_DATABASE_UNPOOLED_TARGET_SHA256,
  verifyProductionDatabaseTargets,
} from '../ops/verify-production-db-target.mjs';
import { directPgOptions } from './pg-direct-config.mjs';

interface ScriptDatabaseEnvironment {
  [key: string]: string | undefined;
  DATABASE_URL?: string;
  DATABASE_URL_LOCAL?: string;
  DATABASE_URL_UNPOOLED?: string;
  /** Vercel's documented alias for the same non-pooling endpoint. */
  DATABASE_POSTGRES_URL_NON_POOLING?: string;
  MD3_DB_TRANSPORT?: string;
}

interface ReviewedTargetFingerprints {
  expectedPooledFingerprint?: string;
  expectedUnpooledFingerprint?: string;
}

/** node-postgres pool settings for the attested direct session, minus the URL. */
export type DirectPoolConfig = ReturnType<typeof directPgOptions> & { max: 1 };

export type ScriptDatabaseConnection =
  | {
      adapter: 'neon';
      connectionString: string | undefined;
      /**
       * Connect bound only. A pooled client gets no query deadline: a query
       * rejected client side leaves its backend running behind a socket the
       * pool then reuses.
       */
      connectionTimeoutMillis: number;
      provenance: string;
    }
  | {
      adapter: 'pg';
      connectionString: string | undefined;
      /** Present for the attested production session; absent for the local mirror. */
      pool?: DirectPoolConfig;
      provenance: string;
    };

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1';
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'unknown target-attestation failure';
}

/**
 * Resolve the adapter and one connection target used by a script process.
 *
 * Direct production access is intentionally an exact opt-in. It is attested
 * against both reviewed endpoints and capped at one pool connection so a
 * future fan-out script cannot consume the unpooled connection budget.
 */
export function resolveScriptDatabaseConnection(
  databaseTarget: ResolvedDatabaseTarget,
  env: ScriptDatabaseEnvironment = process.env,
  fingerprints: ReviewedTargetFingerprints = {},
): ScriptDatabaseConnection {
  if (databaseTarget.name === 'local-mirror') {
    return {
      adapter: 'pg',
      connectionString: databaseTarget.connectionString,
      provenance: 'local-mirror · transport: direct-postgres · endpoint: local-mirror',
    };
  }

  const requestedTransport = env.MD3_DB_TRANSPORT?.trim();
  if (!requestedTransport) {
    if (!isNeonDatabaseUrl(databaseTarget.connectionString)) {
      return {
        adapter: 'pg',
        connectionString: databaseTarget.connectionString,
        provenance: 'configured-database · transport: direct-postgres · endpoint: configured',
      };
    }
    return {
      adapter: 'neon',
      connectionString: databaseTarget.connectionString,
      connectionTimeoutMillis: resolveNeonConnectionTimeoutMs(env),
      provenance: 'configured-database · transport: neon-websocket · endpoint: configured',
    };
  }
  if (requestedTransport === 'pg') {
    return {
      adapter: 'pg',
      connectionString: databaseTarget.connectionString,
      provenance: 'configured-database · transport: direct-postgres · endpoint: configured',
    };
  }
  if (requestedTransport !== 'direct') {
    throw new Error('MD3_DB_TRANSPORT must be unset, "pg", or "direct"');
  }

  const directCandidates = [
    ['DATABASE_URL_UNPOOLED', env.DATABASE_URL_UNPOOLED?.trim()],
    ['DATABASE_POSTGRES_URL_NON_POOLING', env.DATABASE_POSTGRES_URL_NON_POOLING?.trim()],
  ].filter((candidate): candidate is [string, string] => Boolean(candidate[1]));

  if (directCandidates.length === 0) {
    throw new Error(
      'MD3_DB_TRANSPORT=direct requires DATABASE_URL_UNPOOLED or '
        + 'DATABASE_POSTGRES_URL_NON_POOLING',
    );
  }

  const expectedPooledFingerprint = fingerprints.expectedPooledFingerprint
    ?? EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256;
  const expectedUnpooledFingerprint = fingerprints.expectedUnpooledFingerprint
    ?? EXPECTED_PRODUCTION_DATABASE_UNPOOLED_TARGET_SHA256;

  // Attest every supplied alias. Silently preferring one would let a stale,
  // mismatched second endpoint survive until a different script chose it.
  for (const [variableName, directUrl] of directCandidates) {
    try {
      verifyProductionDatabaseTargets({
        databaseUrl: databaseTarget.connectionString,
        databaseUrlUnpooled: directUrl,
        expectedPooledFingerprint,
        expectedUnpooledFingerprint,
      });
    } catch (error) {
      throw new Error(`${variableName} failed production target attestation: ${errorMessage(error)}`);
    }
  }

  // pg currently treats sslmode=require as certificate-verifying, but its next
  // major will adopt libpq's weaker meaning. Pin the reviewed direct session to
  // explicit hostname + certificate verification now.
  //
  // A loopback endpoint (the SSH tunnels to the production server: 15432/15433
  // on the M5, 15434/15435 on the M2) is NOT used as a reason to drop TLS. The
  // check only skips the forced upgrade to verify-full, because by design no TLS
  // runs inside the tunnel: the server's certificate cannot match 127.0.0.1 and
  // the reviewed URLs are attested with sslmode=disable, the SSH tunnel being the
  // transport security. Whatever TLS mode the URL carries is left exactly as it
  // is, so a URL that does ask for require or verify-full keeps it.
  //
  // Accepted risk of that design: while a tunnel is down, a local process that
  // binds the tunnel port can ask node-postgres for the cleartext password.
  // Fingerprinting the endpoint cannot see that, because the fingerprint is of
  // the URL, not of the listener.
  const directConnectionUrl = new URL(directCandidates[0][1]);
  if (!isLoopbackHost(directConnectionUrl.hostname)) {
    directConnectionUrl.searchParams.set('sslmode', 'verify-full');
  }

  // TCP keepalive and a query deadline, so a half-open socket after a compute
  // restart fails the step (and the release runner retries it) instead of
  // hanging. See pg-direct-config.mjs.
  return {
    adapter: 'pg',
    connectionString: directConnectionUrl.toString(),
    pool: { ...directPgOptions(), max: 1 },
    provenance: 'configured-database · transport: direct-postgres · endpoint: reviewed-unpooled',
  };
}
