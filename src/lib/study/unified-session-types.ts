import type { PracticeReviewFocus, PracticeReviewProvenance } from '@/lib/study/practice-review-focus';
import type { LoadedRotationContent } from '@/lib/study/rotation-content-map';
import type { CommitmentLevel } from '@/lib/commitment';
import type { ClientImageMeta, ResolvedImageAlternative } from '@/lib/figures/types';
import type { ReviewFilter, ReviewMedia } from '@/lib/review/review-intent';
import type { ServeConditioning } from '@/lib/review/serve-conditioning';
import type { RuntimeExamTargetContext } from '@/lib/exam-target/repository.server';
import type { ExamTargetAttemptDecisionPath } from '@/lib/exam-target/attempt-ledger.server';
import type { NoveltyProgressSnapshot } from './novelty-budget';
import type { FollowUpState } from '@/lib/practice-exam/follow-up-state';

/** Closed, public-safe media contract for Cohort anatomy cards. This is kept
 * separate from generic imageUrl so a prompt/answer figure can never be
 * mistaken for an unrestricted legacy image or leak an answer asset. */
export interface UnifiedAnatomyMedia {
  figureId: import('@/lib/cohort/anatomy-figure-catalogue').AnatomyFigureId;
  target: import('@/lib/cohort/anatomy-figure-catalogue').AnatomyFigureTarget;
  role: 'prompt' | 'supplementary';
  preAnswerAlt: string;
  postAnswerAlt: string;
  attribution: { text: string; licence: string };
}

export interface UnifiedItem {
  sessionPrepBlendFingerprint?: string;
  simulationFocusFingerprint?: string;
  /** Calendar state used to rank a prepared queue. */
  teachingPaceFingerprint?: string;
  /** Explicit media narrowing carried into serve telemetry. */
  media?: ReviewMedia;
  /** "No videos" / "No images" in force when a cached queue was built
   *  (`reviewMediaFingerprint`). Absent on legacy rows: the default. */
  mediaPreferenceFingerprint?: string;
  /** The saved preference captured at selection, including for offline packs. */
  reviewChallenge?: import('./review-challenge-preference').ReviewChallengePreference;
  type: 'card' | 'question' | 'group' | 'video';
  id: string;
  /** Set when a reviewed state variant replaced this item's body; recorded on the serve payload and used to grade it. */
  jurisdictionVariant?: import('@/lib/jurisdiction-variant-serving').AppliedJurisdictionVariant | null;
  /** Present only after an owned exact-retest or scaffold delivery is verified. */
  practiceReview?: PracticeReviewProvenance;
  // Card fields
  front?: string;
  back?: string;
  backs?: string[] | null;
  context?: string | null;
  /** Exact reviewed public anatomy media, retained on card adapters only. */
  publicAnatomyMedia?: UnifiedAnatomyMedia;
  /** Source attribution for opaque public cards. */
  attribution?: { text: string; licence: string };
  /** Per-item abbreviation decodes. Never infer these from rotation/global glossary. */
  abbreviations?: Record<string, string> | null;
  sourceComponent?: string;
  crosslinks?: {
    primary?: string;
    related?: string[];
    concepts?: string[];
  } | null;
  // Question fields
  stem?: string;
  options?: Array<{ label: string; text: string; isCorrect?: boolean; originalIndex?: number; explanation?: string }>;
  explanation?: string | null; // Preloaded for instant feedback
  imageUrl?: string | null;
  /** Reveal-gated teaching caption (names the finding, tells the student
   *  where to look). Required when imageUrl is set — the harness rule.
   *  See feedback_image_quality_floor + feedback_pedagogy_harness memories. */
  imageCaption?: string | null;
  /** 'prompt' means the image is required to answer and the item must fail closed. */
  imageRole?: string | null;
  /** Stable R2 key (or passthrough URL for non-/figures/ images). Set by resolveImage. */
  imageKey?: string | null;
  /** Client-safe sidecar metadata. Set by resolveImage. */
  imageMeta?: ClientImageMeta;
  /** Eligible after-reveal choices; the original primary fields remain intact. */
  imageAlternatives?: ResolvedImageAlternative[];
  // Operative video clip
  /** Resolved and signed by `resolveClipsForSession`. Null when the rights or
   *  tier gate withheld it — a `clipRole: 'prompt'` item with a null clip is
   *  dropped during hydration rather than served. */
  clip?: import('@/components/review/clip-role').ClipPromptData | null;
  /** 'prompt' means the clip is required to answer and the item must fail closed. */
  clipRole?: 'prompt' | null;
  /** Says where to look without saying what is there. Shown pre-reveal. */
  clipCaption?: string | null;
  // Group fields (linked question groups - ECG, ABG, etc.)
  groupType?: string;
  contextImageUrl?: string | null;
  contextText?: string | null;
  steps?: unknown[];
  diagnosisSummary?: string | null;
  difficulty?: string;
  topics?: string[];
  // Video fields
  videoTitle?: string;
  /** Short-lived private delivery URL. Added only at final API egress. */
  videoUrl?: string;
  videoThumbnailUrl?: string | null;
  videoDuration?: number;
  /** Server/cache-only stable key. Must be stripped before API delivery. */
  videoR2Key?: string;
  creatorName?: string;
  // Shared
  rotation: string;
  week: number | null;
  liked?: boolean;
  flagged?: boolean;
  clusterId?: string | null;
  priority?: number;
  complexity?: number;
  // Cloze variant fields (2026-05-08): siblings share variantGroupId.
  // See docs/superpowers/specs/2026-05-08-cloze-variants-design.md
  variantGroupId?: string | null;
  variantIndex?: number | null;
  variantType?: string | null;
  // Concept scheduler fields
  conceptName?: string;
  /** Concept the scheduler picked this item from. Populated by hydration
   *  from UnifiedSessionItem.conceptId. Threaded through to ServeDecision
   *  so per-concept analytics (teaching cap respected? naive pre-teach
   *  firing? failure escalation working?) are computable. */
  conceptId?: string;
  interventionReason?:
    | 'low_confidence'
    | 'weak_recall'
    | 'needs_retest'
    | 'reinforcement'
    | 'stuck_intervention'
    | 'pre_teach'
    | 'pre_teach_naive'
    | 'chronic_stuck_mcq'
    | 'mcq_bridge_card'
    | 'preemptive_scaffold'
    | 'topic_probe'
    // A mature prior correct answer on the same specific clinical topic is
    // being revisited through a different facet (for example cause ->
    // presentation). The policy provenance below makes this auditable.
    | 'concept_followup'
    // Set when the concept was boosted by D failure-escalation (+0.25 on
    // concepts the user graded q<3 in the last 2h). Overrides the
    // teaching-state label so analytics can see when D drives a serve.
    | 'failure_escalation'
    // Unrecalled reviewed simulation preparation, served until a Good or Easy
    // grade parks it. The deadline replaces the ordinary due clock.
    | 'simulation_preparation'
    // Set when the concept was un-starved by E (strong but still has unseen
    // cards — recallOnExamDay ≥ targetRecall AND conceptHasPristine).
    // Without this label, strong-pristine serves are indistinguishable
    // from regular reinforcement in analytics.
    | 'strong_pristine'
    // A scaffold card for a statement the learner just got wrong in an
    // exam-only module (statement-scaffold-delivery.ts). The only card those
    // sessions admit.
    | 'statement_scaffold';
  /** Preserve scaffold anchor identity through cache hydration and reordering. */
  struggleIntervention?: {
    strategy: string;
    isScaffold?: boolean;
    targetCardId?: string;
  };
  /** Teaching signal ID for prediction/outcome tracking */
  signalId?: string;
  /** ServeDecision row id; threaded through cache JSON and echoed back on /record. */
  serveDecisionId?: string;
  /**
   * Server-set provenance: admitted by the Year 4 Mix relevance selector from an
   * entitled companion rotation without requiring a `year4` moduleNode tag.
   * Persisted on ServeDecision.payload so pending-question resume applies the
   * same entitlement rule as initial hydration.
   */
  year4RelevanceAdmitted?: boolean;
  /**
   * Opaque public Step 1 delivery id. When set, Review grades through
   * `/api/usmle/step1/answer` and must not treat `id` as a raw question id.
   */
  deliveryId?: string;
  /** Routes the owned opaque delivery to its server grader, including skips/retries. */
  answerSource?: 'practice-exam-follow-up';
  promptFigure?: import('@/lib/practice-exam/prompt-figure').PromptFigureView;
  /** Decision context for scheduler observability */
  decisionContext?: Record<string, unknown>;
  // Walk decision context (Phase 1 of scheduler-walk-audit)
  // Set by the session-construction path that produced this item.
  //
  // Narrowing note: intentionally narrower than DecisionContext.servedBy, which
  // includes 'feed-score' | 'weekly-review' | 'content-page'. Session paths
  // produce only 5 of the 8 variants — those are the only values valid here.
  servedBy?: 'manifold-walk' | 'starter' | 'cached' | 'instant' | 'rereview' | 'focused';
  /** Pre-serve item outcome proxy; not validated item correctness. */
  predictedRecall?: number | null;
  /** Grade-conditioner context built at serve time; carried on the
   *  ServeDecision payload and read back at grade time. Cards only. */
  conditioning?: ServeConditioning | null;
  /** Shadow substitute recorded on the ServeDecision payload. The served id stays. */
  repetitionSlot?: import('@/lib/study/repetition-slot-shadow').RepetitionSlotShadow | null;
  predictedRecallModel?: string | null;
  predictedRecallSource?: 'empirical' | 'fallback' | null;
  predictedRecallStatus?: 'telemetry-only-unvalidated' | null;
  difficultyTier?: 'scaffolding' | 'standard' | 'stretch' | null;
  challengePolicyVersion?: string | null;
  challengeTargetTier?: 'scaffolding' | 'standard' | 'stretch' | null;
  challengeDistance?: number | null;
  challengePolicyApplied?: boolean | null;
  noveltyPolicyVersion?: string | null;
  recentNeighborSimilarity?: number | null;
  noveltyPenalty?: number | null;
  firstSightAtSelection?: boolean;
  noveltyQuotaRequired?: number;
  noveltyQuotaSelected?: number;
  /** Cross-session same-topic/different-facet follow-up telemetry. */
  conceptThreadPolicyVersion?: string | null;
  conceptThreadPolicyApplied?: boolean | null;
  conceptThreadAnchorEventId?: string | null;
  conceptThreadAnchorItemId?: string | null;
  conceptThreadAnchorFacet?: string | null;
  conceptThreadTargetFacet?: string | null;
  conceptThreadSharedTopic?: string | null;
  conceptThreadAgeMs?: number | null;
  conceptThreadInterveningExposures?: number | null;
  poolSize?: number;
  // Populated by enrichItemsWithWalkMetadata just before emission:
  positionInSession?: number;
  similarityToPrior?: number | null;
  // Embedding is used for similarityToPrior computation; typically already loaded
  // by the scheduler. Optional — if null, similarityToPrior will be null.
  embedding?: number[] | null;
}

export type InstantQuestionCandidate = {
  id: string;
  stem: string;
  imageUrl?: string | null;
  imageCaption?: string | null;
  imageRole?: string | null;
  rotation: string;
  week: number | null;
  difficulty: string;
  questionType: string;
  format: string | null;
  context: string | null;
  topics: string[];
  options: unknown;
  variantGroupId?: string | null;
  variantType?: string | null;
  combinations?: unknown;
  correctVariants?: unknown;
};

/** Counts surfaced when feedMode is active so the UI can show "X new remaining". */
export interface NewRemainingCounts {
  cards: number;
  questions: number;
}

export const DEFAULT_BATCH_SIZE = 50;
export const MAX_BATCH_SIZE = 100;

/**
 * Items the review client asks for in one request (compute-fetch-slots). A
 * cached queue is served across several of these, so anything reserved per
 * served batch — the live path's protected relearn and due seats — is sized
 * against this, not against the queue.
 */
export const CLIENT_REVIEW_BATCH_SIZE = 15;

/**
 * A cached queue holding fewer items than this cannot fill one client batch.
 * The grade that leaves a queue below it expires the queue and asks for a
 * rebuild (unified-session-cache-store.ts), and the warm cron treats such a
 * queue as missing (session-cache-warm.ts). Defined here, beside the batch it
 * is measured against, so the warm planner can share it without loading the
 * database client.
 */
export const QUEUE_DRAIN_FLOOR_ITEMS = CLIENT_REVIEW_BATCH_SIZE;

/** Shared context passed from the orchestrator to each session path. */
export interface SessionContext {
  sessionPrepBlend?: import('./session-prep-blend').PrepBlendPlan | null;
  /**
   * The request's learner-item predictor (learner-item-prediction-load.ts),
   * created once so every lane the request tries shares one learner read.
   */
  learnerItemPrediction?: import('./learner-item-prediction-load').LearnerItemPredictor | null;
  presentationPrepReoffer?: import('./presentation-prep-reoffer').PresentationPrepReoffer | null;
  /** True only when the private server resolver selected the prep scope. */
  automaticPrepWeek?: boolean;
  simulationFocus?: import('./simulation-focus').SimulationFocus | null;
  reviewChallenge?: import('./review-challenge-preference').ReviewChallengePreference;
  /**
   * Lease lifetime for the background queue refreshes this request starts.
   * They run in the after() of the function serving it, so it is that
   * function's ceiling, stated by the calling route. Unset: the shortest
   * ceiling, SESSION_REFRESH_LEASE_TTL_MS.
   */
  refreshLeaseTtlMs?: number;
  /** Recent server-scored practice-paper gaps, already materialized at submission. */
  practiceReviewFocus?: PracticeReviewFocus | null;
  /** Request-local projection; never reconstructed from history while serving. */
  practiceFollowUpState?: FollowUpState;
  /**
   * The learner's stream and their own exam date for this rotation, copied from
   * the user row this request already reads. Exam follow-ups resolve expiry and
   * the exam-week cap from them; absent means the shared block calendar.
   */
  practiceFollowUpExamInputs?: { track: number | null; rotationExamDate: Date | null };
  /** The learner turned exam follow-ups off (`User.experience.practiceFollowUps`). */
  practiceFollowUpsOff?: boolean;
  /** Populated only after binding an owned ordinary Question delivery. */
  verifiedPracticeScaffolds?: Map<string, { questionId: string; provenance: PracticeReviewProvenance }>;
  rotation: string;
  /**
   * The learner's guideline state for reviewed content variants, resolved once
   * from the user row this request already reads. Null/absent: the base item.
   */
  servingJurisdiction?: import('@/lib/jurisdiction-variant-serving').ServingJurisdiction | null;
  /** Product surface resolved from the exact request host, never from rotation. */
  publicSurface?: 'cohort' | 'usmle-step1';
  /** Server-resolved, fail-closed exam-target activation for this request. */
  examTarget?: RuntimeExamTargetContext;
  /** Frozen identity returned by the pre-compute target-attempt admission gate. */
  examTargetAttempt?: Readonly<{
    id: string;
    decisionPath: ExamTargetAttemptDecisionPath;
  }>;
  /**
   * Server-authorized source partitions whose individual items may support the
   * current exam when their moduleNodes include `rotation`.
   */
  crossSourceRotations?: readonly string[];
  /**
   * Dessert seat budget for entitled other-source items in this request.
   * Omitted or 0 keeps the feed native-only.
   */
  maxCrossSourceItems?: number;
  /**
   * `adjacent` requires target moduleNodes; `open` also admits unmapped
   * entitled source cards once the dessert explore budget opens.
   */
  crossSourceMappingMode?: 'adjacent' | 'open';
  /**
   * Teaching week the student's course is in, or null for no signal. Derived
   * server-side from the authenticated user's track; drives curriculumPacingBoost.
   */
  currentTeachingWeek?: number | null;
  /**
   * Topic slug → the teaching week that introduces it, for this rotation.
   * Built server-side from the curriculum definition; drives the
   * teaching-cadence boost that floats what the course is lecturing on now.
   */
  topicTeachingWeeks?: ReadonlyMap<string, number>;
  topicRecencyDays?: ReadonlyMap<string, number>;
  teachingPaceFingerprint?: string;
  /**
   * Figure URL → this user's showings of it, feeding the expanding
   * figure-spacing interval so one picture does not recur every day.
   */
  recentFigureExposures?: ReadonlyMap<string, { count: number; mostRecentMs: number }>;
  batchSize: number;
  /** Daily hybrid-goal snapshot already loaded by the orchestrator. */
  noveltyProgress?: NoveltyProgressSnapshot;
  /** Per-learner strand weights for `year4` (`User.feedProfile.year4Mix`). */
  year4Mix?: import('@/lib/md4-program').Year4MixWeights | null;
  /**
   * The learner's validated study timezone from the request, when it sent one.
   * Carried so a background queue rebuild counts "today" on the same clock.
   */
  studyTimezone?: string | null;
  /** Bounded cohort rollout; personal date and validated request timezone only. */
  examPreparationWindow?: import('./exam-preparation-window').ExamPreparationWindow | null;
  weekFilter: number | null;
  sessionId: string;
  batchId: string;
  typeFilter: string | null;
  media?: ReviewMedia;
  /** "No videos" / "No images", already narrowed by an explicit media mode.
   *  Items needing hidden media are excluded in every lane. */
  mediaPreferences?: import('./review-media-preferences').ReviewMediaPreferences;
  difficultyFilter: string | null;
  topicsFilter: string | null;
  /**
   * A manifold cluster to narrow the session to — set when the learner clicks
   * a square on the profile knowledge heatmap. Validated at the route edge
   * against the same id shape parseReviewIntent accepts. Optional because
   * absence is the overwhelmingly common case and every reader treats a
   * missing value exactly as it treats null.
   */
  clusterFilter?: string | null;
  modulesFilter: string | null;
  /** Raw validated mode before feed/filter precedence clears scheduler hints. */
  requestedMode?: 'crunch' | 'rereview';
  mode: 'crunch' | 'rereview' | undefined;
  /** Explicit root review intent. due/at-risk use the filtered-card lane. */
  reviewFilter?: ReviewFilter;
  /** When 'new-only', restrict to items the user has never queued/answered. */
  feedMode?: 'new-only';
  clientExcludeCards: string[];
  clientExcludeQuestions: string[];
  clientExcludeCardSet: Set<string>;
  clientExcludeQuestionSet: Set<string>;
  hasClientExclusions: boolean;
  hasFilters: boolean;
  noCache: boolean;
  rotationContent: LoadedRotationContent;
  userId: string;
  isGuest: boolean;
  /** Copyright image tier — gates image-as-prompt cards (S1) to trusted users. */
  imageTier: 'standard' | 'copyright';
  /** AU/US practice locale for discrepancy twins (default AU). */
  practiceLocale: 'au' | 'us';
  anonymousSessionId: string | undefined;
  t0: number;
  tAuthEnd: number;
  /**
   * How long `getRotationContent` took inside this request. The per-rotation
   * content map is a multi-MB generated module, dynamically imported once per
   * instance — a fresh instance pays seconds here. Reported as its own
   * `contentmap;dur` Server-Timing segment; before this existed the parse was
   * billed inside `auth;dur` (tAuthEnd was captured after the import) and
   * cold-instance content-map cost masqueraded as slow auth.
   */
  tContentMapMs: number;
  /**
   * How long `requireAuthOrGuest` took — the request's FIRST database touch,
   * and therefore where Neon connection acquisition is paid. Carved out of
   * `tAuthEnd - t0` because that span covers ~300 lines and several queries:
   * a 99s authMs alone cannot tell a stalled connection from a slow
   * entitlement gate, which is exactly the ambiguity that left the 2026-08-22
   * 107.9s cache HIT unattributable.
   */
  tIdentityMs: number;
  commitmentLevel: CommitmentLevel;
}
