import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { ImageSidecar } from '@/lib/images/types';
import { lookupServingSidecar, servingFigureKeys } from './serving-index';
import { ACCESS_TIER_RANK } from './trust';
import { isWithdrawnFigure, WITHDRAWN_FIGURE_KEYS } from './withdrawn-figures';
import {
  getOriginalFigure,
  ORIGINAL_FIGURE_PREFIX,
  originalFigureManifest,
  originalFigureSidecar,
} from './original-figure-manifest';
import { imageKeyIsPromptWithLookup } from './prompt-policy';

export const FIGURE_SERVING_POLICY_META_ID = 'current';
/**
 * Sibling row in `FigureServingPolicyMeta` written by the normalizedImageKey
 * backfill ONLY when zero mismatches remain across both `Card` and `Question`.
 */
export const NORMALIZED_IMAGE_KEY_BACKFILL_META_ID = 'normalized-image-key-backfill';
export const NORMALIZED_IMAGE_KEY_BACKFILL_COMPLETE_DIGEST = 'complete:v1';
export const NORMALIZED_IMAGE_KEY_CURSOR_META_PREFIX = 'normalized-image-key-cursor:';

export function normalizedImageKeyCursorMetaId(table: 'Card' | 'Question'): string {
  return `${NORMALIZED_IMAGE_KEY_CURSOR_META_PREFIX}${table}`;
}

export interface FigureServingPolicyRow {
  imageKey: string;
  minTierRank: number;
  isPromptByDefault: boolean;
  withdrawn: boolean;
}

export interface FigureServingPolicySnapshot {
  rows: FigureServingPolicyRow[];
  /** Number of entries present in the serving index projection (`image-serving.generated.json`). */
  servingKeyCount: number;
  /** Deterministic SHA-256 digest of the canonical sorted policy row set. */
  sourceDigest: string;
}

export interface FigureServingPolicySources {
  servingKeys: readonly string[];
  lookupSidecar: (key: string | undefined) => ImageSidecar | undefined;
  originalKeys: readonly string[];
  resolveOriginalSidecar: (key: string) => ImageSidecar | undefined;
  withdrawnKeys: ReadonlySet<string>;
  isWithdrawn: (key: string) => boolean;
}

const DEFAULT_SOURCES: FigureServingPolicySources = {
  get servingKeys() {
    return servingFigureKeys();
  },
  lookupSidecar: lookupServingSidecar,
  get originalKeys() {
    return (originalFigureManifest?.figures ?? []).map(
      (figure) => `${ORIGINAL_FIGURE_PREFIX}${figure.id}.png`,
    );
  },
  resolveOriginalSidecar: (key: string) => {
    const figure = getOriginalFigure(key);
    return figure && originalFigureManifest
      ? originalFigureSidecar(figure, originalFigureManifest)
      : undefined;
  },
  get withdrawnKeys() {
    return WITHDRAWN_FIGURE_KEYS;
  },
  isWithdrawn: isWithdrawnFigure,
};

/**
 * Project the exact server-side policy rows for `FigureServingPolicy` from the
 * serving index, active reviewed originals, and withdrawal registry.
 *
 * Parity invariants with `resolveImage` and `imageKeyIsPrompt`:
 * - Superseded `/figures/originals/*` entries absent from `getOriginalFigure`
 *   are omitted unless withdrawn (so SQL treats them as unindexed/unresolvable).
 * - Withdrawn keys are always present with `withdrawn = true` even when they
 *   have no sidecar (e.g. a future withdrawn `/figures/litfl/*` key), with
 *   `isPromptByDefault = true` when no sidecar exists (fail-closed parity with
 *   `imageKeyIsPrompt`).
 */
export function buildFigureServingPolicyRows(
  sources: FigureServingPolicySources = DEFAULT_SOURCES,
): FigureServingPolicyRow[] {
  const sidecarForKey = (key: string | undefined): ImageSidecar | undefined => {
    if (!key) return undefined;
    if (key.startsWith(ORIGINAL_FIGURE_PREFIX)) {
      return sources.resolveOriginalSidecar(key);
    }
    return sources.lookupSidecar(key);
  };

  const allKeys = new Set<string>([
    ...sources.servingKeys,
    ...sources.originalKeys,
    ...sources.withdrawnKeys,
  ]);

  const rows: FigureServingPolicyRow[] = [];
  for (const imageKey of [...allKeys].sort()) {
    const withdrawn = sources.isWithdrawn(imageKey);
    const sidecar = sidecarForKey(imageKey);
    if (!sidecar) {
      if (!withdrawn) continue;
      rows.push({
        imageKey,
        minTierRank: ACCESS_TIER_RANK['copyright-required'],
        isPromptByDefault: true,
        withdrawn: true,
      });
      continue;
    }
    const tier = sidecar.accessTier ?? 'public';
    rows.push({
      imageKey,
      minTierRank: ACCESS_TIER_RANK[tier],
      isPromptByDefault: imageKeyIsPromptWithLookup(imageKey, sidecarForKey),
      withdrawn,
    });
  }
  return rows;
}

/**
 * Deterministic SHA-256 digest over a canonical sorted policy row list.
 * Any change to the serving index projection, active reviewed originals, or
 * withdrawal registry changes this digest.
 */
export function computeFigureServingPolicyDigest(
  rows: readonly FigureServingPolicyRow[],
): string {
  const hash = createHash('sha256');
  hash.update('figure-serving-policy:v1\n');
  for (const row of rows) {
    hash.update(
      `${row.imageKey}\t${row.minTierRank}\t${row.isPromptByDefault ? 1 : 0}\t${row.withdrawn ? 1 : 0}\n`,
    );
  }
  return hash.digest('hex');
}

export function buildFigureServingPolicySnapshot(
  sources: FigureServingPolicySources = DEFAULT_SOURCES,
): FigureServingPolicySnapshot {
  const servingKeyCount = sources.servingKeys.length;
  const rows = buildFigureServingPolicyRows(sources);
  return {
    rows,
    servingKeyCount,
    sourceDigest: computeFigureServingPolicyDigest(rows),
  };
}

let cachedDefaultSnapshot: FigureServingPolicySnapshot | null = null;

/** Process-memoised snapshot for the running release's serving index + withdrawals. */
export function currentFigureServingPolicySnapshot(): FigureServingPolicySnapshot {
  cachedDefaultSnapshot ??= buildFigureServingPolicySnapshot(DEFAULT_SOURCES);
  return cachedDefaultSnapshot;
}

/** Test seam. */
export function resetFigureServingPolicySnapshotCacheForTests(): void {
  cachedDefaultSnapshot = null;
}

/**
 * Fail closed if the serving index projection is empty (for example an offline
 * `{}` stub generated under `MD3_GENERATED_CONTENT_MODE=offline`).
 */
export function assertNonEmptyFigureServingPolicySnapshot(
  snapshot: Pick<FigureServingPolicySnapshot, 'servingKeyCount'> & {
    rows: readonly FigureServingPolicyRow[];
  },
): void {
  if (snapshot.servingKeyCount <= 0) {
    throw new Error(
      'Refusing to sync FigureServingPolicy from an empty serving index '
      + '(image-serving.generated.json appears to be an offline `{}` stub). '
      + 'Run `npm run images:index:release` (or `npm run images:index`) first.',
    );
  }
  if (snapshot.rows.length === 0) {
    throw new Error('Refusing to sync FigureServingPolicy with zero policy rows.');
  }
}

export interface FigurePolicyWriteTx {
  $executeRaw(query: Prisma.Sql): Promise<number>;
}

export interface FigurePolicyTransactionDb {
  $transaction<T>(
    fn: (tx: FigurePolicyWriteTx) => Promise<T>,
    options?: { timeout?: number; maxWait?: number },
  ): Promise<T>;
}

const DEFAULT_BATCH_SIZE = 2000;

export function buildUpsertFigureServingPolicyBatchSql(
  batch: readonly FigureServingPolicyRow[],
): Prisma.Sql {
  const values = batch.map(
    (row) => Prisma.sql`(
      ${row.imageKey}, ${row.minTierRank}::smallint, ${row.isPromptByDefault}, ${row.withdrawn}, now()
    )`,
  );
  return Prisma.sql`
    INSERT INTO "FigureServingPolicy"
      ("imageKey", "minTierRank", "isPromptByDefault", "withdrawn", "syncedAt")
    VALUES ${Prisma.join(values)}
    ON CONFLICT ("imageKey") DO UPDATE SET
      "minTierRank" = EXCLUDED."minTierRank",
      "isPromptByDefault" = EXCLUDED."isPromptByDefault",
      "withdrawn" = EXCLUDED."withdrawn",
      "syncedAt" = EXCLUDED."syncedAt"
  `;
}

export function buildPruneStaleFigureServingPolicySql(
  keptKeys: readonly string[],
): Prisma.Sql {
  if (keptKeys.length === 0) {
    return Prisma.sql`DELETE FROM "FigureServingPolicy"`;
  }
  return Prisma.sql`
    DELETE FROM "FigureServingPolicy" p
    WHERE NOT EXISTS (
      SELECT 1 FROM unnest(${[...keptKeys]}::text[]) AS kept(k)
      WHERE kept.k = p."imageKey"
    )
  `;
}

export function buildUpsertFigureServingPolicyMetaSql(
  sourceDigest: string,
  rowCount: number,
): Prisma.Sql {
  return Prisma.sql`
    INSERT INTO "FigureServingPolicyMeta" ("id", "sourceDigest", "rowCount", "syncedAt")
    VALUES (${FIGURE_SERVING_POLICY_META_ID}, ${sourceDigest}, ${rowCount}::int, now())
    ON CONFLICT ("id") DO UPDATE SET
      "sourceDigest" = EXCLUDED."sourceDigest",
      "rowCount" = EXCLUDED."rowCount",
      "syncedAt" = EXCLUDED."syncedAt"
  `;
}

export function buildUpsertBackfillCompleteStampSql(): Prisma.Sql {
  return Prisma.sql`
    INSERT INTO "FigureServingPolicyMeta" ("id", "sourceDigest", "rowCount", "syncedAt")
    VALUES (
      ${NORMALIZED_IMAGE_KEY_BACKFILL_META_ID},
      ${NORMALIZED_IMAGE_KEY_BACKFILL_COMPLETE_DIGEST},
      0::int,
      now()
    )
    ON CONFLICT ("id") DO UPDATE SET
      "sourceDigest" = EXCLUDED."sourceDigest",
      "rowCount" = EXCLUDED."rowCount",
      "syncedAt" = EXCLUDED."syncedAt"
  `;
}

export function buildUpsertBackfillCursorSql(
  table: 'Card' | 'Question',
  lastProcessedId: string,
  updatedCount: number,
): Prisma.Sql {
  const id = normalizedImageKeyCursorMetaId(table);
  return Prisma.sql`
    INSERT INTO "FigureServingPolicyMeta" ("id", "sourceDigest", "rowCount", "syncedAt")
    VALUES (${id}, ${lastProcessedId}, ${updatedCount}::int, now())
    ON CONFLICT ("id") DO UPDATE SET
      "sourceDigest" = EXCLUDED."sourceDigest",
      "rowCount" = EXCLUDED."rowCount",
      "syncedAt" = EXCLUDED."syncedAt"
  `;
}

export function buildDeleteBackfillCursorSql(table: 'Card' | 'Question'): Prisma.Sql {
  const id = normalizedImageKeyCursorMetaId(table);
  return Prisma.sql`
    DELETE FROM "FigureServingPolicyMeta"
    WHERE "id" = ${id}
  `;
}

/**
 * Atomically upsert every current serving-policy row, prune stale rows, and
 * stamp `FigureServingPolicyMeta` (`id = 'current'`) in one transaction so
 * concurrent readers never see a half-synced or stale lookup table.
 *
 * Refuses to run (before opening any transaction) if the serving index
 * projection is empty (e.g. an offline `{}` stub).
 */
export async function syncFigureServingPolicy(
  db: FigurePolicyTransactionDb,
  options: {
    snapshot?: FigureServingPolicySnapshot;
    sources?: FigureServingPolicySources;
    rows?: readonly FigureServingPolicyRow[];
    servingKeyCount?: number;
    sourceDigest?: string;
    batchSize?: number;
  } = {},
): Promise<{ upserted: number; pruned: number; sourceDigest: string }> {
  const snapshot = options.snapshot
    ?? (options.rows
      ? {
          rows: [...options.rows],
          servingKeyCount: options.servingKeyCount ?? options.rows.length,
          sourceDigest: options.sourceDigest ?? computeFigureServingPolicyDigest(options.rows),
        }
      : buildFigureServingPolicySnapshot(options.sources));

  assertNonEmptyFigureServingPolicySnapshot(snapshot);

  const { rows, sourceDigest } = snapshot;
  const batchSize = Math.max(1, Math.floor(options.batchSize ?? DEFAULT_BATCH_SIZE));
  const pruned = await db.$transaction(
    async (tx) => {
      for (let i = 0; i < rows.length; i += batchSize) {
        const batch = rows.slice(i, i + batchSize);
        if (batch.length > 0) {
          await tx.$executeRaw(buildUpsertFigureServingPolicyBatchSql(batch));
        }
      }
      const deleted = await tx.$executeRaw(
        buildPruneStaleFigureServingPolicySql(rows.map((row) => row.imageKey)),
      );
      await tx.$executeRaw(buildUpsertFigureServingPolicyMetaSql(sourceDigest, rows.length));
      return deleted;
    },
    { timeout: 10 * 60_000, maxWait: 60_000 },
  );
  return { upserted: rows.length, pruned, sourceDigest };
}
