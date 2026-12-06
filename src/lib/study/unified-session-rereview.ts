import { Prisma } from '@prisma/client';
import {
  buildCandidateMediaSql,
  matchesResolvedMedia,
  mediaAttachmentWhere,
  mediaCandidateLimit,
  mediaRequiresImageFilter,
  resolveFallbackMediaCandidateWhere,
} from './media-review';
import { runWithIndexedMediaFallback } from '@/lib/figures/indexed-media-readiness.server';
import { itemExcludedByMediaPreferences } from './review-media-preferences';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { filterDeliverableReinforcementCardRows } from '@/lib/usmle/reinforcement-card-delivery';
import { shuffle } from '@/lib/utils/shuffle';
import { getCourseDayStart } from '@/lib/study-day';
import type { SessionContext } from './unified-session-types';
import { enrichItemsWithWalkMetadata } from '@/lib/audit/walk-metadata';
import { scoreOrderedPairwiseDistances } from '@/lib/manifold/scoring';
import { logExposures } from './unified-session-helpers';
import { questionImageIsPrompt, resolveImage } from '@/lib/figures/resolve';
import { resolveClipsForSession } from '@/lib/video/clip-access';
import type { ClipPromptData } from '@/components/review/clip-role';
import { resolveImageAlternatives } from '@/lib/figures/resolve-alternatives';
import { logger } from '@/lib/logger';
import { writeLiveServeDecisions } from './serve-decision-write';
import { learnerItemPredictionFor } from './learner-item-prediction-load';
import {
  sessionCandidateItemJoinSql,
  sessionCandidateItemWhere,
} from '@/lib/knowledge/session-candidate-scope';
import { capCrossSourceSessionItems } from '@/lib/knowledge/cross-source-cap';
import {
  ownerPrivateOrSharedCardScope,
  scopedCardProgressWhere,
  scopedCardSqlPredicate,
} from '@/lib/cards/read-repository.server';
import { normalizeAbbreviations } from './current-session-content';

export const REREVIEW_COOLDOWN_MS = 45 * 60 * 1000;
export const REREVIEW_DAILY_VIEW_CAP = 2;

/**
 * Rereview path: returns cards the user got wrong today.
 *
 * Fast query — no manifold, no scheduler. Just finds CardProgress rows
 * where lastReview >= startOfDay and lastQuality <= 2 (got it wrong),
 * excludes cards still inside their cool-down / daily view cap, hydrates the
 * cards, shuffles, and returns.
 *
 * Returns null if mode !== 'rereview' or no wrong cards found.
 */
export async function tryRereviewSession(ctx: SessionContext): Promise<NextResponse | null> {
  if (ctx.mode !== 'rereview') return null;
  // The rereview fast path is progress-ranked and historically unfiltered.
  // Let the topic-aware manifold own narrowed rereview requests instead of
  // serving unrelated wrong-today cards.
  if (ctx.topicsFilter) return null;
  // A cluster-scoped request is an explicit narrowing; this lane builds its own
  // candidate list and cannot honour it.
  if (ctx.clusterFilter) return null;
  if (ctx.isGuest) return NextResponse.json({ items: [], sessionId: ctx.sessionId, batchId: ctx.batchId });

  const now = new Date();
  // The grader's day: viewsTodayDate is stamped with this boundary.
  const startOfDay = getCourseDayStart(now);
  const cooldownCutoff = new Date(now.getTime() - REREVIEW_COOLDOWN_MS);

  // Serve-time recency exclusion. The lastReview / viewsToday gates below are
  // keyed on ANSWER time and answer count (both only update when the user grades
  // a card), so between the 1st and 2nd answer a wrong-today card re-qualifies on
  // every batch fetch and churns back within minutes. Gate on actual serve
  // exposures (content_exposed / card_reviewed within the 45-min cooldown) so a
  // card served recently is held out until the spacing interval passes — this is
  // the serve-recency guard the cache path already applies, missing here.
  const recentlyServed = await prisma.learningEvent.findMany({
    where: {
      userId: ctx.userId,
      sourceType: 'card',
      eventType: { in: ['content_exposed', 'card_reviewed'] },
      timestamp: { gte: cooldownCutoff },
    },
    select: { sourceId: true },
  });
  const excludeCardIds = new Set<string>([
    ...ctx.clientExcludeCardSet,
    ...recentlyServed.map((event) => event.sourceId),
  ]);

  const trustOverride = ctx.imageTier === 'copyright'
    ? 'copyright-required' as const
    : ctx.isGuest ? 'public' as const : 'auth-required' as const;
  const candidateLimit = mediaCandidateLimit(ctx.batchSize, ctx.media);
  const cardScope = ownerPrivateOrSharedCardScope(ctx.userId);
  const fetchWrongToday = async (
    eligibleMediaCardIds: string[] | null,
    mediaGate: Record<string, unknown> | null,
  ) => prisma.cardProgress.findMany({
    where: scopedCardProgressWhere(
      cardScope,
      {
        userId: ctx.userId,
        lastReview: { gte: startOfDay, lte: cooldownCutoff },
        lastQuality: { lte: 2 },
        OR: [
          { viewsTodayDate: null },
          { viewsTodayDate: { lt: startOfDay } },
          { viewsToday: { lt: REREVIEW_DAILY_VIEW_CAP } },
        ],
        // Exclude cards already in the current session AND any served in the last
        // 45 min (serve-recency), so a wrong-today card is not re-served as churn.
        ...(eligibleMediaCardIds !== null
          ? { cardId: { in: eligibleMediaCardIds } }
          : excludeCardIds.size > 0
            ? { cardId: { notIn: [...excludeCardIds] } }
            : {}),
      },
      {
        // Cross-source failures already re-enter through the normal relearn
        // lane. Keep this separate 3-item UI slot native-only so two parallel
        // requests cannot each consume the per-batch external-content budget.
        ...sessionCandidateItemWhere(ctx.rotation),
        ...(mediaGate ? { AND: [mediaGate] } : {}),
        deletedAt: null,
        shelvedAt: null,
      },
    ),
    select: {
      card: {
        select: {
          id: true,
          front: true,
          back: true,
          backs: true,
          context: true,
          abbreviations: true,
          sourceComponent: true,
          rotation: true,
          week: true,
          difficulty: true,
          topics: true,
          imageUrl: true,
          imageCaption: true,
          imageRole: true,
          clipId: true,
          clipRole: true,
          clipCaption: true,
          clusterId: true,
        },
      },
    },
    take: candidateLimit,
  });

  // Find cards the user got wrong today in this rotation
  const wrongToday = await runWithIndexedMediaFallback(
    prisma,
    mediaRequiresImageFilter(ctx.media),
    async () => {
      const excludeList = excludeCardIds.size > 0 ? [...excludeCardIds] : null;
      const scopeSql = scopedCardSqlPredicate(cardScope, 'c');
      const mediaSql = buildCandidateMediaSql('c', ctx.media, ctx.imageTier === 'copyright', trustOverride);
      const idRows = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT c.id AS id
        FROM "CardProgress" cp
        JOIN "Card" c ON c.id = cp."cardId"
        WHERE cp."userId" = ${ctx.userId}
          AND cp."lastReview" >= ${startOfDay}
          AND cp."lastReview" <= ${cooldownCutoff}
          AND cp."lastQuality" <= 2
          AND (
            cp."viewsTodayDate" IS NULL
            OR cp."viewsTodayDate" < ${startOfDay}
            OR cp."viewsToday" < ${REREVIEW_DAILY_VIEW_CAP}
          )
          ${excludeList ? Prisma.sql`AND cp."cardId" <> ALL(${excludeList}::text[])` : Prisma.empty}
          AND ${scopeSql}
          AND (${sessionCandidateItemJoinSql('c', ctx.rotation)})
          AND ${mediaSql}
          AND c."deletedAt" IS NULL
          AND c."shelvedAt" IS NULL
        LIMIT ${candidateLimit}
      `);
      const eligibleMediaCardIds = (idRows ?? []).map((row) => row.id);
      if (eligibleMediaCardIds.length === 0) return [];
      return fetchWrongToday(
        eligibleMediaCardIds,
        ctx.media ? mediaAttachmentWhere(ctx.media, ctx.imageTier === 'copyright') : null,
      );
    },
    async () => {
      const fallbackMediaGate = ctx.media
        ? await resolveFallbackMediaCandidateWhere(
            prisma,
            ctx.media,
            ctx.imageTier === 'copyright',
            trustOverride,
            'card',
          )
        : null;
      return fetchWrongToday(null, fallbackMediaGate);
    },
  );

  if (wrongToday.length === 0) {
    return NextResponse.json({ items: [], sessionId: ctx.sessionId, batchId: ctx.batchId });
  }

  // SQL-side similarityToPrior — no embedding bytes leave Postgres.
  const rereviewCardIds = wrongToday.map(({ card }) => card.id);
  const orderedForPairwise = rereviewCardIds.map((id) => ({
    id,
    table: 'card_embeddings' as const,
    column: 'card_id' as const,
  }));
  const similarityToPriorMap = await scoreOrderedPairwiseDistances(orderedForPairwise);

  // Clips resolve in one query for the batch, under the hydration contract: a
  // prompt clip that cannot be served drops its card, and a post-answer clip
  // that cannot be served is simply absent (2026-10-07: this lane, like the
  // instant lane, resolved only images).
  const clipMap = await resolveClipsForSession(
    wrongToday.map(({ card }) => card.clipId).filter((id): id is string => Boolean(id)),
    { isCopyrightTier: ctx.imageTier === 'copyright' },
  ).catch((err) => {
    logger.warn('rereview: clip resolution failed; prompt clips withheld', { err });
    return new Map<string, ClipPromptData>();
  });

  const rereviewItemsRaw = (await Promise.all(wrongToday.map(async ({ card }) => {
    // Mirror the instant/starter lanes: one bad sidecar must degrade that card,
    // not 500 the session.
    let resolved: Awaited<ReturnType<typeof resolveImage>> = null;
    try {
      resolved = await resolveImage(card.imageUrl ?? null, null, trustOverride);
    } catch (err) {
      logger.warn('rereview: card image resolve failed', { cardId: card.id, err });
    }
    // An image-as-prompt card's front IS the question; without its figure it is
    // unanswerable. Drop it rather than serve a broken card.
    if (questionImageIsPrompt(card.imageRole, card.imageUrl, card.front) && !resolved) return null;
    const clip = card.clipId ? clipMap.get(card.clipId) ?? null : null;
    if (card.clipRole === 'prompt' && !clip) return null;
    if (!matchesResolvedMedia({ imageUrl: resolved?.imageUrl, clip }, ctx.media)) return null;
    if (itemExcludedByMediaPreferences({
      type: 'card', front: card.front, imageUrl: resolved?.imageUrl, imageKey: resolved?.imageKey,
      imageRole: card.imageRole, imageMeta: resolved?.imageMeta, clipRole: card.clipRole,
    }, ctx.mediaPreferences)) return null;
    return {
      type: 'card' as const,
      ...(ctx.media ? { media: ctx.media } : {}),
      id: card.id,
      front: card.front,
      back: card.back,
      backs: card.backs as string[] | null,
      context: card.context,
      abbreviations: normalizeAbbreviations(card.abbreviations),
      sourceComponent: card.sourceComponent ?? undefined,
      rotation: card.rotation,
      week: card.week,
      difficulty: card.difficulty ?? undefined,
      topics: card.topics,
      imageUrl: resolved?.imageUrl ?? null,
      imageKey: resolved?.imageKey ?? null,
      // The harness rule: a caption is REQUIRED whenever imageUrl is set.
      // Omitting it made every image-bearing rereview card violate the
      // served-item contract that now gates this lane.
      imageCaption: card.imageCaption ?? null,
      imageRole: card.imageRole ?? null,
      imageMeta: resolved?.imageMeta,
      imageAlternatives: await resolveImageAlternatives({ ...card, type: 'card' }, card.imageUrl ?? null, null, trustOverride),
      clip,
      clipRole: card.clipRole === 'prompt' ? 'prompt' as const : null,
      clipCaption: card.clipCaption ?? null,
      // Top-level walk fields (Phase 1 of scheduler-walk-audit)
      servedBy: 'rereview' as const,
      clusterId: card.clusterId ?? null,
      poolSize: wrongToday.length,
      // Rereview cards were missed today (lastQuality <= 2) — the user's
      // real recall is low. 0.3 reflects that without overstating confidence;
      // the audit can flag rereview sessions whose avg recall drifts above
      // ~0.5 (the model thinks the user knows it but they kept missing it).
      predictedRecall: 0.3 as number | null,
      difficultyTier: null as 'scaffolding' | 'standard' | 'stretch' | null,
      // Existing decisionContext preserved for backward compat
      decisionContext: {
        servedBy: 'cached' as const,
        sessionType: 'review' as const,
        sessionId: ctx.sessionId,
        embeddingType: 'none' as const,
      },
    };
  }))).filter((item): item is NonNullable<typeof item> => item !== null);

  const eligibleRereviewItemsRaw = await filterDeliverableReinforcementCardRows(
    rereviewItemsRaw,
    {
      cardReadScope: ownerPrivateOrSharedCardScope(ctx.userId),
      logContext: { path: 'rereview', userId: ctx.userId, rotation: ctx.rotation },
    },
  );
  const cappedRereviewItemsRaw = capCrossSourceSessionItems(
    eligibleRereviewItemsRaw,
    {
      sessionRotation: ctx.rotation,
      allowedCrossSourceRotations: [],
      maxCrossSourceItems: 0,
      getRotation: (item) => item.rotation,
    },
  );
  const rereviewItems = enrichItemsWithWalkMetadata(
    ctx.media ? cappedRereviewItemsRaw.slice(0, ctx.batchSize) : cappedRereviewItemsRaw,
    similarityToPriorMap,
  );
  if (rereviewItems.length === 0) {
    return NextResponse.json({ items: [], sessionId: ctx.sessionId, batchId: ctx.batchId });
  }

  const rereviewItemsWithDecisions = await writeLiveServeDecisions(rereviewItems, {
    userId: ctx.userId,
    sessionId: ctx.sessionId,
    batchId: ctx.batchId,
    rotation: ctx.rotation,
    decisionPath: 'rereview',
    queueReason: 'failed-today',
    learnerItem: learnerItemPredictionFor(ctx),
  });

  // Note: positionInSession in content_exposed events reflects the
  // scheduler's intended order, not the client display order (shuffled below).
  // The scheduler's intended order for rereview is the db query order; the
  // shuffle is a UX-level change. Walk-audit consumers should treat
  // positionInSession as "scheduler rank", not "screen position".
  logExposures(rereviewItemsWithDecisions, {
    userId: ctx.userId,
    rotation: ctx.rotation,
    queueType: 'rereview',
    batchId: ctx.batchId,
    sessionId: ctx.sessionId,
    anonymousSessionId: ctx.anonymousSessionId,
    feedMode: ctx.feedMode,
  });

  const itemsForResponse = shuffle(rereviewItemsWithDecisions);

  return NextResponse.json({ items: itemsForResponse, sessionId: ctx.sessionId, batchId: ctx.batchId });
}
