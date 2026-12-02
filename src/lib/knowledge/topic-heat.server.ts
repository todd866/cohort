/**
 * Topic heat — the Prisma side.
 *
 * BACKGROUND / PAGE-RENDER USE ONLY — never import from the session serve
 * path. Like the currency board it replaced, this aggregates a learner's
 * backwards-looking review history, which is exactly the class of query
 * .claude/rules/hot-path-latency.md keeps off the request path. The sanctioned
 * caller is the profile page render; it is listed in BACKGROUND_ONLY_MODULES
 * in scripts/ops/check-hot-path-history.ts so any serve-path import fails the
 * lint.
 *
 * ONE grouped query for the whole grid. A rotation runs from a few thousand
 * cards to tens of thousands, so the weighting and the freshness test happen in
 * Postgres and only one row per cluster crosses the wire. The weights and window come from topic-heat.ts as bound parameters
 * rather than being re-spelled in SQL, so there is still exactly one place
 * where "hard counts double" is written down.
 *
 * Clusters cover CARDS only — `Question` has no clusterId, and assigning one
 * means an embedding backfill, not a column. So a square counts the cards in
 * its cluster, and clicking it serves those same cards. The number and the
 * action agree, which matters more here than padding the grid with MCQs that
 * a fuzzy topic-overlap join might or might not have got right.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { getProgressRotation } from './progress-rotation.server';
import {
  getExamDateForUser,
  getRotation,
  isSelfPacedExamDate,
} from '@/lib/rotations';
import { resolveClusterLabel } from './cluster-subject-label';
import { countSecuredFacts, isProgressSecured, type PassSet } from './pass-set';
import { passSetForPool, rotationHasPassSet } from './pass-set-inputs';
import {
  projectReadiness,
  type ReadinessPoint,
  type ReadinessProjection,
} from './readiness-trend';
import {
  DAY_MS,
  DEFAULT_HORIZON_DAYS,
  DEFAULT_STABILITY_DAYS,
  DIFFICULTY_WEIGHT,
  MIN_STABILITY_DAYS,
  WARM_CEILING,
  classifyTopicHeat,
  summarizeTopicReadiness,
  type TopicHeat,
  type TopicReadinessSummary,
} from './topic-heat';
import { summarizeTopicSignals } from '@/lib/study/study-readout';
export interface TopicSquare extends TopicHeat {
  /** Cluster id. */
  id: string;
  label: string;
  /** A few real card fronts, so the detail panel can say what the topic IS. */
  sampleFronts: string[];
  /** Where clicking the square sends the learner. */
  clusterId: string;
  rotation: string;
  /** Reviews currently due in this cluster (optional for older fixtures). */
  dueCount?: number;
  /** Unseen high-yield cards in this cluster (optional for older fixtures). */
  unseenHighYieldCount?: number;
}

export interface TopicHeatmap {
  rotation: string;
  /** Weekly ready-counts over the trailing window; [] when the replay fails. */
  trend: ReadinessPoint[];
  /** Where the trend lands on exam day. Null when there is nothing to project. */
  projection: ReadinessProjection | null;
  /** Human label for the rotation, e.g. "CAH". Falls back to the slug. */
  rotationLabel: string;
  /** Days to the exam, for the countdown only; not part of the current recall score. */
  horizonDays: number;
  /**
   * False when no exam date is on file and horizonDays is the default horizon,
   * so nothing downstream reads it as a countdown. Absent means dated.
   */
  examDated?: boolean;
  squares: TopicSquare[];
  /** Facts it takes to pass, and how many this learner has secured. Null off exam rotations. */
  passSet?: PassSetReadout | null;
}

export interface PassSetReadout {
  size: number;
  secured: number;
  /** Share of the exam's relevance mass the pass set covers (0-1). */
  coverage: number;
}

/** The corpus side changes when content is seeded, not per view. */
const PASS_SET_CORPUS_TTL_MS = 15 * 60_000;
const passSetCorpus = new Map<string, { at: number; passSet: PassSet | null }>();

async function loadRotationPassSet(rotation: string, now: Date): Promise<PassSet | null> {
  const hit = passSetCorpus.get(rotation);
  if (hit && now.getTime() - hit.at < PASS_SET_CORPUS_TTL_MS) return hit.passSet;
  const cards = await prisma.card.findMany({
    where: { rotation, deletedAt: null, shelvedAt: null, ownerUserId: null },
    select: {
      id: true, rotation: true, variantGroupId: true, importance: true,
      examRelevancePct: true, examDomain: true, topics: true,
    },
  });
  const passSet = passSetForPool(cards, rotation);
  passSetCorpus.set(rotation, { at: now.getTime(), passSet });
  return passSet;
}

/**
 * "Pass set 2,555 · 312 secured": the learner-facing count, replacing the
 * rotation's raw card total. Secured is the CardProgress form of the
 * must-know test (pass-set.ts isProgressSecured). Losing it costs the readout,
 * never the map.
 */
export async function loadPassSetReadout(
  userId: string,
  rotation: string,
  now: Date = new Date(),
): Promise<PassSetReadout | null> {
  if (!rotationHasPassSet(rotation)) return null;
  try {
    const [passSet, progress] = await Promise.all([
      loadRotationPassSet(rotation, now),
      // Only rows that can pass the test: two correct, a passing last grade, not overdue.
      prisma.cardProgress.findMany({
        where: {
          userId,
          correctCount: { gte: 2 },
          lastQuality: { gte: 3 },
          nextDueAt: { gt: now },
          suppressed: false,
          card: { rotation, deletedAt: null, shelvedAt: null },
        },
        select: {
          cardId: true, lastQuality: true, correctCount: true, stabilityDays: true,
          lastReview: true, nextDueAt: true, suppressed: true,
        },
      }),
    ]);
    if (!passSet || passSet.size === 0) return null;
    const secured = countSecuredFacts(
      passSet,
      progress.filter((row) => isProgressSecured(row, now)).map((row) => row.cardId),
    );
    return { size: passSet.size, secured, coverage: passSet.coverageShare };
  } catch (error) {
    logger.warn('Failed to load pass-set readout', { rotation, error: String(error) });
    return null;
  }
}

/** How many example card fronts each square carries, and how much of each. */
const SAMPLE_FRONTS_PER_TOPIC = 3;
const MAX_SAMPLE_FRONT_CHARS = 110;

interface ClusterHeatRow {
  cluster_id: string;
  cluster_name: string | null;
  item_count: number;
  seen_count: number;
  total_weight: number;
  held_weight: number;
  last_answered_at: Date | null;
  sample_fronts: string[];
  due_count?: number;
  unseen_high_yield_count?: number;
}

/**
 * One row per cluster, weighted by difficulty and current successful recall.
 *
 * Suppressed cards are excluded: a learner who has told us not to serve a card
 * should not be told they are behind on it. `lastReview` is the per-card
 * answer clock CardProgress already maintains, so this needs no LearningEvent
 * scan.
 */
async function loadClusterRows(
  userId: string,
  rotation: string,
  now: Date,
  horizonDays: number,
): Promise<ClusterHeatRow[]> {
  return prisma.$queryRaw<ClusterHeatRow[]>`
    SELECT
      c."clusterId"                 AS cluster_id,
      MAX(cl.name)                  AS cluster_name,
      COUNT(*)::int                 AS item_count,
      COUNT(p."lastReview")::int    AS seen_count,
      COALESCE(SUM(
        CASE c.difficulty
          WHEN 'easy' THEN ${DIFFICULTY_WEIGHT.easy}::float
          WHEN 'hard' THEN ${DIFFICULTY_WEIGHT.hard}::float
          ELSE ${DIFFICULTY_WEIGHT.medium}::float
        END
      ), 0)::float                  AS total_weight,
      -- itemReadiness() in topic-heat.ts: successful latest recall × sqrt(S/(S+age)).
      -- Never-answered items contribute nothing and so drag the topic's mean
      -- down, which is how coverage enters the score.
      COALESCE(SUM(
        CASE WHEN p."lastReview" IS NULL OR p."lastQuality" IS NULL
          OR p."lastQuality" < 3 OR p."lastQuality" > 5 THEN 0 ELSE
          (CASE c.difficulty
            WHEN 'easy' THEN ${DIFFICULTY_WEIGHT.easy}::float
            WHEN 'hard' THEN ${DIFFICULTY_WEIGHT.hard}::float
            ELSE ${DIFFICULTY_WEIGHT.medium}::float
          END)
          * SQRT(
              (GREATEST(COALESCE(p."stabilityDays", ${DEFAULT_STABILITY_DAYS}::float),
                        ${MIN_STABILITY_DAYS}::float))
              /
              (GREATEST(COALESCE(p."stabilityDays", ${DEFAULT_STABILITY_DAYS}::float),
                        ${MIN_STABILITY_DAYS}::float)
               + GREATEST(0, EXTRACT(EPOCH FROM (${now}::timestamptz - p."lastReview")) / 86400))
            )
        END
      ), 0)::float                  AS held_weight,
      MAX(p."lastReview")           AS last_answered_at,
      COUNT(*) FILTER (
        WHERE p."lastReview" IS NOT NULL
          AND p."nextDueAt" IS NOT NULL
          AND p."nextDueAt" <= ${now}::timestamptz
      )::int                        AS due_count,
      COUNT(*) FILTER (
        WHERE p."lastReview" IS NULL
          AND (COALESCE(c.importance, 1) >= 2 OR COALESCE(c."examRelevancePct", 0) >= 0.5)
      )::int                        AS unseen_high_yield_count,
      -- A couple of real card fronts. The tidied cluster label says "Neurology";
      -- these say what the 9 cards in it actually ask, which is the question a
      -- learner is really asking when they hover a square.
      -- Ordered by a hash rather than by id: cards built from one sentence by
      -- moving the blank sit adjacent by id, so the first three would often be
      -- three phrasings of the same fact. A stable hash spreads the sample.
      (array_agg(LEFT(c.front, ${MAX_SAMPLE_FRONT_CHARS}) ORDER BY md5(c.id)))[1:${SAMPLE_FRONTS_PER_TOPIC}]
                                    AS sample_fronts
    FROM "Card" c
    JOIN "Cluster" cl ON cl.id = c."clusterId"
    LEFT JOIN "CardProgress" p
      ON p."cardId" = c.id AND p."userId" = ${userId}
    WHERE c.rotation = ${rotation}
      AND c."clusterId" IS NOT NULL
      -- Live cards only. Until 2026-09-15 this counted soft-deleted cards too:
      -- 1,054 of them in CAH alone, so every square's denominator was inflated
      -- and "80/129 ready" was not a real number. The square that surfaced it
      -- held exactly two cards, both dead since May, rendering as "1/2 studied
      -- · 23% ready" — and clicking it resolved to a cluster with zero LIVE
      -- cards in the rotation, which is how a topic square served an
      -- unrelated question from an unscoped session.
      AND c."deletedAt" IS NULL
      AND c."shelvedAt" IS NULL
      -- Drop the card entirely rather than counting it unseen: a suppressed
      -- card must not inflate the topic's denominator either.
      AND COALESCE(p.suppressed, false) = false
    GROUP BY c."clusterId"
  `;
}

/**
 * Days from now until this rotation's exam.
 *
 * Prefers the learner's own UserRotation date over the block default, ignores
 * the 2099 self-paced sentinel, and falls back to a fixed horizon when there
 * is no exam to aim at — a self-paced deck still deserves a working map, it
 * just has no deadline to tighten against.
 */
async function loadHorizonDays(
  userId: string,
  rotation: string,
  now: Date,
): Promise<number> {
  return (await loadHorizon(userId, rotation, now)).days;
}

/** The horizon, and whether it is a real exam date rather than the default. */
async function loadHorizon(
  userId: string,
  rotation: string,
  now: Date,
): Promise<{ days: number; dated: boolean }> {
  const fallback = { days: DEFAULT_HORIZON_DAYS, dated: false };
  try {
    const examDate = await getExamDateForUser(rotation, userId);
    if (!examDate || isSelfPacedExamDate(examDate)) return fallback;
    const days = (examDate.getTime() - now.getTime()) / DAY_MS;
    // A past exam stops tightening the grid to nothing; the learner has moved on.
    return days > 0 ? { days, dated: true } : fallback;
  } catch {
    return fallback;
  }
}

/** How far back the readiness replay reaches, sampling weekly. */
const TREND_WEEKS = 8;

/**
 * Replay the ready-count weekly over the trailing window.
 *
 * Each sample uses the latest card grade at that date. Historical stability
 * is unavailable here: the replay uses the fixed default, never today's
 * stability (which would leak later learning into the past). It is approximate. One query: sample dates cross-joined
 * against the rotation's cards, each card's most recent review before that
 * date, aggregated per cluster and counted. Sub-second on a rotation of a few
 * thousand cards: page-render territory, and nowhere near the serve path.
 */
async function loadTrend(
  userId: string,
  rotation: string,
  now: Date,
  horizonDays: number,
): Promise<ReadinessPoint[]> {
  const rows = await prisma.$queryRaw<{ d: string; ready: number }[]>`
    WITH samples AS (
      SELECT generate_series(
        ${now}::timestamptz - (${TREND_WEEKS * 7} || ' days')::interval,
        ${now}::timestamptz,
        interval '7 days'
      ) AS at
    ),
    cards AS (
      SELECT c.id, c."clusterId" cid,
             CASE c.difficulty
               WHEN 'easy' THEN ${DIFFICULTY_WEIGHT.easy}::float
               WHEN 'hard' THEN ${DIFFICULTY_WEIGHT.hard}::float
               ELSE ${DIFFICULTY_WEIGHT.medium}::float
             END w
      FROM "Card" c
      -- The same card set as the grid (loadClusterRows): live cards in a
      -- cluster that exists. Without these two filters the replay scored
      -- 139 PWH topics against the grid's 125, and the profile paired a
      -- ready count from one with a projection from the other.
      JOIN "Cluster" cl ON cl.id = c."clusterId"
      LEFT JOIN "CardProgress" p ON p."cardId" = c.id AND p."userId" = ${userId}
      WHERE c.rotation = ${rotation}
        AND c."clusterId" IS NOT NULL
        AND c."deletedAt" IS NULL
        AND c."shelvedAt" IS NULL
        AND COALESCE(p.suppressed, false) = false
    ),
    -- One pass over this learner's card events, joined once. The obvious shape
    -- is a correlated "most recent review before this sample" subquery, and it
    -- costs samples x cards scans — 42k of them on this rotation, measured at
    -- 3.6s. Joining the events in and using a FILTER aggregate is the same
    -- answer in 0.4s.
    ev AS (
      SELECT e."sourceId" id, e.id event_id, e.timestamp ts, e.quality
      FROM "LearningEvent" e
      WHERE e."userId" = ${userId} AND e."sourceType" = 'card'
        -- 'card_reviewed' ONLY. Filtering on sourceType alone also catches
        -- content_exposed, which is an impression rather than an answer, and
        -- the trend then disagrees with the grid beside it, by a wide margin.
        -- CardProgress.lastReview, which the grid reads, moves on a graded
        -- review, so this must match it.
        AND e."eventType" = 'card_reviewed'
        AND (e."memoryDisposition" IS NULL OR e."memoryDisposition" = 'applied')
        AND e.timestamp >= ${now}::timestamptz - interval '400 days'
    ),
    per AS (
      SELECT s.at, cd.cid, cd.id, MIN(cd.w) w,
             MAX(ev.ts) FILTER (WHERE ev.ts <= s.at) last_at,
             (array_agg(ev.quality ORDER BY ev.ts DESC, ev.event_id DESC)
               FILTER (WHERE ev.ts <= s.at))[1] last_quality
      FROM samples s
      CROSS JOIN cards cd
      LEFT JOIN ev ON ev.id = cd.id
      GROUP BY s.at, cd.cid, cd.id
    ),
    scored AS (
      SELECT at, cid, SUM(w) tw,
        SUM(CASE WHEN last_at IS NULL OR last_quality IS NULL
          OR last_quality < 3 OR last_quality > 5 THEN 0 ELSE
          w * SQRT(
            ${DEFAULT_STABILITY_DAYS}::float
            / (${DEFAULT_STABILITY_DAYS}::float
               + GREATEST(0, EXTRACT(EPOCH FROM (at - last_at)) / 86400))
          ) END) hw
      FROM per GROUP BY 1, 2
    )
    SELECT to_char(at, 'YYYY-MM-DD') d,
           COUNT(*) FILTER (WHERE tw > 0 AND hw / tw >= ${WARM_CEILING}::float)::int ready
    FROM scored GROUP BY 1 ORDER BY 1
  `;
  return rows.map((row) => ({ date: row.d, ready: row.ready }));
}

/**
 * Stable order, by label.
 *
 * NOT sorted by heat, though that was the first instinct and it was wrong. A
 * grid ordered coldest-first bands into solid blocks — grey, then a red
 * column, then orange, then green — which is a stacked bar chart wearing a
 * heatmap's clothes. Worse, it makes position meaningless: a square moves
 * every time its score changes, so the learner can never learn where a topic
 * lives, and can never watch one turn green IN PLACE. Since the whole point is
 * "all green by exam day", the squares have to hold still for that to be
 * visible. The eye finds the red ones by colour; that is what colour is for.
 */
function sortStably(a: TopicSquare, b: TopicSquare): number {
  const byLabel = a.label.localeCompare(b.label);
  return byLabel !== 0 ? byLabel : a.id.localeCompare(b.id);
}

async function loadMemberTopics(rotation: string): Promise<Map<string, string[][]>> {
  const rows = await prisma.$queryRaw<Array<{ cluster_id: string; topics: string[] }>>`
    SELECT "clusterId" AS cluster_id, topics
    FROM "Card"
    WHERE rotation = ${rotation}
      AND "deletedAt" IS NULL
      AND "shelvedAt" IS NULL
      AND "clusterId" IS NOT NULL
  `;
  const topics = new Map<string, string[][]>();
  for (const row of rows) {
    const list = topics.get(row.cluster_id) ?? [];
    list.push(row.topics ?? []);
    topics.set(row.cluster_id, list);
  }
  return topics;
}

function clusterRowsToSquares(
  rows: readonly ClusterHeatRow[],
  rotation: string,
  now: Date,
  memberTopics: ReadonlyMap<string, readonly (readonly string[])[]>,
): TopicSquare[] {
  return rows
    .map((row): TopicSquare => ({
      ...classifyTopicHeat({
        itemCount: row.item_count,
        seenCount: row.seen_count,
        totalWeight: row.total_weight,
        heldWeight: row.held_weight,
        lastAnsweredAt: row.last_answered_at,
        now,
      }),
      id: row.cluster_id,
      label: resolveClusterLabel({
        clusterId: row.cluster_id,
        storedName: row.cluster_name ?? '',
        rotation,
        memberTopics: memberTopics.get(row.cluster_id) ?? [],
      }),
      sampleFronts: (row.sample_fronts ?? []).filter((front): front is string => !!front),
      clusterId: row.cluster_id,
      rotation,
      dueCount: row.due_count ?? 0,
      unseenHighYieldCount: row.unseen_high_yield_count ?? 0,
    }))
    .sort(sortStably);
}

/**
 * Lightweight current-state read for the review drawer. It deliberately omits
 * the eight-week LearningEvent replay used by the profile trend.
 */
export async function loadTopicReadinessSummary(
  userId: string,
  rotation: string,
  now: Date = new Date(),
): Promise<TopicReadinessSummary | null> {
  try {
    const horizonDays = await loadHorizonDays(userId, rotation, now);
    const [rows, memberTopics] = await Promise.all([
      loadClusterRows(userId, rotation, now, horizonDays),
      loadMemberTopics(rotation),
    ]);
    const squares = clusterRowsToSquares(rows, rotation, now, memberTopics);
    if (squares.length === 0) return null;
    return {
      rotation,
      rotationLabel: getRotation(rotation)?.shortName ?? rotation,
      horizonDays,
      ...summarizeTopicReadiness(squares),
      ...summarizeTopicSignals(squares),
    };
  } catch (error) {
    logger.warn('Failed to load topic readiness summary', {
      userId,
      rotation,
      error: String(error),
    });
    return null;
  }
}

/**
 * Current topic squares and the exam horizon, without the trend replay: the
 * Talk Coach's summary (src/lib/talk/coach-summary.server.ts). Read when the
 * learner taps Coach, never on the review serve path. Throws on failure; the
 * caller degrades to no summary.
 */
export async function loadTopicSquares(
  userId: string,
  rotation: string,
  now: Date = new Date(),
): Promise<{ squares: TopicSquare[]; horizonDays: number; examDated: boolean }> {
  const horizon = await loadHorizon(userId, rotation, now);
  const [rows, memberTopics] = await Promise.all([
    loadClusterRows(userId, rotation, now, horizon.days),
    loadMemberTopics(rotation),
  ]);
  return { squares: clusterRowsToSquares(rows, rotation, now, memberTopics), horizonDays: horizon.days, examDated: horizon.dated };
}

/**
 * The knowledge heatmap for one learner: every cluster in the rotation they
 * are currently on, plus the pinned never-forget squares.
 *
 * Returns null when there is no current rotation or the read fails — the
 * profile hides the grid rather than showing a wall of false grey.
 */
export async function loadTopicHeatmap(
  userId: string,
  now: Date = new Date(),
): Promise<TopicHeatmap | null> {
  try {
    const rotation = await getProgressRotation(userId);
    if (!rotation) return null;

    const horizon = await loadHorizon(userId, rotation, now);
    const horizonDays = horizon.days;
    const [rows, trend, memberTopics, passSet] = await Promise.all([
      loadClusterRows(userId, rotation, now, horizonDays),
      // Best-effort: losing the trend costs a sparkline, never the grid.
      loadTrend(userId, rotation, now, horizonDays).catch((): ReadinessPoint[] => []),
      loadMemberTopics(rotation),
      loadPassSetReadout(userId, rotation, now),
    ]);

    const squares = clusterRowsToSquares(rows, rotation, now, memberTopics);

    if (squares.length === 0) return null;
    return {
      rotation,
      trend,
      projection: trend.length > 0
        ? projectReadiness({ points: trend, totalTopics: squares.length, daysToExam: horizonDays })
        : null,
      rotationLabel: getRotation(rotation)?.shortName ?? rotation,
      horizonDays,
      examDated: horizon.dated,
      squares,
      passSet,
    };
  } catch (error) {
    // Losing this costs one profile render's grid, never the page.
    logger.warn('Failed to load topic heatmap; hiding the grid', {
      userId,
      error: String(error),
    });
    return null;
  }
}
