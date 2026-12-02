import type { Adapter } from 'next-auth/adapters';
import { logger } from './logger';

const CONNECTION_TIMEOUT_CODES = new Set(['ETIMEDOUT']);
const CONNECTION_TIMEOUT_MESSAGES = [
  'Connection terminated due to connection timeout',
  'timeout exceeded when trying to connect',
] as const;

/**
 * Neon/pg can wrap an acquisition timeout in an AggregateError or `cause`.
 * Match only the driver's connection-timeout signatures: a generic query
 * timeout is not safe evidence that the database never executed an operation.
 */
export function isConnectionAcquisitionTimeout(error: unknown): boolean {
  const pending: unknown[] = [error];
  const seen = new Set<unknown>();

  while (pending.length > 0) {
    const current = pending.pop();
    if (current == null || seen.has(current)) continue;
    seen.add(current);

    if (typeof current === 'object') {
      const record = current as Record<string, unknown>;
      if (
        typeof record.code === 'string'
        && CONNECTION_TIMEOUT_CODES.has(record.code)
      ) {
        return true;
      }
      const errorMessage = record.message;
      if (
        typeof errorMessage === 'string'
        && CONNECTION_TIMEOUT_MESSAGES.some((message) => errorMessage.includes(message))
      ) {
        return true;
      }
      if (record.cause != null) pending.push(record.cause);
      if (Array.isArray(record.errors)) pending.push(...record.errors);
    }
  }

  return false;
}

/**
 * Retry one explicitly read-only operation after a proven connection-acquire
 * timeout. Callers must not pass mutations: an ambiguous write must never be
 * replayed even though the timeout signatures here normally precede a query.
 */
export async function retryReadAfterConnectionAcquisitionTimeout<T>(
  operation: () => T | PromiseLike<T>,
  logEvent: string,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (!isConnectionAcquisitionTimeout(error)) throw error;
    logger.warn(logEvent, {
      reason: 'connection-acquisition-timeout',
    });
    return operation();
  }
}

const MOBILE_HASH_TOKEN_PREFIX = 'md3m_';

/**
 * Retry exactly one Auth.js database-session read after a proven connection
 * acquisition timeout, while blocking mobile Bearer token hashes (`md3m_`) from
 * ever acting as NextAuth web cookies.
 */
export function createSessionLookupRetryAdapter(baseAdapter: Adapter): Adapter {
  const getSessionAndUser = baseAdapter.getSessionAndUser;
  if (!getSessionAndUser) return baseAdapter;

  const updateSession = baseAdapter.updateSession;
  const deleteSession = baseAdapter.deleteSession;

  return {
    ...baseAdapter,
    async getSessionAndUser(sessionToken) {
      if (sessionToken.startsWith(MOBILE_HASH_TOKEN_PREFIX)) return null;
      return retryReadAfterConnectionAcquisitionTimeout(
        () => getSessionAndUser.call(baseAdapter, sessionToken),
        'auth-session-lookup-retry',
      );
    },
    ...(updateSession
      ? {
          async updateSession(session) {
            if (session.sessionToken.startsWith(MOBILE_HASH_TOKEN_PREFIX)) return null;
            return updateSession.call(baseAdapter, session);
          },
        }
      : {}),
    ...(deleteSession
      ? {
          deleteSession(sessionToken: string) {
            if (sessionToken.startsWith(MOBILE_HASH_TOKEN_PREFIX)) return Promise.resolve(undefined);
            return deleteSession.call(baseAdapter, sessionToken);
          },
        }
      : {}),
  };
}
