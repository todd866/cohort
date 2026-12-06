// Guard: `server-only` throws outside Next.js (for example in Vitest).
// eslint-disable-next-line @typescript-eslint/no-require-imports
try { require('server-only'); } catch {}

/**
 * Single readiness gate for request-path indexed media queries (`normalizedImageKey`
 * + `FigureServingPolicy` joins).
 *
 * Returns `true` ONLY when:
 *   1. The running release has a non-empty figure serving projection (never an
 *      offline `{}` stub),
 *   2. `FigureServingPolicyMeta` (`id = 'current'`) has `sourceDigest` and
 *      `rowCount` matching the running release's projection + withdrawals, AND
 *   3. `FigureServingPolicyMeta` (`id = 'normalized-image-key-backfill'`) carries
 *      the completion stamp (`sourceDigest = 'complete:v1'`, `rowCount = 0`)
 *      written by the backfill once zero mismatches remain on Card & Question.
 *
 * Cached per process with a short TTL so readiness costs at most one cheap
 * indexed primary-key read per TTL across all request-path media callers
 * (tagged MCQ, cluster, due-backlog, relearn, rereview, Year 4 ranked) — never
 * a per-request query and never a full-table count.
 */

import { AsyncLocalStorage } from 'node:async_hooks';
import { Prisma } from '@prisma/client';
import { prisma as defaultPrisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  currentFigureServingPolicySnapshot,
  FIGURE_SERVING_POLICY_META_ID,
  NORMALIZED_IMAGE_KEY_BACKFILL_COMPLETE_DIGEST,
  NORMALIZED_IMAGE_KEY_BACKFILL_META_ID,
  resetFigureServingPolicySnapshotCacheForTests,
} from './serving-policy-rows';

export const INDEXED_MEDIA_READY_TTL_MS = 15 * 1000;
export const INDEXED_MEDIA_NOT_READY_TTL_MS = 10 * 1000;
export const INDEXED_MEDIA_FAILURE_COOLDOWN_MS = 30 * 1000;

export interface IndexedMediaReadinessClient {
  $queryRaw?: <T = unknown>(query: Prisma.Sql) => Promise<T>;
}

interface ReadinessCacheEntry {
  value: boolean;
  at: number;
  sourceDigest: string;
  epoch: number;
}

interface FailureCooldownEntry {
  startedAt: number;
  until: number;
}

interface ClientReadinessState {
  /** Monotonically incremented on every failure or explicit invalidation. */
  failureEpoch: number;
  /** True only after an indexed attempt that began at the current `failureEpoch` succeeded. */
  verifiedHealthy: boolean;
  /** Token of the single in-flight cold-start or post-failure recovery attempt, if any. */
  inFlightRecoveryToken: symbol | null;
  /** Active failure cooldown window dated from failure completion time. */
  failureCooldown: FailureCooldownEntry | null;
  /** Cached positive/negative readiness verdict scoped to `failureEpoch`. */
  readinessCache: ReadinessCacheEntry | null;
  /** Coalesced in-flight readiness probe scoped to `failureEpoch`. */
  inFlightCheck: { promise: Promise<boolean>; epoch: number } | null;
}

interface RecoveryContextEntry {
  token: symbol;
  readNow: () => number;
}

const recoveryStorage = new AsyncLocalStorage<ReadonlyMap<object, RecoveryContextEntry>>();
let clientStates = new WeakMap<object, ClientReadinessState>();

export type NowInput = number | (() => number);

export interface IndexedMediaFallbackOptions {
  now?: NowInput;
  /** Optional extra readiness predicate run inside the single-flight guard after `isIndexedMediaReady`. */
  extraReady?: (readNow: () => number) => Promise<boolean>;
  /** Optional hook invoked when an indexed attempt fails and enters/updates failure state. */
  onFailure?: () => void;
}

export interface GuardedIndexedMediaAttemptOptions {
  now?: NowInput;
  onFailure?: () => void;
  /** When true, rethrows the error after recording failure cooldown so callers can fall back explicitly. */
  rethrowOnFailure?: boolean;
}

function getState(db: object): ClientReadinessState {
  let state = clientStates.get(db);
  if (!state) {
    state = {
      failureEpoch: 0,
      verifiedHealthy: false,
      inFlightRecoveryToken: null,
      failureCooldown: null,
      readinessCache: null,
      inFlightCheck: null,
    };
    clientStates.set(db, state);
  }
  return state;
}

function getRecoveryContext(db: object): RecoveryContextEntry | undefined {
  return recoveryStorage.getStore()?.get(db);
}

function isCurrentRecoveryOwner(state: ClientReadinessState, db: object): boolean {
  if (state.inFlightRecoveryToken === null) return false;
  return getRecoveryContext(db)?.token === state.inFlightRecoveryToken;
}

function runWithRecoveryContext<T>(
  db: object,
  token: symbol,
  readNow: () => number,
  fn: () => Promise<T>,
): Promise<T> {
  const next = new Map(recoveryStorage.getStore() ?? []);
  next.set(db, { token, readNow });
  return recoveryStorage.run(next, fn);
}

function resolveNowFn(now?: NowInput, db?: object): () => number {
  if (typeof now === 'function') return now;
  if (now !== undefined) return () => now;
  if (db) {
    const inherited = getRecoveryContext(db)?.readNow;
    if (inherited) return inherited;
  }
  return () => Date.now();
}

function isInFailureCooldownState(state: ClientReadinessState, now: number): boolean {
  const cooldown = state.failureCooldown;
  if (!cooldown) return false;
  if (now >= cooldown.startedAt && now < cooldown.until) {
    return true;
  }
  if (now >= cooldown.until) {
    state.failureCooldown = null;
  }
  return false;
}

/**
 * Current failure/invalidation generation for `db`. Increments on every
 * failure or invalidation so callers can discard stale results that began
 * before a newer failure.
 */
export function getIndexedMediaFailureEpoch(
  db: IndexedMediaReadinessClient = defaultPrisma,
): number {
  if (!db) return 0;
  return getState(db).failureEpoch;
}

/**
 * True when `db` is in failure cooldown or another caller currently owns the
 * single-flight recovery attempt for `db`.
 */
export function isIndexedMediaRecoveryBlocked(
  db: IndexedMediaReadinessClient = defaultPrisma,
  now?: NowInput,
): boolean {
  if (!db) return true;
  const state = getState(db);
  const readNow = resolveNowFn(now, db);
  if (isInFailureCooldownState(state, readNow())) return true;
  return !state.verifiedHealthy && state.inFlightRecoveryToken !== null && !isCurrentRecoveryOwner(state, db);
}

interface MetaStampRow {
  id: string;
  sourceDigest: string | null;
  rowCount: number | bigint | string | null;
}

export async function isIndexedMediaReady(
  db: IndexedMediaReadinessClient = defaultPrisma,
  now?: NowInput,
): Promise<boolean> {
  if (!db || typeof db.$queryRaw !== 'function') return false;
  const state = getState(db);
  const readNow = resolveNowFn(now, db);
  const startNow = readNow();
  if (isInFailureCooldownState(state, startNow)) return false;
  if (!state.verifiedHealthy && state.inFlightRecoveryToken !== null && !isCurrentRecoveryOwner(state, db)) {
    return false;
  }

  let expected: ReturnType<typeof currentFigureServingPolicySnapshot>;
  try {
    expected = currentFigureServingPolicySnapshot();
  } catch (error) {
    state.verifiedHealthy = false;
    logger.warn('indexed media readiness check failed: could not build policy snapshot; using fallback filter', {
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }

  const isEmptyProjection = expected.servingKeyCount <= 0 || expected.rows.length === 0;
  const checkEpoch = state.failureEpoch;

  const cached = state.readinessCache;
  if (
    cached
    && cached.epoch === checkEpoch
    && cached.sourceDigest === expected.sourceDigest
    && startNow >= cached.at
    && (!isEmptyProjection || cached.value === false)
  ) {
    const ttl = cached.value ? INDEXED_MEDIA_READY_TTL_MS : INDEXED_MEDIA_NOT_READY_TTL_MS;
    if (startNow - cached.at < ttl) {
      return cached.value;
    }
  }

  if (isEmptyProjection) {
    state.verifiedHealthy = false;
    logger.warn('indexed media unavailable: figure serving index projection is empty; using fallback filter');
    if (state.failureEpoch === checkEpoch) {
      state.readinessCache = { value: false, at: startNow, sourceDigest: expected.sourceDigest, epoch: checkEpoch };
    }
    return false;
  }

  if (state.inFlightCheck && state.inFlightCheck.epoch === checkEpoch) {
    return state.inFlightCheck.promise;
  }

  const checkPromise = (async (): Promise<boolean> => {
    let ready = false;
    try {
      const rows = await db.$queryRaw!<MetaStampRow[]>(Prisma.sql`
        SELECT "id", "sourceDigest", "rowCount"::int AS "rowCount"
        FROM "FigureServingPolicyMeta"
        WHERE "id" IN (${FIGURE_SERVING_POLICY_META_ID}, ${NORMALIZED_IMAGE_KEY_BACKFILL_META_ID})
      `);
      const byId = new Map<string, MetaStampRow>();
      for (const row of rows ?? []) {
        if (row && typeof row.id === 'string') byId.set(row.id, row);
      }
      const policyRow = byId.get(FIGURE_SERVING_POLICY_META_ID);
      const backfillRow = byId.get(NORMALIZED_IMAGE_KEY_BACKFILL_META_ID);
      const policyReady =
        policyRow != null
        && policyRow.sourceDigest === expected.sourceDigest
        && Number(policyRow.rowCount ?? 0) === expected.rows.length;
      const backfillReady =
        backfillRow != null
        && backfillRow.sourceDigest === NORMALIZED_IMAGE_KEY_BACKFILL_COMPLETE_DIGEST
        && Number(backfillRow.rowCount ?? -1) === 0;
      ready = policyReady && backfillReady;
      if (!ready) {
        state.verifiedHealthy = false;
        logger.warn('indexed media not ready; using tier- and withdrawal-aware fallback filter', {
          policyReady,
          backfillReady,
          expectedRowCount: expected.rows.length,
          metaRowCount: policyRow ? Number(policyRow.rowCount ?? 0) : null,
          backfillDigest: backfillRow?.sourceDigest ?? null,
        });
      }
    } catch (error) {
      state.verifiedHealthy = false;
      logger.warn('indexed media readiness check failed; using tier- and withdrawal-aware fallback filter', {
        error: error instanceof Error ? error.message : String(error),
      });
      ready = false;
    }

    const finishedNow = readNow();
    if (state.failureEpoch !== checkEpoch || isInFailureCooldownState(state, finishedNow)) {
      return false;
    }
    state.readinessCache = { value: ready, at: finishedNow, sourceDigest: expected.sourceDigest, epoch: checkEpoch };
    return ready;
  })();

  const entry = { promise: checkPromise, epoch: checkEpoch };
  state.inFlightCheck = entry;
  try {
    return await checkPromise;
  } finally {
    if (state.inFlightCheck === entry) {
      state.inFlightCheck = null;
    }
  }
}

/**
 * Clear the cached readiness verdict and any active failure cooldown for `db`
 * so the next request re-probes `FigureServingPolicyMeta` fresh.
 */
export function invalidateIndexedMediaReadiness(
  db: IndexedMediaReadinessClient = defaultPrisma,
): void {
  if (!db) return;
  const state = getState(db);
  state.failureEpoch += 1;
  state.verifiedHealthy = false;
  state.inFlightRecoveryToken = null;
  state.failureCooldown = null;
  state.readinessCache = null;
  state.inFlightCheck = null;
}

/**
 * Record an indexed-media query failure for `db`: advances the failure epoch,
 * invalidates any cached positive verdict and healthy state, and starts a short
 * failure cooldown during which callers go straight to the fallback with no
 * readiness probe and no indexed attempt.
 *
 * Returns `true` when this call opens a new cooldown window (so callers log at
 * most once per cooldown) and `false` if a cooldown was already active.
 */
export function recordIndexedMediaFailure(
  db: IndexedMediaReadinessClient = defaultPrisma,
  now: number = Date.now(),
): boolean {
  if (!db) return false;
  const state = getState(db);
  state.failureEpoch += 1;
  state.verifiedHealthy = false;
  state.readinessCache = null;
  state.inFlightCheck = null;
  if (isInFailureCooldownState(state, now)) {
    return false;
  }
  state.failureCooldown = {
    startedAt: now,
    until: now + INDEXED_MEDIA_FAILURE_COOLDOWN_MS,
  };
  return true;
}

function normalizeFallbackOptions(
  nowOrOptions?: NowInput | IndexedMediaFallbackOptions,
): IndexedMediaFallbackOptions {
  if (nowOrOptions === undefined) return {};
  if (typeof nowOrOptions === 'number' || typeof nowOrOptions === 'function') {
    return { now: nowOrOptions };
  }
  return nowOrOptions;
}

/**
 * Execute `runAttempt` under the shared failure cooldown, single-flight
 * recovery, and failure-epoch healthy-state guard without re-probing
 * `FigureServingPolicyMeta` (for callers that already checked readiness or
 * run nested inside an outer recovery context).
 */
export async function runGuardedIndexedMediaAttempt<T>(
  db: IndexedMediaReadinessClient,
  runAttempt: () => Promise<T>,
  runFallback: () => Promise<T>,
  options: GuardedIndexedMediaAttemptOptions = {},
): Promise<T> {
  if (!db || typeof db.$queryRaw !== 'function') {
    return await runFallback();
  }
  const state = getState(db);
  const readNow = resolveNowFn(options.now, db);
  if (isInFailureCooldownState(state, readNow())) {
    return await runFallback();
  }

  const alreadyOwnsRecovery = isCurrentRecoveryOwner(state, db);
  const needsSingleFlight = !state.verifiedHealthy && !alreadyOwnsRecovery;
  let recoveryToken: symbol | null = null;
  if (needsSingleFlight) {
    if (state.inFlightRecoveryToken !== null) {
      return await runFallback();
    }
    recoveryToken = Symbol('indexed-media-recovery');
    state.inFlightRecoveryToken = recoveryToken;
  }

  const execute = async (): Promise<T> => {
    const startEpoch = state.failureEpoch;
    try {
      const result = await runAttempt();
      if (
        recoveryToken !== null
        && state.inFlightRecoveryToken === recoveryToken
        && state.failureEpoch === startEpoch
        && !isInFailureCooldownState(state, readNow())
      ) {
        state.verifiedHealthy = true;
      }
      return result;
    } catch (error) {
      const enteredCooldown = recordIndexedMediaFailure(db, readNow());
      options.onFailure?.();
      if (enteredCooldown) {
        logger.warn('indexed media query failed; entering failure cooldown and retrying once on fallback', {
          cooldownMs: INDEXED_MEDIA_FAILURE_COOLDOWN_MS,
          error: error instanceof Error ? error.message : String(error),
        });
      }
      if (options.rethrowOnFailure) {
        throw error;
      }
      return await runFallback();
    } finally {
      if (recoveryToken !== null && state.inFlightRecoveryToken === recoveryToken) {
        state.inFlightRecoveryToken = null;
      }
    }
  };

  return recoveryToken !== null
    ? runWithRecoveryContext(db, recoveryToken, readNow, execute)
    : execute();
}

/**
 * Execute `runIndexed` when `enabled` and `isIndexedMediaReady(db)` (plus any
 * optional `extraReady` check such as Year 4 score availability) passes; if
 * the indexed query throws, open a failure cooldown dated from the FAILURE time
 * (logging once per cooldown) and retry once on `runFallback` for this request.
 *
 * A late success from a request that started before a newer failure (lower
 * `failureEpoch`) never marks the client healthy again. Before an indexed query
 * succeeds at the current epoch (cold start or recovery after cooldown), the
 * probe + indexed attempt is single-flighted: while one recovery attempt is in
 * flight or a failure cooldown is active, overlapping callers go straight to
 * `runFallback` with zero readiness probes, zero indexed attempts, and zero
 * extra warnings.
 */
export async function runWithIndexedMediaFallback<T>(
  db: IndexedMediaReadinessClient,
  enabled: boolean,
  runIndexed: () => Promise<T>,
  runFallback: () => Promise<T>,
  nowOrOptions?: NowInput | IndexedMediaFallbackOptions,
): Promise<T> {
  if (!enabled || !db || typeof db.$queryRaw !== 'function') {
    return await runFallback();
  }
  const options = normalizeFallbackOptions(nowOrOptions);
  const state = getState(db);
  const readNow = resolveNowFn(options.now, db);
  if (isInFailureCooldownState(state, readNow())) {
    return await runFallback();
  }

  const alreadyOwnsRecovery = isCurrentRecoveryOwner(state, db);
  const needsSingleFlight = !state.verifiedHealthy && !alreadyOwnsRecovery;
  let recoveryToken: symbol | null = null;
  if (needsSingleFlight) {
    if (state.inFlightRecoveryToken !== null) {
      return await runFallback();
    }
    recoveryToken = Symbol('indexed-media-recovery');
    state.inFlightRecoveryToken = recoveryToken;
  }

  const execute = async (): Promise<T> => {
    const startEpoch = state.failureEpoch;
    try {
      const ready = await isIndexedMediaReady(db, readNow);
      const extraReady = ready && (options.extraReady ? await options.extraReady(readNow) : true);
      if (extraReady && state.failureEpoch === startEpoch && !isInFailureCooldownState(state, readNow())) {
        try {
          const result = await runIndexed();
          if (
            recoveryToken !== null
            && state.inFlightRecoveryToken === recoveryToken
            && state.failureEpoch === startEpoch
            && !isInFailureCooldownState(state, readNow())
          ) {
            state.verifiedHealthy = true;
          }
          return result;
        } catch (error) {
          const enteredCooldown = recordIndexedMediaFailure(db, readNow());
          options.onFailure?.();
          if (enteredCooldown) {
            logger.warn('indexed media query failed; entering failure cooldown and retrying once on fallback', {
              cooldownMs: INDEXED_MEDIA_FAILURE_COOLDOWN_MS,
              error: error instanceof Error ? error.message : String(error),
            });
          }
        }
      }
    } finally {
      if (recoveryToken !== null && state.inFlightRecoveryToken === recoveryToken) {
        state.inFlightRecoveryToken = null;
      }
    }
    return await runFallback();
  };

  return recoveryToken !== null
    ? runWithRecoveryContext(db, recoveryToken, readNow, execute)
    : execute();
}

/** Test seam. */
export function resetIndexedMediaReadinessForTests(): void {
  clientStates = new WeakMap<object, ClientReadinessState>();
  resetFigureServingPolicySnapshotCacheForTests();
}
