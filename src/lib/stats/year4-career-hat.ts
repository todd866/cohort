import {
  canShowCheckIn,
  GOAL_CHOICES,
  parseCheckIns,
  PURPOSE_CHOICES,
  record,
  type CheckInContext,
} from '@/lib/check-ins/policy';
import { isMd4Program, MD4_DECK, parseYear4Setup } from '@/lib/md4-program';
import { readOnboardingYear, YEAR_LABEL } from '@/lib/onboarding/study-year';
import { rotationLabel } from '@/lib/rotation-labels';

/**
 * Year 4 Career Sorting Hat & targeted per-learner estimate.
 *
 * Pure and client-safe:
 * - Every case and Australian training pathway lives in code, never invented by a model.
 * - Outputs exploratory evidence (tapped moments, cached study record, college details),
 *   never a saved personality verdict or identity claim.
 * - Learner edits on "What md3 thinks about you" always outrank inference.
 */

export const YEAR4_MAX_TAPS = 5;
export const CAREER_HAT_SETTLED_UNCERTAINTY = 0.35;
export const CAREER_HAT_OFFER_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;
export const CAREER_HAT_NOTE_MAX_LEN = 120;

export type CareerDirectionId =
  | 'gp'
  | 'emergency'
  | 'anaesthetics'
  | 'physician'
  | 'surgery'
  | 'obgyn'
  | 'psychiatry'
  | 'paediatrics'
  | 'diagnostics'
  | 'rural-academic';

export interface CareerDirectionSpec {
  readonly id: CareerDirectionId;
  readonly label: string;
  readonly shortLabel: string;
  readonly symbol: string;
  readonly college: string;
  readonly collegeUrl: string;
  readonly pathway: string;
  readonly typicalWork: string;
  readonly themePhrase: string;
  /** Optional elective / placement-prep menu slugs; never alters Year 4 exam targets. */
  readonly optionalMenuSlugs: readonly string[];
  /** Goal choices or study slugs that carry mild prior evidence for this direction. */
  readonly signalSlugs: readonly string[];
}

export const YEAR4_CAREER_DIRECTIONS: readonly CareerDirectionSpec[] = Object.freeze([
  {
    id: 'gp',
    label: 'General Practice',
    shortLabel: 'GP',
    symbol: '◎',
    college: 'RACGP',
    collegeUrl: 'https://www.racgp.org.au/',
    pathway: '3–4 yr post-PGY1',
    typicalWork: 'Longitudinal clinic, preventive care, undifferentiated presentations',
    themePhrase: 'continuity of care and broad community medicine',
    optionalMenuSlugs: ['gp', 'derm', 'obgyn'],
    signalSlugs: ['gp', 'derm', 'pwh', 'obgyn'],
  },
  {
    id: 'emergency',
    label: 'Emergency Medicine',
    shortLabel: 'ED',
    symbol: '▲',
    college: 'ACEM',
    collegeUrl: 'https://acem.org.au/',
    pathway: '5 yr post-PGY1',
    typicalWork: 'Resuscitation, acute undifferentiated care, shift-based team work',
    themePhrase: 'acute resuscitation and fast-paced undifferentiated care',
    optionalMenuSlugs: ['critical-care', 'trauma', 'radiology'],
    signalSlugs: ['critical-care', 'trauma', 'radiology'],
  },
  {
    id: 'anaesthetics',
    label: 'Anaesthetics & Perioperative',
    shortLabel: 'Anaesthetics',
    symbol: '◈',
    college: 'ANZCA',
    collegeUrl: 'https://www.anzca.edu.au/',
    pathway: '5 yr post-PGY1',
    typicalWork: 'Airway management, real-time physiology, perioperative and pain care',
    themePhrase: 'applied physiology and hands-on perioperative care',
    optionalMenuSlugs: ['critical-care', 'anatomy', 'physical-exam'],
    signalSlugs: ['critical-care', 'anatomy', 'physical-exam'],
  },
  {
    id: 'physician',
    label: 'Adult Internal Medicine',
    shortLabel: 'Physician',
    symbol: '■',
    college: 'RACP',
    collegeUrl: 'https://www.racp.edu.au/',
    pathway: '6+ yr (3 BPT + 3 AT)',
    typicalWork: 'Diagnostic work-ups, ward rounds, complex multisystem care',
    themePhrase: 'diagnostic reasoning across complex medical cases',
    optionalMenuSlugs: ['bpt', 'neurology', 'geriatrics', 'malleus'],
    signalSlugs: ['bpt', 'neurology', 'geriatrics', 'malleus', 'physical-exam', 'toc'],
  },
  {
    id: 'surgery',
    label: 'Surgery',
    shortLabel: 'Surgery',
    symbol: '✕',
    college: 'RACS',
    collegeUrl: 'https://www.surgeons.org/',
    pathway: '5–6 yr SET + pre-SET',
    typicalWork: 'Operative anatomy, decisive interventions, surgical admissions',
    themePhrase: 'operative craft and decisive procedural care',
    optionalMenuSlugs: ['surgical-sciences', 'trauma', 'ortho', 'urology', 'neurosurg'],
    signalSlugs: ['surgery', 'surgical-sciences', 'trauma', 'ortho', 'urology', 'neurosurg', 'anatomy'],
  },
  {
    id: 'obgyn',
    label: 'Obstetrics & Gynaecology',
    shortLabel: 'O&G',
    symbol: '◐',
    college: 'RANZCOG',
    collegeUrl: 'https://ranzcog.edu.au/',
    pathway: '6 yr post-PGY1',
    typicalWork: 'Birth suite, antenatal care, pelvic surgery, acute obstetrics',
    themePhrase: 'birth suite acuity mixed with longitudinal women’s health',
    optionalMenuSlugs: ['obgyn', 'pwh'],
    signalSlugs: ['obgyn', 'pwh'],
  },
  {
    id: 'psychiatry',
    label: 'Psychiatry',
    shortLabel: 'Psychiatry',
    symbol: '◇',
    college: 'RANZCP',
    collegeUrl: 'https://www.ranzcp.org/',
    pathway: '5 yr post-PGY1',
    typicalWork: 'Formulation, psychotherapy, psychopharmacology, mental health care',
    themePhrase: 'listening, formulation, and mental health care',
    optionalMenuSlugs: ['paam'],
    signalSlugs: ['paam'],
  },
  {
    id: 'paediatrics',
    label: 'Paediatrics & Child Health',
    shortLabel: 'Paediatrics',
    symbol: '●',
    college: 'RACP Paeds',
    collegeUrl: 'https://www.racp.edu.au/trainees/paediatrics-and-child-health',
    pathway: '6 yr (3 BPT + 3 AT)',
    typicalWork: 'Neonates to adolescents, family-centred acute and developmental care',
    themePhrase: 'child health and family-centred medicine',
    optionalMenuSlugs: ['cah', 'paediatric-surgery'],
    signalSlugs: ['cah', 'paediatric-surgery'],
  },
  {
    id: 'diagnostics',
    label: 'Radiology & Oncology',
    shortLabel: 'Imaging & Onc',
    symbol: '▣',
    college: 'RANZCR',
    collegeUrl: 'https://www.ranzcr.com/',
    pathway: '5 yr post-PGY1',
    typicalWork: 'Cross-sectional imaging, interventional procedures, tumour boards',
    themePhrase: 'imaging pattern recognition and multidisciplinary oncology',
    optionalMenuSlugs: ['radiology', 'neuroradiology', 'anatomy'],
    signalSlugs: ['imaging', 'neuroimaging', 'radiology', 'neuroradiology'],
  },
  {
    id: 'rural-academic',
    label: 'Rural, Research & Teaching',
    shortLabel: 'Rural & Acad',
    symbol: '✦',
    college: 'ACRRM',
    collegeUrl: 'https://www.acrrm.org.au/',
    pathway: '4 yr RG or PhD / ClinEd',
    typicalWork: 'Broad generalist scope, retrieval, clinical trials, bedside teaching',
    themePhrase: 'rural generalist scope, clinical research, or teaching',
    optionalMenuSlugs: ['gp', 'trauma', 'physical-exam', 'toc'],
    signalSlugs: ['gp', 'toc', 'physical-exam'],
  },
]);

export const DIRECTION_BY_ID: Readonly<Record<CareerDirectionId, CareerDirectionSpec>> = Object.freeze(
  Object.fromEntries(YEAR4_CAREER_DIRECTIONS.map((d) => [d.id, d])) as Record<CareerDirectionId, CareerDirectionSpec>,
);

export const DIRECTION_IDS: readonly CareerDirectionId[] = Object.freeze(
  YEAR4_CAREER_DIRECTIONS.map((d) => d.id),
);

export interface Year4HatCase {
  readonly id: string;
  readonly label: string;
  readonly setting: string;
  readonly theme: string;
  /** Positive likelihood weights mapping this moment to candidate directions. */
  readonly weights: Readonly<Partial<Record<CareerDirectionId, number>>>;
}

/**
 * Code-sourced moments from Australian junior-doctor work across specialties.
 * Never invented by an LLM.
 */
export const YEAR4_HAT_CASES: readonly Year4HatCase[] = Object.freeze([
  {
    id: 'gp-continuity',
    label: 'Follow a family across years in clinic',
    setting: 'GP clinic',
    theme: 'continuity of care',
    weights: { gp: 1.0, 'rural-academic': 0.35, paediatrics: 0.15 },
  },
  {
    id: 'ed-night',
    label: 'A busy night shift in ED',
    setting: 'ED night',
    theme: 'acute emergency care',
    weights: { emergency: 1.0, anaesthetics: 0.25, 'rural-academic': 0.2 },
  },
  {
    id: 'anaesthetic-bay',
    label: 'Induction in the anaesthetic bay',
    setting: 'Anaesthetic bay',
    theme: 'airway and applied physiology',
    weights: { anaesthetics: 1.0, emergency: 0.3, surgery: 0.15 },
  },
  {
    id: 'ward-round',
    label: 'Untangling a puzzling ward round',
    setting: 'Medical ward',
    theme: 'diagnostic ward puzzles',
    weights: { physician: 1.0, diagnostics: 0.25, paediatrics: 0.15 },
  },
  {
    id: 'theatre-case',
    label: 'Scrubbing in for a long theatre case',
    setting: 'Theatre',
    theme: 'operating theatre craft',
    weights: { surgery: 1.0, obgyn: 0.3, anaesthetics: 0.15 },
  },
  {
    id: 'birth-suite',
    label: 'A fast decision on birth suite',
    setting: 'Birth suite',
    theme: 'birth suite acuity',
    weights: { obgyn: 1.0, paediatrics: 0.25, emergency: 0.15 },
  },
  {
    id: 'psych-interview',
    label: 'An unhurried psychiatry interview',
    setting: 'Psych consult',
    theme: 'psychiatric formulation',
    weights: { psychiatry: 1.0, gp: 0.25 },
  },
  {
    id: 'sick-child',
    label: 'Settling a febrile, frightened child',
    setting: 'Paeds short stay',
    theme: 'paediatric acute care',
    weights: { paediatrics: 1.0, emergency: 0.25, gp: 0.2 },
  },
  {
    id: 'tumour-board',
    label: 'Reading the scans at a tumour board',
    setting: 'Tumour board',
    theme: 'imaging and multidisciplinary oncology',
    weights: { diagnostics: 1.0, physician: 0.3, surgery: 0.15 },
  },
  {
    id: 'rural-clinic',
    label: 'Running a rural clinic and retrieval',
    setting: 'Rural hospital',
    theme: 'rural generalist practice',
    weights: { 'rural-academic': 1.0, gp: 0.45, emergency: 0.35 },
  },
  {
    id: 'clinical-research',
    label: 'Testing a clinical question with data',
    setting: 'Clinical trial',
    theme: 'clinical research',
    weights: { 'rural-academic': 0.85, physician: 0.4, diagnostics: 0.35 },
  },
  {
    id: 'bedside-teaching',
    label: 'Walking a junior student through a sign',
    setting: 'Ward teaching',
    theme: 'bedside teaching',
    weights: { 'rural-academic': 0.8, physician: 0.35, gp: 0.3, paediatrics: 0.2 },
  },
]);

export const YEAR4_CASE_BY_ID: Readonly<Record<string, Year4HatCase>> = Object.freeze(
  Object.fromEntries(YEAR4_HAT_CASES.map((c) => [c.id, c])),
);

export interface Year4CaseSet {
  readonly id: string;
  readonly prompt: string;
  readonly caseIds: readonly [string, string, string, string];
}

export const YEAR4_CASE_SETS: readonly Year4CaseSet[] = Object.freeze([
  {
    id: 'broad-pace',
    prompt: 'Which shift would you stay late for?',
    caseIds: ['gp-continuity', 'ed-night', 'ward-round', 'theatre-case'],
  },
  {
    id: 'hospital-acute',
    prompt: 'Which acute room pulls you in first?',
    caseIds: ['anaesthetic-bay', 'birth-suite', 'sick-child', 'ed-night'],
  },
  {
    id: 'people-longitudinal',
    prompt: 'Which conversation stays with you after work?',
    caseIds: ['gp-continuity', 'psych-interview', 'sick-child', 'bedside-teaching'],
  },
  {
    id: 'diagnostic-operative',
    prompt: 'Which part of a tough case draws you back?',
    caseIds: ['tumour-board', 'ward-round', 'theatre-case', 'anaesthetic-bay'],
  },
  {
    id: 'breadth-and-inquiry',
    prompt: 'Where would you spend an extra afternoon?',
    caseIds: ['rural-clinic', 'clinical-research', 'bedside-teaching', 'tumour-board'],
  },
  {
    id: 'specialty-split',
    prompt: 'Which handover makes you lean forward?',
    caseIds: ['birth-suite', 'psych-interview', 'rural-clinic', 'clinical-research'],
  },
]);

export interface CareerHatPick {
  caseId: string;
  setId: string;
  at: number;
  note?: string;
}

export interface StudyRecordTopic {
  slug: string;
  label: string;
  count: number;
  minutes: number;
}

export interface StudyRecordSnapshot {
  updatedAt: number;
  totalEvents: number;
  topTopics: StudyRecordTopic[];
}

export interface CareerHatStoredState {
  picks: CareerHatPick[];
  askedSetIds: string[];
  dismissedAt?: number;
  lastRunAt?: number;
  studyRecordSnapshot?: StudyRecordSnapshot;
}

export type EstimateFieldKey = 'year' | 'course' | 'direction' | 'interests' | 'studyingFor';

export const ESTIMATE_FIELD_KEYS: readonly EstimateFieldKey[] = Object.freeze([
  'year',
  'course',
  'direction',
  'interests',
  'studyingFor',
]);

export interface LearnerEstimateOverride {
  /** Null represents an explicit learner deletion ("forget this part"). */
  value: string | null;
  at: number;
}

export interface LearnerEstimateStoredState {
  overrides: Partial<Record<EstimateFieldKey, LearnerEstimateOverride>>;
}

export type EstimateSource =
  | 'learner'
  | 'profile'
  | 'check-in'
  | 'modules'
  | 'study-record'
  | 'career-hat'
  | 'unknown';

export interface EstimateField {
  key: EstimateFieldKey;
  label: string;
  value: string | null;
  displayValue: string;
  /** 0 = settled/learner-confirmed, 1 = completely uncertain. */
  uncertainty: number;
  source: EstimateSource;
  locked: boolean;
  deleted: boolean;
}

export interface DirectionPosterior {
  distribution: Record<CareerDirectionId, number>;
  entropy: number;
  uncertainty: number;
  ranked: Array<{ id: CareerDirectionId; probability: number }>;
}

export interface LearnerEstimate {
  fields: Record<EstimateFieldKey, EstimateField>;
  orderedFields: EstimateField[];
  posterior: DirectionPosterior;
}

export interface LearnerEstimateContext extends CheckInContext {
  institution?: string | null;
  medSchool?: string | null;
  reviewMenuModules?: readonly string[];
  moduleChangeAt?: number | null;
  placementChangeAt?: number | null;
}

export interface SelectedCaseSet {
  set: Year4CaseSet;
  cases: readonly Year4HatCase[];
  expectedInformationGain: number;
}

export interface CareerEvidenceCandidate {
  id: CareerDirectionId;
  label: string;
  shortLabel: string;
  symbol: string;
  affinity: number;
  college: string;
  collegeUrl: string;
  pathway: string;
  typicalWork: string;
  optionalTopics: Array<{ slug: string; label: string; alreadyInMenu: boolean }>;
  pickedCaseLabels: string[];
  studyTopicLabels: string[];
}

export interface CareerEvidence {
  observation: string;
  candidates: CareerEvidenceCandidate[];
  pickedMoments: Array<{ caseId: string; label: string; setting: string; note?: string }>;
  studyRecord: {
    updatedAt: number | null;
    totalEvents: number;
    topTopics: StudyRecordTopic[];
  };
  examNotice: string;
}

export type OfferReason = 'year4-start' | 'new-topics' | 'placement-change';

export function isCareerDirectionId(value: unknown): value is CareerDirectionId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(DIRECTION_BY_ID, value);
}

export function isEstimateFieldKey(value: unknown): value is EstimateFieldKey {
  return typeof value === 'string' && (ESTIMATE_FIELD_KEYS as readonly string[]).includes(value);
}

export function parseCareerHatState(feedProfile: unknown): CareerHatStoredState {
  const raw = record(record(feedProfile).careerHat);
  const picks: CareerHatPick[] = Array.isArray(raw.picks)
    ? raw.picks
      .map((item) => record(item))
      .filter((item) => {
        const caseId = item.caseId;
        const setId = item.setId;
        const at = item.at;
        const validCase = caseId === 'something-else' || (typeof caseId === 'string' && Object.hasOwn(YEAR4_CASE_BY_ID, caseId));
        return validCase && typeof setId === 'string' && setId.length > 0 && typeof at === 'number' && Number.isFinite(at);
      })
      .slice(-YEAR4_MAX_TAPS)
      .map((item) => ({
        caseId: String(item.caseId),
        setId: String(item.setId),
        at: Number(item.at),
        ...(typeof item.note === 'string' && item.note.trim()
          ? { note: item.note.trim().slice(0, CAREER_HAT_NOTE_MAX_LEN) }
          : {}),
      }))
    : [];

  const validSetIds = new Set(YEAR4_CASE_SETS.map((s) => s.id));
  const askedSetIds = Array.isArray(raw.askedSetIds)
    ? [...new Set(raw.askedSetIds.filter((s): s is string => typeof s === 'string' && validSetIds.has(s)))]
    : [];

  const snapRaw = record(raw.studyRecordSnapshot);
  let studyRecordSnapshot: StudyRecordSnapshot | undefined;
  if (typeof snapRaw.updatedAt === 'number' && Number.isFinite(snapRaw.updatedAt)) {
    const topTopics: StudyRecordTopic[] = Array.isArray(snapRaw.topTopics)
      ? snapRaw.topTopics
        .map((t) => record(t))
        .filter((t) => typeof t.slug === 'string' && t.slug.length > 0
          && typeof t.count === 'number' && Number.isFinite(t.count) && t.count >= 0)
        .slice(0, 8)
        .map((t) => ({
          slug: String(t.slug),
          label: typeof t.label === 'string' && t.label.trim() ? t.label.trim() : rotationLabel(String(t.slug)),
          count: Math.round(Number(t.count)),
          minutes: typeof t.minutes === 'number' && Number.isFinite(t.minutes) && t.minutes >= 0
            ? Math.round(t.minutes)
            : 0,
        }))
      : [];
    studyRecordSnapshot = {
      updatedAt: snapRaw.updatedAt,
      totalEvents: typeof snapRaw.totalEvents === 'number' && Number.isFinite(snapRaw.totalEvents)
        ? Math.max(0, Math.round(snapRaw.totalEvents))
        : topTopics.reduce((sum, t) => sum + t.count, 0),
      topTopics,
    };
  }

  return {
    picks,
    askedSetIds,
    ...(typeof raw.dismissedAt === 'number' && Number.isFinite(raw.dismissedAt) ? { dismissedAt: raw.dismissedAt } : {}),
    ...(typeof raw.lastRunAt === 'number' && Number.isFinite(raw.lastRunAt) ? { lastRunAt: raw.lastRunAt } : {}),
    ...(studyRecordSnapshot ? { studyRecordSnapshot } : {}),
  };
}

export function withCareerHatState(
  feedProfile: unknown,
  next: CareerHatStoredState,
): Record<string, unknown> {
  return { ...record(feedProfile), careerHat: next };
}

export function parseLearnerEstimateOverrides(feedProfile: unknown): LearnerEstimateStoredState {
  const raw = record(record(record(feedProfile).learnerEstimate).overrides);
  const overrides: Partial<Record<EstimateFieldKey, LearnerEstimateOverride>> = {};
  for (const key of ESTIMATE_FIELD_KEYS) {
    const entry = record(raw[key]);
    if (typeof entry.at !== 'number' || !Number.isFinite(entry.at)) continue;
    if (entry.value === null) {
      overrides[key] = { value: null, at: entry.at };
    } else if (typeof entry.value === 'string' && entry.value.trim().length > 0) {
      overrides[key] = { value: entry.value.trim().slice(0, CAREER_HAT_NOTE_MAX_LEN), at: entry.at };
    }
  }
  return { overrides };
}

export function applyLearnerEstimateEdit(
  feedProfile: unknown,
  field: EstimateFieldKey,
  value: string,
  now: number,
): Record<string, unknown> {
  const trimmed = value.trim().slice(0, CAREER_HAT_NOTE_MAX_LEN);
  const stored = parseLearnerEstimateOverrides(feedProfile);
  const nextOverrides: Partial<Record<EstimateFieldKey, LearnerEstimateOverride>> = {
    ...stored.overrides,
    [field]: { value: trimmed.length > 0 ? trimmed : null, at: now },
  };
  return {
    ...record(feedProfile),
    learnerEstimate: { overrides: nextOverrides },
  };
}

export function clearLearnerEstimateField(
  feedProfile: unknown,
  field: EstimateFieldKey,
  now: number,
): Record<string, unknown> {
  const stored = parseLearnerEstimateOverrides(feedProfile);
  const nextOverrides: Partial<Record<EstimateFieldKey, LearnerEstimateOverride>> = {
    ...stored.overrides,
    [field]: { value: null, at: now },
  };
  return {
    ...record(feedProfile),
    learnerEstimate: { overrides: nextOverrides },
  };
}

function shannonEntropy(probs: readonly number[]): number {
  let h = 0;
  for (const p of probs) {
    if (p > 0) h -= p * Math.log2(p);
  }
  return h;
}

function normalizeDistribution(raw: Record<CareerDirectionId, number>): Record<CareerDirectionId, number> {
  let sum = 0;
  for (const id of DIRECTION_IDS) sum += Math.max(0, raw[id]);
  const out = {} as Record<CareerDirectionId, number>;
  const fallback = 1 / DIRECTION_IDS.length;
  for (const id of DIRECTION_IDS) {
    out[id] = sum > 0 ? Math.max(0, raw[id]) / sum : fallback;
  }
  return out;
}

const MAX_ENTROPY = Math.log2(DIRECTION_IDS.length);

/**
 * Bayesian posterior over the 10 Australian career directions.
 * Soft priors from existing modules, check-ins, and cached study record;
 * stronger likelihood updates from explicit Career Hat case taps.
 */
export function computeDirectionPosterior(input: {
  picks?: readonly CareerHatPick[];
  activeModules?: readonly string[];
  learningGoal?: string | null;
  studyRecordSnapshot?: StudyRecordSnapshot;
  lockedDirection?: CareerDirectionId | null;
  suppressed?: 'deleted' | 'custom';
}): DirectionPosterior {
  if (input.suppressed) {
    const uniform = {} as Record<CareerDirectionId, number>;
    for (const id of DIRECTION_IDS) uniform[id] = 1 / DIRECTION_IDS.length;
    const isDeleted = input.suppressed === 'deleted';
    return {
      distribution: uniform,
      entropy: isDeleted ? MAX_ENTROPY : 0,
      uncertainty: isDeleted ? 1 : 0,
      ranked: [],
    };
  }
  if (input.lockedDirection) {
    const dist = {} as Record<CareerDirectionId, number>;
    for (const id of DIRECTION_IDS) dist[id] = id === input.lockedDirection ? 1 : 0;
    return {
      distribution: dist,
      entropy: 0,
      uncertainty: 0,
      ranked: DIRECTION_IDS
        .map((id) => ({ id, probability: dist[id] }))
        .sort((a, b) => b.probability - a.probability),
    };
  }

  const weights = {} as Record<CareerDirectionId, number>;
  for (const id of DIRECTION_IDS) weights[id] = 1;

  // Mild prior from cached study record (background-collected, never request-path).
  const snapshot = input.studyRecordSnapshot;
  if (snapshot && snapshot.topTopics.length > 0) {
    const totalCount = Math.max(1, snapshot.topTopics.reduce((s, t) => s + t.count, 0));
    for (const topic of snapshot.topTopics) {
      const share = topic.count / totalCount;
      for (const dir of YEAR4_CAREER_DIRECTIONS) {
        if (dir.signalSlugs.includes(topic.slug)) {
          weights[dir.id] *= 1 + 0.55 * share;
        }
      }
    }
  }

  // Mild prior from confirmed learning-goal check-in.
  if (input.learningGoal && input.learningGoal !== 'explore' && input.learningGoal !== 'exam') {
    for (const dir of YEAR4_CAREER_DIRECTIONS) {
      if (dir.signalSlugs.includes(input.learningGoal)) {
        weights[dir.id] *= 1.45;
      }
    }
  }

  // Mild prior from non-core optional active modules.
  const coreIgnore = new Set(['year4', 'md1-foundations', 'year3-common', 'anking', 'usmle-step1-open']);
  const optionalActive = (input.activeModules ?? []).filter((slug) => !coreIgnore.has(slug));
  if (optionalActive.length > 0 && optionalActive.length <= 6) {
    for (const slug of optionalActive) {
      for (const dir of YEAR4_CAREER_DIRECTIONS) {
        if (dir.signalSlugs.includes(slug)) {
          weights[dir.id] *= 1.15;
        }
      }
    }
  }

  // Strong evidence from explicit Career Hat case taps (smoothing floor keeps all doors open).
  const CASE_FLOOR = 0.08;
  for (const pick of input.picks ?? []) {
    const scenario = YEAR4_CASE_BY_ID[pick.caseId];
    if (!scenario) continue;
    for (const id of DIRECTION_IDS) {
      const w = scenario.weights[id] ?? 0;
      weights[id] *= CASE_FLOOR + w;
    }
  }

  const distribution = normalizeDistribution(weights);
  const probs = DIRECTION_IDS.map((id) => distribution[id]);
  const entropy = shannonEntropy(probs);
  const uncertainty = Math.min(1, Math.max(0, entropy / MAX_ENTROPY));
  const ranked = DIRECTION_IDS
    .map((id) => ({ id, probability: distribution[id] }))
    .sort((a, b) => b.probability - a.probability || a.id.localeCompare(b.id));

  return { distribution, entropy, uncertainty, ranked };
}

/**
 * Expected information gain (reduction in Shannon entropy in bits) from asking `caseSet`
 * under the learner's current posterior `distribution`.
 */
export function expectedInformationGain(
  distribution: Readonly<Record<CareerDirectionId, number>>,
  caseSet: Year4CaseSet,
): number {
  const priorEntropy = shannonEntropy(DIRECTION_IDS.map((id) => distribution[id]));
  if (priorEntropy <= 1e-9) return 0;

  const FLOOR = 0.06;
  const cases = caseSet.caseIds.map((id) => YEAR4_CASE_BY_ID[id]).filter(Boolean);
  if (cases.length === 0) return 0;

  // Build P(answer = c | direction = d) normalized across the 4 options in the set.
  const likelihoods: Record<CareerDirectionId, number[]> = {} as Record<CareerDirectionId, number[]>;
  for (const dirId of DIRECTION_IDS) {
    const raw = cases.map((c) => FLOOR + (c.weights[dirId] ?? 0));
    const total = raw.reduce((s, v) => s + v, 0);
    likelihoods[dirId] = raw.map((v) => v / total);
  }

  let expectedPosteriorEntropy = 0;
  for (let i = 0; i < cases.length; i += 1) {
    let marginal = 0;
    for (const dirId of DIRECTION_IDS) {
      marginal += distribution[dirId] * likelihoods[dirId][i];
    }
    if (marginal <= 1e-12) continue;
    const posteriorProbs = DIRECTION_IDS.map(
      (dirId) => (distribution[dirId] * likelihoods[dirId][i]) / marginal,
    );
    expectedPosteriorEntropy += marginal * shannonEntropy(posteriorProbs);
  }

  return Math.max(0, priorEntropy - expectedPosteriorEntropy);
}

/**
 * Select the unasked case set with the highest expected information gain for separating
 * the learner's current top candidates. Returns null when settled, locked, or capped.
 */
export function selectNextCareerCaseSet(
  careerHat: CareerHatStoredState,
  posterior: DirectionPosterior,
  options?: { locked?: boolean },
): SelectedCaseSet | null {
  if (options?.locked) return null;
  if (posterior.uncertainty <= CAREER_HAT_SETTLED_UNCERTAINTY) return null;
  if (careerHat.picks.length >= YEAR4_MAX_TAPS) return null;

  const asked = new Set([
    ...careerHat.askedSetIds,
    ...careerHat.picks.map((p) => p.setId),
  ]);
  const remaining = YEAR4_CASE_SETS.filter((set) => !asked.has(set.id));
  if (remaining.length === 0) return null;

  let best: Year4CaseSet | null = null;
  let bestEig = -1;
  for (const set of remaining) {
    const eig = expectedInformationGain(posterior.distribution, set);
    if (eig > bestEig + 1e-9) {
      best = set;
      bestEig = eig;
    }
  }
  if (!best) return null;

  return {
    set: best,
    cases: best.caseIds.map((id) => YEAR4_CASE_BY_ID[id]!),
    expectedInformationGain: Number(bestEig.toFixed(4)),
  };
}

export function resolveDirectionOverride(value: string | null): CareerDirectionId | null {
  if (!value) return null;
  const lower = value.trim().toLowerCase();
  if (isCareerDirectionId(lower)) return lower;
  const match = YEAR4_CAREER_DIRECTIONS.find(
    (d) => d.label.toLowerCase() === lower || d.shortLabel.toLowerCase() === lower,
  );
  return match?.id ?? null;
}

function inferYearField(context: LearnerEstimateContext): Omit<EstimateField, 'key' | 'label'> {
  const onboarding = readOnboardingYear(context.feedProfile);
  if (onboarding) {
    return { value: YEAR_LABEL[onboarding], displayValue: YEAR_LABEL[onboarding], uncertainty: 0.15, source: 'profile', locked: false, deleted: false };
  }
  if (context.institution === 'usyd-md4') {
    return { value: 'MD4', displayValue: 'MD4', uncertainty: 0.15, source: 'profile', locked: false, deleted: false };
  }
  if (context.institution === 'usyd-md1') {
    return { value: 'MD1', displayValue: 'MD1', uncertainty: 0.15, source: 'profile', locked: false, deleted: false };
  }
  if (context.institution === 'usyd-md2') {
    return { value: 'MD2', displayValue: 'MD2', uncertainty: 0.15, source: 'profile', locked: false, deleted: false };
  }
  if (context.track != null && context.track >= 1 && context.track <= 4) {
    return { value: 'MD3', displayValue: 'MD3', uncertainty: 0.25, source: 'profile', locked: false, deleted: false };
  }
  const explicitYear = record(record(context.feedProfile).explicit).year;
  if (typeof explicitYear === 'string' && explicitYear.trim()) {
    const v = explicitYear.trim();
    return { value: v, displayValue: v, uncertainty: 0.2, source: 'profile', locked: false, deleted: false };
  }
  return { value: null, displayValue: 'Not set', uncertainty: 1, source: 'unknown', locked: false, deleted: false };
}

function inferCourseField(context: LearnerEstimateContext): Omit<EstimateField, 'key' | 'label'> {
  if (context.institution?.startsWith('usyd')) {
    return { value: 'USyd MD', displayValue: 'USyd MD', uncertainty: 0.15, source: 'profile', locked: false, deleted: false };
  }
  if (context.medSchool && context.medSchool.trim()) {
    const v = context.medSchool.trim();
    return { value: v, displayValue: v, uncertainty: 0.15, source: 'profile', locked: false, deleted: false };
  }
  const explicit = record(record(context.feedProfile).explicit);
  if (typeof explicit.studying === 'string' && explicit.studying.trim()) {
    const v = explicit.studying.trim();
    return { value: v, displayValue: v, uncertainty: 0.25, source: 'profile', locked: false, deleted: false };
  }
  return { value: null, displayValue: 'Not set', uncertainty: 1, source: 'unknown', locked: false, deleted: false };
}

function inferInterestsField(
  context: LearnerEstimateContext,
  careerHat: CareerHatStoredState,
): Omit<EstimateField, 'key' | 'label'> {
  const checkIns = parseCheckIns(context.feedProfile);
  const goal = GOAL_CHOICES.find((c) => c.id === checkIns.answers['learning-goal']?.choice);
  const items: string[] = [];
  let source: EstimateSource = 'unknown';

  if (goal && goal.id !== 'explore') {
    items.push(goal.label);
    source = 'check-in';
  }
  const ignore = new Set(['year4', 'md1-foundations', 'year3-common', 'usyd-md3', 'usyd-md4', 'anking', 'usmle-step1-open']);
  for (const slug of context.activeModules ?? []) {
    if (ignore.has(slug)) continue;
    const label = rotationLabel(slug);
    if (!items.includes(label)) {
      items.push(label);
      if (source === 'unknown') source = 'modules';
    }
    if (items.length >= 3) break;
  }
  if (items.length < 3 && careerHat.studyRecordSnapshot) {
    for (const t of careerHat.studyRecordSnapshot.topTopics) {
      if (ignore.has(t.slug)) continue;
      if (!items.includes(t.label)) {
        items.push(t.label);
        if (source === 'unknown') source = 'study-record';
      }
      if (items.length >= 3) break;
    }
  }
  if (items.length === 0) {
    return { value: null, displayValue: 'Not set', uncertainty: 0.9, source: 'unknown', locked: false, deleted: false };
  }
  const value = items.join(', ');
  const uncertainty = source === 'check-in' ? 0.25 : source === 'modules' ? 0.45 : 0.6;
  return { value, displayValue: value, uncertainty, source, locked: false, deleted: false };
}

function inferStudyingForField(context: LearnerEstimateContext): Omit<EstimateField, 'key' | 'label'> {
  const checkIns = parseCheckIns(context.feedProfile);
  const purpose = PURPOSE_CHOICES.find((c) => c.id === checkIns.answers['study-purpose']?.choice);
  if (purpose) {
    return { value: purpose.label, displayValue: purpose.label, uncertainty: 0.2, source: 'check-in', locked: false, deleted: false };
  }
  const setup = parseYear4Setup(context.feedProfile);
  if (setup?.firstBlock) {
    const label = setup.firstBlock === 'gp'
      ? 'Year 4 GP block & exams'
      : setup.firstBlock === 'medicine'
        ? 'Year 4 Medicine block & exams'
        : 'Year 4 Surgery block & exams';
    return { value: label, displayValue: label, uncertainty: 0.3, source: 'profile', locked: false, deleted: false };
  }
  if (isMd4Program(context.institution)) {
    return { value: 'Year 4 clinical exams', displayValue: 'Year 4 clinical exams', uncertainty: 0.45, source: 'profile', locked: false, deleted: false };
  }
  if ((context.rotations?.length ?? 0) > 0) {
    const next = context.rotations![0];
    const label = `${rotationLabel(next.rotation)} block exam`;
    return { value: label, displayValue: label, uncertainty: 0.3, source: 'profile', locked: false, deleted: false };
  }
  return { value: null, displayValue: 'Not set', uncertainty: 0.85, source: 'unknown', locked: false, deleted: false };
}

/**
 * Build the complete 5-part LearnerEstimate ("What md3 thinks about you") with
 * explicit uncertainty per field. Learner edits and explicit deletions always outrank inference.
 */
export function buildLearnerEstimate(context: LearnerEstimateContext): LearnerEstimate {
  const careerHat = parseCareerHatState(context.feedProfile);
  const storedOverrides = parseLearnerEstimateOverrides(context.feedProfile).overrides;
  const checkIns = parseCheckIns(context.feedProfile);

  const dirOverride = storedOverrides.direction;
  const directionDeleted = dirOverride?.value === null;
  const lockedDirectionId = dirOverride && dirOverride.value !== null
    ? resolveDirectionOverride(dirOverride.value)
    : null;
  const hasCustomLockedDirection = Boolean(dirOverride && dirOverride.value !== null && lockedDirectionId === null);

  const posterior = computeDirectionPosterior({
    picks: careerHat.picks,
    activeModules: context.activeModules,
    learningGoal: checkIns.answers['learning-goal']?.choice ?? null,
    studyRecordSnapshot: careerHat.studyRecordSnapshot,
    lockedDirection: lockedDirectionId,
    suppressed: directionDeleted ? 'deleted' : hasCustomLockedDirection ? 'custom' : undefined,
  });

  const applyOverride = (
    key: EstimateFieldKey,
    label: string,
    inferred: Omit<EstimateField, 'key' | 'label'>,
  ): EstimateField => {
    const override = storedOverrides[key];
    if (override) {
      if (override.value === null) {
        return {
          key,
          label,
          value: null,
          displayValue: 'Cleared by you',
          uncertainty: 1,
          source: 'learner',
          locked: true,
          deleted: true,
        };
      }
      const formatted = key === 'direction' && isCareerDirectionId(override.value)
        ? DIRECTION_BY_ID[override.value].label
        : override.value;
      return {
        key,
        label,
        value: formatted,
        displayValue: formatted,
        uncertainty: 0,
        source: 'learner',
        locked: true,
        deleted: false,
      };
    }
    return { key, label, ...inferred };
  };

  const topDir = posterior.ranked[0];
  const hasDirectionEvidence = careerHat.picks.length > 0
    || Boolean(careerHat.studyRecordSnapshot?.topTopics.length)
    || Boolean(checkIns.answers['learning-goal']);
  const directionInferred: Omit<EstimateField, 'key' | 'label'> = hasDirectionEvidence && topDir
    ? {
      value: DIRECTION_BY_ID[topDir.id].label,
      displayValue: `${DIRECTION_BY_ID[topDir.id].shortLabel} (exploring)`,
      uncertainty: Number(posterior.uncertainty.toFixed(2)),
      source: careerHat.picks.length > 0 ? 'career-hat' : 'study-record',
      locked: false,
      deleted: false,
    }
    : {
      value: null,
      displayValue: 'Open / exploring',
      uncertainty: 1,
      source: 'unknown',
      locked: false,
      deleted: false,
    };

  const fields: Record<EstimateFieldKey, EstimateField> = {
    year: applyOverride('year', 'Year', inferYearField(context)),
    course: applyOverride('course', 'Course', inferCourseField(context)),
    direction: applyOverride('direction', 'Direction', directionInferred),
    interests: applyOverride('interests', 'Interests', inferInterestsField(context, careerHat)),
    studyingFor: applyOverride('studyingFor', 'Studying for', inferStudyingForField(context)),
  };

  return {
    fields,
    orderedFields: ESTIMATE_FIELD_KEYS.map((k) => fields[k]),
    posterior,
  };
}

/**
 * Decide whether to offer the Year 4 Career Hat proactively at a fitting moment.
 * Never nags settled learners, respects the 14-day cooldown and the shared check-in budget.
 */
export function shouldOfferCareerHat(
  context: LearnerEstimateContext,
  now: number,
  timeZone: string,
): OfferReason | null {
  if (!Number.isFinite(now)) return null;
  const checkIns = parseCheckIns(context.feedProfile);
  if (!canShowCheckIn(checkIns, now, timeZone)) return null;

  const careerHat = parseCareerHatState(context.feedProfile);
  const estimate = buildLearnerEstimate(context);

  // Already settled or explicitly edited/cleared by learner: stay quiet.
  if (estimate.fields.direction.locked) return null;
  if (estimate.posterior.uncertainty <= CAREER_HAT_SETTLED_UNCERTAINTY) return null;

  const lastTouch = Math.max(careerHat.dismissedAt ?? 0, careerHat.lastRunAt ?? 0);
  if (lastTouch > 0 && now - lastTouch < CAREER_HAT_OFFER_COOLDOWN_MS) return null;

  if (context.placementChangeAt && context.placementChangeAt > lastTouch) {
    return 'placement-change';
  }
  if (context.moduleChangeAt && context.moduleChangeAt > lastTouch) {
    return 'new-topics';
  }
  if (isMd4Program(context.institution) && careerHat.picks.length === 0 && lastTouch === 0) {
    return 'year4-start';
  }
  return null;
}

/**
 * Build strictly exploratory evidence for the learner:
 * - Moments tapped
 * - Cached study record topics (from background snapshot)
 * - Australian college pathways & optional menu links
 * Never asserts an identity ("you are a...", "you should be...").
 */
export function buildCareerEvidence(input: {
  careerHat: CareerHatStoredState;
  estimate: LearnerEstimate;
  reviewMenuModules?: readonly string[];
  /** Slugs this viewer is entitled to add (`authorizedStudyRotations`). Fails closed to empty. */
  authorizedSlugs: readonly string[];
}): CareerEvidence {
  const menuSet = new Set(input.reviewMenuModules ?? []);
  const authorizedSet = new Set(input.authorizedSlugs ?? []);
  const pickedMoments = input.careerHat.picks.map((pick) => {
    if (pick.caseId === 'something-else') {
      return {
        caseId: 'something-else',
        label: pick.note ? `Other: ${pick.note}` : 'Something else',
        setting: 'Your note',
        ...(pick.note ? { note: pick.note } : {}),
      };
    }
    const scenario = YEAR4_CASE_BY_ID[pick.caseId];
    return {
      caseId: pick.caseId,
      label: scenario?.label ?? pick.caseId,
      setting: scenario?.setting ?? 'Clinical moment',
      ...(pick.note ? { note: pick.note } : {}),
    };
  });

  const themes: string[] = [];
  for (const pick of input.careerHat.picks) {
    const scenario = YEAR4_CASE_BY_ID[pick.caseId];
    if (scenario && !themes.includes(scenario.theme)) themes.push(scenario.theme);
  }

  const snap = input.careerHat.studyRecordSnapshot;
  const directionDeleted = input.estimate.fields.direction.deleted;
  const hasCustomLockedDirection = input.estimate.fields.direction.locked
    && !directionDeleted
    && input.estimate.posterior.ranked.length === 0;
  let observation: string;
  if (directionDeleted) {
    observation = 'Direction cleared — md3 will not re-infer it unless you edit or pick again.';
  } else if (hasCustomLockedDirection) {
    observation = `Direction set by you: ${input.estimate.fields.direction.displayValue}.`;
  } else if (themes.length >= 2) {
    observation = `You keep picking moments with ${themes[0]} and ${themes[1]}.`;
  } else if (themes.length === 1) {
    observation = `Your pick leaned toward ${themes[0]}.`;
  } else if (snap && snap.topTopics.length > 0) {
    const topNames = snap.topTopics.slice(0, 2).map((t) => t.label).join(' and ');
    observation = `Your recent study record spent the most time in ${topNames}.`;
  } else {
    observation = 'Tap a few clinical moments to compare how they line up with Australian training pathways.';
  }

  const topThree = directionDeleted ? [] : input.estimate.posterior.ranked.slice(0, 3);
  const candidates: CareerEvidenceCandidate[] = topThree.map(({ id, probability }) => {
    const spec = DIRECTION_BY_ID[id];
    const pickedCaseLabels = input.careerHat.picks
      .map((p) => YEAR4_CASE_BY_ID[p.caseId])
      .filter((c): c is Year4HatCase => Boolean(c && (c.weights[id] ?? 0) >= 0.25))
      .map((c) => c.setting);
    const studyTopicLabels = (snap?.topTopics ?? [])
      .filter((t) => spec.signalSlugs.includes(t.slug))
      .map((t) => t.label);
    return {
      id: spec.id,
      label: spec.label,
      shortLabel: spec.shortLabel,
      symbol: spec.symbol,
      affinity: Math.round(probability * 100),
      college: spec.college,
      collegeUrl: spec.collegeUrl,
      pathway: spec.pathway,
      typicalWork: spec.typicalWork,
      optionalTopics: spec.optionalMenuSlugs
        .filter((slug) => slug !== MD4_DECK && authorizedSet.has(slug))
        .map((slug) => ({
          slug,
          label: rotationLabel(slug),
          alreadyInMenu: menuSet.has(slug),
        })),
      pickedCaseLabels: [...new Set(pickedCaseLabels)],
      studyTopicLabels: [...new Set(studyTopicLabels)],
    };
  });

  return {
    observation,
    candidates,
    pickedMoments,
    studyRecord: {
      updatedAt: snap?.updatedAt ?? null,
      totalEvents: snap?.totalEvents ?? 0,
      topTopics: snap?.topTopics ?? [],
    },
    examNotice: 'Optional topics only — Year 4 exam targets and the pass set stay unchanged.',
  };
}

/**
 * Add optional elective/placement topics for a career direction to today's review menu.
 * Guarantees:
 * - Only authorized optional slugs are added.
 * - Existing menu choices and pinned MD4_DECK ('year4') are preserved.
 * - Never alters MD4_EXAMS, UserRotation exam dates, or year4Mix.
 */
export function addDirectionTopicsToMenu(input: {
  directionId: CareerDirectionId;
  currentMenu: readonly string[];
  authorizedSlugs: readonly string[];
  isYear4: boolean;
}): {
  addedSlugs: string[];
  nextMenuModules: string[];
} {
  const spec = DIRECTION_BY_ID[input.directionId];
  const authorized = new Set(input.authorizedSlugs);
  const existing = new Set(input.currentMenu);
  const addedSlugs: string[] = [];

  for (const slug of spec.optionalMenuSlugs) {
    if (slug === MD4_DECK) continue;
    if (!authorized.has(slug)) continue;
    if (!existing.has(slug)) {
      addedSlugs.push(slug);
      existing.add(slug);
    }
  }

  const base = input.isYear4 && authorized.has(MD4_DECK) && !input.currentMenu.includes(MD4_DECK)
    ? [MD4_DECK, ...input.currentMenu]
    : [...input.currentMenu];

  return {
    addedSlugs,
    nextMenuModules: [...base, ...addedSlugs],
  };
}
