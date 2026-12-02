/**
 * Manifold Configuration
 *
 * Canonical constants for the MD3 Knowledge Manifold.
 * Aligning all runtime consumers to the Gemini Embedding 2 space.
 */

/**
 * Stored vector-space label. Existing feedback_search_embeddings rows,
 * calibration rows and exam-target snapshots are keyed on this string and
 * must not change without a migration.
 */
export const MANIFOLD_MODEL = 'gemini-embedding-2-preview';

/** API model id sent to Google. Same vector space as MANIFOLD_MODEL. */
export const MANIFOLD_API_MODEL = 'gemini-embedding-2';

/** The raw dimensionality of the stored vectors in Postgres (Gemini 2 default). */
export const STORED_MANIFOLD_DIM = 3072;

/**
 * The dimensionality used for runtime math, PCA, and scheduler ranking.
 * Using 1024 for a balance of performance and precision (Matryoshka).
 */
export const RUNTIME_MANIFOLD_DIM = 1024;

/**
 * Dual-map selector:
 * - 'high': Gemini Embedding 2 (3072-d halfvec, paid paced backfill)
 * - 'lite': EmbeddingGemma 2 (768-d vector, local MLX fallback map)
 */
export type EmbeddingMap = 'high' | 'lite';

/** Local MLX fallback model id for the 768-d lite map. */
export const LITE_MANIFOLD_MODEL = 'embeddinggemma-2-bf16';

/** Dimensionality of the EmbeddingGemma 2 lite map stored in *_embeddings_lite. */
export const LITE_MANIFOLD_DIM = 768;

/**
 * Helper to truncate a 3072D vector to the runtime dimension.
 * Assumes Matryoshka-compatible embeddings where early dimensions carry the most signal.
 */
export function toRuntimeVector(v: number[]): number[] {
  if (v.length <= RUNTIME_MANIFOLD_DIM) return v;
  return v.slice(0, RUNTIME_MANIFOLD_DIM);
}
