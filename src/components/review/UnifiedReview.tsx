'use client';
import { UniversalRecallCard } from './UniversalRecallCard';
import {
  captureReviewScroll,
  restoreReviewScroll,
  reviewItemIdentity,
  useReviewRewind,
  type ReviewScrollMark,
} from './hooks/useReviewHistory';
import { ContentBrowserDialog } from '@/components/study/ContentBrowserDialog';
import { universalRecallObjective } from '@/lib/review/universal-recall';

import { isTransportFailure } from '@/lib/offline/transport-failure';
import { ReviewModulePicker } from '@/components/shared/ReviewModulePicker';
import { ReviewToolbar } from '@/components/shared/ReviewToolbar';
import { ReviewActionBar } from '@/components/shared/ReviewActionBar';
import { AiReviewControl } from '@/components/tutor/AiReviewControl';
import { useNativeReviewBridge } from '@/components/tutor/useNativeReviewBridge';
import { useReviewVoiceSupport } from '@/components/tutor/useReviewVoiceSupport';
import { StationChip } from './StationChip';
import { PracticeExamFollowUp } from './PracticeExamFollowUp';
import { useState, useEffect, useLayoutEffect, useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import type { ReviewFeedMode } from './hooks/useReviewFeedMode';
import { ReviewModeSelector, textOnlyTransition, type ReviewMode } from './ReviewModeSelector';
import { GroupReview } from './GroupReview';
import {
  useReviewSession,
  type FetchSlot,
  type InitialReviewBatch,
} from './hooks/useReviewSession';
import { useCardReview, type CardRevealResume } from './hooks/useCardReview';
import { resetScrollToTop } from './hooks/reveal-scroll';
import { useMcqReview } from './hooks/useMcqReview';
import { usePreparedPromptFigures } from '@/components/practice-exam/usePreparedPromptFigures';
import { isPracticeFollowUpTurn, isProtectedPracticeItem } from './hooks/practice-follow-up-turn';
import { useReviewKeyboard } from './hooks/useReviewKeyboard';
import { useReviewGamepad } from '@/components/shared/useReviewGamepad';
import { postContentRating } from '@/lib/review/content-rating';
import { chatFigureFor } from '@/lib/review/chat-figure';
import { registerReviewActions, subscribeVoiceReview, voiceReviewActive } from '@/lib/review/review-actions';
import { itemBackground } from '@/lib/review/item-background';
import { upcomingVoiceItem } from '@/lib/review/upcoming-voice-item';
import { optionsCrossReference } from '@/lib/questions/option-references';
import { responseFormatOfOptions } from '@/lib/question-bank/statement-items';
import { useSessionProgress } from './hooks/useSessionProgress';
import { useSessionLifecycle } from './hooks/useSessionLifecycle';
import { usePrefetchImages } from '@/hooks/usePrefetchImage';
import { usePrefetchClips } from '@/hooks/usePrefetchClips';
import { upcomingImageUrls } from './upcoming-images';
import { upcomingClipUrls } from './upcoming-clips';
import { useFlagging } from './hooks/useFlagging';
import { SessionExpiredPrompt } from '@/components/content/SessionExpiredPrompt';
import { submitGroupAttempt } from '@/lib/group-attempt-submit';
import type { StepResult } from '@/lib/question-groups/types';
import { useGrading } from '@/hooks/useGrading';
import { useCohortCardGrade } from './hooks/useCohortCardGrade';
import { offlineUserKey } from '@/lib/offline/pack';
import { ConfidenceButtons } from '@/components/shared/ConfidenceButtons';
import type { ReviewFilter, ReviewItemType, ReviewMedia, ReviewTopic } from '@/lib/review/review-intent';
import type { ReviewLoadTimer } from '@/lib/review/review-load-telemetry';
import { ImageBlurToggle } from '@/components/media/ImageBlurToggle';
import { TalkVolumeStepper } from '@/components/tutor/TalkVolumeStepper';
import { ReviewMediaToggles } from '@/components/media/ReviewMediaToggles';
import { PracticeFollowUpToggle } from './PracticeFollowUpToggle';
import { saveReviewMediaPreferencesToAccount, useReviewMediaPreferences } from '@/components/media/useReviewMediaPreferences';
import { fetchWithDeadline, CLIENT_FETCH_DEADLINE_MS } from '@/lib/fetch-with-deadline';
import { useCohortHost } from '@/components/CohortHostContext';
import { useReviewDifficulty } from '@/hooks/useReviewDifficulty';
import { ReviewDifficultyControl } from './ReviewDifficultyControl';
import {
  canonicalCohortDemandTopics,
  type CohortFeedProfile,
} from '@/lib/cohort/feed-profile';
import type { CohortExperience } from '@/lib/cohort/experience-prior';
import type { CohortSearchTopicV1 } from '@/lib/cohort/search-topic-contract';
import { cohortReviewHref } from '@/lib/cohort/review-intent';

import { RotationFocusSelector } from './RotationFocusSelector';
import { rotationLabel } from '@/lib/rotation-labels';
import { ReviewScopeBanner, type ReviewClusterScope } from './ReviewScopeBanner';
import { LearningCheckIn } from './LearningCheckIn';
import { FIRST_REVIEW_ROTATIONS } from '@/lib/study/first-review-highlights';
import { RotationOnboarding } from './RotationOnboarding';
import { YearPicker, YearPickerSpace } from './YearPicker';
import { Year4CheckIn } from './Year4CheckIn';
import { FlagOverlay } from './FlagOverlay';
import { FlagButton } from '@/components/ui/FlagButton';
import { ReviewKeyboardHelp, type ReviewShortcutContext } from './ReviewKeyboardHelp';
import { CohortPrompt } from './CohortPrompt';
import { CohortSearchOverlay } from './CohortSearchOverlay';
import { ProgressPill } from './ProgressPill';
import { GuestSignInReminder, guestReminderAnswerCount } from './GuestSignInReminder';
import { ProgressDrawer, PROGRESS_SHEET_ID, type FocusTopicTarget } from './ProgressDrawer';
import { reviewProgressPresentation } from './progress-presentation';
import { progressRotationsForObjective } from './progress-rotation-filter';
import { dailyGoalMetadata } from '@/lib/study/daily-goals';
import { SessionEmptyState } from './SessionEmptyState';
import { LoadingSkeleton } from './LoadingSkeleton';
import { CardFeedback } from './CardFeedback';
import { CardItemView } from './CardItemView';
import { McqItemView } from './McqItemView';
import { VideoItemView } from './VideoItemView';
import { RevealActionLabel } from './RevealActionLabel';
import { itemUsesSidePane, reviewPaneKind, reviewShellWidthClass } from './review-panes';
import { genClientRequestId } from '@/lib/client-request-id';
import { ChipSelect } from '@/components/shared/Chip';
import { ConnectionIndicator } from '@/components/offline/ConnectionIndicator';
import { useDismissLayer } from '@/components/shared/reviewDismissStack';

const voiceReviewOff = () => false;
/** The public voice stub is null; shared review needs only this capability seam. */
function voicePreservesCurrentReview(support: { drivesVisibleReview?: () => boolean; native?: () => boolean } | null): boolean {
  return (support?.drivesVisibleReview?.() ?? support?.native?.()) === true;
}

/** Known review item types (stable reference to avoid re-creating in render) */
const EMPTY_COHORT_TOPICS: CohortSearchTopicV1[] = [];
const KNOWN_TYPES = new Set(['card', 'question', 'group', 'video']);

interface UnifiedReviewProps {
  rotations: string[];
  week?: number;
  /** Optional per-rotation batch sizes for blend weighting. */
  rotationSizes?: Record<string, number>;
  /** Flexible fetch slots for blend tiers (overrides rotations + rotationSizes). */
  fetchSlots?: FetchSlot[];
  feedMode?: ReviewFeedMode;
  /** Optional typed deep-link filter for this review block. */
  reviewFilter?: ReviewFilter;
  /** MCQ-only review: narrow every slot in this block to questions. */
  itemType?: ReviewItemType;
  /** Media-only review: image, video, or either. */
  media?: ReviewMedia;
  /** Checked-in topic filters that narrow this review block. */
  topics?: readonly ReviewTopic[];
  /** One manifold cluster, from a square on the profile knowledge heatmap. */
  cluster?: string | null;
  prepDisabled?: boolean;
  /** Display identity of that cluster, so the surface can say what it scoped to. */
  clusterScope?: ReviewClusterScope | null;
  onFeedModeChange?: (next: ReviewFeedMode) => void;
  onReviewModeChange?: (next: ReviewMode) => void;
  /** Enrolled studyable rotations (drives the focus selector + its gating). */
  studyableRotations?: string[];
  /** Full scheduled rotation list — enables the "Change rotation…" enrolment switcher. */
  enrollableRotations?: string[];
  /** No saved rotation: keep the optional chooser beside the live review. */
  exploring?: boolean;
  /** First run with no year chosen: show the "which year are you in" band. */
  showYearPicker?: boolean;
  /** Returning Year 4 learner who has not yet set their starting block/specialties. */
  showYear4CheckIn?: boolean;
  /** Exploring, but whether a year was already answered is still loading: hold the band's space. */
  yearPickerPending?: boolean;
  /** The scheduled block whose exam is booked — rendered first in the focus menu. */
  examRotation?: string | null;
  /** Currently focused rotation (null = All / blended feed). */
  focusRotation?: string | null;
  onFocusRotationChange?: (next: string | null) => void;
  /** Opens the daily study plan editor (cards a day) from the progress sheet. */
  onEditPlan?: () => void;
  /** Focuses review on a topic tapped in the progress sheet. */
  onFocusTopic?: (topic: FocusTopicTarget) => void;
  /** Set by the offline fallback page — see useReviewSession's option of the same name. */
  allowUnverifiedPack?: boolean;
  /** Authenticated first batch assembled for this exact server render. */
  initialBatch?: InitialReviewBatch | null;
  /** Shared cold-start timer from the page client. */
  loadTimer?: ReviewLoadTimer | null;
  /** Cohort public review is server-decided one answer at a time. */
  cohortSingleTurn?: boolean;
  /** Calendar replay: the initial batch is the whole session. */
  boundedQueue?: boolean;
  /** Scope-key suffix so that batch cannot be adopted by an ordinary visit. */
  replayKey?: string | null;
  /** Profile loaded by a host entry, avoiding a second profile request. */
  initialCohortSnapshot?: CohortProfileSnapshot | null;
  /** Checked-in topic from the entry URL, used for the first Cohort turn. */
  initialCohortTopicId?: string | null;
  /** Module routes keep the task surface clear of discovery prompts. */
  cohortModuleScoped?: boolean;
  onCohortTopicNavigate?: (topicId: string | null) => void;
}

type CohortWriteKind = 'experience' | 'hook' | 'demand';

interface PendingCohortWrite {
  kind: CohortWriteKind;
  body: Record<string, unknown>;
  refreshAfterSave: boolean;
}

interface CohortWriteState extends PendingCohortWrite {
  status: 'saving' | 'error';
  message?: string;
}

export interface CohortProfileSnapshot {
  profile: CohortFeedProfile;
  deep: boolean;
  publicGradedCount: number;
  demandTopics: Array<{ id: string; label: string }>;
  searchTopics: CohortSearchTopicV1[];
}

function applyCohortPatchLocally(
  current: CohortFeedProfile | null,
  body: Record<string, unknown>,
): CohortFeedProfile {
  const base = current ?? { hookCompletedAt: null, explicit: {} };
  const now = new Date().toISOString();
  const explicit = { ...base.explicit };
  if (typeof body.experience === 'string') {
    explicit.experience = body.experience as CohortExperience;
    explicit.experienceSetAt = now;
  }
  if (body.demand && typeof body.demand === 'object') {
    const demand = body.demand as Record<string, unknown>;
    explicit.demand = {
      topics: canonicalCohortDemandTopics(demand.topics),
      askedAt: now,
      ...(demand.dismissed === true ? { dismissed: true } : {}),
    };
  }
  return {
    hookCompletedAt: body.hookCompleted === true
      ? base.hookCompletedAt ?? now
      : base.hookCompletedAt,
    explicit,
  };
}

/**
 * Cohort's experience prior is part of the serving input, so it must resolve
 * before the review-session hook is mounted. This prevents a returning visitor
 * with a completed hook but no experience from creating a delivery that can
 * never legitimately be shown. It also quarantines an SSR batch created before
 * the missing prior was known: after the choice is durable, the client asks the
 * server for a fresh turn instead of adopting that batch.
 */
function CohortProfileBoundary(props: UnifiedReviewProps) {
  const [snapshot, setSnapshot] = useState<CohortProfileSnapshot | null>(props.initialCohortSnapshot ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [experienceWrite, setExperienceWrite] = useState<{
    experience: CohortExperience;
    status: 'saving' | 'error';
    message?: string;
  } | null>(null);
  const experienceWriteInFlightRef = useRef(false);
  const discardInitialBatchRef = useRef(false);

  useEffect(() => {
    if (props.initialCohortSnapshot) return;
    const controller = new AbortController();
    setLoadError(null);
    void (async () => {
      try {
        const res = await fetchWithDeadline(
          '/api/cohort/profile',
          { cache: 'no-store', signal: controller.signal },
          CLIENT_FETCH_DEADLINE_MS,
        );
        if (!res.ok) {
          const failed = await res.json().catch(() => ({})) as {
            detail?: string;
            error?: string;
          };
          throw new Error(failed.detail || failed.error || `HTTP ${res.status}`);
        }
        const body = await res.json() as {
          profile?: CohortFeedProfile;
          deep?: boolean;
          publicGradedCount?: number;
          demandTopics?: Array<{ id: string; label: string }>;
          searchTopics?: CohortSearchTopicV1[];
        };
        if (controller.signal.aborted) return;
        if (!body.profile) throw new Error('Profile response was incomplete');
        if (body.profile.hookCompletedAt && !body.profile.explicit.experience) {
          discardInitialBatchRef.current = true;
        }
        setSnapshot({
          profile: body.profile,
          deep: Boolean(body.deep),
          publicGradedCount: Number.isSafeInteger(body.publicGradedCount)
            ? Math.max(0, body.publicGradedCount as number)
            : 0,
          demandTopics: Array.isArray(body.demandTopics) ? body.demandTopics : [],
          searchTopics: Array.isArray(body.searchTopics) ? body.searchTopics : [],
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadError(error instanceof Error ? error.message : 'Could not load your study level');
      }
    })();
    return () => { controller.abort(); };
  }, [loadAttempt, props.initialCohortSnapshot]);

  const persistExperience = useCallback(async (experience: CohortExperience) => {
    if (!snapshot || experienceWriteInFlightRef.current) return;
    experienceWriteInFlightRef.current = true;
    setExperienceWrite({ experience, status: 'saving' });
    try {
      const res = await fetchWithDeadline('/api/cohort/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ experience }),
        keepalive: true,
      }, CLIENT_FETCH_DEADLINE_MS);
      if (!res.ok) {
        const failed = await res.json().catch(() => ({})) as {
          detail?: string;
          error?: string;
        };
        throw new Error(failed.detail || failed.error || `HTTP ${res.status}`);
      }
      const next = await res.json().catch(() => null) as {
        profile?: CohortFeedProfile;
        deep?: boolean;
      } | null;
      setSnapshot((current) => current ? {
        profile: next?.profile ?? applyCohortPatchLocally(current.profile, { experience }),
        deep: typeof next?.deep === 'boolean' ? next.deep : current.deep,
        publicGradedCount: current.publicGradedCount,
        demandTopics: current.demandTopics,
        searchTopics: current.searchTopics,
      } : current);
      setExperienceWrite(null);
    } catch (error) {
      setExperienceWrite({
        experience,
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not save your choice',
      });
    } finally {
      experienceWriteInFlightRef.current = false;
    }
  }, [snapshot]);

  if (!snapshot) {
    if (loadError) {
      return (
        <div className="mx-auto max-w-sm px-4 py-10 text-center">
          <p role="alert" className="text-[var(--md-error)]">
            Couldn&apos;t load your study level: {loadError}
          </p>
          <button
            type="button"
            onClick={() => setLoadAttempt((attempt) => attempt + 1)}
            className="mt-4 font-medium text-[var(--md-primary)] underline"
          >
            Retry
          </button>
        </div>
      );
    }
    return <LoadingSkeleton />;
  }

  if (!props.cohortModuleScoped && snapshot.profile.hookCompletedAt && !snapshot.profile.explicit.experience) {
    return (
      <div className="min-h-[50vh]">
        {experienceWrite?.status === 'saving' && (
          <div role="status" className="fixed left-1/2 top-3 z-[70] -translate-x-1/2 rounded-full bg-[var(--md-on-surface)] px-4 py-2 text-sm text-[var(--md-surface)] shadow-lg">
            Saving your choice…
          </div>
        )}
        {experienceWrite?.status === 'error' && (
          <div role="alert" className="fixed left-1/2 top-3 z-[70] flex w-[min(92vw,24rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-lg bg-[var(--md-error-container)] px-4 py-3 text-sm text-[var(--md-on-error-container)] shadow-lg">
            <span>Your choice is still pending: {experienceWrite.message}</span>
            <button
              type="button"
              onClick={() => { void persistExperience(experienceWrite.experience); }}
              className="shrink-0 font-medium underline"
            >
              Retry save
            </button>
          </div>
        )}
        <CohortPrompt
          mode="experience"
          demandTopics={snapshot.demandTopics}
          experienceDisabled={experienceWrite?.status === 'saving'}
          onExperience={(experience) => { void persistExperience(experience); }}
          onDemand={() => {}}
          onDismissDemand={() => {}}
        />
      </div>
    );
  }

  return (
    <UnifiedReviewBody
      {...props}
      initialBatch={discardInitialBatchRef.current ? null : props.initialBatch}
      initialCohortSnapshot={snapshot}
    />
  );
}

/**
 * How many upcoming figures to warm. Three covers the read-plus-grade window
 * at normal pace without letting a 20-item batch of clinical images stampede
 * the connection the current card is using.
 */
const UPCOMING_IMAGE_LOOKAHEAD = 3;
/**
 * Two clips, not three. An operative file can be a couple of megabytes, and
 * the one on screen already downloads at high priority. Two is the card
 * after this one, plus the one after that, which is enough for play() to
 * start on the first frame.
 */
const UPCOMING_CLIP_LOOKAHEAD = 2;

export function UnifiedReview(props: UnifiedReviewProps) {
  const isCohortHost = useCohortHost();
  // Reported 2026-09-15 as a layout defect: cohort stacked a title, a subtitle
  // and a link ABOVE the toolbar, pushing the question down roughly 150px, while
  // the primary host opens straight onto the card behind one 52px bar. On the
  // surface whose entire job is to show a question that is the worst place to
  // spend the first screen, and the title said nothing the deck itself does not.
  // Note the old header sat OUTSIDE CohortProfileBoundary, so it painted before
  // the profile gate resolved — which is much of why it dominated first paint.
  // The planner link moved into the toolbar's left group (see UnifiedReviewBody):
  // the slot the primary host gives its mode and rotation selectors, and which
  // cohort leaves empty because both of those require an authenticated learner.
  return isCohortHost
    ? <CohortProfileBoundary {...props} />
    : <UnifiedReviewBody {...props} />;
}

function UnifiedReviewBody({ rotations, week, rotationSizes, fetchSlots, feedMode = 'mixed', reviewFilter, itemType, media, topics, cluster = null, prepDisabled = false, clusterScope = null, onFeedModeChange, onReviewModeChange, studyableRotations = [], enrollableRotations = [], exploring = false, showYearPicker = false, showYear4CheckIn = false, yearPickerPending = false, examRotation = null, focusRotation = null, onFocusRotationChange, onEditPlan, onFocusTopic, allowUnverifiedPack = false, initialBatch = null, loadTimer = null, cohortSingleTurn = false, boundedQueue = false, replayKey = null, initialCohortSnapshot = null, initialCohortTopicId = null, cohortModuleScoped = false, onCohortTopicNavigate }: UnifiedReviewProps & { initialCohortSnapshot?: CohortProfileSnapshot | null }) {
  const { data: authSession, status: authStatus } = useSession();
  const isCohortHost = useCohortHost();
  const isGuest = authStatus === 'unauthenticated';
  const isAuthenticated = authStatus === 'authenticated' && Boolean(authSession?.user?.id);
  const aiAccess = authStatus === 'unauthenticated' ? 'guest' : !isAuthenticated ? null
    : authSession?.user?.isAdmin === true ? 'owner' : authSession?.user?.aiAccess === true ? 'learner' : null;
  const reviewVoiceSupport = useReviewVoiceSupport(
    authStatus === 'loading' ? undefined : aiAccess === 'guest' ? 'guest' : aiAccess ? authSession!.user!.id! : null,
    !isCohortHost && !allowUnverifiedPack,
  );
  // MD3 offers reviewed public clips; server predicates retain every asset gate.
  const canAccessVideo = !isCohortHost;
  const searchTopics = initialCohortSnapshot?.searchTopics ?? EMPTY_COHORT_TOPICS;
  const [activeSearchTopicId, setActiveSearchTopicId] = useState<string | null>(initialCohortTopicId);
  // Unlike the visibility session below, this id is the server's durable
  // one-answer-at-a-time journey and must survive tab hide/show remounts.
  const cohortJourneyIdRef = useRef<string | null>(null);
  if (!cohortJourneyIdRef.current) cohortJourneyIdRef.current = genClientRequestId();
  const reviewUserKey = allowUnverifiedPack
    ? null
    : offlineUserKey(authSession?.user) ?? initialBatch?.ownerKey ?? null;
  const searchOwnerKeyRef = useRef(reviewUserKey);
  const reviewedAtUnmountRef = useRef(0);
  const targetAtUnmountRef = useRef<number | null>(null);
  const refreshChallengeRef = useRef<(revision: number) => void>(() => {});

  // Cohort uses this same visible-interval id as its durable turn journey.
  // Creating it before the review hook prevents a second, unlinked identity
  // for selection telemetry.
  const { sessionId, recordAnswerIntent } = useSessionLifecycle({
    disabled: allowUnverifiedPack || isCohortHost,
    rotation: rotations.join(','),
    startMetadata: { rotations, feedMode },
    getEndMetadata: () => ({
      finalReviewedCount: reviewedAtUnmountRef.current,
      ...dailyGoalMetadata(reviewedAtUnmountRef.current, targetAtUnmountRef.current),
    }),
  });

  // Session: items, navigation, loading. The account key binds the offline pack
  // (src/lib/offline/pack.ts) so a device never serves one user's cards to the next.
  const difficulty = useReviewDifficulty({
    enabled: isAuthenticated && !allowUnverifiedPack,
    endpoint: isCohortHost ? '/api/cohort/difficulty' : '/api/study/difficulty',
    offline: allowUnverifiedPack,
    identityKey: reviewUserKey,
    onApplied: (revision) => refreshChallengeRef.current(revision),
  });

  // "No videos" / "No images". Cohort turns are drawn by their own server
  // path, so the choice applies to md3 review only.
  const reviewMedia = useReviewMediaPreferences();
  const offerMediaChoice = !isCohortHost;
  const toggleReviewMedia = useCallback((kind: 'hideVideos' | 'hideImages', on: boolean) => {
    const saved = reviewMedia.setPreference(kind, on);
    if (isAuthenticated && !allowUnverifiedPack) void saveReviewMediaPreferencesToAccount(saved);
  }, [reviewMedia, isAuthenticated, allowUnverifiedPack]);
  // Text only in the mode picker is both hides at once (owner, 31 Oct 2026).
  const textOnly = offerMediaChoice && reviewMedia.preferences.hideVideos && reviewMedia.preferences.hideImages;
  const handleReviewModeChoice = useMemo(() => (onReviewModeChange ? (next: ReviewMode) => {
    const { hideMedia, mode } = textOnlyTransition(next, textOnly);
    if (hideMedia !== null && offerMediaChoice) {
      reviewMedia.setPreference('hideVideos', hideMedia);
      const saved = reviewMedia.setPreference('hideImages', hideMedia);
      if (isAuthenticated && !allowUnverifiedPack) void saveReviewMediaPreferencesToAccount(saved);
    }
    onReviewModeChange(mode);
  } : undefined), [onReviewModeChange, textOnly, offerMediaChoice, reviewMedia, isAuthenticated, allowUnverifiedPack]);

  // The legacy transcript controller needs an audio-only queue. Review Talk
  // operates the existing screen: starting or stopping it must not refilter
  // the learner's current item or chosen review mode.
  const voiceReview = useSyncExternalStore(subscribeVoiceReview, voiceReviewActive, voiceReviewOff);
  const audioOnlyVoice = voiceReview && !voicePreservesCurrentReview(reviewVoiceSupport);
  const chosenMedia = offerMediaChoice ? reviewMedia.preferences : null;
  const sessionMediaPreferences = useMemo(() => (audioOnlyVoice
    ? { hideVideos: chosenMedia?.hideVideos ?? false, hideImages: chosenMedia?.hideImages ?? false, voice: true, rev: Math.max(1, chosenMedia?.rev ?? 0) }
    : chosenMedia), [audioOnlyVoice, chosenMedia]);
  const session = useReviewSession({
    rotations, week, rotationSizes, fetchSlots, feedMode, reviewFilter, itemType, media, topics, cluster, prepDisabled, focusRotation,
    mediaPreferences: sessionMediaPreferences,
    onServerMediaPreferences: offerMediaChoice ? reviewMedia.adoptServer : undefined,
    reviewChallengeRevision: difficulty.revision,
    onChallengeExhausted: difficulty.easeAfterExhaustion,
    // The credentialless fallback must trust only the device owner record.
    // A stale next-auth value from a suspended tab must not override it.
    userKey: reviewUserKey,
    // Cohort resolves its own identity before this component mounts.
    identityPending: authStatus === 'loading' && reviewUserKey === null
      && !allowUnverifiedPack && !isCohortHost,
    allowUnverifiedPack,
    initialBatch,
    loadTimer,
    singleTurn: cohortSingleTurn,
    boundedQueue,
    replayKey,
    cohortTurn: isCohortHost && cohortSingleTurn
      ? { journeyId: cohortJourneyIdRef.current!, searchTopicId: activeSearchTopicId }
      : null,
  });
  const {
    items, currentItem, currentIndex, loading, error, cohortTurnErrorCode, cohortTurnPending,
    stats, setStats,
    isExhausted, isFetchingMore, reviewTopRef,
    fetchItems, advanceToNext, advanceAndRefresh, refreshingNext, markSuppressed, registerResetCallback,
    shouldAutoScroll, scrollBehavior,
    newRemaining,
    emptyReason,
    servingOffline,
  } = session;
  // Earlier items stay in this list. The scheduler queue and the live item
  // are not moved, re-fetched or counted again because the learner rewound.
  const rewindScope = JSON.stringify([isCohortHost, authSession?.user?.id ?? null, reviewUserKey, authStatus, allowUnverifiedPack, [...rotations].sort(), week, feedMode, reviewFilter, itemType, replayKey, media, topics ? [...topics].sort() : null, cluster, focusRotation, ...(prepDisabled ? ['prep=off'] : [])]);
  const rewind = useReviewRewind(rewindScope, isCohortHost ? null : (currentItem ?? null));
  const rewindRef = useRef(rewind);
  rewindRef.current = rewind;
  const viewItem = rewind.presented ?? currentItem;
  const liveKey = `live:${currentItem ? reviewItemIdentity(currentItem) : 'none'}:${currentIndex}`;
  const presentationKey = rewind.offset > 0
    ? `rewind:${rewind.offset}:${viewItem ? reviewItemIdentity(viewItem) : 'none'}`
    : liveKey;
  const [clockKey, setClockKey] = useState(presentationKey);
  const [responseStarted, setResponseStarted] = useState(() => Date.now());
  if (clockKey !== presentationKey) {
    setClockKey(presentationKey);
    setResponseStarted(Date.now());
  }
  const liveResume = useRef<{
    key: string;
    revealedBlanks: number;
    recallEvidence: CardRevealResume['recallEvidence'];
    selectedOption: string | null;
    mcqResult: { isCorrect: boolean; correctOption: string } | null;
    context: string;
  } | null>(null);
  const liveScroll = useRef<ReviewScrollMark | null>(null);
  const cardResume = rewind.offset === 0 && liveResume.current?.key === presentationKey
    ? { key: presentationKey, revealedBlanks: liveResume.current.revealedBlanks, recallEvidence: liveResume.current.recallEvidence }
    : null;
  const mcqResume = rewind.offset === 0 && liveResume.current?.key === presentationKey
    ? { key: presentationKey, selectedOption: liveResume.current.selectedOption, mcqResult: liveResume.current.mcqResult, context: liveResume.current.context }
    : null;
  refreshChallengeRef.current = session.refreshForChallenge;
  const showDifficulty = isAuthenticated
    && !boundedQueue
    && !(isCohortHost && currentItem?.decisionContext?.cohortHook)
    && !allowUnverifiedPack
    && reviewFilter !== 'due'
    && reviewFilter !== 'at-risk'
    && !isPracticeFollowUpTurn(currentItem)
    && !isProtectedPracticeItem(currentItem);
  const difficultyControl = (embedded = false) => showDifficulty ? (
    <ReviewDifficultyControl
      embedded={embedded}
      value={difficulty.level}
      onCommit={difficulty.commit}
      pending={difficulty.pending}
      error={difficulty.error}
      adjustment={difficulty.adjustment}
      ready={difficulty.ready}
      offline={servingOffline || allowUnverifiedPack}
      onRetry={difficulty.retry}
    />
  ) : null;

  // Warm the figures on the next few cards while the learner reads this one.
  // Review images are otherwise requested only when their card mounts, so a
  // card carrying a full-resolution clinical figure shows an empty box for
  // seconds - and under the sensitive-media gate that box has no height at
  // all until the bytes land, so the blur control collapses and then jumps
  // (recorded 2026-08-22). The batch already holds these URLs.
  usePrefetchImages(
    upcomingImageUrls(items, currentIndex, UPCOMING_IMAGE_LOOKAHEAD),
    !servingOffline,
  );
  usePrefetchClips(
    upcomingClipUrls(items, currentIndex, UPCOMING_CLIP_LOOKAHEAD),
    !servingOffline,
  );

  useEffect(() => {
    if (searchOwnerKeyRef.current === reviewUserKey) return;
    searchOwnerKeyRef.current = reviewUserKey;
    setActiveSearchTopicId(null);
  }, [reviewUserKey]);

  // The pill belongs to one calendar objective. A distinct focused deck is
  // fetched only as secondary context; other enrolled past/future rotations
  // cannot inflate today's numerator or target.
  const progressRotations = progressRotationsForObjective({
    objectiveRotation: examRotation,
    sessionRotations: rotations,
    focusRotation,
  });
  const sessionProgress = useSessionProgress(progressRotations, {
    disabled: allowUnverifiedPack || isCohortHost,
  });
  const {
    reviewed: serverReviewed,
    target,
    incrementReviewed: incrementServerReviewed,
    perRotation,
    bookedExam,
  } = sessionProgress;
  // Whole-day telemetry still records the device session count while the
  // daily API is not what gets posted (credentialless shell or a pack
  // fallback). The pill does not follow that switch. Offline already has its
  // own chip, and a grade still moves the daily count once (owner correction,
  // 11 Nov 2026). useReviewSession keeps the session total for the drawer
  // footer; useSessionProgress keeps a later server total from being added
  // on top of a grade that is still in the outbox.
  const usingDeviceProgress = allowUnverifiedPack || servingOffline;
  const reviewed = usingDeviceProgress ? stats.total : serverReviewed;
  const displayedProgress = reviewProgressPresentation({
    feedMode, reviewFilter, itemType, media,
    scoped: Boolean(cluster || topics?.length || week || boundedQueue
      || (focusRotation && examRotation && focusRotation !== examRotation)),
    sessionReviewed: stats.total,
    reviewed: serverReviewed,
    target,
    todayFirstSight: sessionProgress.todayFirstSight,
    firstSightTarget: sessionProgress.firstSightTarget,
  });
  const topicScopeControl = clusterScope ? (
    <div className="px-4">
      <ReviewScopeBanner scope={clusterScope} feedMode={feedMode} reviewFilter={reviewFilter}
        itemType={itemType} media={media} canAccessVideo={canAccessVideo} onReviewModeChange={handleReviewModeChoice} textOnly={textOnly}
        practiceExamHref={!isCohortHost && process.env.NEXT_PUBLIC_PRACTICE_EXAMS_ENABLED === 'true' ? '/practice-exam' : undefined} />
    </div>
  ) : null;
  const incrementReviewed = useCallback((rotation?: string | null, firstSight = false) => {
    incrementServerReviewed(rotation, firstSight);
  }, [incrementServerReviewed]);

  // Keep the unmount-metadata ref current after each commit. Writing a ref
  // during render trips react-hooks/refs; a no-deps effect runs after every
  // commit, so it is current when the lifecycle cleanup reads it.
  useEffect(() => {
    reviewedAtUnmountRef.current = reviewed;
    targetAtUnmountRef.current = target ?? null;
  });
  // Fire target_crossed exactly once per session when the pill tips over
  // from below-target to at-or-above. The check runs on every render; the
  // ref blocks re-fires within the same session.
  const targetCrossedFiredRef = useRef(false);
  useEffect(() => {
    if (allowUnverifiedPack) return;
    if (targetCrossedFiredRef.current) return;
    if (target == null || target <= 0) return;
    if (reviewed < target) return;
    targetCrossedFiredRef.current = true;
    fetch('/api/study/session-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId,
        eventType: 'target_crossed',
        rotation: rotations.join(','),
        metadata: { target, reviewedAtCross: reviewed },
      }),
      keepalive: true,
    }).catch(() => {});
  }, [allowUnverifiedPack, reviewed, target, sessionId, rotations]);

  // Submission error tracking
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [acknowledgedCohortAnswers, setAcknowledgedCohortAnswers] = useState(0);
  const consecutiveFailures = useRef(0);
  const onSubmitError = useCallback((msg: string) => {
    // A dropped connection loses nothing: the answer is already in the outbox
    // and the connection chip shows the queue. Alert only on a server refusal.
    if (isTransportFailure(msg)) return;
    consecutiveFailures.current += 1;
    // Show error after 2 consecutive failures (first might be transient)
    if (consecutiveFailures.current >= 2) {
      setSubmitError(/^HTTP \d{3}/.test(msg) ? `Answers not saving (${msg}).` : 'Answers not saving.');
    }
  }, []);
  // Reset failure counter on successful submission + increment daily progress
  const onReviewWithReset = useCallback(() => {
    consecutiveFailures.current = 0;
    setSubmitError(null);
    if (isCohortHost && cohortSingleTurn && viewItem?.deliveryId) {
      setAcknowledgedCohortAnswers((count) => count + 1);
    }
    // Attribute the grade to the rotation it was graded in, so the drawer's row
    // for that rotation moves on this keystroke rather than at the next fetch.
    // A rewind sets firstSight false, so the daily total moves and the new-item
    // count does not.
    incrementReviewed(rotations[0] ?? viewItem?.rotation, viewItem?.firstSightAtSelection);
  }, [
    cohortSingleTurn,
    viewItem?.deliveryId,
    viewItem?.firstSightAtSelection,
    viewItem?.rotation,
    incrementReviewed,
    isCohortHost,
    rotations,
  ]);

  // Card review: reveal, grade
  const card = useCardReview({
    currentItem: viewItem, advanceToNext, setStats, registerResetCallback,
    onInteraction: rewind.offset > 0 ? undefined : session.markCurrentItemEngaged,
    onAnswerIntent: (isCorrect) => recordAnswerIntent({ isCorrect }),
    presentationKey,
    resume: cardResume,
  });
  const {
    revealedBlanks, blankCount, cardFullyRevealed, cardAnswerRef, recallEvidence,
    handleReveal, handleRevealAll, handleCardGrade, handleCardContinue,
  } = card;

  // Keep a small upcoming set decoded so a retest can reuse verified bytes offline.
  const promptFigures = items.slice(currentIndex, currentIndex + 5)
    .flatMap(reviewItem => reviewItem.promptFigure ? [reviewItem.promptFigure] : []);
  const preparedPrompts = usePreparedPromptFigures(promptFigures);
  const preparedPrompt = viewItem?.promptFigure
    ? preparedPrompts.prepared[viewItem.promptFigure.src] : undefined;
  const promptFigureReady = !viewItem?.promptFigure || preparedPrompt?.status === 'ready';

  // MCQ review: select, skip, confidence
  const mcq = useMcqReview({
    currentItem: viewItem, currentIndex, startTime: responseStarted, advanceToNext, setStats,
    onInteraction: rewind.offset > 0 ? undefined : session.markCurrentItemEngaged,
    registerResetCallback, shouldAutoScroll, scrollBehavior,
    onReview: onReviewWithReset, onSubmitError,
    onAnswerIntent: (isCorrect) => recordAnswerIntent({ isCorrect }),
    opaqueAnswerEndpoint: isCohortHost ? '/api/cohort/answer' : undefined,
    promptFigureReady,
    presentationKey,
    resume: mcqResume,
  });
  // Note: startTime, onReview, onSubmitError still used by handleSelectOption/handleMcqSkip in useMcqReview
  const {
    selectedOption, mcqResult, context, postAnswerAlt, postAnswerSourcePageUrl, postAnswerPromptFigure,
    expandedOptionExplanations,
    mcqConfidenceRef, mcqAnswerRef,
    handleSelectOption, handleMcqSkip, handleNext: handleLocalNext,
    toggleOptionExplanation, displayOptions,
    awaitingConfidence, handleOpaqueConfidence,
    scaffoldWriteStatus, retryScaffoldAnswer, opaqueWriteStatus, retryOpaqueAnswer,
  } = mcq;

  const [cohortProfile, setCohortProfile] = useState<CohortFeedProfile | null>(
    initialCohortSnapshot?.profile ?? null,
  );
  const [cohortDeep, setCohortDeep] = useState(initialCohortSnapshot?.deep ?? false);
  const initialPublicGradedCountRef = useRef(initialCohortSnapshot?.publicGradedCount ?? 0);
  const cohortTopics = initialCohortSnapshot?.demandTopics ?? [];
  const [cohortWrite, setCohortWrite] = useState<CohortWriteState | null>(null);
  const cohortWriteInFlightRef = useRef(false);
  // The profile snapshot includes the server's durable public-answer count.
  // The local counter advances only after an opaque answer is acknowledged,
  // so this derives the same-page threshold without putting another network
  // round trip (or even a post-paint effect) between reveal and the prompt.
  // Keep this counter separate from session stats, which can be restored from
  // an offline continuity record.
  const effectiveCohortDeep = cohortDeep || Boolean(
    isCohortHost
    && cohortSingleTurn
    && initialPublicGradedCountRef.current + acknowledgedCohortAnswers >= 8,
  );

  const persistCohortWrite = useCallback(async (
    pending: PendingCohortWrite,
  ): Promise<boolean> => {
    if (cohortWriteInFlightRef.current) return false;
    cohortWriteInFlightRef.current = true;
    setCohortWrite({ ...pending, status: 'saving' });
    try {
      const res = await fetchWithDeadline('/api/cohort/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pending.body),
        keepalive: true,
      }, CLIENT_FETCH_DEADLINE_MS);
      if (!res.ok) {
        const failed = await res.json().catch(() => ({})) as { detail?: string; error?: string };
        throw new Error(failed.detail || failed.error || `HTTP ${res.status}`);
      }
      const next = await res.json().catch(() => null) as {
        profile?: CohortFeedProfile;
        deep?: boolean;
      } | null;
      // An OK response is the durable boundary. If response parsing is lost in
      // transit, apply the acknowledged patch locally instead of retrying a
      // non-idempotent profile event that the server already committed.
      setCohortProfile((current) => next?.profile ?? applyCohortPatchLocally(current, pending.body));
      if (typeof next?.deep === 'boolean') setCohortDeep(next.deep);
      setCohortWrite(null);
      if (pending.refreshAfterSave) {
        await advanceAndRefresh();
      }
      return true;
    } catch (error) {
      setCohortWrite({
        ...pending,
        status: 'error',
        message: error instanceof Error ? error.message : 'Could not save your choice',
      });
      return false;
    } finally {
      cohortWriteInFlightRef.current = false;
    }
  }, [advanceAndRefresh]);

  const hookItems = items.filter((entry) => entry.decisionContext?.cohortHook);
  const isLastHookItem = Boolean(
    currentItem?.decisionContext?.cohortHook
    && hookItems.at(-1)?.id === currentItem.id,
  );

  const finalHookAnswered = Boolean(isLastHookItem && mcqResult);
  const hookNeedsSave = Boolean(
    isCohortHost
    && finalHookAnswered
    && !cohortProfile?.hookCompletedAt,
  );

  // Hook completion is committed as soon as the third answer is durable,
  // independently of the experience choice. A visitor who closes the tab at
  // the prompt will therefore return to the missing-experience gate instead of
  // receiving the three hook items again.
  useEffect(() => {
    if (!hookNeedsSave || cohortWrite) return;
    void persistCohortWrite({
      kind: 'hook',
      body: { hookCompleted: true },
      refreshAfterSave: false,
    });
  }, [cohortWrite, hookNeedsSave, persistCohortWrite]);

  const showExperiencePrompt = Boolean(
    isCohortHost
    && !cohortModuleScoped
    && cohortProfile
    && !cohortProfile.explicit.experience
    && (finalHookAnswered || cohortProfile.hookCompletedAt),
  );
  const waitingForProfileAtHookGate = Boolean(
    isCohortHost && finalHookAnswered && !cohortProfile,
  );
  const onboardingWriteActive = Boolean(
    cohortWrite && (cohortWrite.kind === 'experience' || cohortWrite.kind === 'hook'),
  );
  const cohortOnboardingBlocked = Boolean(
    showExperiencePrompt
    || waitingForProfileAtHookGate
    || hookNeedsSave
    || onboardingWriteActive,
  );
  const showDemandPrompt = Boolean(
    mcqResult
    && !cohortModuleScoped
    && cohortProfile?.explicit.experience
    && effectiveCohortDeep
    && !cohortProfile.explicit.demand
    && !isLastHookItem,
  );
  const cohortPromptBlocked = Boolean(
    cohortOnboardingBlocked
    || showDemandPrompt
    || cohortWrite?.kind === 'demand',
  );

  const preparedDeliveryRef = useRef<string | null>(null);
  useEffect(() => {
    const deliveryId = currentItem?.deliveryId;
    // Signed-in learners can change difficulty before Continue. Guests have
    // no such control, so prepare one adaptive turn after durable grading.
    if (!isCohortHost || !isGuest || cohortPromptBlocked || !mcqResult || !deliveryId
      || currentItem?.decisionContext?.cohortHook
      || preparedDeliveryRef.current === deliveryId) return;
    preparedDeliveryRef.current = deliveryId;
    void session.prepareNextCohortTurn().catch(() => {
      // Continue replays the same receipt and exposes a retry if still needed.
    });
  }, [isCohortHost, isGuest, cohortPromptBlocked, mcqResult, currentItem?.deliveryId,
    currentItem?.decisionContext?.cohortHook, session.prepareNextCohortTurn]);

  const handleSearchTopicSelect = useCallback((topicId: string) => {
    if (cohortTurnPending || refreshingNext) return;
    if (onCohortTopicNavigate) { onCohortTopicNavigate(topicId); return; }
    const href = cohortReviewHref(
      `${window.location.pathname}${window.location.search}${window.location.hash}`,
      topicId,
      searchTopics,
    );
    if (href) {
      window.history.pushState(window.history.state, '', href);
    }
    setActiveSearchTopicId(topicId);
    if (cohortTurnErrorCode === 'topic_exhausted' || isExhausted || !currentItem) {
      void fetchItems(false, true, topicId);
    }
  }, [cohortTurnErrorCode, cohortTurnPending, currentItem, fetchItems, isExhausted, searchTopics, onCohortTopicNavigate, refreshingNext]);

  const handleSearchTopicClear = useCallback(() => {
    if (cohortTurnPending || refreshingNext) return;
    if (onCohortTopicNavigate) { onCohortTopicNavigate(null); return; }
    const href = cohortReviewHref(
      `${window.location.pathname}${window.location.search}${window.location.hash}`,
      null,
      searchTopics,
    );
    if (href) {
      window.history.pushState(window.history.state, '', href);
    }
    setActiveSearchTopicId(null);
    if (cohortTurnErrorCode === 'topic_exhausted' || isExhausted || !currentItem) {
      void fetchItems(false, true, null);
    }
  }, [cohortTurnErrorCode, cohortTurnPending, currentItem, fetchItems, isExhausted, searchTopics, onCohortTopicNavigate, refreshingNext]);

  const handleExperience = useCallback((experience: CohortExperience) => {
    void persistCohortWrite({
      kind: 'experience',
      body: { experience },
      // A returning visitor whose hook was already complete may be looking at
      // a question selected without their experience prior. Retire it now.
      // Hook three itself remains visible so its explanation can be read; the
      // Continue action below performs the fresh server turn.
      refreshAfterSave: Boolean(cohortProfile?.hookCompletedAt && !isLastHookItem),
    });
  }, [cohortProfile?.hookCompletedAt, isLastHookItem, persistCohortWrite]);

  const handleNext = useCallback(() => {
    if (rewindRef.current.offset > 0) {
      rewindRef.current.forward();
      return;
    }
    if (cohortPromptBlocked || scaffoldWriteStatus !== 'idle') return;
    if (isPracticeFollowUpTurn(currentItem)) {
      if (mcqResult && !refreshingNext) void advanceAndRefresh();
      return;
    }
    if (
      isCohortHost
      && cohortSingleTurn
      && (!currentItem?.decisionContext?.cohortHook
        || (cohortProfile?.hookCompletedAt && cohortProfile.explicit.experience))
    ) {
      void advanceAndRefresh();
      return;
    }
    handleLocalNext();
  }, [
    advanceAndRefresh,
    cohortPromptBlocked,
    cohortProfile?.explicit.experience,
    cohortProfile?.hookCompletedAt,
    cohortSingleTurn,
    handleLocalNext,
    isCohortHost,
    currentItem,
    mcqResult,
    refreshingNext,
    scaffoldWriteStatus,
  ]);

  // Shared grading hooks — handle API calls, state, offline queueing
  const getResponseTimeMs = useCallback(() => Date.now() - responseStarted, [responseStarted]);

  const cardGrading = useGrading({
    itemId: viewItem?.id ?? '',
    itemType: 'card',
    answerIdentity: recallEvidence ? JSON.stringify(recallEvidence) : undefined,
    getResponseTimeMs,
    metadata: { ...viewItem?.decisionContext, ...(recallEvidence ? { universalRecall: recallEvidence } : {}) },
    sessionId: viewItem?.sessionId,
    batchId: viewItem?.batchId,
    serveDecisionId: viewItem?.serveDecisionId,
    onGraded: (confidence) => {
      onReviewWithReset?.();
      const passed = confidence >= 3 && (!recallEvidence || (!recallEvidence.assisted && recallEvidence.omittedComponentIds.length === 0));
      // A rewind is another review. Step toward the live item. Do not advance
      // the scheduler queue or rewrite the earlier grade.
      if (rewindRef.current.offset > 0) {
        recordAnswerIntent({ isCorrect: passed });
        setStats(prev => ({
          total: prev.total + 1,
          correct: passed ? prev.correct + 1 : prev.correct,
        }));
        rewindRef.current.forward();
        return;
      }
      handleCardGrade(passed ? 3 : 0);
    },
    // Went back and gave the same grade again: a re-read, so move on without
    // counting a second review in the stats or the daily total. A rewind does
    // not hit this: its delivery identity was dropped, so the grade is new.
    onRepeat: () => {
      if (rewindRef.current.offset > 0) rewindRef.current.forward();
      else handleCardContinue();
    },
    onError: (msg) => onSubmitError?.(msg),
  });

  // A Cohort module card is graded against its delivery, and the next turn is
  // requested only once the grade has landed (the server refuses to continue
  // past an ungraded delivery). md3 cards keep their optimistic grading above.
  const cohortCardDeliveryId = isCohortHost && cohortSingleTurn && currentItem?.type === 'card'
    ? currentItem.deliveryId ?? null
    : null;
  const cohortCardGrading = useCohortCardGrade({
    deliveryId: cohortCardDeliveryId,
    getResponseTimeMs,
    getNextTurn: session.reserveNextCohortTurn,
    onNextTurn: (request, response) => {
      // advanceAndRefresh waits for this image preparation; a failure replays
      // the same reserved turn through the ordinary recovery path.
      void session.prepareNextCohortTurn({ request, response }).catch(() => {});
    },
    onGraded: (confidence) => {
      onReviewWithReset?.();
      setStats(prev => ({
        total: prev.total + 1,
        correct: confidence >= 3 ? prev.correct + 1 : prev.correct,
      }));
      handleNext();
    },
    onError: (msg) => onSubmitError?.(msg),
  });
  const activeCardGrading = cohortCardDeliveryId ? cohortCardGrading : cardGrading;

  const mcqGrading = useGrading({
    itemId: viewItem?.id ?? '',
    itemType: 'question',
    onGraded: () => {
      handleNext();
    },
  });

  const videoGrading = useGrading({
    itemId: viewItem?.id ?? '',
    itemType: 'video',
    getResponseTimeMs,
    sessionId: viewItem?.sessionId,
    batchId: viewItem?.batchId,
    serveDecisionId: viewItem?.serveDecisionId,
    onGraded: (confidence) => {
      // Intentionally no recordAnswerIntent: the durable server event is
      // video_watched (exposure), not one of the canonical answer event types.
      setStats(prev => ({
        total: prev.total + 1,
        correct: confidence >= 3 ? prev.correct + 1 : prev.correct,
      }));
      onReviewWithReset?.();
      if (rewindRef.current.offset > 0) rewindRef.current.forward();
      else advanceToNext();
    },
    onRepeat: () => {
      if (rewindRef.current.offset > 0) rewindRef.current.forward();
      else advanceToNext();
    },
    onError: (msg) => onSubmitError?.(msg),
  });

  // Reset grading state when item changes.
  // NOTE: Can't use currentIndex — advanceToNext trims items and keeps
  // currentIndex at UNDO_BUFFER (1), so the effect never re-fires after
  // the first couple of cards. Use item ID instead.
  // What a message to the AI carries: the item on screen. A Cohort delivery's
  // id is not the item's; it is sent as a delivery and the server maps it to
  // the item served to this learner (owner, 2026-10-09: AI on cohort.md too).
  // The item on screen, revealed or not: "tell me about this card" before
  // answering is the commonest question (owner, 2026-10-07). The front desk is
  // told when it is unanswered and keeps the answer back unless asked.
  // The chat component stays mounted across a rewind, so its draft and thread
  // are still there when the live item returns.
  const aiTarget = viewItem && (viewItem.type === 'card' || viewItem.type === 'question')
    && (viewItem.deliveryId || !isCohortHost)
    ? {
        kind: viewItem.type,
        id: viewItem.deliveryId ?? viewItem.id,
        answered: viewItem.type === 'card' ? cardFullyRevealed : Boolean(mcqResult),
        ...(viewItem.deliveryId ? { delivery: true } : {}),
      }
    : null;
  const aiLabel = (viewItem?.type === 'card' ? viewItem.front : viewItem?.type === 'question' ? viewItem.stem : '') ?? '';
  useEffect(() => {
    cardGrading.reset();
    mcqGrading.reset();
    videoGrading.reset();
    // presentationKey changes when the live item changes and when a rewind
    // step changes. Index alone stays at the undo buffer, and id alone misses
    // two neighbours that share an id, which left a saved grade blocking the
    // bar. A rewind of the same id is a different key, so its grade is new.
  }, [presentationKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drawer state (overlay progress sheet anchored under the progress chip)
  const [drawerOpen, setDrawerOpen] = useState(false);
  const progressPillRef = useRef<HTMLButtonElement>(null);
  const [contentBrowserOpen, setContentBrowserOpen] = useState(false);
  const [contentBrowserMounted, setContentBrowserMounted] = useState(false);
  const [showRotationChooser, setShowRotationChooser] = useState(false);
  const [yearPickerDismissed, setYearPickerDismissed] = useState(false);
  const [year4CheckInDismissed, setYear4CheckInDismissed] = useState(false);
  const [mobileOptionsOpen, setMobileOptionsOpen] = useState(false);
  const mobileOptionsRef = useRef<HTMLDivElement>(null);
  const mobileOptionsPanelRef = useRef<HTMLDivElement>(null);
  const mobileOptionsTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setDrawerOpen(false);
  }, [presentationKey, rewindScope]);

  const mobileOptionsVisible = mobileOptionsOpen && !loading && items.length > 0 && Boolean(viewItem);

  useDismissLayer(mobileOptionsVisible, () => {
    setMobileOptionsOpen(false);
    mobileOptionsTriggerRef.current?.focus();
  });

  useEffect(() => {
    if (!mobileOptionsVisible) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (mobileOptionsRef.current && !mobileOptionsRef.current.contains(event.target as Node)) {
        setMobileOptionsOpen(false);
      }
    };

    document.addEventListener('pointerdown', closeOnOutsidePointer);
    // Focus the panel, not its first control: focusing the review-mode
    // <select> makes iOS open its native picker the moment Options opens.
    mobileOptionsPanelRef.current?.focus();
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
    };
  }, [mobileOptionsVisible]);

  // Flag state — F opens text input, Enter submits. Flags the item on screen,
  // including one the learner rewound to.
  const flagging = useFlagging({ item: viewItem, registerResetCallback, publicSurface: isCohortHost });
  const {
    flagMode, flagged, flagPending, flagMessage, authExpired, setFlagMode, setFlagMessage, handleFlagSubmit, closeFlag,
    submissionGeneration, submissionStatus, submissionError, image: flagImage,
  } = flagging;
  const flagReturnRef = useRef<HTMLElement | null>(null);
  const openFlag = useCallback(() => {
    flagReturnRef.current = document.activeElement as HTMLElement | null;
    setFlagMode(true);
  }, [setFlagMode]);
  const setFlagModeWithFocus = useCallback((open: boolean) => {
    if (open) openFlag();
    else setFlagMode(false);
  }, [openFlag, setFlagMode]);
  const captureLive = () => {
    if (rewindRef.current.offset !== 0) return;
    liveResume.current = {
      key: liveKey,
      revealedBlanks,
      recallEvidence,
      selectedOption,
      mcqResult,
      context: context ?? '',
    };
    liveScroll.current = captureReviewScroll(reviewTopRef.current);
  };
  const rewindBack = () => {
    captureLive();
    rewindRef.current.back();
  };
  const rewindForward = () => rewindRef.current.forward();
  const rewindEscape = () => rewindRef.current.escape();
  useLayoutEffect(() => {
    if (rewind.offset > 0) {
      resetScrollToTop(reviewTopRef.current);
      return;
    }
    if (liveScroll.current) {
      restoreReviewScroll(liveScroll.current);
      liveScroll.current = null;
    }
  }, [presentationKey, rewind.offset, reviewTopRef]);
  const openContentBrowser = () => {
    setMobileOptionsOpen(false);
    setContentBrowserMounted(true);
    setContentBrowserOpen(true);
  };

  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const shortcutContext: ReviewShortcutContext = viewItem?.type === 'card'
    ? cardFullyRevealed ? (cohortCardDeliveryId ? 'card-grade-required' : 'card-grade') : 'card-reveal'
    : viewItem?.type === 'video' ? 'video-rate'
    : awaitingConfidence ? 'mcq-confidence'
    : mcqResult ? (viewItem?.deliveryId ? 'mcq-continue' : 'mcq-grade') : 'mcq-select';

  const shortcutsReturnRef = useRef<HTMLElement | null>(null);
  const openShortcuts = useCallback(() => {
    shortcutsReturnRef.current = mobileOptionsOpen && mobileOptionsTriggerRef.current?.getClientRects().length
      ? mobileOptionsTriggerRef.current : document.activeElement as HTMLElement | null;
    setMobileOptionsOpen(false);
    setShortcutsOpen(true);
  }, [mobileOptionsOpen]);

  useEffect(() => {
    const onOpenShortcuts = () => openShortcuts();
    window.addEventListener('md3:open-shortcuts', onOpenShortcuts);
    return () => window.removeEventListener('md3:open-shortcuts', onOpenShortcuts);
  }, [openShortcuts]);

  // Keyboard shortcuts
  useReviewKeyboard({
    disabled: contentBrowserOpen || cohortPromptBlocked || drawerOpen || mobileOptionsOpen || shortcutsOpen,
    // The required onboarding dialog owns the keyboard. Passing no item makes
    // Space/Enter/number shortcuts inert while its controls retain native
    // keyboard activation.
    currentItem: contentBrowserOpen || cohortPromptBlocked || scaffoldWriteStatus !== 'idle' || opaqueWriteStatus !== 'idle' ? undefined : viewItem,
    cardFullyRevealed,
    mcqResult,
    flagMode,
    setFlagMode: setFlagModeWithFocus,
    handleReveal,
    handleCardGrade: activeCardGrading.grade,
    handleCardContinue: () => {
      if (rewindRef.current.offset > 0) rewindRef.current.forward();
      else handleCardContinue();
    },
    // `useGrading.grade()` early-returns while a grade is saving/saved/queued
    // and does not advance, so a grade keystroke in those states would do
    // nothing at all. Space is the primary key on this surface and used to
    // advance unconditionally; without this it goes dead whenever a stale
    // status is seated on a visible card. saved/queued mean the grade is
    // already recorded and saving means one is in flight, so advancing is the
    // correct response rather than a workaround.
    // A Cohort card advances only through its grade, so a blocked key must
    // never fall through to a local Continue.
    cardGradeBlocked: !cohortCardDeliveryId && (
      cardGrading.status === 'saving'
      || cardGrading.status === 'saved'
      || cardGrading.status === 'queued'
    ),
    handleSelectOption,
    handleMcqSkip,
    handleNext,
    handleMcqGrade: awaitingConfidence
      ? (confidence: number) => { void handleOpaqueConfidence(confidence); }
      : (viewItem?.deliveryId && mcqResult ? handleNext : mcqGrading.grade),
    handleVideoRate: videoGrading.grade,
    handleVideoContinue: () => {
      if (rewindRef.current.offset > 0) rewindRef.current.forward();
      else advanceToNext();
    },
    handleGoBack: rewindBack,
    handleGoForward: rewindForward,
    handleRewindEscape: rewindEscape,
    canGoBack: rewind.canBack,
    canGoForward: rewind.canForward,
    handleRevealAll,
    handleOpenShortcuts: contentBrowserOpen ? undefined : openShortcuts,
    handleOpenBrowser: !isCohortHost && isAuthenticated ? openContentBrowser : undefined,
    awaitingConfidence,
    // G rates what is on screen. Uses the same poster as the thumb buttons
    // so the two cannot diverge.
    handleContentRating: (rating) => {
      if (!viewItem || (!viewItem.serveDecisionId && !(isCohortHost && viewItem.deliveryId))) return;
      void postContentRating({
        itemType: viewItem.type === 'question' ? 'question' : 'card',
        itemId: viewItem.id,
        serveDecisionId: viewItem.serveDecisionId,
        publicDeliveryId: isCohortHost ? viewItem.deliveryId : undefined,
        rating,
        sourceComponent: viewItem.sourceComponent
          || (viewItem.type === 'question' ? 'MCQ' : 'Card'),
      });
    },
  });

  // The same handlers, for input that is not a key or a tap (a voice session).
  // Registered after every render so the closures are the current ones, and
  // withdrawn whenever the keys above are inert, so nothing can act on an item
  // the keyboard could not.
  const actionItem = loading || !promptFigureReady || contentBrowserOpen || cohortPromptBlocked || scaffoldWriteStatus !== 'idle' || opaqueWriteStatus !== 'idle' ? undefined : viewItem;
  useEffect(() => {
    const item = actionItem && (actionItem.type === 'card' || actionItem.type === 'question') ? actionItem : null;
    if (!item) {
      const completed = !viewItem && !loading && !error && !contentBrowserOpen && !cohortTurnPending && !isFetchingMore && !refreshingNext && (isExhausted || boundedQueue);
      if (completed) {
        const inactive = () => {};
        registerReviewActions({
          state: () => ({ kind: null, itemId: null, presentationId: presentationKey, revealed: false, remaining: 0, completed: true }),
          describe: () => ({ prompt: '', answer: null }),
          reveal: inactive, grade: inactive, chooseOption: inactive, skip: inactive, next: inactive, flag: inactive,
        });
      } else registerReviewActions(null);
      return;
    }
    const isCard = item.type === 'card';
    const revealed = isCard ? cardFullyRevealed : Boolean(mcqResult);
    // Keep action letters distinct from the badges actually rendered after
    // shuffling. Ordinary MCQs show numbers; cross-references and kType show letters.
    const visibleOptions = isCard ? [] : displayOptions ?? item.options ?? [];
    const responseFormat = responseFormatOfOptions(visibleOptions);
    const numberedOptions = responseFormat === 'sba' && !optionsCrossReference(visibleOptions.map(option => option.text));
    const labelledOptions = visibleOptions.map(({ label, text }, index) => ({
      label, text,
      ...(responseFormat !== 'typeX' ? { displayLabel: numberedOptions ? String(index + 1) : label } : {}),
    }));
    const continueCard = () => {
      if (rewindRef.current.offset > 0) rewindRef.current.forward();
      else handleCardContinue();
    };
    const cardGradeBlocked = !cohortCardDeliveryId && (cardGrading.status === 'saving' || cardGrading.status === 'saved' || cardGrading.status === 'queued');
    const feedbackDraft = flagMessage.slice(0, 1000);
    const recallObjective = isCard ? universalRecallObjective(item.id) : undefined;
    const recallAttempt = (response: string, assisted: boolean) => {
      if (!recallObjective || card.recallEvidence) return;
      card.commitRecallAttempt({ version: 1, response: response.trim().slice(0, 2000), assisted, assessment: 'learner-reported',
        omittedComponentIds: recallObjective.components.map(component => component.id) });
    };
    registerReviewActions({
      state: () => ({
        kind: isCard ? 'card' : 'question', itemId: item.id, presentationId: presentationKey, flagOpen: flagMode, revealed,
        ...(recallObjective ? { listRecall: true } : {}),
        optionCount: visibleOptions.length, remaining: target === null ? undefined : Math.max(0, target - reviewed),
        feedback: {
          open: flagMode,
          draft: feedbackDraft,
          hasImage: Boolean(flagImage.file),
          editable: !flagPending && !(isCohortHost && flagImage.error),
          status: submissionStatus,
          submissionGeneration,
          ...(submissionError ? { error: submissionError.slice(0, 500) } : {}),
        },
      }),
      background: () => itemBackground({ ...item, options: visibleOptions }, revealed, mcqResult?.correctOption ?? null),
      teacherNotes: () => {
        const relabelled = visibleOptions.map((option, index) => ({ ...option, label: labelledOptions[index].displayLabel ?? option.label }));
        const keyed = mcqResult ? labelledOptions.find((option) => option.label === mcqResult.correctOption) : undefined;
        return itemBackground({ ...item, options: relabelled }, true, keyed?.displayLabel ?? keyed?.label ?? null);
      },
      figure: () => chatFigureFor(item, revealed, isCard ? item.front : item.stem),
      describe: () => {
        if (isCard) {
          const answer = item.backs?.length ? item.backs.join(', ') : item.back ?? null;
          return { prompt: item.front ?? '', answer: revealed ? answer : null, expected: item.backs?.length ? item.backs : item.back ? [item.back] : [], ...(revealed ? { explanation: itemBackground(item, true) } : {}) };
        }
        const options = labelledOptions.map((option) => `${option.displayLabel ?? option.label}. ${option.text}`).join('\n');
        const visibleStem = [item.contextText, item.stem].filter(Boolean).join('\n\n');
        const keyed = mcqResult ? labelledOptions.find((option) => option.label === mcqResult.correctOption) : undefined;
        return {
          prompt: [visibleStem, options].filter(Boolean).join('\n'),
          stem: visibleStem,
          answer: mcqResult ? `${keyed?.displayLabel ?? mcqResult.correctOption}. ${keyed?.text ?? ''}`.trim() : null,
          options: visibleOptions.map((option) => option.text),
          labelledOptions,
          ...(revealed ? { explanation: itemBackground({ ...item, options: visibleOptions.map((option, index) => ({ ...option, label: labelledOptions[index].displayLabel ?? option.label })) }, true, keyed?.displayLabel ?? mcqResult?.correctOption ?? null) } : {}),
          ...(mcqResult ? { outcome: mcqResult.isCorrect ? 'correct' as const : 'incorrect' as const } : {}),
        };
      },
      reveal: () => {
        if (revealed) return;
        // A list-recall card shows its list only against an attempt: an empty one is its "I don't know" button.
        if (recallObjective && !card.recallEvidence) recallAttempt('', false);
        else if (isCard) handleRevealAll();
        else handleMcqSkip();
      },
      ...(recallObjective && !card.recallEvidence ? { recallAttempt } : {}),
      grade: (confidence) => {
        if (!revealed) return;
        if (isCard) {
          if (cardGradeBlocked) continueCard();
          else activeCardGrading.grade(confidence);
        } else if (awaitingConfidence) void handleOpaqueConfidence(confidence);
        else if (item.deliveryId && mcqResult) handleNext();
        else mcqGrading.grade(confidence);
      },
      chooseOption: (label) => { if (!isCard && !revealed) handleSelectOption(label); },
      skip: () => {
        if (isCard) continueCard();
        else if (revealed) handleNext();
        else handleMcqSkip();
      },
      next: () => {
        if (isCard) continueCard();
        else handleNext();
      },
      flag: () => openFlag(),
      draftFeedback: (text: string) => {
        if (flagPending || (isCohortHost && flagImage.error)) return;
        if (!flagMode) openFlag();
        setFlagMessage(text.slice(0, 1000));
      },
      cancelFeedback: () => closeFlag(),
      submitFeedback: () => { void handleFlagSubmit(); },
      upcoming: () => upcomingVoiceItem(items, currentIndex),
    });
  });
  useEffect(() => () => registerReviewActions(null), []);
  const remoteDriven = useNativeReviewBridge(isAuthenticated && !isCohortHost);

  const { mcqHighlightIndex: padMcqHighlightIndex } = useReviewGamepad({
    shortcutContext,
    disabled: contentBrowserOpen || cohortPromptBlocked,
    currentItem: contentBrowserOpen || cohortPromptBlocked || scaffoldWriteStatus !== 'idle' || opaqueWriteStatus !== 'idle' ? undefined : viewItem,
    cardFullyRevealed,
    mcqResult,
    flagMode,
    setFlagMode: setFlagModeWithFocus,
    handleReveal,
    handleCardGrade: activeCardGrading.grade,
    handleCardContinue: () => {
      if (rewindRef.current.offset > 0) rewindRef.current.forward();
      else handleCardContinue();
    },
    cardGradeBlocked: !cohortCardDeliveryId && (
      cardGrading.status === 'saving'
      || cardGrading.status === 'saved'
      || cardGrading.status === 'queued'
    ),
    handleSelectOption,
    handleMcqSkip,
    handleNext,
    handleMcqGrade: awaitingConfidence
      ? (confidence: number) => { void handleOpaqueConfidence(confidence); }
      : (viewItem?.deliveryId && mcqResult ? handleNext : mcqGrading.grade),
    handleVideoRate: videoGrading.grade,
    handleVideoContinue: () => {
      if (rewindRef.current.offset > 0) rewindRef.current.forward();
      else advanceToNext();
    },
    handleGoBack: rewindBack,
    handleGoForward: rewindForward,
    canGoBack: rewind.canBack,
    canGoForward: rewind.canForward,
    handleRevealAll,
    handleOpenShortcuts: contentBrowserOpen ? undefined : openShortcuts,
    awaitingConfidence,
    scrollRootRef: reviewTopRef,
  });

  // The session item drives fetching. The item on screen is that item, or an
  // earlier one shown in place. Fetching still looks at the session item so a
  // rewind cannot draw a new batch or retire the live item.
  const item = viewItem;
  const displayItem = item?.type === 'question' && displayOptions
    ? { ...item, options: displayOptions }
    : item;

  // Skip truly unknown item types (failsafe)
  useEffect(() => {
    if (item && !KNOWN_TYPES.has(item.type)) {
      advanceToNext();
    }
  }, [item, advanceToNext]);

  useEffect(() => {
    // Don't auto-retry while the initial load is still in progress —
    // otherwise this aborts the initial fetch via the shared abort controller.
    if (boundedQueue) return;
    if (!item && !error && !cohortTurnPending && !isExhausted && !isFetchingMore && !loading) {
      fetchItems(true);
    }
  }, [boundedQueue, item, error, cohortTurnPending, isExhausted, isFetchingMore, loading, fetchItems]);

  const reviewDialogs = <>
      {contentBrowserMounted && !isCohortHost && isAuthenticated && authSession?.user?.id && (
        <ContentBrowserDialog key={`content-browser:${authSession.user.id}`} userId={authSession.user.id} rotation={rotations[0] ?? ''}
          open={contentBrowserOpen} returnFocusRef={mobileOptionsTriggerRef} onClose={() => { setContentBrowserOpen(false); mobileOptionsTriggerRef.current?.focus(); }} />
      )}
  </>;

  // Loading — skeleton that mimics card layout
  if (loading) {
    return <div>
      {reviewDialogs}
      {showDifficulty && <div className="flex justify-center px-4 pt-3">{difficultyControl()}</div>}
      {topicScopeControl}
      <LoadingSkeleton />
    </div>;
  }

  // Error
  if (error && !item) {
    const isAuthError = error.toLowerCase().includes('sign in') || error.toLowerCase().includes('session');
    const activeTopic = searchTopics.find((topic) => topic.id === activeSearchTopicId) ?? null;
    return (
      <div className="text-center py-8">
        {reviewDialogs}
        {topicScopeControl}
        {showDifficulty && <div className="mb-4 flex justify-center px-4">{difficultyControl()}</div>}
        <p role="alert" className="text-[var(--md-error)] mb-4">
          {cohortTurnErrorCode === 'topic_exhausted' && activeTopic
            ? `${activeTopic.label} is in the deck, but no fresh question fits your current level right now.`
            : error}
        </p>
        {isCohortHost && searchTopics.length > 0 && (
          <div className="mb-4 flex justify-center">
            <CohortSearchOverlay
              topics={searchTopics}
              activeTopicId={activeSearchTopicId}
              onSelect={handleSearchTopicSelect}
              onClear={handleSearchTopicClear}
              disabled={cohortTurnPending}
            />
          </div>
        )}
        {isAuthError ? (
          <Link href="/auth/signin" className="text-[var(--md-primary)] hover:underline">
            Sign in again
          </Link>
        ) : (
          <button
            onClick={cohortTurnErrorCode === 'topic_exhausted'
              ? handleSearchTopicClear
              : () => fetchItems()}
            className="text-[var(--md-primary)]"
          >
            {cohortTurnErrorCode === 'topic_exhausted' ? 'Back to discovery' : 'Retry'}
          </button>
        )}
      </div>
    );
  }

  const historyReader = reviewDialogs;
  const guestAnswerCount = guestReminderAnswerCount({
    isGuest: Boolean(isGuest),
    allowUnverifiedPack: Boolean(allowUnverifiedPack),
    isCohortHost,
    serverCount: sessionProgress.guestAnswerCount,
    reviewed,
    statsTotal: stats.total,
  });

  // Empty — API returned no content. If exhausted, show a real message
  // instead of an infinite spinner.
  if (items.length === 0) {
    return (
      <div>
        {showDifficulty && <div className="flex justify-center px-4 pt-3">{difficultyControl()}</div>}
        {topicScopeControl}
        {historyReader}
        <SessionEmptyState
          reviewFilter={reviewFilter}
          topicScoped={Boolean(clusterScope)}
          isExhausted={isExhausted}
          feedMode={feedMode}
          itemType={itemType}
          media={media}
          newRemaining={newRemaining}
          emptyReason={emptyReason}
          isGuest={isGuest}
          guestAnswerCount={guestAnswerCount}
          showRefresh={!boundedQueue}
          replay={boundedQueue}
          onFetch={() => fetchItems()}
          onFeedModeChange={onFeedModeChange}
          onReviewModeChange={handleReviewModeChoice}
        />
      </div>
    );
  }

  // No more items — auto-fetch next batch or show session summary
  if (!item) {
    return (
      <div>
        {showDifficulty && <div className="flex justify-center px-4 pt-3">{difficultyControl()}</div>}
        {topicScopeControl}
        {historyReader}
        <SessionEmptyState
          reviewFilter={reviewFilter}
          topicScoped={Boolean(clusterScope)}
          isExhausted={isExhausted}
          feedMode={feedMode}
          itemType={itemType}
          media={media}
          newRemaining={newRemaining}
          emptyReason={emptyReason}
          stats={stats}
          focusRotation={focusRotation}
          canChooseFocus={!allowUnverifiedPack && studyableRotations.length > 0}
          isGuest={isGuest}
          guestAnswerCount={guestAnswerCount}
          replay={boundedQueue}
          canBrowseHistory={!isCohortHost && !allowUnverifiedPack}
          onFetch={() => fetchItems()}
          onFeedModeChange={onFeedModeChange}
          onReviewModeChange={handleReviewModeChoice}
          onFocusRotationChange={onFocusRotationChange}
        />
      </div>
    );
  }

  // Determine which buttons to show in sticky footer
  const showCardReveal = item.type === 'card' && !cardFullyRevealed && !universalRecallObjective(item.id);
  const showCardGrading = item.type === 'card' && cardFullyRevealed && !error;
  const showMcqConfidence = item.type === 'question'
    && !cohortPromptBlocked
    && scaffoldWriteStatus === 'idle'
    && opaqueWriteStatus === 'idle'
    && (awaitingConfidence || (!item.deliveryId && mcqResult));
  // Options are shown numbered 1..n, not by their display letter.
  const correctOptionIndex = mcqResult ? (item.options?.findIndex((o) => o.label === mcqResult.correctOption) ?? -1) : -1;
  const correctOptionNumber = correctOptionIndex >= 0 ? correctOptionIndex + 1 : null;
  const showMcqContinue = !error && item.type === 'question'
    && Boolean(item.deliveryId)
    && Boolean(mcqResult)
    && !cohortPromptBlocked;
  const showVideoRating = item.type === 'video';

  // Bottom padding must exceed the fixed footer height so content
  // doesn't hide behind it. Needed for every fixed-footer phase — including
  // the card REVEAL bar, so the tap target (reveal → grade) stays in one spot.
  // `sm:pb-48` is not redundant, it is the bug fix. The wrapper below carries
  // `sm:py-7`, and Tailwind emits that `padding-block` shorthand AFTER the bare
  // `pb-48` at equal specificity — so from 640px up the fixed grade bar has been
  // sitting over the bottom 28px of the card with nothing to clear it. That is
  // almost certainly the `bottomCoverPx: 79` on 76 of 88 user flags that
  // `hooks/reveal-scroll.ts` cites. Restating it inside the `sm` block puts it
  // after `sm:py-7` and it wins.
  //
  // 12rem clears the mobile stack (the ~5rem bottom nav plus the ~84px bar above
  // it), which is still what 640-767px needs since the nav only disappears at
  // `md`. From `md` the bar is alone, so 7rem clears it and hands the ~5rem
  // difference back to the figure pane.
  const hasAlwaysFixedFooter =
    showCardReveal || showCardGrading || showMcqConfidence || showMcqContinue || showVideoRating || scaffoldWriteStatus !== 'idle' || opaqueWriteStatus !== 'idle';
  const hasPhoneOnlyFooter =
    !hasAlwaysFixedFooter
    && (
      (item.type === 'question' && !mcqResult && !cohortPromptBlocked)
      || (item.type === 'card' && Boolean(universalRecallObjective(item.id)) && !cardFullyRevealed)
    );
  const bottomPaddingClass = hasAlwaysFixedFooter
    ? 'pb-48 sm:pb-48 md:pb-28'
    : hasPhoneOnlyFooter
      ? 'pb-48 sm:pb-48 md:pb-0'
      : '';

  // Mirrors RotationFocusSelector's own render gate, so the bar falls back to
  // a plain course label rather than rendering nothing when there is no choice.
  const canPickFocus = studyableRotations.length > 1
    || (studyableRotations.length > 0 && enrollableRotations.length > 0);

  // Prompt figures need two columns at `lg` from the start. A supplementary
  // figure widens the shell at reveal, so the answer and its figure sit side by
  // side instead of the figure landing below the fold. An answered MCQ counts
  // as revealed for the same reason a fully-revealed card does.
  // Both reveal states now clear during render on item change (useCardReview,
  // useMcqReview), so neither can describe the previous item on the first pass
  // after advancing. That matters here specifically: a stale reveal would open
  // the pane on a freshly served figured card before anything was revealed.
  const usesSidePane = itemUsesSidePane(
    item,
    item?.type === 'question' ? Boolean(mcqResult) : cardFullyRevealed,
  );

  return (
    <div ref={reviewTopRef} data-review-scope={clusterScope ? 'topic' : undefined}>
      {yearPickerPending && !showYearPicker && <YearPickerSpace />}
      {showYearPicker && !yearPickerDismissed && (
        <YearPicker onDone={() => window.location.reload()} onDismiss={() => setYearPickerDismissed(true)} />
      )}
      {showYear4CheckIn && !year4CheckInDismissed && (!showYearPicker || yearPickerDismissed) && (
        <Year4CheckIn onDone={() => window.location.reload()} onDismiss={() => setYear4CheckInDismissed(true)} />
      )}
      {showRotationChooser && (
        <RotationChooserDialog
          rotations={enrollableRotations}
          current={exploring ? undefined : rotations[0]}
          onClose={() => setShowRotationChooser(false)}
        />
      )}
      {/* Sticky toolbar: back, mode, rotation, pill, blur, flag.
          ONE row, FIXED height. The learner sees this bar 100+ times a day, so
          it must never grow: no `flex-wrap`, every leaf `whitespace-nowrap`,
          only the left group may shrink (its <select> truncates), and the
          phone-width labels are compact (glyph-only back/flag, "Blur" not
          "Blur images", "✓ +7" not "✓ 20 done · +7 bonus"). Reported
          2026-09-10 as the bar visibly thickening mid-session; the FOSS
          distribution scan rejects a learner name here, so the report is
          summarised. Guarded by e2e/review-toolbar-height.spec.ts. */}
      <div data-review-toolbar-shell className="sticky top-0 z-30">
        <ReviewToolbar>
        {/* No Home affordance here: `/` IS this review screen, so a header link
            to it was a guaranteed no-op — and it wore a hamburger glyph, which
            reads as "open a menu". Home stays reachable from the nav rail
            (desktop) and the bottom bar (mobile), one of which is always shown. */}
        <div className="flex min-w-0 items-center gap-[6px] @min-[60rem]/review-toolbar:gap-2 text-sm text-[var(--md-on-surface-variant)]">
          {rewind.entries.length > 0 && !isCohortHost && (
            <div className="flex shrink-0 items-center gap-[2px]">
              <button
                type="button"
                onClick={rewindBack}
                className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border border-[var(--md-outline-variant)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]"
                title="Previous item (Z)"
                aria-label="Previous item"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6 9 12l6 6" /></svg>
              </button>
              {rewind.offset > 0 && (
                <span className="whitespace-nowrap px-[2px] text-xs font-medium tabular-nums text-[var(--md-on-surface)]" aria-live="polite">{rewind.offset} back</span>
              )}
              {rewind.offset > 0 && (
                <button
                  type="button"
                  onClick={rewindForward}
                  className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border border-[var(--md-outline-variant)] text-[var(--md-on-surface)] hover:bg-[var(--md-surface-container-high)]"
                  title="Next item (Shift+Z)"
                  aria-label="Next item"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
                </button>
              )}
            </div>
          )}
          {remoteDriven && (
            // One glyph in the existing row: an MCP agent (Dot) is driving this page.
            <span
              role="status"
              data-testid="review-remote-driven"
              className="inline-flex h-[44px] w-[28px] shrink-0 items-center justify-center text-[var(--md-primary)]"
              title="Driven by your voice agent: it sees and controls this page"
              aria-label="Driven by your voice agent"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 17a4 4 0 0 1 4 4M3 13a8 8 0 0 1 8 8M3 9a12 12 0 0 1 12 12" /><path d="M3 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2" /></svg>
            </span>
          )}
          {isCohortHost && <ReviewModulePicker
            disabled={cohortTurnPending || refreshingNext || activeCardGrading.status === 'saving' || opaqueWriteStatus === 'saving'}
            options={searchTopics}
            value={activeSearchTopicId}
            onChange={value => value ? handleSearchTopicSelect(value) : handleSearchTopicClear()}
          />}
          {(!isAuthenticated || exploring) && !isCohortHost && enrollableRotations.length > 0 && (
            <ChipSelect
              onClick={() => setShowRotationChooser(true)}
              aria-label={exploring ? 'Choose rotation' : `Change rotation: ${rotationLabel(rotations[0])}`}
              className={exploring ? 'max-w-[40vw] overflow-hidden' : 'max-w-[30vw] overflow-hidden'}
              value={exploring ? 'Choose rotation' : rotationLabel(rotations[0])}
            />
          )}
          {!isCohortHost && !clusterScope && isAuthenticated && onReviewModeChange && (
            <div className="hidden @min-[60rem]/review-toolbar:block">
              <ReviewModeSelector
                practiceExamHref={!isCohortHost && process.env.NEXT_PUBLIC_PRACTICE_EXAMS_ENABLED === "true" ? "/practice-exam" : undefined}
                feedMode={feedMode}
                reviewFilter={reviewFilter}
                itemType={itemType}
                media={media}
                canAccessVideo={canAccessVideo}
                textOnly={textOnly}
                onChange={handleReviewModeChoice!}
                newRemaining={newRemaining}
              />
            </div>
          )}
          {/* The course picker is the bar's own control at every width. On a
              phone it once showed as a static label here plus a second picker
              inside Options, and the offline shell drew a third on its own row
              above the bar; one tappable chip replaces all three. It truncates
              under the same phone budget the label had. The offline pack has
              no session but does have saved decks to switch between. */}
          {!exploring && (isAuthenticated || allowUnverifiedPack) && onFocusRotationChange && (
            canPickFocus ? (
              // shrink-0: flex must never squeeze a short course label ("CAH",
              // "All") into an ellipsis; only a label longer than 30vw truncates.
              <div className="shrink-0 max-w-[30vw] @min-[60rem]/review-toolbar:max-w-none">
                <RotationFocusSelector
                  options={studyableRotations}
                  value={focusRotation}
                  examRotation={examRotation}
                  defaultRotation={allowUnverifiedPack ? undefined : rotations[0]}
                  onChange={onFocusRotationChange}
                  onChangeRotation={
                    enrollableRotations.length > 0
                      ? () => setShowRotationChooser(true)
                      : undefined
                  }
                />
              </div>
            ) : (
              <span
                className="max-w-[30vw] truncate whitespace-nowrap text-xs font-medium text-[var(--md-on-surface)]"
                aria-label={`Course: ${rotationLabel(focusRotation ?? rotations[0])}`}
              >
                {rotationLabel(focusRotation ?? rotations[0])}
              </span>
            )
          )}
        </div>

        {reviewed != null && !isCohortHost && (
            <ProgressPill
              {...displayedProgress}
              buttonRef={progressPillRef}
              expanded={drawerOpen}
              controlsId={PROGRESS_SHEET_ID}
              plan={displayedProgress.kind === 'daily' ? (sessionProgress.plan ?? null) : null}
              daysToExam={sessionProgress.daysToExam}
              onTap={() => {
                setMobileOptionsOpen(false);
                setDrawerOpen((o) => !o);
              }}
            />
        )}

        <div ref={mobileOptionsRef} className="relative ml-auto flex min-w-0 shrink-0 items-center gap-[4px] @min-[26rem]/review-toolbar:gap-[6px] @min-[60rem]/review-toolbar:gap-2">
          {mobileOptionsVisible && (
            <div
              ref={mobileOptionsPanelRef}
              id="review-mobile-options"
              role="dialog"
              aria-label="Review options"
              data-review-overlay="open"
              tabIndex={-1}
              className="absolute right-0 top-full z-50 mt-1 flex max-h-[min(70vh,calc(100dvh-8rem))] w-[min(18rem,calc(100vw-1.5rem))] flex-col gap-3 overflow-y-auto rounded-xl border border-[var(--md-outline-variant)] bg-[var(--md-surface)] p-3 text-sm shadow-xl outline-none"
            >
              {!isCohortHost && !clusterScope && isAuthenticated && onReviewModeChange && (
                <div data-review-options-first className="@min-[60rem]/review-toolbar:hidden">
                  <ReviewModeSelector
                  practiceExamHref={!isCohortHost && process.env.NEXT_PUBLIC_PRACTICE_EXAMS_ENABLED === "true" ? "/practice-exam" : undefined}
                    feedMode={feedMode}
                    reviewFilter={reviewFilter}
                    itemType={itemType}
                    media={media}
                    canAccessVideo={canAccessVideo}
                    textOnly={textOnly}
                    onChange={(next) => {
                      setMobileOptionsOpen(false);
                      handleReviewModeChoice!(next);
                    }}
                    newRemaining={newRemaining}
                  />
                </div>
              )}
              {difficultyControl(true)}
              {/* The chip names itself; a separate "Blur images" label beside a
                  "✓ Blur" chip said it twice (owner, 2026-10-07). */}
              <div className="flex flex-wrap items-center gap-2">
                <ImageBlurToggle />
                {offerMediaChoice && (
                  <ReviewMediaToggles preferences={reviewMedia.preferences} onToggle={toggleReviewMedia} />
                )}
                <PracticeFollowUpToggle enabled={isAuthenticated && !isCohortHost} />
                {aiAccess && reviewVoiceSupport && <TalkVolumeStepper />}
              </div>
              {isCohortHost && searchTopics.length > 0 && (
                <CohortSearchOverlay
                  topics={searchTopics}
                  activeTopicId={activeSearchTopicId}
                  onSelect={handleSearchTopicSelect}
                  onClear={handleSearchTopicClear}
                  disabled={cohortPromptBlocked || cohortTurnPending}
                />
              )}
              {!isCohortHost && isAuthenticated && <button type="button" aria-label="Browse content" aria-keyshortcuts="B" onClick={openContentBrowser} className="min-h-11 rounded-md px-2 text-left text-sm underline underline-offset-2">Browse content (B)</button>}
              <button type="button" onClick={openShortcuts} className="min-h-11 rounded-md px-2 text-xs underline underline-offset-2">Shortcuts (?)</button>
            </div>
          )}
          {/* The one connection instrument (offline, weak link, queued
              answers) takes its own slot here and is otherwise absent.
              15 Oct 2026: a floating pill over this bar truncated its
              controls, beside a second full-width "saved device data" row. */}
          <ConnectionIndicator host="toolbar" placement="below" />
          {/* Shared icon controls stay visible at every width. */}
          <AiReviewControl
            access={aiAccess}
            voiceSupport={reviewVoiceSupport}
            target={aiTarget}
            label={aiLabel}
            sessionMisses={stats.total - stats.correct}
          />
          <FlagButton
            onClick={() => {
              setMobileOptionsOpen(false);
              openFlag();
            }}
            disabled={flagPending}
            aria-keyshortcuts="F"
            flagged={flagged}
            pending={flagPending}
            aria-label={flagged ? 'Flagged — press to add another flag' : flagPending ? 'Flag queued — sending…' : 'Flag this item (F)'}
            title={flagged ? 'Flagged — press to add another flag' : flagPending ? 'Flag queued — sending…' : 'Flag this item (F)'}
          />
          <button
              ref={mobileOptionsTriggerRef}
              type="button"
              aria-label="Review options"
              title="Review options"
              aria-haspopup="dialog"
              aria-expanded={mobileOptionsOpen}
              aria-controls="review-mobile-options"
              onClick={() => {
                setDrawerOpen(false);
                setMobileOptionsOpen((open) => !open);
              }}
              className="relative inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border border-[var(--md-outline-variant)] text-base text-[var(--md-on-surface-variant)] hover:bg-[var(--md-surface-container-high)]"
            >
              <span aria-hidden>⋯</span>
            </button>
        </div>
        </ReviewToolbar>

        {reviewed != null && !isCohortHost && (
          <ProgressDrawer
            open={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            anchorRef={progressPillRef}
            isGuest={isGuest}
            guestAnswerCount={guestAnswerCount}
            reviewed={displayedProgress.kind === 'daily' ? displayedProgress.reviewed : serverReviewed}
            target={target}
            plan={displayedProgress.kind === 'daily' ? (sessionProgress.plan ?? null) : null}
            perRotation={perRotation}
            bookedExam={bookedExam}
            feedMode={feedMode}
            scoped={displayedProgress.kind === 'session'}
            sessionReviewed={stats.total}
            sessionCorrect={stats.correct}
            sessionAccuracy={stats.total > 0 ? Math.round(stats.correct / stats.total * 100) : 0}
            currentRotation={focusRotation}
            onEditPlan={onEditPlan}
            onFocusTopic={onFocusTopic}
          />
        )}
      </div>
      {reviewDialogs}

      {isAuthenticated && !isCohortHost && process.env.NEXT_PUBLIC_PRACTICE_EXAMS_ENABLED === 'true' && (
        <div className="px-4">
          <Link href="/practice-exam" className="inline-flex min-h-11 items-center text-sm font-medium text-[var(--md-primary)] underline underline-offset-4">
            Practice exams
          </Link>
        </div>
      )}

      {/* Keep topic identity and its mode together, including on phones. */}
      {topicScopeControl}

      {!drawerOpen && Boolean(currentItem) && (
        <GuestSignInReminder
          isGuest={Boolean(isGuest)}
          answerCount={guestAnswerCount}
          surface="review-inline"
        />
      )}

      <LearningCheckIn
        key={reviewUserKey ?? 'guest'}
        ownerKey={reviewUserKey ?? 'guest'}
        completed={stats.total}
        enabled={!isCohortHost && !allowUnverifiedPack && !boundedQueue && authStatus !== 'loading' && Boolean(currentItem)}
        discovery={currentItem?.decisionContext?.firstReviewVersion === 2}
        onExit={() => { void fetchItems(false, true); }}
        onApplied={(choice) => {
          if ((FIRST_REVIEW_ROTATIONS as readonly string[]).includes(choice) && onFocusRotationChange) {
            onFocusRotationChange(choice);
          } else if (choice === 'explore' && focusRotation && onFocusRotationChange) {
            onFocusRotationChange(null);
          } else if (currentItem?.decisionContext?.firstReviewVersion === 2) {
            void fetchItems(false, true);
          } else if (choice === 'exam') {
            onReviewModeChange?.('mcq');
          } else if (choice === 'explore') {
            onReviewModeChange?.('mixed');
          }
        }}
      />

      {/* Session expired — a flag (or other write) hit a 401. Persistent across
          cards until re-sign-in; the queued write replays automatically after. */}
      {authExpired && (
        <div className="px-4">
          <SessionExpiredPrompt />
        </div>
      )}

      {/* Submission error banner */}
      {submitError && (
        <div role="alert" className="bg-[var(--md-error-container)] text-[var(--md-on-error-container)] px-4 py-3 text-sm flex items-center justify-between">
          <span>{submitError}</span>
          <button
            onClick={() => { setSubmitError(null); consecutiveFailures.current = 0; }}
            className="ml-2 font-medium underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {isCohortHost && cohortWrite?.status === 'saving' && (
        <div role="status" className="fixed left-1/2 top-3 z-[70] -translate-x-1/2 rounded-full bg-[var(--md-on-surface)] px-4 py-2 text-sm text-[var(--md-surface)] shadow-lg">
          Saving your choice…
        </div>
      )}

      {isCohortHost && cohortWrite?.status === 'error' && (
        <div role="alert" className="fixed left-1/2 top-3 z-[70] flex w-[min(92vw,24rem)] -translate-x-1/2 items-center justify-between gap-3 rounded-lg bg-[var(--md-error-container)] px-4 py-3 text-sm text-[var(--md-on-error-container)] shadow-lg">
          <span>Your choice is still pending: {cohortWrite.message}</span>
          <button
            type="button"
            onClick={() => { void persistCohortWrite(cohortWrite); }}
            className="shrink-0 font-medium underline"
          >
            Retry save
          </button>
        </div>
      )}

      {/* Content area: the card is top-anchored — the conventional flashcard
          position (content starts near the top, grade ramp fixed at the bottom).
          A previous attempt to my-auto-centre short cards made them read as
          "floating in the middle of the screen", so that's reverted. */}
      <div data-review-content className={`px-4 py-5 sm:px-6 sm:py-7 ${bottomPaddingClass}`}>
        <div className={`${reviewShellWidthClass(usesSidePane, reviewPaneKind(item))} mx-auto review-card-shell${usesSidePane ? ' review-card-shell--flush' : ''}`}>
      <ReviewKeyboardHelp open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} context={shortcutContext} canBrowse={!isCohortHost && isAuthenticated} canGoBack={rewind.entries.length > 0} rewound={rewind.offset > 0} ai={aiAccess ? { talk: true, chat: true } : undefined} returnFocusRef={shortcutsReturnRef} />
      {item.practiceReview && (
        <div className="mb-2">
          <PracticeExamFollowUp provenance={item.practiceReview} />
        </div>
      )}
      {/* Flag overlay */}
      <FlagOverlay
        isOpen={flagMode}
        image={isCohortHost ? undefined : flagging.image}
        error={isCohortHost ? flagging.image.error : undefined}
        submitting={flagPending}
        flagMessage={flagMessage}
        onSubmit={handleFlagSubmit}
        onClose={closeFlag}
        onFlagMessageChange={setFlagMessage}
        returnFocusRef={flagReturnRef}
      />

      {showExperiencePrompt && (
        <CohortPrompt
          mode="experience"
          demandTopics={cohortTopics}
          experienceDisabled={hookNeedsSave || cohortWrite?.kind === 'hook'}
          onExperience={handleExperience}
          onDemand={() => {}}
          onDismissDemand={() => {}}
        />
      )}
      {showDemandPrompt && (
        <CohortPrompt
          mode="demand"
          demandTopics={cohortTopics}
          onExperience={() => {}}
          onDemand={({ topics }) => {
            void persistCohortWrite({
              kind: 'demand',
              body: {
                demand: { topics },
              },
              refreshAfterSave: false,
            });
          }}
          onDismissDemand={() => {
            void persistCohortWrite({
              kind: 'demand',
              body: {
                demand: { topics: [], dismissed: true },
              },
              refreshAfterSave: false,
            });
          }}
        />
      )}


      {/* CARD */}
      {item.type === 'card' && universalRecallObjective(item.id) && (
        <UniversalRecallCard key={item.id} objective={universalRecallObjective(item.id)!}
          evidence={card.recallEvidence} onAttempt={card.commitRecallAttempt} onEvidence={card.setRecallEvidence} />
      )}
      {item.type === 'card' && !universalRecallObjective(item.id) && (
        <CardItemView
          item={item}
          revealedBlanks={revealedBlanks}
          blankCount={blankCount}
          cardFullyRevealed={cardFullyRevealed}
          cardAnswerRef={cardAnswerRef}
          handleReveal={handleReveal}
          inlineReveal={false}
          onSuppress={(id) => { markSuppressed(id, 'card'); advanceToNext(); }}
          publicSurface={isCohortHost}
          publicFeedback={<CardFeedback key={item.id} cardId={item.id} publicDeliveryId={item.deliveryId} sourceComponent="Card" />}
          revealActions={(
            <StationChip
              topics={item.topics ?? []}
              viewer={authStatus === 'authenticated' && authSession?.user
                ? { isAdmin: authSession.user.isAdmin === true, clinicalAudiences: authSession.user.clinicalAudiences ?? [] }
                : null}
            />
          )}
        />
      )}

      {/* MCQ */}
      {displayItem?.type === 'question' && (
        <McqItemView
          publicSurface={isCohortHost}
          item={displayItem}
          selectedOption={selectedOption}
          mcqResult={mcqResult}
          context={context}
          preparedPrompt={preparedPrompt}
          onRetryPrompt={preparedPrompts.retry}
          onPromptError={preparedPrompts.markError}
          postAnswerPromptFigure={postAnswerPromptFigure}
          postAnswerAlt={postAnswerAlt}
          postAnswerSourcePageUrl={postAnswerSourcePageUrl}
          expandedOptionExplanations={expandedOptionExplanations}
          mcqAnswerRef={mcqAnswerRef}
          handleSelectOption={handleSelectOption}
          handleRevealAnswer={cohortPromptBlocked ? undefined : handleMcqSkip}
          padHighlightIndex={padMcqHighlightIndex}
          toggleOptionExplanation={toggleOptionExplanation}
          selectedPending={!mcqResult && item.answerSource !== 'practice-exam-follow-up' && (selectedOption != null || awaitingConfidence)}
          interactionDisabled={cohortPromptBlocked || opaqueWriteStatus === 'saving'}
          onSuppress={(id) => { markSuppressed(id, 'question'); advanceToNext(); }}
        />
      )}

      {/* VIDEO (short-form video for weak concepts) */}
      {item.type === 'video' && <VideoItemView key={item.id} item={item} />}

      {item.type === 'group' && item.steps && (
        <GroupReview
          groupType={item.groupType || 'ecg'}
          contextImageUrl={item.contextImageUrl}
          contextText={item.contextText}
          steps={item.steps}
          onComplete={(results: StepResult[], skipped: boolean) => {
            // Record group completion
            const correctCount = results.filter(r => r.correct).length;
            // Non-systematic groups sample a subset of the stored steps. Score
            // the steps actually presented, matching the server contract.
            const totalStepCount = results.length;
            setStats(prev => ({
              total: prev.total + 1,
              correct: correctCount >= totalStepCount / 2 ? prev.correct + 1 : prev.correct,
            }));
            // Durable: record attempt (queues for replay on offline/5xx) with
            // ServeDecision attribution.
            submitGroupAttempt({
              groupId: item.id,
              stepResults: results,
              skipped,
              sessionId: item.sessionId,
              batchId: item.batchId,
              serveDecisionId: item.serveDecisionId,
            });
            // submitGroupAttempt writes to the owner-bound outbox
            // synchronously; record intent only after that durable enqueue.
            recordAnswerIntent({ isCorrect: correctCount >= totalStepCount / 2 });
            advanceToNext();
          }}
          onSkip={() => {
            // Durable: record skip (queues for replay on offline/5xx) with
            // ServeDecision attribution.
            submitGroupAttempt({
              groupId: item.id,
              stepResults: [],
              skipped: true,
              sessionId: item.sessionId,
              batchId: item.batchId,
              serveDecisionId: item.serveDecisionId,
            });
            recordAnswerIntent({ isCorrect: false });
            advanceToNext();
          }}
        />
      )}
        </div>
      </div>

      {error && item && (
        <ReviewActionBar onClick={() => { void advanceAndRefresh(); }} disabled={refreshingNext}>
          {refreshingNext ? 'Loading next question…' : 'Could not load the next item · Retry'}
        </ReviewActionBar>
      )}

      {/* Card REVEAL bar — fixed at bottom (before revealing), in the SAME
          position as the grade ramp so the tap target never moves between
          reveal and grade (one consistent spot, esp. for mobile thumbs). */}
      {showCardReveal && (
        <ReviewActionBar onClick={handleReveal} padMark="bottom">
          <RevealActionLabel item={item} remainingAnswers={blankCount - revealedBlanks} />
          {blankCount > 1 ? ` (${revealedBlanks}/${blankCount})` : ''}
        </ReviewActionBar>
      )}

      {/* Card grading buttons - fixed at bottom (after revealing) */}
      {showCardGrading && (
        <ConfidenceButtons mode="footer" onSelect={activeCardGrading.grade} selected={activeCardGrading.selected} status={activeCardGrading.status} />
      )}

      {/* MCQ confidence buttons - after answering (private) or after select (public opaque) */}
      {(scaffoldWriteStatus !== 'idle' || opaqueWriteStatus !== 'idle') && (
        <div
          data-review-footer
          className="fixed left-0 right-0 md:left-20 z-50 p-4 border-t border-[var(--md-outline-soft)] bg-[var(--md-surface)] safe-area-pb"
          style={{ bottom: 'var(--md-review-footer-bottom, 0px)' }}
        >
          <button
            onClick={scaffoldWriteStatus === 'owner-changed' || opaqueWriteStatus === 'owner-changed' ? () => window.location.reload() : opaqueWriteStatus !== 'idle' ? retryOpaqueAnswer : retryScaffoldAnswer}
            disabled={scaffoldWriteStatus === 'saving' || opaqueWriteStatus === 'saving'}
            className="review-choice max-w-2xl mx-auto w-full block min-h-[52px] py-3 rounded-lg border border-[var(--md-outline-soft)] bg-[var(--md-surface-container-high)] text-[var(--md-on-surface)] font-medium disabled:opacity-60"
          >
            {scaffoldWriteStatus === 'saving' || opaqueWriteStatus === 'saving' ? 'Saving answer…' : scaffoldWriteStatus === 'owner-changed' || opaqueWriteStatus === 'owner-changed' ? 'Reload review' : 'Retry saving answer'}
          </button>
        </div>
      )}
      {showMcqConfidence && (
        <ConfidenceButtons
          mode="footer"
          onSelect={awaitingConfidence
            ? (confidence) => { void handleOpaqueConfidence(confidence); }
            : mcqGrading.grade}
          selected={awaitingConfidence ? null : mcqGrading.selected}
          status={awaitingConfidence ? 'idle' : mcqGrading.status}
          wrapperRef={mcqConfidenceRef}
        />
      )}

      {showMcqContinue && (
        <ReviewActionBar onClick={handleNext} disabled={refreshingNext} padMark="bottom">
            {refreshingNext ? 'Loading next question…' : (
              <>
                {mcqResult && (
                  <span className={mcqResult.isCorrect ? 'text-[var(--md-success)]' : 'text-[var(--md-error)]'}>
                    {mcqResult.isCorrect ? 'Correct' : `Incorrect — answer ${correctOptionNumber ?? mcqResult.correctOption}`}
                    {' · '}
                  </span>
                )}
                Continue<span className="hidden pointer-fine:inline text-[var(--md-on-surface-variant)] font-normal"> · space</span>
              </>
            )}
        </ReviewActionBar>
      )}

      {/* Video rating buttons - fixed at bottom */}
      {showVideoRating && (
        <ConfidenceButtons mode="footer" onSelect={videoGrading.grade} selected={videoGrading.selected} status={videoGrading.status} />
      )}
    </div>
  );
}

/** Course change from the toolbar chip: a sheet over the review that Escape,
 * the scrim or Cancel closes, not a full-page replacement (2026-10-01). */
function RotationChooserDialog({ rotations, current, onClose }: { rotations: string[]; current: string | undefined; onClose: () => void }) {
  useDismissLayer(true, onClose);
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center" onClick={onClose}>
      <div aria-hidden className="absolute inset-0 bg-[color-mix(in_srgb,var(--md-on-surface)_32%,transparent)]" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Change rotation"
        data-review-overlay="open"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          // The dismiss stack yields Escape to a focused text field (the
          // "Something else" box); when the field does not use it, close here.
          if (event.key !== 'Escape' || event.defaultPrevented) return;
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }}
        className="relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-[var(--md-surface)] p-4 shadow-xl sm:rounded-2xl"
      >
        <RotationOnboarding rotations={rotations} current={current ?? ''} onDone={() => window.location.reload()} onSkip={onClose} />
      </div>
    </div>
  );
}
