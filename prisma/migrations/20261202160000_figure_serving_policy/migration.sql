-- Materialised serving-policy lookup for `/figures/` keys (2026-12-02).
--
-- Replaces multi-megabyte per-request `ANY(text[])` figure-key binds in Year 4
-- relevance SQL with a primary-key `LEFT JOIN "FigureServingPolicy"`. A new,
-- empty table: the plain CREATE TABLE and CREATE INDEX below take no lock on
-- any existing table.
--
-- Populated by `npm run figures:sync-policy -- --apply` (and also refreshed by
-- `npm run manifold:year4-relevance -- --apply`).

-- CreateTable
CREATE TABLE "FigureServingPolicy" (
    "imageKey" TEXT NOT NULL,
    "minTierRank" SMALLINT NOT NULL,
    "isPromptByDefault" BOOLEAN NOT NULL DEFAULT false,
    "withdrawn" BOOLEAN NOT NULL DEFAULT false,
    "syncedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FigureServingPolicy_pkey" PRIMARY KEY ("imageKey")
);

-- CreateIndex
CREATE INDEX "FigureServingPolicy_withdrawn_minTierRank_idx" ON "FigureServingPolicy"("withdrawn", "minTierRank");

-- CreateTable
-- Singleton generation stamp (`id = 'current'`) updated atomically alongside
-- `FigureServingPolicy` so readers fail closed when the table is empty or stale
-- relative to the running release's figure index and withdrawal registry.
CREATE TABLE "FigureServingPolicyMeta" (
    "id" TEXT NOT NULL,
    "sourceDigest" TEXT NOT NULL,
    "rowCount" INTEGER NOT NULL,
    "syncedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FigureServingPolicyMeta_pkey" PRIMARY KEY ("id")
);
