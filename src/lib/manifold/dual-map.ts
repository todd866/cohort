/**
 * Dual-map embedding space helpers (Gemini 3072-d high vs EmbeddingGemma 2 768-d lite).
 *
 * Pure module (no DB imports): resolves table targets, chooses per-item or
 * per-pair vector space with Gemini preferred whenever present, computes
 * concept centroids strictly within a single space (no cross-space projection),
 * and merges high + lite fallback scores without overwriting Gemini scores.
 */

import {
  LITE_MANIFOLD_DIM,
  RUNTIME_MANIFOLD_DIM,
  STORED_MANIFOLD_DIM,
  type EmbeddingMap,
} from './config';

export type { EmbeddingMap };

export type DualMapMode = EmbeddingMap | 'auto';

export type DualMapBaseTable =
  | 'card_embeddings'
  | 'question_embeddings'
  | 'video_embeddings'
  | 'concept_embeddings'
  | 'citation_embeddings'
  | 'courseware_embeddings';

export type LiteEmbeddingTable =
  | 'card_embeddings_lite'
  | 'question_embeddings_lite'
  | 'video_embeddings_lite'
  | 'concept_embeddings_lite'
  | 'citation_embeddings_lite';

export interface EmbeddingTableTarget {
  table: DualMapBaseTable | LiteEmbeddingTable;
  vectorColumn: 'embedding' | 'embedding_lite';
  cast: 'halfvec' | 'vector';
  dim: number;
}

const LITE_TABLE_FOR: Record<DualMapBaseTable, LiteEmbeddingTable | null> = {
  card_embeddings: 'card_embeddings_lite',
  question_embeddings: 'question_embeddings_lite',
  video_embeddings: 'video_embeddings_lite',
  concept_embeddings: 'concept_embeddings_lite',
  citation_embeddings: 'citation_embeddings_lite',
  courseware_embeddings: null,
};

/**
 * Resolve the physical table, column, pgvector type cast, and dimension for a
 * given logical embedding table and map ('high' or 'lite').
 * Returns null when a table has no lite sibling (legacy courseware_embeddings).
 */
export function resolveEmbeddingTarget(
  baseTable: DualMapBaseTable,
  map: EmbeddingMap,
): EmbeddingTableTarget | null {
  if (map === 'high') {
    return {
      table: baseTable,
      vectorColumn: 'embedding',
      cast: 'halfvec',
      dim: STORED_MANIFOLD_DIM,
    };
  }
  const liteTable = LITE_TABLE_FOR[baseTable];
  if (!liteTable) return null;
  return {
    table: liteTable,
    vectorColumn: 'embedding_lite',
    cast: 'vector',
    dim: LITE_MANIFOLD_DIM,
  };
}

export interface VectorSpaceAvailability {
  hasHigh: boolean;
  hasLite: boolean;
}

/**
 * Choose which vector space serves a single item.
 * Gemini ('high') always wins when present; Gemma ('lite') is fallback only.
 */
export function selectItemEmbeddingSpace(
  availability: VectorSpaceAvailability,
): EmbeddingMap | 'none' {
  if (availability.hasHigh) return 'high';
  if (availability.hasLite) return 'lite';
  return 'none';
}

/**
 * Choose which vector space compares two items.
 * Both items must live in the SAME space — never compare high against lite.
 */
export function selectPairEmbeddingSpace(
  a: VectorSpaceAvailability,
  b: VectorSpaceAvailability,
): EmbeddingMap | 'none' {
  if (a.hasHigh && b.hasHigh) return 'high';
  if (a.hasLite && b.hasLite) return 'lite';
  return 'none';
}

function l2NormalizeVec(values: number[]): number[] {
  let sumSq = 0;
  for (let i = 0; i < values.length; i++) {
    sumSq += values[i] * values[i];
  }
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return values.map(() => 0);
  return values.map((v) => v / norm);
}

/**
 * Compute an L2-normalised centroid strictly inside ONE embedding space.
 * Rejects cross-space or mixed-dimension inputs so 768-d Gemma vectors can
 * never be averaged with 1024-d / 3072-d Gemini vectors.
 */
export function computeSameSpaceCentroid(
  vectors: readonly (readonly number[])[],
  map: EmbeddingMap,
): number[] {
  if (vectors.length === 0) return [];

  const dim = vectors[0].length;
  if (map === 'lite') {
    if (dim !== LITE_MANIFOLD_DIM) {
      throw new Error(
        `dual-map: lite space centroid requires ${LITE_MANIFOLD_DIM}-d vectors, got ${dim}-d`,
      );
    }
  } else if (dim !== STORED_MANIFOLD_DIM && dim !== RUNTIME_MANIFOLD_DIM) {
    throw new Error(
      `dual-map: high space centroid requires ${STORED_MANIFOLD_DIM}-d or ${RUNTIME_MANIFOLD_DIM}-d vectors, got ${dim}-d`,
    );
  }

  const mean = new Array<number>(dim).fill(0);
  for (const vec of vectors) {
    if (vec.length !== dim) {
      throw new Error(
        `dual-map: centroid vectors must have uniform dimension (${dim}-d), got ${vec.length}-d`,
      );
    }
    for (let i = 0; i < dim; i++) {
      mean[i] += vec[i];
    }
  }

  for (let i = 0; i < dim; i++) {
    mean[i] /= vectors.length;
  }
  return l2NormalizeVec(mean);
}

/**
 * Compute per-concept centroids independently in each vector space.
 * High centroids are averaged solely from high member vectors; lite centroids
 * are averaged solely from lite member vectors.
 */
export function computeSameSpaceConceptCentroids(
  membersByConcept: ReadonlyMap<
    string,
    {
      high: readonly (readonly number[])[];
      lite: readonly (readonly number[])[];
    }
  >,
): {
  high: Map<string, number[]>;
  lite: Map<string, number[]>;
} {
  const high = new Map<string, number[]>();
  const lite = new Map<string, number[]>();

  for (const [conceptId, members] of membersByConcept) {
    if (members.high.length > 0) {
      high.set(conceptId, computeSameSpaceCentroid(members.high, 'high'));
    }
    if (members.lite.length > 0) {
      lite.set(conceptId, computeSameSpaceCentroid(members.lite, 'lite'));
    }
  }

  return { high, lite };
}

/**
 * Merge high-map and lite-map concept->item scores.
 * High (Gemini 3072-d) scores are never overwritten; lite (Gemma 768-d) scores
 * fill only (conceptId, itemId) pairs absent from the high map.
 */
export function mergeDualMapScores(
  highScores: ReadonlyMap<string, ReadonlyMap<string, number>>,
  liteScores: ReadonlyMap<string, ReadonlyMap<string, number>>,
): Map<string, Map<string, number>> {
  const merged = new Map<string, Map<string, number>>();

  for (const [conceptId, itemScores] of highScores) {
    merged.set(conceptId, new Map(itemScores));
  }

  for (const [conceptId, liteItemScores] of liteScores) {
    let target = merged.get(conceptId);
    if (!target) {
      target = new Map();
      merged.set(conceptId, target);
    }
    for (const [itemId, similarity] of liteItemScores) {
      if (!target.has(itemId)) {
        target.set(itemId, similarity);
      }
    }
  }

  return merged;
}
