import { loadTopicHeatmapForRequest } from './topic-heat-for-request';
import { loadReviewCalendar } from '@/lib/knowledge/review-calendar.server';
import { loadLeaderboard } from '@/lib/leaderboard/leaderboard.server';
import { summarizeTopicReadiness } from '@/lib/knowledge/topic-heat';
import { peekRotationDailyTarget } from '@/lib/study/rotation-daily-target-memo';
import { getStudyDayStart } from '@/lib/study-day';
import { TopicHeatmap } from '@/components/profile/TopicHeatmap';
import { StudyReadouts } from '@/components/study/StudyReadouts';
import { ProfileStudyReadoutClient } from './profile-study-readout-client';
import { ProfileLeaderboard, type BoardResponse } from './profile-leaderboard';
import { ReviewHeatmap } from '@/components/profile/ReviewHeatmap';
import { ProfileReservedSlot } from './profile-reserved-slot';
import { SECTION_HEADER } from '@/components/stats/instrument-chrome';
import {
  REVIEW_CALENDAR_SLOT_CLASS,
  STUDY_READOUT_SLOT_CLASS,
  TOPIC_READINESS_SLOT_CLASS,
} from './profile-slot-classes';

/**
 * The two heavy sections of the profile, split out so the page does not wait
 * for them.
 *
 * Measured 2026-09-17: the profile awaited `loadTopicHeatmap` in the same
 * `Promise.all` as its cheap reads, and on a heavily-used account that call
 * took over ten seconds — so nothing on the page rendered, not the identity,
 * not the request box, not the links, until a sparkline finished computing.
 *
 * The cost is the readiness TREND, which cross-joins tens of thousands of
 * sample-card pairs against a long event history. Its own comment already called it
 * best-effort — "losing the trend costs a sparkline, never the grid" — which
 * was true of failure and not of latency: it could be skipped when it threw and
 * not when it was merely slow.
 *
 * Streaming is the right fix rather than a faster query, because this is
 * backwards-looking history aggregation and `.claude/rules/hot-path-latency.md`
 * puts that off the path a learner waits on. A faster version of this query
 * would still be work nobody should wait for before seeing their own name.
 *
 * A failed or empty read keeps the reserved height. Returning null under the
 * placeholder collapses the slot and shifts the rest of the page.
 */

const COULD_NOT_LOAD = "Couldn't load";

/**
 * Compact three-readout surface at the top of Profile.
 * Reuses the request-cached topic heatmap (zero extra DB queries) and peeks
 * the warm in-memory daily-target memo for StudyPlan; never runs a new history
 * query on the request path.
 */
export async function ProfileStudyReadoutSection({
  userId,
  hasHistory,
  fallbackRotation = null,
}: {
  userId: string;
  hasHistory: boolean;
  fallbackRotation?: string | null;
}) {
  if (!hasHistory) {
    return (
      <div className="mb-4">
        <StudyReadouts
          rotation={fallbackRotation}
          rotationLabel={fallbackRotation ? fallbackRotation.toUpperCase() : 'Study status'}
        />
      </div>
    );
  }

  const topicHeat = await loadTopicHeatmapForRequest(userId).then(
    (value) => ({ value, failed: false }),
    () => ({ value: null, failed: true }),
  );
  if (topicHeat.failed) {
    return (
      <ProfileReservedSlot
        label="Study status"
        className={STUDY_READOUT_SLOT_CLASS}
        message={COULD_NOT_LOAD}
      />
    );
  }
  if (!topicHeat.value) {
    return (
      <div className="mb-4">
        <StudyReadouts
          rotation={fallbackRotation}
          rotationLabel={fallbackRotation ? fallbackRotation.toUpperCase() : 'Study status'}
        />
      </div>
    );
  }

  const data = topicHeat.value;
  const now = new Date();
  const cachedTarget = peekRotationDailyTarget(
    userId,
    data.rotation,
    getStudyDayStart(now, undefined),
    now.getTime(),
  );
  const readiness = {
    rotation: data.rotation,
    rotationLabel: data.rotationLabel,
    horizonDays: data.horizonDays,
    ...summarizeTopicReadiness(data.squares),
  };

  return (
    <ProfileStudyReadoutClient
      rotation={data.rotation}
      rotationLabel={data.rotationLabel}
      daysToExam={
        cachedTarget?.target.daysToExam
          ?? (data.examDated === false ? null : Math.max(0, Math.round(data.horizonDays)))
      }
      examDate={cachedTarget?.target.examDate ?? null}
      passSet={data.passSet ?? null}
      readiness={readiness}
      squares={data.squares}
      initialPlan={cachedTarget?.target.plan ?? null}
      initialTodayReviewed={cachedTarget?.target.todayReviewed ?? 0}
    />
  );
}

export async function ProfileReviewCalendarSection(
  { userId, rotations, track = null }: { userId: string; rotations: string[]; track?: number | null },
) {
  const calendar = await loadReviewCalendar(userId, rotations, new Date(), { track }).then(
    (value) => ({ value, failed: false }),
    () => ({ value: null, failed: true }),
  );
  if (calendar.failed) {
    return (
      <ProfileReservedSlot
        label="Review calendar"
        className={REVIEW_CALENDAR_SLOT_CLASS}
        message={COULD_NOT_LOAD}
      />
    );
  }
  if (!calendar.value) {
    return <ProfileReservedSlot label="Review calendar" className={REVIEW_CALENDAR_SLOT_CLASS} />;
  }
  const data = calendar.value;
  return (
    <section aria-label="Review calendar" className="mb-6">
      <h2 className={`mb-2 ${SECTION_HEADER}`}>
        Reviews
      </h2>
      <ReviewHeatmap heatmap={data.heatmap} exams={data.exams} blocks={data.blocks} today={data.today} examLinkBase="" />
    </section>
  );
}

export async function ProfileTopicHeatmapSection({ userId }: { userId: string }) {
  const topicHeat = await loadTopicHeatmapForRequest(userId).then(
    (value) => ({ value, failed: false }),
    () => ({ value: null, failed: true }),
  );
  if (topicHeat.failed) {
    return (
      <ProfileReservedSlot
        label="Topic coverage and readiness"
        className={TOPIC_READINESS_SLOT_CLASS}
        message={COULD_NOT_LOAD}
      />
    );
  }
  if (!topicHeat.value) {
    return <ProfileReservedSlot label="Topic coverage and readiness" className={TOPIC_READINESS_SLOT_CLASS} />;
  }
  const data = topicHeat.value;
  return (
    <section id="topic-readiness" aria-label="Topic coverage and readiness" className="mb-6 scroll-mt-4">
      <TopicHeatmap
        userId={userId}
        squares={data.squares}
        rotationLabel={data.rotationLabel}
        horizonDays={data.horizonDays}
        examDated={data.examDated}
        passSet={data.passSet ?? null}
      />
    </section>
  );
}

/**
 * The leaderboard, with its board already loaded when the learner is on it
 * (or, for an admin, whenever they open the profile).
 * Streams like the heatmaps: it aggregates every joined learner's history,
 * which is page-render work and not something the first byte should wait on.
 * The client does not fetch on mount. A failed read says so in the reserved
 * slot instead of handing over null and letting the browser paint the board twice.
 */
export async function ProfileLeaderboardSection(
  { userId, joined, handle, viewAll = false }:
  { userId: string; joined: boolean; handle: string | null; viewAll?: boolean },
) {
  // An admin sees the board whether or not they have joined: the everyone view
  // is how the owner reads the cohort, and it must not depend on opting in.
  if (!(viewAll || joined)) {
    return <ProfileLeaderboard joined={joined} handle={handle} viewAll={viewAll} initialBoard={null} />;
  }
  let initialBoard: BoardResponse | null = null;
  let boardUnavailable = false;
  try {
    const board = await loadLeaderboard(userId, new Date(), { includeEveryone: viewAll });
    initialBoard = { handle, ...board };
  } catch {
    boardUnavailable = true;
  }
  return (
    <ProfileLeaderboard
      joined={joined}
      handle={handle}
      viewAll={viewAll}
      initialBoard={initialBoard}
      boardUnavailable={boardUnavailable}
    />
  );
}
