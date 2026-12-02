-- Drop unused non-unique indexes (0 scans across 32+ days; 215 MB total):
-- 1. LearningEvent_conceptIds_idx: B-tree on text[] cannot serve array membership queries.
-- 2. feedback_search_cosine_idx: HNSW index unused because searchSql joins sources CTE and sorts with secondary key.
DROP INDEX IF EXISTS "LearningEvent_conceptIds_idx";
DROP INDEX IF EXISTS "feedback_search_cosine_idx";
