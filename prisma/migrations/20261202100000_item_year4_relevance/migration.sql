-- Year 4 relevance from existing embeddings (2026-12-02).
--
-- One row per scored card or question: the item's similarity to the Year 4
-- anchor set on one scale across all rotations, its anchor-referenced and
-- corpus percentiles, and its nearest anchor domain. Written only by
-- `npm run manifold:year4-relevance -- --apply`; read by the Year 4 Mix pack
-- and session. A new, empty table: the plain CREATE INDEX statements below
-- take no lock on any existing table.
--
-- No foreign key to Card/Question on purpose: readers always join through the
-- live item, and the compute script prunes rows of deleted items.

-- CreateTable
CREATE TABLE "ItemYear4Relevance" (
    "itemType" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "sourceRotation" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "percentile" DOUBLE PRECISION NOT NULL,
    "globalPercentile" DOUBLE PRECISION NOT NULL,
    "corpusPercentile" DOUBLE PRECISION NOT NULL,
    "domain" INTEGER NOT NULL,
    "domainSim" DOUBLE PRECISION NOT NULL,
    "isAnchor" BOOLEAN NOT NULL DEFAULT false,
    "modelVersion" TEXT NOT NULL,
    "computedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItemYear4Relevance_pkey" PRIMARY KEY ("itemType","itemId")
);

-- CreateIndex
CREATE INDEX "ItemYear4Relevance_itemType_score_idx" ON "ItemYear4Relevance"("itemType", "score" DESC);

-- CreateIndex
CREATE INDEX "ItemYear4Relevance_itemType_domain_score_idx" ON "ItemYear4Relevance"("itemType", "domain", "score" DESC);

-- CreateIndex
CREATE INDEX "ItemYear4Relevance_anchor_domain_idx" ON "ItemYear4Relevance"("domain") WHERE "isAnchor" = true;

-- CreateIndex
CREATE INDEX "ItemYear4Relevance_modelVersion_idx" ON "ItemYear4Relevance"("modelVersion");
