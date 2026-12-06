-- Composite lookup indexes for ItemYear4Relevance (2026-12-02).
--
-- Supports narrow-rotation and global-percentile-gated per-domain lookups so a
-- Year-4-only or sparse-rotation query never scans the entire scored population
-- of an item type to discover there are no qualifying rows.

-- CreateIndex
CREATE INDEX "ItemYear4Relevance_type_domain_rot_score_idx" ON "ItemYear4Relevance"("itemType", "domain", "sourceRotation", "score" DESC);

-- CreateIndex
CREATE INDEX "ItemYear4Relevance_type_domain_rot_gp_score_idx" ON "ItemYear4Relevance"("itemType", "domain", "sourceRotation", "globalPercentile", "score" DESC);
