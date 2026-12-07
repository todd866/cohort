/**
 * The fourth-year (USyd MD4) learner program. Client-safe and pure.
 *
 * An MD4 learner is `User.institution === 'usyd-md4'`, matching `md1-program.ts`
 * and `md2-program.ts`. Every surface that differs for Year 4 asks
 * `isMd4Program` rather than duplicating institution checks.
 */

export const MD4_INSTITUTION = 'usyd-md4';

/** The shared fourth-year mixed clinical deck. Access is decided by the personal-deck registry. */
export const MD4_DECK = 'year4';

export const MD4_ATTACHMENT_DECKS = [
  'gp',
  'obgyn',
  'trauma',
  'geriatrics',
  'neurology',
  'urology',
  'neurosurg',
  'radiology',
  'neuroradiology',
] as const;

export const MD4_CORE_STRANDS = [
  'gp',
  'obgyn',
  'trauma',
  'geriatrics',
  'neurology',
  'neurosurg',
  'urology',
] as const;

export type Year4Strand = (typeof MD4_CORE_STRANDS)[number];
export type Year4MixWeights = Partial<Record<Year4Strand, number>>;

export const DEFAULT_YEAR4_MIX: Readonly<Record<Year4Strand, number>> = Object.freeze({
  gp: 0.30,
  obgyn: 0.15,
  trauma: 0.15,
  neurology: 0.15,
  geriatrics: 0.10,
  urology: 0.08,
  neurosurg: 0.07,
});

export const IAN_DEFAULT_YEAR4_MIX: Readonly<Record<Year4Strand, number>> = Object.freeze({
  gp: 0.36,
  obgyn: 0.34,
  trauma: 0.10,
  geriatrics: 0.05,
  neurology: 0.05,
  neurosurg: 0.05,
  urology: 0.05,
});

export const MD4_FIRST_BLOCKS = ['gp', 'medicine', 'surgery'] as const;
export type Year4FirstBlock = (typeof MD4_FIRST_BLOCKS)[number];

export const MD4_FIRST_BLOCK_LABELS: Readonly<Record<Year4FirstBlock, string>> = Object.freeze({
  gp: 'GP',
  medicine: 'Medicine',
  surgery: 'Surgery',
});

const FIRST_BLOCK_BASE_MIX: Readonly<Record<Year4FirstBlock, Readonly<Record<Year4Strand, number>>>> = Object.freeze({
  gp: Object.freeze({ gp: 0.50, obgyn: 0.12, neurology: 0.10, geriatrics: 0.10, trauma: 0.08, urology: 0.05, neurosurg: 0.05 }),
  medicine: Object.freeze({ neurology: 0.25, geriatrics: 0.25, gp: 0.20, trauma: 0.10, obgyn: 0.08, urology: 0.07, neurosurg: 0.05 }),
  surgery: Object.freeze({ trauma: 0.30, urology: 0.20, neurosurg: 0.15, obgyn: 0.15, gp: 0.10, neurology: 0.05, geriatrics: 0.05 }),
});

export interface Year4SetupState {
  firstBlock?: Year4FirstBlock;
  specialties?: string[];
  requestedSpecialties?: string[];
  summary?: string;
  completedAt?: string;
  dismissedAt?: string;
}

const FIRST_BLOCK_SET: ReadonlySet<string> = new Set(MD4_FIRST_BLOCKS);

export function parseYear4Setup(feedProfile: unknown): Year4SetupState | null {
  if (!feedProfile || typeof feedProfile !== 'object' || Array.isArray(feedProfile)) return null;
  const raw = (feedProfile as Record<string, unknown>).year4Setup;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const out: Year4SetupState = {};
  if (typeof obj.firstBlock === 'string' && FIRST_BLOCK_SET.has(obj.firstBlock)) {
    out.firstBlock = obj.firstBlock as Year4FirstBlock;
  }
  if (Array.isArray(obj.specialties)) {
    out.specialties = obj.specialties.filter((s): s is string => typeof s === 'string' && s.trim().length > 0);
  }
  if (Array.isArray(obj.requestedSpecialties)) {
    out.requestedSpecialties = obj.requestedSpecialties.filter((s): s is string => typeof s === 'string' && s.trim().length > 0);
  }
  if (typeof obj.summary === 'string' && obj.summary.trim().length > 0) out.summary = obj.summary.trim();
  if (typeof obj.completedAt === 'string' && obj.completedAt.trim().length > 0) out.completedAt = obj.completedAt;
  if (typeof obj.dismissedAt === 'string' && obj.dismissedAt.trim().length > 0) out.dismissedAt = obj.dismissedAt;
  return out;
}

export function hasCompletedYear4Setup(feedProfile: unknown): boolean {
  const setup = parseYear4Setup(feedProfile);
  return Boolean(setup && (setup.completedAt || setup.dismissedAt));
}

export function year4MixForSetup(
  firstBlock: Year4FirstBlock,
  specialties: readonly string[] = [],
): Year4MixWeights {
  const weights: Record<Year4Strand, number> = { ...FIRST_BLOCK_BASE_MIX[firstBlock] };
  for (const raw of specialties) {
    const slug = raw.trim();
    if (CORE_STRAND_SET.has(slug)) {
      const strand = slug as Year4Strand;
      weights[strand] += 0.12;
    }
  }
  const total = MD4_CORE_STRANDS.reduce((sum, strand) => sum + weights[strand], 0);
  const normalized: Year4MixWeights = {};
  for (const strand of MD4_CORE_STRANDS) {
    normalized[strand] = total > 0 ? weights[strand] / total : DEFAULT_YEAR4_MIX[strand];
  }
  return normalized;
}

const CORE_STRAND_SET: ReadonlySet<string> = new Set(MD4_CORE_STRANDS);

/**
 * Parse a learner's stored `User.feedProfile.year4Mix` weights, normalizing
 * positive finite entries across valid Year 4 core strands to sum to 1.0.
 * Returns null when absent or invalid so callers fall back cleanly.
 */
export function parseYear4Mix(feedProfile: unknown): Year4MixWeights | null {
  if (!feedProfile || typeof feedProfile !== 'object' || Array.isArray(feedProfile)) {
    return null;
  }
  const rawMix = (feedProfile as Record<string, unknown>).year4Mix;
  if (!rawMix || typeof rawMix !== 'object' || Array.isArray(rawMix)) {
    return null;
  }
  const positive: Array<[Year4Strand, number]> = [];
  let total = 0;
  for (const [key, value] of Object.entries(rawMix as Record<string, unknown>)) {
    if (!CORE_STRAND_SET.has(key)) continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue;
    positive.push([key as Year4Strand, value]);
    total += value;
  }
  if (positive.length === 0 || total <= 0) return null;
  const normalized: Year4MixWeights = {};
  for (const [strand, value] of positive) {
    normalized[strand] = value / total;
  }
  return normalized;
}

export const MD4_ACTIVE_MODULES: readonly string[] = Object.freeze([
  MD4_DECK,
  'gp',
  'obgyn',
  'trauma',
  'geriatrics',
  'neurology',
  'urology',
  'physical-exam',
  'anatomy',
]);

// A graduating learner may keep working through earlier rotations and elective
// decks. Only the old programme marker ceases to apply on rollover.
export function year4ActiveModules(current: readonly string[], selected: readonly string[] = []): string[] {
  return [...new Set([...MD4_ACTIVE_MODULES, ...selected, ...current.filter(slug => slug !== 'usyd-md3')])];
}

export const MD4_REVIEW_MENU_SUBJECTS: readonly string[] = Object.freeze([
  MD4_DECK,
  'gp',
  'obgyn',
  'trauma',
  'geriatrics',
  'neurology',
  'urology',
  'neurosurg',
  'radiology',
  'neuroradiology',
  'malleus',
  'physical-exam',
  'toc',
  'bpt',
  'surgical-sciences',
  'anatomy',
  'derm',
  'ortho',
  'anking',
  'usmle-step1-open',
]);

export interface Md4Exam {
  id: string;
  short: string;
}

export const MD4_EXAMS: readonly Md4Exam[] = [
  { id: 'gp', short: 'GP' },
  { id: 'md4-medicine', short: 'Medicine' },
  { id: 'md4-surgery', short: 'Surgery' },
  { id: 'md4-viva', short: 'Viva' },
];

/** Official 2027 Year 4 assessment Monday anchors (`FINAL 7/12/2026`). */
export const MD4_2027_TERM_ASSESSMENTS = ['2027-05-03', '2027-07-05', '2027-09-06'] as const;
export const MD4_2027_VIVA_DATE = '2027-11-08';

export const MD4_2027_STREAM_ORDER: Readonly<
  Record<Year4FirstBlock, readonly [Year4FirstBlock, Year4FirstBlock, Year4FirstBlock]>
> = Object.freeze({
  medicine: ['medicine', 'surgery', 'gp'], // Stream 1
  surgery: ['surgery', 'gp', 'medicine'],   // Stream 2
  gp: ['gp', 'medicine', 'surgery'],        // Stream 3
});

const STRAND_TO_EXAM_ID: Readonly<Record<Year4FirstBlock, string>> = {
  gp: 'gp',
  medicine: 'md4-medicine',
  surgery: 'md4-surgery',
};

export function md4StreamNumber(firstBlock: Year4FirstBlock): 1 | 2 | 3 {
  if (firstBlock === 'medicine') return 1;
  if (firstBlock === 'surgery') return 2;
  return 3;
}

/**
 * Default 2027 exam anchor dates for a Year 4 learner's chosen starting stream,
 * or an empty map when no stream is set yet so un-streamed learners stay blank.
 */
export function md4DefaultExamDates(
  firstBlock: Year4FirstBlock | null | undefined,
): ReadonlyMap<string, string> {
  if (!firstBlock || !(firstBlock in MD4_2027_STREAM_ORDER)) {
    return new Map();
  }
  const order = MD4_2027_STREAM_ORDER[firstBlock];
  const entries: Array<[string, string]> = order.map((block, index) => [
    STRAND_TO_EXAM_ID[block],
    MD4_2027_TERM_ASSESSMENTS[index],
  ]);
  entries.push(['md4-viva', MD4_2027_VIVA_DATE]);
  return new Map(entries);
}

export function isMd4Program(institution: string | null | undefined): boolean {
  return institution === MD4_INSTITUTION;
}
