/**
 * Knowledge Manifold
 *
 * Vector-based knowledge organization for exam-focused spaced repetition.
 * Designed for scale: 250k+ cards, HNSW indexing, batch operations.
 */

export { embedContent, embedBatch, formatCardForEmbedding, type EmbeddingResult } from './embeddings';
export {
  findSimilar,
  searchSimilar,
  findCardsForQuestion,
  findCardsNearVector,
  findQuestionsNearVector,
  findVideosNearVector,
  batchLoadConceptEmbeddings,
  batchLoadItemEmbeddings,
  batchLoadItemEmbeddingsWithFallback,
  loadQuestionEmbedding,
  type SimilarCard,
  type SimilarSearch,
  type SimilarSearchSource,
} from './similarity';
export {
  computeSameSpaceCentroid,
  computeSameSpaceConceptCentroids,
  mergeDualMapScores,
  resolveEmbeddingTarget,
  selectItemEmbeddingSpace,
  selectPairEmbeddingSpace,
  type DualMapBaseTable,
  type DualMapMode,
  type EmbeddingMap,
  type EmbeddingTableTarget,
  type LiteEmbeddingTable,
  type VectorSpaceAvailability,
} from './dual-map';
export {
  inferMastery,
  findKnowledgeGaps,
  getManifoldCoverage,
  updateRetrievalStrength,
  updateStabilityDays,
  computeNextDueAt,
  getDaysUntilExam,
  getCrossRotationTransfer,
  getGlobalKnowledgeState,
  // Decay functions for exam-day scheduling
  calculateDecayedStrength,
  getCurrentRetrievalStrength,
  predictRetrievalStrengthOnDate,
  type MasteryEstimate,
} from './inference';
export {
  participationRatio,
  spectralDimensionality,
  computeHubness,
  findNeighborEmbeddings,
  distractorGapDirection,
  type DimensionalityResult,
  type HubnessResult,
} from './dimensionality';
export {
  computeFlowAxis,
  getFlowDepth,
  getFlowAxis,
  scoreFlowAxis,
  type FlowAxisResult,
  type FlowAxisQuality,
} from './flow-axis';
