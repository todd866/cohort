import { Prisma } from '@prisma/client';
import type { AccessTier } from '@/lib/images/types';
import {
  buildCandidateMediaSql,
  mediaRequiresImageFilter,
  resolveFallbackMediaCandidateWhere,
} from './media-review';
import { runWithIndexedMediaFallback } from '@/lib/figures/indexed-media-readiness.server';
import type { ReviewMedia } from '@/lib/review/review-intent';
/**
 * Due-backlog lane.
 *
 * The unified scheduler is concept-driven: it serves items attached to
 * concepts that need work before the exam, NOT by per-card `nextDueAt`. For a
 * heavy user on an under-conceptualised rotation, this strands the spaced-
 * repetition backlog — cards can be weeks overdue yet never served, and the
 * session reports "you've reviewed all available cards" while reviews pile up.
 *
 * This lane backfills a session with genuinely-overdue review cards (most
 * overdue first) whenever the concept-driven pool under-fills the requested
 * batch. It is additive: when the concept scheduler already fills the batch,
 * this contributes nothing.
 */

import type { prisma } from '@/lib/prisma';
import type { UnifiedSessionItem } from '@/lib/knowledge/unified-scheduler';
import {
  sessionCandidateItemJoinSql,
  sessionCandidateItemWhere,
} from '@/lib/knowledge/session-candidate-scope';
import { MAX_CROSS_SOURCE_ITEMS_PER_SESSION } from '@/lib/knowledge/cross-source-cap';
import {
  ownerPrivateOrSharedCardScope,
  scopedCardProgressWhere,
  scopedCardSqlPredicate,
} from '@/lib/cards/read-repository.server';
import {
  repetitionSlotShadow,
  type RepetitionSlotShadow,
} from './repetition-slot-shadow';
import type { SlotPools } from './repetition-slot';

export interface DueBacklogCard {
  id: string;
  nextDueAt: Date;
  stableId?: string;
  variantGroupId?: string | null;
  variantType?: string | null;
  complexity?: number;
  lastQuality?: number | null;
  correctCount?: number;
  /** Shadow-only. Absent unless this card was last answered correctly. */
  repetitionSlot?: RepetitionSlotShadow;
}

/** The slice of the app Prisma client this module needs — injected for testability. */
export type DueBacklogPrisma = Pick<typeof prisma, 'cardProgress'> & Partial<Pick<typeof prisma, '$queryRaw'>>;

export interface FetchDueBacklogOptions {
  media?: ReviewMedia;
  imageTrust?: AccessTier;
  isCopyrightTier?: boolean;
  userId: string;
  rotation: string;
  /** Server-authorized external source partitions eligible for this objective. */
  allowedCrossSourceRotations?: readonly string[];
  weekFilter: number | null;
  exactComplexity?: number;
  /** Card ids already selected / recently seen / open-issue — never re-serve. */
  excludeIds: Set<string>;
  limit: number;
  now: Date;
}

/**
 * Fetch the user's genuinely-overdue, servable review cards for a rotation,
 * most overdue first. Mirrors the servable-card predicate used by the bulk
 * candidate loader (suppressed / flagged / retired / leech gates) so the
 * backlog lane can never resurrect a card the scheduler intentionally hides.
 *
 * Requires `lastReview: { not: null }` — rows that exist but were never graded
 * (created on serve, default `nextDueAt` in the past) are *new* content, not a
 * review backlog, and must not masquerade as due reviews here.
 */
export async function fetchDueBacklogCards(
  prisma: DueBacklogPrisma,
  options: FetchDueBacklogOptions,
): Promise<DueBacklogCard[]> {
  const {
    userId,
    rotation,
    allowedCrossSourceRotations = [],
    weekFilter,
    excludeIds,
    limit,
    now,
  } = options;
  if (limit <= 0) return [];

  const sourceRotations = [...new Set(
    allowedCrossSourceRotations.filter(
      (sourceRotation) => sourceRotation !== rotation,
    ),
  )];
  const isCopyrightTier = options.isCopyrightTier === true;
  const effectiveImageTrust: AccessTier = options.imageTrust
    ?? (isCopyrightTier ? 'copyright-required' : 'auth-required');

  const runIndexed = async (): Promise<DueBacklogCard[]> => {
    const scopeSql = scopedCardSqlPredicate(ownerPrivateOrSharedCardScope(userId), 'c');
    const mediaSql = buildCandidateMediaSql('c', options.media, isCopyrightTier, effectiveImageTrust);
    const excludeList = excludeIds.size > 0 ? [...excludeIds] : null;
    const loadPartitionSql = async (rotationScopeSql: Prisma.Sql, take: number): Promise<DueBacklogCard[]> => {
      const rows = await prisma.$queryRaw!<Array<{ id: string; nextDueAt: Date | string }>>(Prisma.sql`
        SELECT c.id AS id, cp."nextDueAt" AS "nextDueAt"
        FROM "CardProgress" cp
        JOIN "Card" c ON c.id = cp."cardId"
        WHERE cp."userId" = ${userId}
          AND cp."nextDueAt" <= ${now}
          AND cp."lastReview" IS NOT NULL
          AND cp."suppressed" = false
          AND cp."flagged" = false
          AND cp."status" <> 'retired'
          AND (cp."leechSuppressedUntil" IS NULL OR cp."leechSuppressedUntil" < ${now})
          AND ${scopeSql}
          AND (${rotationScopeSql})
          AND ${mediaSql}
          AND c."deletedAt" IS NULL
          AND c."shelvedAt" IS NULL
          ${weekFilter !== null ? Prisma.sql`AND c."week" = ${weekFilter}` : Prisma.empty}
          ${options.exactComplexity != null ? Prisma.sql`AND c."complexity" = ${options.exactComplexity}` : Prisma.empty}
          ${excludeList ? Prisma.sql`AND c.id <> ALL(${excludeList}::text[])` : Prisma.empty}
        ORDER BY cp."nextDueAt" ASC
        LIMIT ${Math.floor(take)}
      `);
      return (rows ?? []).map((row) => ({
        id: row.id,
        nextDueAt: row.nextDueAt instanceof Date ? row.nextDueAt : new Date(row.nextDueAt),
      }));
    };

    const nativeRows = await loadPartitionSql(sessionCandidateItemJoinSql('c', rotation), limit);
    const boundedNativeRows = nativeRows.slice(0, limit);
    const sourceLimit = Math.min(
      MAX_CROSS_SOURCE_ITEMS_PER_SESSION,
      Math.max(0, limit - boundedNativeRows.length),
    );
    const sourceRows = sourceRotations.length > 0 && sourceLimit > 0
      ? await loadPartitionSql(
        Prisma.sql`c.rotation = ANY(${sourceRotations}::text[]) AND (${sessionCandidateItemJoinSql('c', rotation, sourceRotations)})`,
        sourceLimit,
      )
      : [];
    return [...boundedNativeRows, ...sourceRows.slice(0, sourceLimit)];
  };

  const runFallback = async (): Promise<DueBacklogCard[]> => {
    const mediaFilter = options.media
      ? await resolveFallbackMediaCandidateWhere(prisma, options.media, isCopyrightTier, effectiveImageTrust, 'card')
      : null;
    const loadPartition = async (
      cardScope: ReturnType<typeof sessionCandidateItemWhere> & {
        rotation?: { in: string[] };
      },
      take: number,
    ) => prisma.cardProgress.findMany({
      where: scopedCardProgressWhere(
        ownerPrivateOrSharedCardScope(userId),
        {
          userId,
          nextDueAt: { lte: now },
          lastReview: { not: null },
          suppressed: false,
          flagged: false,
          status: { notIn: ['retired'] },
          OR: [
            { leechSuppressedUntil: null },
            { leechSuppressedUntil: { lt: now } },
          ],
        },
        {
          ...cardScope,
          ...(mediaFilter ? { AND: [mediaFilter] } : {}),
          deletedAt: null,
          shelvedAt: null,
          ...(weekFilter !== null ? { week: weekFilter } : {}),
          ...(options.exactComplexity != null ? { complexity: options.exactComplexity } : {}),
          ...(excludeIds.size > 0 ? { id: { notIn: [...excludeIds] } } : {}),
        },
      ),
      orderBy: { nextDueAt: 'asc' },
      take,
      select: { nextDueAt: true, card: { select: { id: true } } },
    });

    // Fill the available backlog capacity from native rows first. Only a bounded
    // remainder may come from an authorized, target-matched source partition;
    // source rows can therefore never occupy the native query's database LIMIT.
    const nativeRows = await loadPartition(
      sessionCandidateItemWhere(rotation),
      limit,
    );
    const boundedNativeRows = nativeRows.slice(0, limit);
    const sourceLimit = Math.min(
      MAX_CROSS_SOURCE_ITEMS_PER_SESSION,
      Math.max(0, limit - boundedNativeRows.length),
    );
    const sourceRows = sourceRotations.length > 0 && sourceLimit > 0
      ? await loadPartition(
        {
          ...sessionCandidateItemWhere(rotation, sourceRotations),
          rotation: { in: sourceRotations },
        },
        sourceLimit,
      )
      : [];

    return [
      ...boundedNativeRows,
      ...sourceRows.slice(0, sourceLimit),
    ].map((row) => ({ id: row.card.id, nextDueAt: row.nextDueAt }));
  };

  return runWithIndexedMediaFallback(
    prisma,
    mediaRequiresImageFilter(options.media),
    runIndexed,
    runFallback,
  );
}

export interface AppendDueBacklogOptions {
  batchSize: number;
  userId: string;
  rotation: string;
  /** Server-authorized external source partitions eligible for this objective. */
  allowedCrossSourceRotations?: readonly string[];
  weekFilter: number | null;
  /** Recent (24h) + client + open-issue card ids already excluded by the scheduler. */
  excludedCardIds: Set<string>;
  now: Date;
}

/**
 * If the concept-driven `items` under-fill `batchSize`, backfill the remaining
 * slots with the user's most-overdue review cards. Returns `items` unchanged
 * (and skips the DB entirely) when the batch is already full.
 *
 * The backlog cards are excluded from anything already chosen this batch and
 * from the scheduler's existing exclusion set, so a card is never duplicated
 * or resurrected after suppression.
 */
export async function appendDueBacklog(
  prisma: DueBacklogPrisma,
  items: UnifiedSessionItem[],
  options: AppendDueBacklogOptions,
): Promise<UnifiedSessionItem[]> {
  const {
    batchSize,
    userId,
    rotation,
    allowedCrossSourceRotations = [],
    weekFilter,
    excludedCardIds,
    now,
  } = options;
  if (items.length >= batchSize) return items;

  // Anything already chosen this batch, plus the scheduler's recent/client/
  // open-issue excludes — the backlog must avoid all of them.
  const exclude = new Set(excludedCardIds);
  for (const item of items) {
    if (item.type === 'card') exclude.add(item.id);
  }

  const dueCards = await fetchDueBacklogCards(prisma, {
    userId,
    rotation,
    allowedCrossSourceRotations,
    weekFilter,
    excludeIds: exclude,
    // Query only the actual open capacity. This lets the fetcher decide how
    // much source fill is needed after exhausting native backlog rows.
    limit: batchSize - items.length,
    now,
  });

  const fill = selectDueBacklogFill({
    currentCount: items.length,
    targetSize: batchSize,
    dueCards,
    excludeIds: exclude,
  });
  if (fill.length === 0) return items;

  const backlogItems: UnifiedSessionItem[] = fill.map((card) => ({
    type: 'card',
    id: card.id,
    rotation,
    conceptId: '',
    conceptName: '',
    priority: 0.5,
    interventionReason: 'needs_retest',
    ...(card.repetitionSlot ? { repetitionSlot: card.repetitionSlot } : {}),
  }));

  return [...items, ...backlogItems];
}

export interface SelectDueBacklogFillOptions {
  /** Items already chosen by the concept scheduler for this batch. */
  currentCount: number;
  /** Requested batch size. */
  targetSize: number;
  /** Candidate overdue cards (any order — sorted here). */
  dueCards: DueBacklogCard[];
  /** Card ids already selected, recently seen, or otherwise excluded. */
  excludeIds: Set<string>;
  /**
   * In-memory pools for the shadow substitute. Absent on callers that have
   * not already loaded them; the served ids do not depend on it.
   */
  slotPools?: SlotPools;
}

/**
 * Choose which overdue cards should fill the unused slots of a batch.
 * Returns at most `targetSize - currentCount` cards, most overdue first,
 * skipping anything in `excludeIds`.
 */
export function selectDueBacklogFill(
  options: SelectDueBacklogFillOptions,
): DueBacklogCard[] {
  const { currentCount, targetSize, dueCards, excludeIds } = options;
  const openSlots = targetSize - currentCount;
  if (openSlots <= 0) return [];

  return dueCards
    .filter((c) => !excludeIds.has(c.id))
    .sort((a, b) => a.nextDueAt.getTime() - b.nextDueAt.getTime())
    .slice(0, openSlots)
    .map((card) => withRepetitionSlotShadow(card, options.slotPools));
}

function withRepetitionSlotShadow(
  card: DueBacklogCard,
  pools: SlotPools | undefined,
): DueBacklogCard {
  if (!pools || card.stableId == null || card.complexity == null) return card;
  const repetitionSlot = repetitionSlotShadow({
    cardId: card.id,
    stableId: card.stableId,
    variantGroupId: card.variantGroupId ?? null,
    variantType: card.variantType ?? null,
    complexity: card.complexity,
    lastQuality: card.lastQuality ?? null,
    correctCount: card.correctCount ?? 0,
  }, pools);
  return repetitionSlot ? { ...card, repetitionSlot } : card;
}
