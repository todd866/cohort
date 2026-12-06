/**
 * SQL-native scoring primitives.
 *
 * Single source of truth for vector arithmetic in the request path.
 * Vector data NEVER leaves Postgres — these helpers return only
 * (id, score) scalars produced by pgvector operators.
 */

import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { sessionCandidateItemJoinSql } from '@/lib/knowledge/session-candidate-scope';
import { withHnswRuntime } from '@/lib/manifold/hnsw-runtime';
import {
  mergeDualMapScores,
  resolveEmbeddingTarget,
  type DualMapMode,
  type EmbeddingMap,
} from '@/lib/manifold/dual-map';
import {
  LITE_MANIFOLD_DIM,
  STORED_MANIFOLD_DIM,
} from '@/lib/manifold/config';
import { embedContent } from '@/lib/manifold/embeddings';
import {
  SHARED_CATALOG_CARD_SCOPE,
  scopedCardSqlPredicate,
  type CardReadScope,
} from '@/lib/cards/read-repository.server';
import { PRIVATE_SOURCE_FILE_PREFIX } from '@/lib/questions/source-policy';
import { buildDeliverableClipSql } from '@/lib/study/media-review';

export type ClusterCentroidFamily =
  | 'rotation-local'
  | 'canonical-global'
  | 'nonstandard';

const CANONICAL_GLOBAL_CLUSTER_PATTERN = '^cluster-[0-9]+$';

/**
 * Shared SQL-native topology for incremental cluster assignment.
 *
 * All vector columns and aggregates stay in this canonical scoring module;
 * callers receive only counts or scalar assignment rows.
 */
/**
 * The cluster ID sets the AVAILABILITY query needs — and nothing else.
 *
 * That query asks three questions, all of the form "how many clusters of family X
 * does this rotation have?", and it answered them by counting rows in `centroids`.
 * `centroids` is `AS MATERIALIZED`, an optimisation fence, so Postgres genuinely
 * computed AVG over a `subvector` of EVERY card embedding in the database —
 * ~125,000 of them, across all rotations — then discarded every vector and counted
 * the rows.
 *
 * Measured 2026-09-17: ~55 s per call, and identical for a rotation with 6
 * unclustered cards and one with 12, because the cost sits in a preamble that does
 * not depend on the request. One run pinned the instance's whole compute and the
 * owner saw "No cards available"; the 02:00 UTC embedding batch runs it nightly.
 *
 * That the single run pinned the INSTANCE was true of a 1 CU ceiling, which is what
 * was in place when this was measured. The ceiling moved to 4 CU later the same day,
 * so a repeat of the experiment will look milder than this note — the query still
 * costs a core for a minute, and the reason to remove it is unchanged.
 *
 * `COUNT(*) FROM centroids WHERE cluster_id LIKE x` and
 * `COUNT(*) FROM member_clusters WHERE cluster_id LIKE x` are the same number —
 * `centroids` is `member_vectors` GROUPed BY cluster_id, so one row per cluster
 * either way. This is an identity, not an approximation. It simply never touches a
 * vector.
 *
 * NOT filtered by rotation, deliberately: the counts are of clusters anywhere in
 * the corpus, which is what the family choice downstream assumes.
 */
export function clusterAvailabilityCtes(rotation: string): Prisma.Sql {
  return Prisma.sql`
    represented AS MATERIALIZED (
      SELECT c."clusterId" AS cluster_id
      FROM "Card" c
      JOIN card_embeddings ce ON ce.card_id = c.id
      WHERE c.rotation = ${rotation}
        AND c."deletedAt" IS NULL
        AND c."shelvedAt" IS NULL
        AND c."clusterId" IS NOT NULL

      UNION

      SELECT v."clusterId" AS cluster_id
      FROM "Video" v
      JOIN video_embeddings ve ON ve.video_id = v.id
      WHERE v.rotation = ${rotation}
        AND v.published = true
        AND v."clusterId" IS NOT NULL
    ),
    member_clusters AS MATERIALIZED (
      SELECT DISTINCT c."clusterId" AS cluster_id
      FROM "Card" c
      JOIN card_embeddings ce ON ce.card_id = c.id
      WHERE c."deletedAt" IS NULL
        AND c."shelvedAt" IS NULL
        AND c."clusterId" IS NOT NULL

      UNION

      SELECT DISTINCT v."clusterId" AS cluster_id
      FROM "Video" v
      JOIN video_embeddings ve ON ve.video_id = v.id
      WHERE v.published = true
        AND v."clusterId" IS NOT NULL
    )
  `;
}


/**
 * The plan knows the candidate family before it builds centroids. Push that
 * family's cluster-ID predicate into both member scans so Postgres does not
 * subvector/AVG members that candidate_centroids will immediately discard.
 *
 * This intentionally has no rotation predicate. Local and canonical-global
 * centroids are corpus-wide, and the represented check for nonstandard
 * clusters is the same check used after aggregation.
 */
function clusterMemberFamilyPredicate(
  family: ClusterCentroidFamily,
  localPrefix: string,
  memberCluster: Prisma.Sql,
): Prisma.Sql {
  if (family === 'rotation-local') {
    return Prisma.sql`${memberCluster} LIKE ${localPrefix}`;
  }
  if (family === 'canonical-global') {
    return Prisma.sql`${memberCluster} ~ ${CANONICAL_GLOBAL_CLUSTER_PATTERN}`;
  }
  return Prisma.sql`
    EXISTS (
      SELECT 1
      FROM represented r
      WHERE r.cluster_id = ${memberCluster}
    )
    AND ${memberCluster} NOT LIKE ${localPrefix}
    AND ${memberCluster} !~ ${CANONICAL_GLOBAL_CLUSTER_PATTERN}
  `;
}


export function clusterAssignmentTopologyCtes(
  rotation: string,
  family?: ClusterCentroidFamily,
): Prisma.Sql {
  const memberFamilyPredicate = family === undefined
    ? Prisma.empty
    : Prisma.sql`AND ${clusterMemberFamilyPredicate(family, `${rotation}-cluster-%`, Prisma.sql`c."clusterId"`)}`;
  const videoFamilyPredicate = family === undefined
    ? Prisma.empty
    : Prisma.sql`AND ${clusterMemberFamilyPredicate(family, `${rotation}-cluster-%`, Prisma.sql`v."clusterId"`)}`;

  return Prisma.sql`
    represented AS MATERIALIZED (
      SELECT c."clusterId" AS cluster_id
      FROM "Card" c
      JOIN card_embeddings ce ON ce.card_id = c.id
      WHERE c.rotation = ${rotation}
        AND c."deletedAt" IS NULL
        AND c."shelvedAt" IS NULL
        AND c."clusterId" IS NOT NULL

      UNION

      SELECT v."clusterId" AS cluster_id
      FROM "Video" v
      JOIN video_embeddings ve ON ve.video_id = v.id
      WHERE v.rotation = ${rotation}
        AND v.published = true
        AND v."clusterId" IS NOT NULL
    ),
    member_vectors AS MATERIALIZED (
      SELECT
        c."clusterId" AS cluster_id,
        subvector(ce.embedding, 1, 1024)::vector AS runtime_embedding
      FROM "Card" c
      JOIN card_embeddings ce ON ce.card_id = c.id
      WHERE c."deletedAt" IS NULL
        AND c."shelvedAt" IS NULL
        AND c."clusterId" IS NOT NULL
        ${memberFamilyPredicate}

      UNION ALL

      SELECT
        v."clusterId" AS cluster_id,
        subvector(ve.embedding, 1, 1024)::vector AS runtime_embedding
      FROM "Video" v
      JOIN video_embeddings ve ON ve.video_id = v.id
      WHERE v.published = true
        AND v."clusterId" IS NOT NULL
        ${videoFamilyPredicate}
    ),
    centroids AS MATERIALIZED (
      SELECT
        cluster_id,
        AVG(runtime_embedding)::halfvec AS centroid
      FROM member_vectors
      GROUP BY cluster_id
    )
  `;
}

function clusterFamilyPredicate(
  family: ClusterCentroidFamily,
  localPrefix: string,
): Prisma.Sql {
  if (family === 'rotation-local') {
    return Prisma.sql`c.cluster_id LIKE ${localPrefix}`;
  }
  if (family === 'canonical-global') {
    return Prisma.sql`c.cluster_id ~ ${CANONICAL_GLOBAL_CLUSTER_PATTERN}`;
  }
  return Prisma.sql`
    EXISTS (
      SELECT 1
      FROM represented r
      WHERE r.cluster_id = c.cluster_id
    )
    AND c.cluster_id NOT LIKE ${localPrefix}
    AND c.cluster_id !~ ${CANONICAL_GLOBAL_CLUSTER_PATTERN}
  `;
}

/** Build the bounded nearest-centroid plan without returning vector data. */
export function clusterAssignmentPlanSql(options: {
  rotation: string;
  family: ClusterCentroidFamily;
  limit: number;
  cardIds?: readonly string[];
}): Prisma.Sql {
  const { rotation, family, limit, cardIds } = options;
  const localPrefix = `${rotation}-cluster-%`;
  const predicate = clusterFamilyPredicate(family, localPrefix);
  const targetScope = cardIds === undefined
    ? Prisma.empty
    : cardIds.length === 0
      ? Prisma.sql`AND FALSE`
      : Prisma.sql`AND c.id = ANY(${cardIds}::text[])`;

  return Prisma.sql`
    WITH
    ${clusterAssignmentTopologyCtes(rotation, family)},
    targets AS MATERIALIZED (
      SELECT
        c.id AS card_id,
        subvector(ce.embedding, 1, 1024)::halfvec AS embedding
      FROM "Card" c
      JOIN card_embeddings ce ON ce.card_id = c.id
      WHERE c.rotation = ${rotation}
        ${targetScope}
        AND c."deletedAt" IS NULL
        AND c."shelvedAt" IS NULL
        AND c."clusterId" IS NULL
      ORDER BY c.id
      LIMIT ${limit}
    ),
    candidate_centroids AS MATERIALIZED (
      SELECT c.cluster_id, c.centroid
      FROM centroids c
      WHERE ${predicate}
    )
    SELECT
      t.card_id,
      nearest.cluster_id,
      nearest.distance::float8 AS distance
    FROM targets t
    CROSS JOIN LATERAL (
      SELECT
        c.cluster_id,
        t.embedding <=> c.centroid AS distance
      FROM candidate_centroids c
      ORDER BY distance ASC, c.cluster_id ASC
      LIMIT 1
    ) nearest
    ORDER BY t.card_id
  `;
}

export type EmbeddingItemTable =
  | 'card_embeddings'
  | 'question_embeddings'
  | 'video_embeddings'
  | 'courseware_embeddings';

export type EmbeddingItemIdColumn =
  | 'card_id'
  | 'question_id'
  | 'video_id'
  | 'courseware_chunk_id';

const ALLOWED_TABLES: ReadonlyArray<EmbeddingItemTable> = [
  'card_embeddings',
  'question_embeddings',
  'video_embeddings',
  'courseware_embeddings',
];

const ALLOWED_COLUMNS: ReadonlyArray<EmbeddingItemIdColumn> = [
  'card_id',
  'question_id',
  'video_id',
  'courseware_chunk_id',
];

/**
 * Keep the per-concept HNSW queries below the Neon pool's connection ceiling.
 *
 * A session build scores cards and questions concurrently. With ~116 concepts,
 * unbounded Promise.all previously attempted 230+ queries from one isolate and
 * starved unrelated review writes of connections. Three scoring queries leave
 * headroom for the other reads in bulkFetchCandidates while still completing a
 * normal scoring pass in a few seconds.
 */
export const TOP_K_QUERY_CONCURRENCY = 3;

/**
 * Concepts per top-K query. The old value was effectively 1 and it cost a
 * session build tens of seconds; see the comment in
 * scoreItemsAgainstConceptsTopK for the measurement. Kept well under the bind
 * parameter ceiling, and small enough that one failed batch retries cheaply.
 */
export const TOP_K_CONCEPTS_PER_QUERY = 16;

/**
 * Split `items` into the fewest chunks of at most `maxPerChunk`, as evenly as
 * possible (sizes differ by at most one), preserving order.
 *
 * Fixed-size slicing left a lone concept whenever the count was 16k+1 (PAAM
 * 113, CC 129, PWH 49). A single-row VALUES list lets the planner treat the
 * search vector as a constant, and for PAAM and CC it then chose a parallel
 * seq scan plus a full sort of every card vector, detoasting 1.35 GB per call:
 * 491 calls averaging 50 s in 12.5 days (2026-09-30). EXPLAIN the same day:
 * lists of 2 to 16 concepts all plan like 16; only the one-row list changes.
 */
export function balancedChunks<T>(items: readonly T[], maxPerChunk: number): T[][] {
  if (items.length === 0) return [];
  const chunkCount = Math.ceil(items.length / Math.max(1, maxPerChunk));
  const baseSize = Math.floor(items.length / chunkCount);
  const largerChunks = items.length % chunkCount;
  const chunks: T[][] = [];
  let start = 0;
  for (let i = 0; i < chunkCount; i++) {
    const size = baseSize + (i < largerChunks ? 1 : 0);
    chunks.push(items.slice(start, start + size));
    start += size;
  }
  return chunks;
}

class AsyncSemaphore {
  private active = 0;
  private readonly waiters: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(operation: () => Promise<T>, onAcquire?: (active: number) => void): Promise<T> {
    await this.acquire();
    onAcquire?.(this.active);
    try {
      return await operation();
    } finally {
      this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.active < this.limit) {
      this.active += 1;
      return;
    }

    await new Promise<void>((resolve) => {
      this.waiters.push(resolve);
    });
  }

  private release(): void {
    const next = this.waiters.shift();
    if (next) {
      // Hand the released slot directly to the oldest waiter. `active` stays
      // unchanged, so a newly arriving operation cannot jump the queue.
      next();
      return;
    }
    this.active -= 1;
  }
}

// Module-global so overlapping card/question/video scoring calls in the same
// serverless isolate share one budget instead of each creating its own burst.
const topKQuerySemaphore = new AsyncSemaphore(TOP_K_QUERY_CONCURRENCY);

function assertTable(table: string): asserts table is EmbeddingItemTable {
  if (!ALLOWED_TABLES.includes(table as EmbeddingItemTable)) {
    throw new Error(`scoring: itemTable "${table}" is not allowlisted`);
  }
}

function assertColumn(column: string): asserts column is EmbeddingItemIdColumn {
  if (!ALLOWED_COLUMNS.includes(column as EmbeddingItemIdColumn)) {
    throw new Error(`scoring: itemIdColumn "${column}" is not allowlisted`);
  }
}

export interface ScoreItemsAgainstConceptsOpts {
  itemTable: EmbeddingItemTable;
  itemIdColumn: EmbeddingItemIdColumn;
  itemIds: string[];
  conceptIds: string[];
  /**
   * Vector space selection:
   * - 'auto' (default): Gemini 3072-d when present, EmbeddingGemma 768-d fallback in the same space
   * - 'high': Gemini 3072-d only
   * - 'lite': EmbeddingGemma 768-d only
   */
  map?: DualMapMode;
}

export interface CalibrationAnchorInput {
  sourceKey: string;
  domain: string;
  embedding: number[];
}

export interface CalibrationAnchorScoreRow {
  item_id: string;
  source_key: string;
  domain: string;
  similarity: number;
}

export interface ScoreItemsAgainstCalibrationAnchorsOpts {
  itemTable: Extract<EmbeddingItemTable, 'card_embeddings' | 'question_embeddings'>;
  itemIdColumn: Extract<EmbeddingItemIdColumn, 'card_id' | 'question_id'>;
  itemIds: string[];
  anchors: CalibrationAnchorInput[];
}

/**
 * Score items against private exam-calibration anchors in Postgres.
 *
 * The anchor vectors come from private JSON files and are passed into SQL as
 * parameters. Item vectors never leave Postgres; callers receive only scalar
 * similarities plus source/domain labels.
 */
export async function scoreItemsAgainstCalibrationAnchors(
  opts: ScoreItemsAgainstCalibrationAnchorsOpts,
): Promise<CalibrationAnchorScoreRow[]> {
  const { itemTable, itemIdColumn, itemIds, anchors } = opts;
  if (itemIds.length === 0 || anchors.length === 0) return [];

  assertTable(itemTable);
  assertColumn(itemIdColumn);

  const tbl = Prisma.raw(itemTable);
  const col = Prisma.raw(itemIdColumn);
  const valuesSql = Prisma.join(
    anchors.map((anchor) => Prisma.sql`(
      ${anchor.sourceKey}::text,
      ${anchor.domain}::text,
      ${JSON.stringify(anchor.embedding)}::halfvec
    )`),
    ', ',
  );

  const rows = await prisma.$queryRaw<CalibrationAnchorScoreRow[]>`
    WITH anchors (source_key, domain, v) AS (
      VALUES ${valuesSql}
    )
    SELECT
      ie.${col} AS item_id,
      a.source_key,
      a.domain,
      (1 - (ie.embedding <=> a.v))::float AS similarity
    FROM ${tbl} ie
    CROSS JOIN anchors a
    WHERE ie.${col} = ANY(${itemIds}::text[])
  `;

  logger.info('manifold.scoring', {
    op: 'scoreItemsAgainstCalibrationAnchors',
    table: itemTable,
    itemCount: itemIds.length,
    anchorCount: anchors.length,
    rowCount: rows.length,
  });
  return rows;
}

/**
 * Score every (concept, item) pair via pgvector cosine similarity.
 * Returns Map<conceptId, Map<itemId, similarity>>.
 *
 * In default 'auto' mode, Gemini 3072-d (`*_embeddings` × `concept_embeddings`)
 * wins whenever present, and pairs lacking a 3072-d vector fall back inside the
 * same query to EmbeddingGemma 768-d (`*_embeddings_lite` × `concept_embeddings_lite`).
 * No cross-space comparison ever occurs.
 */
export async function scoreItemsAgainstConcepts(
  opts: ScoreItemsAgainstConceptsOpts,
): Promise<Map<string, Map<string, number>>> {
  const { itemTable, itemIdColumn, itemIds, conceptIds } = opts;
  const map: DualMapMode = opts.map ?? 'auto';
  if (itemIds.length === 0 || conceptIds.length === 0) return new Map();

  assertTable(itemTable);
  assertColumn(itemIdColumn);

  const tbl = Prisma.raw(itemTable);
  const col = Prisma.raw(itemIdColumn);
  const liteTarget = resolveEmbeddingTarget(itemTable, 'lite');

  let rows: Array<{ concept_id: string; item_id: string; similarity: number }>;

  if (map === 'lite') {
    if (!liteTarget) return new Map();
    const liteTbl = Prisma.raw(liteTarget.table);
    rows = await prisma.$queryRaw<
      Array<{ concept_id: string; item_id: string; similarity: number }>
    >`
      SELECT
        cel.concept_id AS concept_id,
        iel.${col} AS item_id,
        (1 - (iel.embedding_lite <=> cel.embedding_lite))::float AS similarity
      FROM ${liteTbl} iel
      CROSS JOIN concept_embeddings_lite cel
      WHERE iel.${col} = ANY(${itemIds}::text[])
        AND cel.concept_id = ANY(${conceptIds}::text[])
        AND iel.embedding_lite IS NOT NULL
        AND cel.embedding_lite IS NOT NULL
    `;
  } else if (map === 'high' || !liteTarget) {
    rows = await prisma.$queryRaw<
      Array<{ concept_id: string; item_id: string; similarity: number }>
    >`
      SELECT
        ce.concept_id AS concept_id,
        ie.${col} AS item_id,
        (1 - (ie.embedding <=> ce.embedding))::float AS similarity
      FROM ${tbl} ie
      CROSS JOIN concept_embeddings ce
      WHERE ie.${col} = ANY(${itemIds}::text[])
        AND ce.concept_id = ANY(${conceptIds}::text[])
    `;
  } else {
    const liteTbl = Prisma.raw(liteTarget.table);
    rows = await prisma.$queryRaw<
      Array<{ concept_id: string; item_id: string; similarity: number }>
    >`
      WITH high_scores AS (
        SELECT
          ce.concept_id AS concept_id,
          ie.${col} AS item_id,
          (1 - (ie.embedding <=> ce.embedding))::float AS similarity
        FROM ${tbl} ie
        CROSS JOIN concept_embeddings ce
        WHERE ie.${col} = ANY(${itemIds}::text[])
          AND ce.concept_id = ANY(${conceptIds}::text[])
      ),
      lite_scores AS (
        SELECT
          cel.concept_id AS concept_id,
          iel.${col} AS item_id,
          (1 - (iel.embedding_lite <=> cel.embedding_lite))::float AS similarity
        FROM ${liteTbl} iel
        CROSS JOIN concept_embeddings_lite cel
        WHERE iel.${col} = ANY(${itemIds}::text[])
          AND cel.concept_id = ANY(${conceptIds}::text[])
          AND iel.embedding_lite IS NOT NULL
          AND cel.embedding_lite IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM high_scores hs
            WHERE hs.concept_id = cel.concept_id AND hs.item_id = iel.${col}
          )
      )
      SELECT concept_id, item_id, similarity FROM high_scores
      UNION ALL
      SELECT concept_id, item_id, similarity FROM lite_scores
    `;
  }

  const result = new Map<string, Map<string, number>>();
  for (const row of rows) {
    let inner = result.get(row.concept_id);
    if (!inner) {
      inner = new Map();
      result.set(row.concept_id, inner);
    }
    inner.set(row.item_id, Number(row.similarity));
  }
  logger.info('manifold.scoring', {
    op: 'scoreItemsAgainstConcepts',
    table: itemTable,
    map,
    itemCount: itemIds.length,
    conceptCount: conceptIds.length,
    rowCount: rows.length,
  });
  return result;
}

export interface TopConceptsForItemOpts {
  itemTable: EmbeddingItemTable;
  itemIdColumn: EmbeddingItemIdColumn;
  itemId: string;
  rotation: string;
  topK: number;
  /** Optional minimum cosine similarity floor (0–1). Default 0 (off). */
  minSimilarity?: number;
  /** Vector space selection ('auto' default prefers high, falls back to lite). */
  map?: DualMapMode;
}

/**
 * Top-K nearest concepts to a SINGLE item by pgvector cosine, within `rotation`.
 *
 * Geometric replacement for topic-string association: an item's concepts are the
 * concept embeddings nearest its own embedding — not concepts that merely share a
 * topic tag (which mis-associates, e.g. an aortic-dissection card matching
 * "opioid pharmacology" via a shared `pain` tag). Returns (conceptId, similarity)
 * scalars only; vectors never leave Postgres.
 *
 * Per-call cost: O(topK) float rows out; compute is one item embedding vs all
 * `rotation` concept embeddings (~130) — a bounded brute-force scan, negligible
 * for a single item. Intended for SINGLE-item use only; do NOT loop it over many
 * items — use scoreItemsAgainstConceptsTopK for the per-concept bulk direction.
 */
export async function topConceptsForItem(
  opts: TopConceptsForItemOpts,
): Promise<Array<{ conceptId: string; similarity: number }>> {
  const { itemTable, itemIdColumn, itemId, rotation, topK } = opts;
  const minSim = opts.minSimilarity ?? 0;
  const map: DualMapMode = opts.map ?? 'auto';
  if (topK <= 0) return [];

  assertTable(itemTable);
  assertColumn(itemIdColumn);

  const tbl = Prisma.raw(itemTable);
  const col = Prisma.raw(itemIdColumn);
  const liteTarget = resolveEmbeddingTarget(itemTable, 'lite');

  let rows: Array<{ concept_id: string; similarity: number }>;

  if (map === 'lite') {
    if (!liteTarget) return [];
    const liteTbl = Prisma.raw(liteTarget.table);
    rows = await prisma.$queryRaw<
      Array<{ concept_id: string; similarity: number }>
    >`
      SELECT con.id AS concept_id,
             (1 - (iel.embedding_lite <=> cel.embedding_lite))::float AS similarity
      FROM ${liteTbl} iel
      CROSS JOIN concept_embeddings_lite cel
      JOIN "Concept" con ON con.id = cel.concept_id AND con.rotation = ${rotation}
      WHERE iel.${col} = ${itemId}
        AND iel.embedding_lite IS NOT NULL
        AND cel.embedding_lite IS NOT NULL
        AND (1 - (iel.embedding_lite <=> cel.embedding_lite)) >= ${minSim}::float
      ORDER BY iel.embedding_lite <=> cel.embedding_lite
      LIMIT ${topK}
    `;
  } else if (map === 'high' || !liteTarget) {
    rows = await prisma.$queryRaw<
      Array<{ concept_id: string; similarity: number }>
    >`
      SELECT con.id AS concept_id,
             (1 - (ie.embedding <=> ce.embedding))::float AS similarity
      FROM ${tbl} ie
      CROSS JOIN concept_embeddings ce
      JOIN "Concept" con ON con.id = ce.concept_id AND con.rotation = ${rotation}
      WHERE ie.${col} = ${itemId}
        AND (1 - (ie.embedding <=> ce.embedding)) >= ${minSim}::float
      ORDER BY ie.embedding <=> ce.embedding
      LIMIT ${topK}
    `;
  } else {
    const liteTbl = Prisma.raw(liteTarget.table);
    rows = await prisma.$queryRaw<
      Array<{ concept_id: string; similarity: number }>
    >`
      WITH has_high AS (
        SELECT EXISTS(SELECT 1 FROM ${tbl} WHERE ${col} = ${itemId}) AS present
      ),
      high_hits AS (
        SELECT con.id AS concept_id,
               (1 - (ie.embedding <=> ce.embedding))::float AS similarity
        FROM ${tbl} ie
        CROSS JOIN concept_embeddings ce
        JOIN "Concept" con ON con.id = ce.concept_id AND con.rotation = ${rotation}
        WHERE ie.${col} = ${itemId}
          AND (1 - (ie.embedding <=> ce.embedding)) >= ${minSim}::float
        ORDER BY ie.embedding <=> ce.embedding
        LIMIT ${topK}
      ),
      lite_hits AS (
        SELECT con.id AS concept_id,
               (1 - (iel.embedding_lite <=> cel.embedding_lite))::float AS similarity
        FROM ${liteTbl} iel
        CROSS JOIN concept_embeddings_lite cel
        JOIN "Concept" con ON con.id = cel.concept_id AND con.rotation = ${rotation}
        WHERE NOT (SELECT present FROM has_high)
          AND iel.${col} = ${itemId}
          AND iel.embedding_lite IS NOT NULL
          AND cel.embedding_lite IS NOT NULL
          AND (1 - (iel.embedding_lite <=> cel.embedding_lite)) >= ${minSim}::float
        ORDER BY iel.embedding_lite <=> cel.embedding_lite
        LIMIT ${topK}
      )
      SELECT concept_id, similarity FROM high_hits
      UNION ALL
      SELECT concept_id, similarity FROM lite_hits
    `;
  }

  logger.info('manifold.scoring', {
    op: 'topConceptsForItem',
    table: itemTable,
    map,
    rotation,
    rowCount: rows.length,
  });

  return rows.map((r) => ({ conceptId: r.concept_id, similarity: Number(r.similarity) }));
}

const PARENT_TABLE_FOR: Record<EmbeddingItemTable, string | null> = {
  card_embeddings: '"Card"',
  question_embeddings: '"Question"',
  video_embeddings: '"Video"',
  courseware_embeddings: null,
};

const PARENT_PK_FOR: Record<EmbeddingItemTable, string> = {
  card_embeddings: 'id',
  question_embeddings: 'id',
  video_embeddings: 'id',
  courseware_embeddings: 'id',
};

export interface ScoreItemsAgainstConceptsTopKOpts {
  itemTable: EmbeddingItemTable;
  itemIdColumn: EmbeddingItemIdColumn;
  /**
   * Concept embeddings as Map<conceptId, vector>. Caller must already have
   * these (e.g. from batchLoadConceptEmbeddings). They are passed as
   * parameterized query inputs so pgvector's HNSW index fires per-concept.
   * (Joining concept_embeddings to *_embeddings inside SQL forces a seq
   * scan because pgvector HNSW requires a literal/param search vector.)
   */
  conceptEmbeddings: Map<string, number[]>;
  rotation: string;
  /**
   * Server-authorized source partitions. Default mapping still requires
   * `moduleNodes` membership in `rotation`; `crossSourceMappingMode: 'open'`
   * admits entitled source rows without that membership.
   */
  allowedCrossSourceRotations?: readonly string[];
  crossSourceMappingMode?: 'adjacent' | 'open';
  /**
   * Required owner context for private Card vector search. Omission keeps the
   * historical public/shared-catalog behavior and excludes all private Cards.
   */
  cardReadScope?: CardReadScope;
  /**
   * Score ONLY the owner's private cards (`p."ownerUserId" = ownerUserId`),
   * materializing that small per-owner slice once with `OFFSET 0` so Postgres
   * never walks the 180k-row shared HNSW graph. Merged with the precomputed
   * shared catalog top-K by `resolveConceptTopK`.
   */
  ownerPrivateOnly?: boolean;
  topK: number;
  /** Optional minimum similarity floor (0–1). Default 0 (off). */
  minSimilarity?: number;
  /** Optional extra SQL fragment ANDed against parent table. */
  extraWhere?: Prisma.Sql;
  /**
   * Embedding space to search ('high' = Gemini 3072-d halfvec default,
   * 'lite' = EmbeddingGemma 768-d vector in *_embeddings_lite).
   * Concept embeddings passed in `conceptEmbeddings` must belong to the same space.
   */
  map?: EmbeddingMap;
}

/**
 * For each concept, return the top-K items in `rotation` by cosine similarity.
 *
 * Runs one parameterized query per concept through a shared concurrency limit
 * so each query can use the pgvector HNSW index without exhausting the DB pool.
 * Returns
 * Map<conceptId, Map<itemId, similarity>>.
 *
 * Wire cost per call: O(|conceptEmbeddings| × topK) scalar floats —
 * typically ~30 bytes/row.
 */
export async function scoreItemsAgainstConceptsTopK(
  opts: ScoreItemsAgainstConceptsTopKOpts,
): Promise<Map<string, Map<string, number>>> {
  const { itemTable, itemIdColumn, conceptEmbeddings, rotation, topK } = opts;
  const minSim = opts.minSimilarity ?? 0;
  const map: EmbeddingMap = opts.map ?? 'high';
  if (conceptEmbeddings.size === 0 || topK <= 0) return new Map();

  assertTable(itemTable);
  assertColumn(itemIdColumn);

  const target = resolveEmbeddingTarget(itemTable, map);
  if (!target) return new Map();

  const tbl = Prisma.raw(target.table);
  const vecCol = Prisma.raw(target.vectorColumn);
  const vecCast = Prisma.raw(target.cast);
  const col = Prisma.raw(itemIdColumn);
  const nonNullFilter = map === 'lite'
    ? Prisma.sql`AND ie.${vecCol} IS NOT NULL`
    : Prisma.empty;
  const parent = PARENT_TABLE_FOR[itemTable];
  const parentPk = Prisma.raw(PARENT_PK_FOR[itemTable]);
  const parentAccessPredicate = itemTable === 'card_embeddings'
    ? scopedCardSqlPredicate(
        opts.cardReadScope ?? SHARED_CATALOG_CARD_SCOPE,
        'p',
      )
    : Prisma.sql`TRUE`;

  const parentJoin = parent
    ? Prisma.sql`JOIN ${Prisma.raw(parent)} p ON p.${parentPk} = ie.${col} AND ${sessionCandidateItemJoinSql('p', rotation, opts.allowedCrossSourceRotations, opts.crossSourceMappingMode ?? 'adjacent')} AND ${parentAccessPredicate}`
    : Prisma.empty;
  const parentRotationFilter = parent
    ? Prisma.empty
    : Prisma.sql`AND ie.rotation = ${rotation}`;

  const extra = opts.extraWhere ?? Prisma.empty;

  const startedAt = Date.now();
  let maxInFlight = 0;
  let emptyConceptCount = 0;

  if (opts.ownerPrivateOnly) {
    if (itemTable !== 'card_embeddings' || opts.cardReadScope?.audience !== 'owner-private-or-shared') {
      throw new TypeError('ownerPrivateOnly top-K requires card_embeddings and an owner-private-or-shared CardReadScope');
    }
    const ownerUserId = opts.cardReadScope.ownerUserId;
    const conceptIds = [...conceptEmbeddings.keys()];
    const conceptTarget = resolveEmbeddingTarget('concept_embeddings', map);
    if (!conceptTarget) return new Map();
    const conceptTbl = Prisma.raw(conceptTarget.table);
    const conceptVecCol = Prisma.raw(conceptTarget.vectorColumn);
    const conceptNonNullFilter = map === 'lite'
      ? Prisma.sql`AND ce.${conceptVecCol} IS NOT NULL`
      : Prisma.empty;
    const minSimSql = minSim > 0
      ? Prisma.sql`AND (1 - y.d) >= ${minSim}::float`
      : Prisma.empty;
    const rows = await topKQuerySemaphore.run(() => prisma.$queryRaw<
      Array<{ concept_id: string; item_id: string; similarity: number }>
    >`
      WITH owner_items AS MATERIALIZED (
        SELECT ie.card_id AS item_id, ie.${vecCol} AS vec
        FROM "Card" p
        JOIN ${tbl} ie ON ie.card_id = p.id
        WHERE p."ownerUserId" = ${ownerUserId}
          AND ${sessionCandidateItemJoinSql('p', rotation, opts.allowedCrossSourceRotations, opts.crossSourceMappingMode ?? 'adjacent')}
          AND ${parentAccessPredicate}
          ${nonNullFilter}
          ${extra}
      )
      SELECT ce.concept_id AS concept_id, k.item_id AS item_id, k.similarity AS similarity
      FROM ${conceptTbl} ce
      CROSS JOIN LATERAL (
        SELECT y.item_id, (1 - y.d)::float AS similarity
        FROM (
          SELECT oi.item_id, (oi.vec <=> ce.${conceptVecCol}) AS d
          FROM owner_items oi
          OFFSET 0
        ) y
        WHERE 1=1 ${minSimSql}
        ORDER BY y.d, y.item_id
        LIMIT ${topK}::int
      ) k
      WHERE ce.concept_id = ANY(${conceptIds}::text[])
        ${conceptNonNullFilter}
    `, (active) => {
      maxInFlight = Math.max(maxInFlight, active);
    });
    const result = new Map<string, Map<string, number>>(
      conceptIds.map((conceptId) => [conceptId, new Map()]),
    );
    for (const row of rows) {
      result.get(row.concept_id)?.set(row.item_id, Number(row.similarity));
    }
    for (const inner of result.values()) {
      if (inner.size === 0) emptyConceptCount += 1;
    }
    logger.info('manifold.scoring', {
      op: 'scoreItemsAgainstConceptsTopK',
      mode: 'owner-private-only',
      table: itemTable,
      rotation,
      conceptCount: conceptIds.length,
      topK,
      rowCount: rows.length,
      durationMs: Date.now() - startedAt,
      maxInFlight,
      emptyConceptCount,
    });
    return result;
  }
  // A concept that failed returns no rows, but "failed" and "nothing matched"
  // are different facts and the log has always reported them separately.
  const failedConceptIds = new Set<string>();

  // One query per CHUNK of concepts, bounded across all overlapping calls in
  // this isolate. Each concept still gets the HNSW path: the search vector is
  // a VALUES column, and the planner drives the index scan from it — measured
  // on production, EXPLAIN shows `Index Scan using card_embeddings_hnsw_idx`
  // with `Order By: (embedding <=> "*VALUES*".column2)`.
  //
  // It used to be one query per concept, and that was the session build's
  // whole latency problem. A scheduler pass issues ~610 of these queries; at a
  // concurrency of 3 that is tens of seconds, which is long enough to lose the
  // connection, and a learner who opened a topic then saw a 503. Measured on
  // 2026-09-17 against the real corpus: 32 concepts as 32 queries at
  // concurrency 3 took 36,989ms, and as two batched queries took 1,875ms,
  // returning an identical 6,400 rows.
  // Balanced, so no concept is left alone in its own query: see balancedChunks.
  const chunks = balancedChunks([...conceptEmbeddings.entries()], TOP_K_CONCEPTS_PER_QUERY);

  const lateralFor = (vec: Prisma.Sql) => {
    const minSimSql = minSim > 0
      ? Prisma.sql`AND (1 - (ie.${vecCol} <=> ${vec})) >= ${minSim}::float`
      : Prisma.empty;
    return Prisma.sql`
      SELECT
        ie.${col} AS item_id,
        (1 - (ie.${vecCol} <=> ${vec}))::float AS similarity
      FROM ${tbl} ie
      ${parentJoin}
      WHERE 1=1
        ${nonNullFilter}
        ${parentRotationFilter}
        ${extra}
        ${minSimSql}
      ORDER BY ie.${vecCol} <=> ${vec}
      LIMIT ${topK}::int
    `;
  };

  /** Today's shape, kept as the per-concept fallback when a batch fails. */
  const runOneConcept = async (
    conceptId: string,
    vector: number[],
  ): Promise<readonly [string, Array<{ item_id: string; similarity: number }>]> => {
    const vec = Prisma.sql`${JSON.stringify(vector)}::${vecCast}`;
    try {
      const rows = await withHnswRuntime((transaction) =>
        transaction.$queryRaw<Array<{ item_id: string; similarity: number }>>(
          lateralFor(vec),
        ));
      return [conceptId, rows] as const;
    } catch (error) {
      failedConceptIds.add(conceptId);
      logger.warn('manifold.scoring topK query failed', {
        conceptId,
        table: target.table,
        map,
        error: String(error),
      });
      return [conceptId, []] as const;
    }
  };

  const queries = chunks.map(async (chunk) => topKQuerySemaphore.run(async () => {
    const values = Prisma.join(
      chunk.map(([conceptId, vector]) =>
        Prisma.sql`(${conceptId}::text, ${JSON.stringify(vector)}::${vecCast})`),
      ', ',
    );
    try {
      const rows = await withHnswRuntime((transaction) => transaction.$queryRaw<
        Array<{ concept_id: string; item_id: string; similarity: number }>
      >`
          SELECT c.concept_id AS concept_id, k.item_id AS item_id, k.similarity AS similarity
          FROM (VALUES ${values}) AS c(concept_id, vec)
          CROSS JOIN LATERAL (${lateralFor(Prisma.sql`c.vec`)}) k
        `);
      const grouped = new Map<string, Array<{ item_id: string; similarity: number }>>(
        chunk.map(([conceptId]) => [conceptId, []]),
      );
      for (const row of rows) {
        grouped.get(row.concept_id)?.push({ item_id: row.item_id, similarity: row.similarity });
      }
      return [...grouped.entries()].map(([conceptId, rows]) => [conceptId, rows] as const);
    } catch (error) {
      // A batch is a bigger blast radius than a single query, so it must not
      // be a worse failure mode. Degrade to exactly what this function did
      // before and lose only the concepts that individually fail.
      logger.warn('manifold.scoring topK batch failed; retrying per concept', {
        table: target.table,
        map,
        conceptCount: chunk.length,
        error: String(error),
      });
      return Promise.all(chunk.map(([conceptId, vector]) => runOneConcept(conceptId, vector)));
    }
  }, (active) => {
    maxInFlight = Math.max(maxInFlight, active);
  }));

  const perConcept = (await Promise.all(queries)).flat();
  for (const [conceptId, rows] of perConcept) {
    if (rows.length === 0 && !failedConceptIds.has(conceptId)) emptyConceptCount += 1;
  }
  const result = new Map<string, Map<string, number>>();
  let totalRows = 0;
  for (const [conceptId, rows] of perConcept) {
    const inner = new Map<string, number>();
    for (const row of rows) {
      inner.set(row.item_id, Number(row.similarity));
    }
    result.set(conceptId, inner);
    totalRows += rows.length;
  }
  logger.info('manifold.scoring', {
    op: 'scoreItemsAgainstConceptsTopK',
    table: target.table,
    map,
    rotation,
    conceptCount: conceptEmbeddings.size,
    topK,
    rowCount: totalRows,
    durationMs: Date.now() - startedAt,
    queryConcurrencyLimit: TOP_K_QUERY_CONCURRENCY,
    conceptsPerQuery: TOP_K_CONCEPTS_PER_QUERY,
    maxInFlight,
    failedConceptCount: failedConceptIds.size,
    emptyConceptCount,
  });
  return result;
}

export interface ScoreItemsAgainstConceptsTopKWithFallbackOpts
  extends Omit<ScoreItemsAgainstConceptsTopKOpts, 'conceptEmbeddings' | 'map'> {
  highConceptEmbeddings: Map<string, number[]>;
  liteConceptEmbeddings: Map<string, number[]>;
}

/**
 * Dual-map top-K scoring: prefers Gemini 3072-d (`highConceptEmbeddings` against
 * `*_embeddings`), and fills items lacking a 3072-d vector from the 768-d
 * EmbeddingGemma map (`liteConceptEmbeddings` against `*_embeddings_lite`) in
 * the same 768-d space. Gemini scores are never overwritten.
 */
export async function scoreItemsAgainstConceptsTopKWithFallback(
  opts: ScoreItemsAgainstConceptsTopKWithFallbackOpts,
): Promise<Map<string, Map<string, number>>> {
  const { highConceptEmbeddings, liteConceptEmbeddings, ...shared } = opts;
  assertTable(shared.itemTable);
  assertColumn(shared.itemIdColumn);

  const highTbl = Prisma.raw(shared.itemTable);
  const col = Prisma.raw(shared.itemIdColumn);

  const highScores = highConceptEmbeddings.size > 0
    ? await scoreItemsAgainstConceptsTopK({
        ...shared,
        conceptEmbeddings: highConceptEmbeddings,
        map: 'high',
      })
    : new Map<string, Map<string, number>>();

  if (liteConceptEmbeddings.size === 0) return highScores;

  // Exclude items that already have a high-res Gemini vector so the lite HNSW
  // pass only scores fallback items (using PK/unique lookup on the high table).
  const onlyMissingHigh = Prisma.sql`AND NOT EXISTS (SELECT 1 FROM ${highTbl} h WHERE h.${col} = ie.${col})`;
  const combinedExtra = shared.extraWhere
    ? Prisma.sql`${shared.extraWhere} ${onlyMissingHigh}`
    : onlyMissingHigh;

  const liteScores = await scoreItemsAgainstConceptsTopK({
    ...shared,
    conceptEmbeddings: liteConceptEmbeddings,
    extraWhere: combinedExtra,
    map: 'lite',
  });

  return mergeDualMapScores(highScores, liteScores);
}

/**
 * The exact top-K items for every concept of a rotation over one precompute
 * partition and locale class, written as one INSERT into "ConceptTopKList"
 * (docs/designs/2026-10-02-neon-scale.md, used by concept-topk-refresh.ts).
 *
 * The concept vectors are read and compared inside Postgres: only item ids and
 * similarities are written, and nothing crosses to Node. The distance is
 * computed once in a subquery fenced with OFFSET 0, so the HNSW index cannot be
 * chosen and the search is exact; ties are broken by item id.
 * scoreItemsAgainstConceptsTopK is approximate when the planner uses HNSW, so
 * the two can differ; on the tested snapshot (an isolated branch, 2 October)
 * they agreed for CAH, PAAM, critical care and PWH, cards and questions.
 */
export function conceptTopKListInsertSql(input: {
  itemType: string;
  partition: string;
  sessionRotation: string;
  localeClass: string;
  embeddingsTable: Prisma.Sql;
  idColumn: Prisma.Sql;
  parentTable: Prisma.Sql;
  /** Partition, locale-class and eligibility predicates on the parent row `p`. */
  itemPredicate: Prisma.Sql;
  depth: number;
}): Prisma.Sql {
  return Prisma.sql`
    INSERT INTO "ConceptTopKList" ("itemType", "partition", "conceptId", "localeClass", "itemIds", "similarities")
    SELECT ${input.itemType}, ${input.partition}, cc.concept_id, ${input.localeClass}, k.item_ids, k.sims
    FROM (
      SELECT c.id AS concept_id, ce.embedding
      FROM "Concept" c
      JOIN concept_embeddings ce ON ce.concept_id = c.id
      WHERE c.rotation = ${input.sessionRotation}
    ) cc
    CROSS JOIN LATERAL (
      SELECT
        COALESCE(array_agg(x.item_id ORDER BY x.d, x.item_id), '{}') AS item_ids,
        COALESCE(array_agg(1 - x.d ORDER BY x.d, x.item_id), '{}') AS sims
      FROM (
        SELECT y.item_id, y.d
        FROM (
          SELECT ie.${input.idColumn} AS item_id, (ie.embedding <=> cc.embedding) AS d
          FROM ${input.embeddingsTable} ie
          JOIN ${input.parentTable} p ON p.id = ie.${input.idColumn}
          WHERE ${input.itemPredicate}
          OFFSET 0
        ) y
        ORDER BY y.d, y.item_id
        LIMIT ${input.depth}::int
      ) x
    ) k
  `;
}

export interface ScoreItemsByGapAlignmentOpts {
  itemTable: EmbeddingItemTable;
  itemIdColumn: EmbeddingItemIdColumn;
  itemIds: string[];
  rotation: string;
  /** Knowledge-vector serialized as JSON-encoded float array. */
  knowledgeVectorJson: string;
}

/**
 * For each item in `itemIds`, compute cosine similarity against the gap
 * direction = (rotation exam centroid) - (user knowledge vector). Both
 * vectors stay in Postgres; only scalars come back.
 */
export async function scoreItemsByGapAlignment(
  opts: ScoreItemsByGapAlignmentOpts,
): Promise<Map<string, number>> {
  const { itemTable, itemIdColumn, itemIds, rotation, knowledgeVectorJson } = opts;
  if (itemIds.length === 0) return new Map();

  assertTable(itemTable);
  assertColumn(itemIdColumn);

  const tbl = Prisma.raw(itemTable);
  const col = Prisma.raw(itemIdColumn);

  const rows = await prisma.$queryRaw<
    Array<{ item_id: string; alignment: number }>
  >`
    WITH exam_centroid AS (
      SELECT AVG(embedding)::halfvec AS v
      FROM courseware_embeddings
      WHERE rotation = ${rotation}
    ),
    gap AS (
      SELECT (ec.v - ${knowledgeVectorJson}::halfvec) AS dir
      FROM exam_centroid ec
      WHERE ec.v IS NOT NULL
    )
    SELECT
      ie.${col} AS item_id,
      (1 - (ie.embedding <=> g.dir))::float AS alignment
    FROM ${tbl} ie
    CROSS JOIN gap g
    WHERE ie.${col} = ANY(${itemIds}::text[])
  `;

  const result = new Map<string, number>();
  for (const row of rows) {
    result.set(row.item_id, Number(row.alignment));
  }
  logger.info('manifold.scoring', {
    op: 'scoreItemsByGapAlignment',
    table: itemTable,
    rotation,
    itemCount: itemIds.length,
    rowCount: rows.length,
  });
  return result;
}

export interface OrderedItem {
  id: string;
  table: EmbeddingItemTable;
  column: EmbeddingItemIdColumn;
}

/**
 * Given an ordered list of items, return Map<itemId, similarityToPrior>.
 * The first item has no prior and is omitted from the result. Cross-table
 * pairs (e.g. card -> question) are supported via a CASE on the table tag.
 */
export async function scoreOrderedPairwiseDistances(
  items: OrderedItem[],
): Promise<Map<string, number>> {
  if (items.length < 2) return new Map();

  const values: Prisma.Sql[] = [];
  for (let i = 1; i < items.length; i++) {
    const curr = items[i];
    const prior = items[i - 1];
    assertTable(curr.table);
    assertColumn(curr.column);
    assertTable(prior.table);
    assertColumn(prior.column);
    values.push(Prisma.sql`(
      ${i}::int,
      ${curr.id}::text, ${curr.table}::text,
      ${prior.id}::text, ${prior.table}::text
    )`);
  }
  const valuesSql = Prisma.join(values, ', ');

  const rows = await prisma.$queryRaw<
    Array<{ item_id: string; similarity_to_prior: number }>
  >`
    WITH ordered (idx, curr_id, curr_tbl, prior_id, prior_tbl) AS (
      VALUES ${valuesSql}
    ),
    curr_emb AS (
      SELECT o.idx, o.curr_id AS id,
        CASE o.curr_tbl
          WHEN 'card_embeddings' THEN (SELECT embedding FROM card_embeddings WHERE card_id = o.curr_id)
          WHEN 'question_embeddings' THEN (SELECT embedding FROM question_embeddings WHERE question_id = o.curr_id)
          WHEN 'video_embeddings' THEN (SELECT embedding FROM video_embeddings WHERE video_id = o.curr_id)
        END AS embedding,
        CASE o.curr_tbl
          WHEN 'card_embeddings' THEN (SELECT embedding_lite FROM card_embeddings_lite WHERE card_id = o.curr_id)
          WHEN 'question_embeddings' THEN (SELECT embedding_lite FROM question_embeddings_lite WHERE question_id = o.curr_id)
          WHEN 'video_embeddings' THEN (SELECT embedding_lite FROM video_embeddings_lite WHERE video_id = o.curr_id)
        END AS embedding_lite
      FROM ordered o
    ),
    prior_emb AS (
      SELECT o.idx,
        CASE o.prior_tbl
          WHEN 'card_embeddings' THEN (SELECT embedding FROM card_embeddings WHERE card_id = o.prior_id)
          WHEN 'question_embeddings' THEN (SELECT embedding FROM question_embeddings WHERE question_id = o.prior_id)
          WHEN 'video_embeddings' THEN (SELECT embedding FROM video_embeddings WHERE video_id = o.prior_id)
        END AS embedding,
        CASE o.prior_tbl
          WHEN 'card_embeddings' THEN (SELECT embedding_lite FROM card_embeddings_lite WHERE card_id = o.prior_id)
          WHEN 'question_embeddings' THEN (SELECT embedding_lite FROM question_embeddings_lite WHERE question_id = o.prior_id)
          WHEN 'video_embeddings' THEN (SELECT embedding_lite FROM video_embeddings_lite WHERE video_id = o.prior_id)
        END AS embedding_lite
      FROM ordered o
    )
    SELECT
      c.id AS item_id,
      CASE
        WHEN c.embedding IS NOT NULL AND p.embedding IS NOT NULL
          THEN (1 - (c.embedding <=> p.embedding))::float
        WHEN c.embedding_lite IS NOT NULL AND p.embedding_lite IS NOT NULL
          THEN (1 - (c.embedding_lite <=> p.embedding_lite))::float
      END AS similarity_to_prior
    FROM curr_emb c
    JOIN prior_emb p ON p.idx = c.idx
    WHERE (c.embedding IS NOT NULL AND p.embedding IS NOT NULL)
       OR (c.embedding_lite IS NOT NULL AND p.embedding_lite IS NOT NULL)
  `;

  const result = new Map<string, number>();
  for (const row of rows) {
    result.set(row.item_id, Number(row.similarity_to_prior));
  }
  logger.info('manifold.scoring', {
    op: 'scoreOrderedPairwiseDistances',
    pairCount: items.length - 1,
    rowCount: rows.length,
  });
  return result;
}

export const MAX_NEAREST_AUTHORED_K = 25;

export interface NearestAuthoredQualitySignal {
  /** Empirical facility index (0..1) when aggregated from learner reviews. */
  facilityIndex: number | null;
  /** Review / attempt sample size backing the empirical facility signal. */
  sampleSize: number | null;
  /** Open ContentIssue report count against this item (0 if unflagged). */
  openFlagCount: number;
  /** Empirical discrimination index (questions only), when stored. */
  discriminationIndex: number | null;
}

export interface NearestAuthoredItem {
  id: string;
  itemType: 'card' | 'question';
  /** Durable identifier: Card.stableId (fallback Card.id) or Question.id. */
  stableId: string;
  rotation: string;
  /** Curated complexity (1..5): Card.complexity or Question difficulty mapped (2/3/4). */
  complexity: number;
  /** Cosine similarity in the requested embedding space (1 - distance). */
  similarity: number;
  /** Item format ('cloze', 'recall', 'mcq', etc.). */
  format: string;
  /** Curated front/stem text. */
  prompt: string;
  /** Curated answer (Card.back or correct MCQ option text). */
  answer: string;
  /** Curated teaching context/explanation, when present. */
  context: string | null;
  /** Quality signal when empirical metrics or open flags exist, else null. */
  quality: NearestAuthoredQualitySignal | null;
}

/**
 * The calling learner's review-feed scope. Absent means the shared-catalog
 * query with no learner filter — MCP author tools must always pass one.
 * Owner-private cards stay excluded either way (`ownerUserId IS NULL`).
 */
export interface AuthoredCorpusScope {
  /** Rotations whose card and question text this learner may receive. */
  allowedRotations: readonly string[];
  /** User.imageTier === 'copyright'. Standard learners do not receive tier-gated text. */
  copyrightTier: boolean;
  /** Review-feed private-source allowlist (`userIdCanAccessPrivateSources`). */
  allowPrivateSources: boolean;
}

export interface NearestAuthoredItemsOpts {
  /** Input text to embed using the configured embedder for `map`. */
  text?: string;
  /** Caller-supplied query embedding (3072-d for 'high', 768-d for 'lite'). */
  embedding?: readonly number[];
  /** Maximum curated cards + questions to return combined. Default 5, max 25. */
  k?: number;
  /** Embedding space: 'high' (Gemini 3072-d, default) or 'lite' (EmbeddingGemma 768-d). */
  map?: EmbeddingMap;
  /** Optional rotation filter (e.g. 'critical-care', 'cah', 'usmle'). */
  rotation?: string;
  /** Optional minimum cosine similarity floor (0..1). */
  minSimilarity?: number;
  /** Optional embedder override (used by tests or local lite embedders). */
  embedText?: (text: string, map: EmbeddingMap) => Promise<number[]>;
  /**
   * When set, card and question text is limited to this learner's review-feed
   * rotations and copyright tier before it leaves Postgres.
   */
  corpusScope?: AuthoredCorpusScope;
}

interface NearestAuthoredSqlRow {
  id: string;
  item_type: 'card' | 'question';
  stable_id: string;
  rotation: string;
  complexity: number;
  similarity: number;
  format: string;
  prompt: string;
  answer: string | null;
  context: string | null;
  facility_index: number | null;
  sample_size: number | null;
  discrimination_index: number | null;
  open_flag_count: number;
}

function authoredRotationSql(alias: 'c' | 'q', scope: AuthoredCorpusScope): Prisma.Sql {
  const table = Prisma.raw(alias);
  return Prisma.sql`AND ${table}.rotation = ANY(${[...scope.allowedRotations]}::text[])`;
}

/** Same tier gates as the review feed's card pool: prompt images and clips stay inside the copyright tier. */
function authoredTierSql(alias: 'c' | 'q', scope: AuthoredCorpusScope): Prisma.Sql {
  if (scope.copyrightTier) return Prisma.empty;
  const table = Prisma.raw(alias);
  return Prisma.sql`
    AND (${table}."imageRole" IS NULL OR ${table}."imageRole" <> 'prompt')
    AND (${table}."clipRole" IS NULL OR ${table}."clipRole" <> 'prompt' OR ${buildDeliverableClipSql(alias, false)})
  `;
}

function authoredPrivateQuestionSql(scope: AuthoredCorpusScope): Prisma.Sql {
  if (scope.allowPrivateSources) return Prisma.empty;
  return Prisma.sql`AND (q."sourceFile" IS NULL OR NOT starts_with(q."sourceFile", ${PRIVATE_SOURCE_FILE_PREFIX}))`;
}

function validateQueryVector(vector: readonly number[], map: EmbeddingMap): readonly number[] {
  const expectedDim = map === 'lite' ? LITE_MANIFOLD_DIM : STORED_MANIFOLD_DIM;
  if (!Array.isArray(vector) || vector.length !== expectedDim) {
    throw new TypeError(
      `nearestAuthoredItems: map="${map}" requires a ${expectedDim}-d embedding vector, got ${Array.isArray(vector) ? vector.length : typeof vector}`,
    );
  }
  for (let i = 0; i < vector.length; i += 1) {
    if (typeof vector[i] !== 'number' || !Number.isFinite(vector[i])) {
      throw new TypeError(
        `nearestAuthoredItems: embedding element at index ${i} must be a finite number`,
      );
    }
  }
  return vector;
}

async function resolveNearestQueryVector(
  opts: NearestAuthoredItemsOpts,
  map: EmbeddingMap,
): Promise<{ vector: readonly number[]; source: 'embedding' | 'text' } | null> {
  if (opts.embedding !== undefined) {
    return { vector: validateQueryVector(opts.embedding, map), source: 'embedding' };
  }
  if (opts.text !== undefined) {
    const trimmed = opts.text.trim();
    if (trimmed.length === 0) return null;
    let embedded: number[];
    if (opts.embedText) {
      embedded = await opts.embedText(trimmed, map);
    } else if (map === 'high') {
      embedded = await embedContent(trimmed);
    } else {
      throw new Error(
        `nearestAuthoredItems: map="lite" requires a caller-supplied ${LITE_MANIFOLD_DIM}-d embedding (on-device EmbeddingGemma) or a custom embedText callback`,
      );
    }
    return { vector: validateQueryVector(embedded, map), source: 'text' };
  }
  throw new TypeError('nearestAuthoredItems requires either text or embedding');
}

/**
 * Find the k nearest curated cards and questions to a piece of text or a
 * caller-supplied embedding vector.
 *
 * Vector arithmetic stays inside Postgres (HNSW cosine distance on the
 * requested map); zero raw vectors ever leave the database. Curated catalog
 * items only (`ownerUserId IS NULL` for cards; `excluded = false` and
 * unshelved for questions). When `corpusScope` is set, text is also limited
 * to that learner's review-feed rotations and copyright tier. Supports both
 * Gemini 3072-d ('high', default) and caller-supplied 768-d EmbeddingGemma
 * vectors ('lite').
 */
export async function nearestAuthoredItems(
  opts: NearestAuthoredItemsOpts,
): Promise<NearestAuthoredItem[]> {
  const map: EmbeddingMap = opts.map ?? 'high';
  const requestedK = opts.k ?? 5;
  if (!Number.isFinite(requestedK) || requestedK <= 0) return [];
  const limit = Math.min(MAX_NEAREST_AUTHORED_K, Math.max(1, Math.floor(requestedK)));
  const minSim = typeof opts.minSimilarity === 'number' && Number.isFinite(opts.minSimilarity)
    ? Math.max(0, opts.minSimilarity)
    : 0;
  const rotation = opts.rotation?.trim() || null;
  if (opts.corpusScope) {
    const allowed = opts.corpusScope.allowedRotations;
    if (allowed.length === 0 || (rotation !== null && !allowed.includes(rotation))) return [];
  }

  const resolved = await resolveNearestQueryVector(opts, map);
  if (!resolved) return [];

  const cardTarget = resolveEmbeddingTarget('card_embeddings', map);
  const questionTarget = resolveEmbeddingTarget('question_embeddings', map);
  if (!cardTarget || !questionTarget) return [];

  const cardTbl = Prisma.raw(cardTarget.table);
  const cardVecCol = Prisma.raw(cardTarget.vectorColumn);
  const cardVecCast = Prisma.raw(cardTarget.cast);
  const questionTbl = Prisma.raw(questionTarget.table);
  const questionVecCol = Prisma.raw(questionTarget.vectorColumn);
  const questionVecCast = Prisma.raw(questionTarget.cast);

  const vecJson = JSON.stringify(resolved.vector);
  const cardVecParam = Prisma.sql`${vecJson}::${cardVecCast}`;
  const questionVecParam = Prisma.sql`${vecJson}::${questionVecCast}`;

  const cardNonNullFilter = map === 'lite'
    ? Prisma.sql`AND ce.${cardVecCol} IS NOT NULL`
    : Prisma.empty;
  const questionNonNullFilter = map === 'lite'
    ? Prisma.sql`AND qe.${questionVecCol} IS NOT NULL`
    : Prisma.empty;

  const cardRotationFilter = rotation
    ? Prisma.sql`AND c.rotation = ${rotation}`
    : Prisma.empty;
  const questionRotationFilter = rotation
    ? Prisma.sql`AND q.rotation = ${rotation}`
    : Prisma.empty;
  const cardLearnerFilter = opts.corpusScope
    ? Prisma.sql`${authoredRotationSql('c', opts.corpusScope)} ${authoredTierSql('c', opts.corpusScope)}`
    : Prisma.empty;
  const questionLearnerFilter = opts.corpusScope
    ? Prisma.sql`${authoredRotationSql('q', opts.corpusScope)} ${authoredTierSql('q', opts.corpusScope)} ${authoredPrivateQuestionSql(opts.corpusScope)}`
    : Prisma.empty;

  const minSimWhere = minSim > 0
    ? Prisma.sql`WHERE combined.similarity >= ${minSim}::float8`
    : Prisma.empty;

  const startedAt = Date.now();
  const efSearch = rotation ? 400 : Math.max(64, limit * 8);

  const rows = await withHnswRuntime(
    (transaction) => transaction.$queryRaw<NearestAuthoredSqlRow[]>`
      WITH top_cards AS (
        SELECT
          c.id AS id,
          'card'::text AS item_type,
          COALESCE(c."stableId", c.id) AS stable_id,
          c.rotation AS rotation,
          c.complexity::int AS complexity,
          (1 - (ce.${cardVecCol} <=> ${cardVecParam}))::float8 AS similarity,
          c."cardType" AS format,
          c.front AS prompt,
          c.back AS answer,
          c.context AS context,
          c."facilityIndex"::float8 AS facility_index,
          c."sampleSize"::int AS sample_size,
          NULL::float8 AS discrimination_index
        FROM ${cardTbl} ce
        JOIN "Card" c ON c.id = ce.card_id
        WHERE ${scopedCardSqlPredicate(SHARED_CATALOG_CARD_SCOPE, 'c')}
          AND c."deletedAt" IS NULL
          AND c."shelvedAt" IS NULL
          ${cardNonNullFilter}
          ${cardRotationFilter}
          ${cardLearnerFilter}
        ORDER BY ce.${cardVecCol} <=> ${cardVecParam}
        LIMIT ${limit}::int
      ),
      top_questions AS (
        SELECT
          q.id AS id,
          'question'::text AS item_type,
          q.id AS stable_id,
          q.rotation AS rotation,
          CASE q.difficulty
            WHEN 'hard' THEN 4
            WHEN 'easy' THEN 2
            ELSE 3
          END::int AS complexity,
          (1 - (qe.${questionVecCol} <=> ${questionVecParam}))::float8 AS similarity,
          'mcq'::text AS format,
          q.stem AS prompt,
          COALESCE(
            (
              SELECT opt->>'text'
              FROM jsonb_array_elements(q.options::jsonb) opt
              WHERE (opt->>'isCorrect')::boolean = true
              LIMIT 1
            ),
            ''
          ) AS answer,
          q.explanation AS context,
          q."facilityIndex"::float8 AS facility_index,
          NULLIF(q."totalAttempts", 0)::int AS sample_size,
          q."discriminationIndex"::float8 AS discrimination_index
        FROM ${questionTbl} qe
        JOIN "Question" q ON q.id = qe.question_id
        WHERE q.excluded = false
          AND q."contentState" <> 'shelved'
          ${questionNonNullFilter}
          ${questionRotationFilter}
          ${questionLearnerFilter}
        ORDER BY qe.${questionVecCol} <=> ${questionVecParam}
        LIMIT ${limit}::int
      ),
      combined AS (
        SELECT * FROM top_cards
        UNION ALL
        SELECT * FROM top_questions
      ),
      ranked AS (
        SELECT *
        FROM combined
        ${minSimWhere}
        ORDER BY similarity DESC, stable_id ASC
        LIMIT ${limit}::int
      )
      SELECT
        r.id,
        r.item_type,
        r.stable_id,
        r.rotation,
        r.complexity,
        r.similarity,
        r.format,
        r.prompt,
        r.answer,
        r.context,
        r.facility_index,
        r.sample_size,
        r.discrimination_index,
        COALESCE(flags.open_flag_count, 0)::int AS open_flag_count
      FROM ranked r
      LEFT JOIN LATERAL (
        SELECT COALESCE(SUM(ci."reportCount"), 0)::int AS open_flag_count
        FROM "ContentIssue" ci
        WHERE ci."targetType" = r.item_type
          AND ci."targetId" = r.id
          AND ci.status = 'open'
      ) flags ON TRUE
      ORDER BY r.similarity DESC, r.stable_id ASC
    `,
    undefined,
    { efSearch },
  );

  const items: NearestAuthoredItem[] = rows.map((row) => {
    const facilityIndex = row.facility_index === null || row.facility_index === undefined
      ? null
      : Number(row.facility_index);
    const sampleSize = row.sample_size === null || row.sample_size === undefined
      ? null
      : Number(row.sample_size);
    const discriminationIndex =
      row.discrimination_index === null || row.discrimination_index === undefined
        ? null
        : Number(row.discrimination_index);
    const openFlagCount = Number(row.open_flag_count ?? 0);
    const hasQuality =
      facilityIndex !== null
      || sampleSize !== null
      || discriminationIndex !== null
      || openFlagCount > 0;

    return {
      id: row.id,
      itemType: row.item_type === 'question' ? 'question' : 'card',
      stableId: row.stable_id,
      rotation: row.rotation,
      complexity: Number(row.complexity),
      similarity: Number(row.similarity),
      format: row.format,
      prompt: row.prompt,
      answer: row.answer ?? '',
      context: row.context ?? null,
      quality: hasQuality
        ? {
            facilityIndex,
            sampleSize,
            openFlagCount,
            discriminationIndex,
          }
        : null,
    };
  });

  logger.info('manifold.scoring', {
    op: 'nearestAuthoredItems',
    map,
    k: limit,
    rotation,
    source: resolved.source,
    rowCount: items.length,
    durationMs: Date.now() - startedAt,
  });

  return items;
}
