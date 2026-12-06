/**
 * Year 4 relevance from existing embeddings: pure math, no database.
 *
 * Owner, 2 Dec 2026, on Year 4 Mix serving mostly psychiatry: "the point is
 * that you need to give me relevant content, who cares how it's tagged. That's
 * why we have embeddings."
 *
 * Every card and question gets one number on one scale: how close it sits to
 * the Year 4 anchor set (the Year 4 deck's own items plus the in-scope Year 4
 * attachment material). The number is the weighted mean of an item's top-k
 * cosine similarities to individual anchors, so it is comparable across
 * rotations: an AnKing card and a PAAM card are measured against the same
 * anchors with the same rule. A percentile against the anchors' own scores
 * turns it into "at least as Year-4-like as the bottom X% of the anchors".
 *
 * Anchors are clustered twice:
 *   - a fine inverted-file index (about 2·sqrt(n) lists) so scoring 175k items
 *     against ~15k anchors costs ~1k dot products per item, not 15k;
 *   - a coarse set of domains (k ≈ 16) so the queue can balance across what the
 *     anchors are ABOUT instead of how items happen to be tagged.
 *
 * An anchor is scored leave-group-out: it never counts itself, its cloze
 * siblings or a byte-identical copy, so anchors are not flattered against
 * non-anchors when the two are compared.
 */

export const YEAR4_RELEVANCE_VERSION = 'y4rel-v2';

/** Neighbours averaged for the score. */
export const YEAR4_TOP_K = 5;

/**
 * How much an anchor's exam-likeness (weight in (0, 1]) discounts similarity
 * to it: effective = sim × (1 − strength × (1 − weight)). At 0.25 a weaker
 * companion anchor (~0.55) costs about 11% of its similarity relative to a
 * native Year 4 / GP exam anchor, enough to prevent large companion decks from
 * drowning out native exam decks while preserving embedding geometry.
 */
export const ANCHOR_WEIGHT_STRENGTH = 0.25;

/**
 * CSLS-style anchor-density discount: subtracting `alpha × r(anchor)` where
 * `r(anchor)` is the anchor's own leave-group-out raw top-k cosine removes
 * intra-domain template-echo bias (e.g. tight self-similar card clusters)
 * without using any rotation label on the scored item.
 */
export const ANCHOR_DENSITY_ALPHA = 0.75;

/** Year 4 target modules (the composed deck's own slug first). */
export const YEAR4_ANCHOR_MODULES = [
  'year4', 'gp', 'obgyn', 'trauma', 'geriatrics', 'neurology', 'urology', 'neurosurg',
] as const;

/**
 * Rotations that never anchor: raw anatomy plates (Year 4 serving already keeps
 * them out) and US-framed Step 1 notes (excluded from every USyd composed deck).
 */
export const YEAR4_NON_ANCHOR_ROTATIONS: ReadonlySet<string> = new Set([
  'anatomy', 'surgical-sciences', 'usmle-step1', 'usmle-step1-open',
]);

export interface AnchorSourceItem {
  kind: 'card' | 'question';
  rotation: string;
  moduleNodes: readonly string[];
  /** Card.importance (1-3); questions have none. */
  importance?: number | null;
}

/**
 * Exam-likeness weight of an anchor, or null when the item is not an anchor.
 *
 *   tier:  native Year 4 / GP exam decks (rotation `year4`/`gp`, or tagged
 *          `year4`) 1.0 · companion items tagged `gp` 0.75 · other Year 4
 *          attachments 0.7
 *   kind:  a question (exam-format MCQ) 1.0 · a card 0.85
 *   importance (cards): 1 → 0.9, 2 → 0.95, 3 → 1.0
 */
export function year4AnchorWeight(item: AnchorSourceItem): number | null {
  if (YEAR4_NON_ANCHOR_ROTATIONS.has(item.rotation)) return null;
  const has = (slug: string) => item.rotation === slug || item.moduleNodes.includes(slug);
  let tier: number | null = null;
  if (has('year4') || item.rotation === 'gp') tier = 1.0;
  else if (item.moduleNodes.includes('gp')) tier = 0.75;
  else if (YEAR4_ANCHOR_MODULES.some((slug) => has(slug))) tier = 0.7;
  if (tier === null) return null;
  const kind = item.kind === 'question' ? 1.0 : 0.85;
  const importance = item.kind === 'card'
    ? 0.85 + 0.05 * Math.min(3, Math.max(1, Math.round(item.importance ?? 1)))
    : 1.0;
  return tier * kind * importance;
}

// ---------------------------------------------------------------------------
// Vectors
// ---------------------------------------------------------------------------

export function dot(a: Float32Array, b: Float32Array): number {
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  const n = a.length;
  const m = n - (n % 4);
  for (let i = 0; i < m; i += 4) {
    s0 += a[i] * b[i];
    s1 += a[i + 1] * b[i + 1];
    s2 += a[i + 2] * b[i + 2];
    s3 += a[i + 3] * b[i + 3];
  }
  for (let i = m; i < n; i++) s0 += a[i] * b[i];
  return s0 + s1 + s2 + s3;
}

/** Unit-normalise in place; returns the same array. A zero vector stays zero. */
export function normalize(v: Float32Array): Float32Array {
  const norm = Math.sqrt(dot(v, v));
  if (norm > 0) for (let i = 0; i < v.length; i++) v[i] /= norm;
  return v;
}

/** IEEE 754 half precision to number. */
export function halfToFloat(h: number): number {
  const sign = h & 0x8000 ? -1 : 1;
  const exponent = (h >> 10) & 0x1f;
  const fraction = h & 0x03ff;
  if (exponent === 0) return sign * 2 ** -14 * (fraction / 1024);
  if (exponent === 0x1f) return fraction ? Number.NaN : sign * Number.POSITIVE_INFINITY;
  return sign * 2 ** (exponent - 15) * (1 + fraction / 1024);
}

/**
 * Decode pgvector's `halfvec_send` wire format (int16 dim, int16 unused, then
 * dim big-endian float16) into a unit-normalised Float32Array. Truncating a
 * Matryoshka embedding (`subvector(e, 1, 768)`) and renormalising is how the
 * script keeps transfer small; cosine needs the renormalisation.
 */
export function decodeHalfvecSend(bytes: Uint8Array): Float32Array {
  if (bytes.length < 4) throw new Error('halfvec_send payload too short');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dim = view.getInt16(0);
  if (bytes.length !== 4 + dim * 2) {
    throw new Error(`halfvec_send payload length ${bytes.length} does not match dim ${dim}`);
  }
  const out = new Float32Array(dim);
  for (let i = 0; i < dim; i++) out[i] = halfToFloat(view.getUint16(4 + i * 2));
  return normalize(out);
}

// ---------------------------------------------------------------------------
// Seeded spherical k-means (weighted)
// ---------------------------------------------------------------------------

/** Mulberry32: small deterministic PRNG so a rerun on the same anchors gives the same clusters. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface KMeansResult {
  centroids: Float32Array[];
  assignment: Int32Array;
}

function nearestCentroid(v: Float32Array, centroids: readonly Float32Array[]): { index: number; sim: number } {
  let best = -1;
  let bestSim = Number.NEGATIVE_INFINITY;
  for (let c = 0; c < centroids.length; c++) {
    const s = dot(v, centroids[c]);
    if (s > bestSim) {
      bestSim = s;
      best = c;
    }
  }
  return { index: best, sim: bestSim };
}

/**
 * Weighted spherical k-means with k-means++ seeding on cosine distance.
 * `vectors` must be unit-normalised. Trains on at most `sampleSize` points
 * (deterministic sample) and then assigns every point once.
 */
export function sphericalKMeans(
  vectors: readonly Float32Array[],
  weights: readonly number[],
  k: number,
  options: { seed?: number; iterations?: number; sampleSize?: number } = {},
): KMeansResult {
  const n = vectors.length;
  if (n === 0) return { centroids: [], assignment: new Int32Array(0) };
  const kk = Math.max(1, Math.min(k, n));
  const random = seededRandom(options.seed ?? 4);
  const dim = vectors[0].length;

  let sampleIdx = Array.from({ length: n }, (_, i) => i);
  const sampleSize = options.sampleSize ?? 6000;
  if (n > sampleSize) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [sampleIdx[i], sampleIdx[j]] = [sampleIdx[j], sampleIdx[i]];
    }
    sampleIdx = sampleIdx.slice(0, sampleSize).sort((a, b) => a - b);
  }

  // k-means++ on the sample.
  const centroids: Float32Array[] = [];
  centroids.push(Float32Array.from(vectors[sampleIdx[Math.floor(random() * sampleIdx.length)]]));
  const minDist = new Float64Array(sampleIdx.length).fill(Number.POSITIVE_INFINITY);
  while (centroids.length < kk) {
    const last = centroids[centroids.length - 1];
    let total = 0;
    for (let s = 0; s < sampleIdx.length; s++) {
      const d = Math.max(0, 1 - dot(vectors[sampleIdx[s]], last));
      if (d < minDist[s]) minDist[s] = d;
      total += minDist[s] * minDist[s] * (weights[sampleIdx[s]] ?? 1);
    }
    if (total <= 0) break; // every remaining point duplicates a centroid
    let target = random() * total;
    let chosen = sampleIdx.length - 1;
    for (let s = 0; s < sampleIdx.length; s++) {
      target -= minDist[s] * minDist[s] * (weights[sampleIdx[s]] ?? 1);
      if (target <= 0) {
        chosen = s;
        break;
      }
    }
    centroids.push(Float32Array.from(vectors[sampleIdx[chosen]]));
  }

  const iterations = options.iterations ?? 12;
  const sampleAssign = new Int32Array(sampleIdx.length).fill(-1);
  for (let iter = 0; iter < iterations; iter++) {
    let changed = 0;
    for (let s = 0; s < sampleIdx.length; s++) {
      const { index } = nearestCentroid(vectors[sampleIdx[s]], centroids);
      if (index !== sampleAssign[s]) {
        sampleAssign[s] = index;
        changed += 1;
      }
    }
    const sums = centroids.map(() => new Float32Array(dim));
    const counts = new Float64Array(centroids.length);
    for (let s = 0; s < sampleIdx.length; s++) {
      const c = sampleAssign[s];
      const w = weights[sampleIdx[s]] ?? 1;
      const v = vectors[sampleIdx[s]];
      const sum = sums[c];
      for (let d = 0; d < dim; d++) sum[d] += w * v[d];
      counts[c] += w;
    }
    for (let c = 0; c < centroids.length; c++) {
      if (counts[c] > 0) centroids[c] = normalize(sums[c]);
    }
    if (changed === 0) break;
  }

  const assignment = new Int32Array(n);
  for (let i = 0; i < n; i++) assignment[i] = nearestCentroid(vectors[i], centroids).index;
  return { centroids, assignment };
}

// ---------------------------------------------------------------------------
// Anchor index and scoring
// ---------------------------------------------------------------------------

export interface Year4Anchor {
  /** `card:<id>` or `question:<id>`. */
  key: string;
  /** Unit vector. */
  vector: Float32Array;
  /** Exam-likeness in (0, 1]. */
  weight: number;
  /**
   * Items sharing a group never score each other: the item itself, its cloze
   * siblings (variantGroupId) and byte-identical embeddings.
   */
  groupKeys: readonly string[];
}

export interface Year4AnchorIndex {
  anchors: readonly Year4Anchor[];
  lists: Float32Array[];
  members: number[][];
  nprobe: number;
  topK: number;
  weightStrength: number;
  /** Optional leave-group-out raw top-k cosine density per anchor (for CSLS debiasing). */
  anchorDensity?: Float64Array;
  /** Discount applied to `anchorDensity[idx]` when scoring; 0 when no densities attached. */
  densityAlpha: number;
}

export function buildYear4AnchorIndex(
  anchors: readonly Year4Anchor[],
  options: { lists?: number; nprobe?: number; topK?: number; weightStrength?: number; seed?: number } = {},
): Year4AnchorIndex {
  const listCount = Math.max(1, Math.min(anchors.length, options.lists ?? Math.round(2 * Math.sqrt(anchors.length))));
  const { centroids, assignment } = sphericalKMeans(
    anchors.map((a) => a.vector),
    anchors.map((a) => a.weight),
    listCount,
    { seed: options.seed ?? 11, iterations: 8 },
  );
  const members: number[][] = centroids.map(() => []);
  for (let i = 0; i < anchors.length; i++) members[assignment[i]].push(i);
  return {
    anchors,
    lists: centroids,
    members,
    nprobe: Math.max(1, Math.min(centroids.length, options.nprobe ?? 12)),
    topK: options.topK ?? YEAR4_TOP_K,
    weightStrength: options.weightStrength ?? ANCHOR_WEIGHT_STRENGTH,
    densityAlpha: 0,
  };
}

/**
 * Compute each anchor's leave-group-out raw top-k cosine density `r(a)` against
 * the other anchors. Serves both as the global anchor-distance reference (gate)
 * and as the per-anchor local density for CSLS debiasing.
 */
export function computeAnchorDensities(index: Year4AnchorIndex): Float64Array {
  const pureIndex: Year4AnchorIndex = {
    ...index,
    weightStrength: 0,
    anchorDensity: undefined,
    densityAlpha: 0,
  };
  const densities = new Float64Array(index.anchors.length);
  for (let i = 0; i < index.anchors.length; i++) {
    densities[i] = scoreAgainstAnchors(pureIndex, index.anchors[i].vector, index.anchors[i].groupKeys).rawScore;
  }
  return densities;
}

/** Return an index view that subtracts `alpha × anchorDensity[i]` during scoring. */
export function withAnchorDensities(
  index: Year4AnchorIndex,
  anchorDensity: Float64Array,
  densityAlpha: number = ANCHOR_DENSITY_ALPHA,
): Year4AnchorIndex {
  return { ...index, anchorDensity, densityAlpha };
}

export interface Year4ItemScore {
  /** Density-adjusted weighted mean of the top-k anchor similarities; NaN if no anchor is eligible. */
  score: number;
  /** Unweighted mean of the top-k raw cosines to eligible anchors (global distance gate). */
  rawScore: number;
  /** Raw cosine of the nearest eligible anchor. */
  nearest: number;
  neighbours: number;
}

function insertTopK(top: number[], value: number, topK: number): void {
  if (top.length < topK) {
    top.push(value);
    top.sort((a, b) => b - a);
  } else if (value > top[topK - 1]) {
    top[topK - 1] = value;
    top.sort((a, b) => b - a);
  }
}

/**
 * Score one unit vector. `excludeGroups` holds the item's own group keys so an
 * anchor never counts itself, a cloze sibling or an identical copy.
 */
export function scoreAgainstAnchors(
  index: Year4AnchorIndex,
  vector: Float32Array,
  excludeGroups: readonly string[] = [],
): Year4ItemScore {
  const { anchors, lists, members, nprobe, topK, weightStrength, anchorDensity, densityAlpha } = index;
  if (anchors.length === 0) return { score: Number.NaN, rawScore: Number.NaN, nearest: Number.NaN, neighbours: 0 };

  // Probe the nprobe closest lists.
  const listSims: Array<[number, number]> = lists.map((c, i) => [dot(vector, c), i]);
  listSims.sort((a, b) => b[0] - a[0]);
  const exclude = excludeGroups.length > 0 ? new Set(excludeGroups) : null;

  const top: number[] = []; // density-adjusted effective sims, descending, length <= topK
  const topRaw: number[] = []; // pure raw cosines, descending, length <= topK
  let nearest = Number.NEGATIVE_INFINITY;
  for (let p = 0; p < nprobe && p < listSims.length; p++) {
    for (const idx of members[listSims[p][1]]) {
      const anchor = anchors[idx];
      if (exclude && anchor.groupKeys.some((g) => exclude.has(g))) continue;
      const raw = dot(vector, anchor.vector);
      if (raw > nearest) nearest = raw;
      insertTopK(topRaw, raw, topK);
      let effective = raw * (1 - weightStrength * (1 - anchor.weight));
      if (anchorDensity && densityAlpha !== 0) {
        const d = anchorDensity[idx];
        if (Number.isFinite(d)) effective -= densityAlpha * d;
      }
      insertTopK(top, effective, topK);
    }
  }
  if (top.length === 0) return { score: Number.NaN, rawScore: Number.NaN, nearest: Number.NaN, neighbours: 0 };
  const score = top.reduce((sum, value) => sum + value, 0) / top.length;
  const rawScore = topRaw.reduce((sum, value) => sum + value, 0) / topRaw.length;
  return { score, rawScore, nearest, neighbours: top.length };
}

// ---------------------------------------------------------------------------
// Percentiles and domains
// ---------------------------------------------------------------------------

/** Ascending copy without NaN, for `percentileOf`. */
export function sortedFinite(values: Iterable<number>): Float64Array {
  const finite: number[] = [];
  for (const v of values) if (Number.isFinite(v)) finite.push(v);
  return Float64Array.from(finite).sort();
}

/** Fraction of `sortedReference` that is ≤ value, in [0, 1]. */
export function percentileOf(sortedReference: Float64Array, value: number): number {
  if (sortedReference.length === 0 || !Number.isFinite(value)) return 0;
  let lo = 0;
  let hi = sortedReference.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sortedReference[mid] <= value) lo = mid + 1;
    else hi = mid;
  }
  return lo / sortedReference.length;
}

export interface Year4Domains {
  centroids: Float32Array[];
  /** Domain of each anchor, in anchor order. */
  anchorDomain: Int32Array;
}

export function buildYear4Domains(
  anchors: readonly Year4Anchor[],
  k = 16,
  seed = 7,
): Year4Domains {
  const { centroids, assignment } = sphericalKMeans(
    anchors.map((a) => a.vector),
    anchors.map((a) => a.weight),
    k,
    { seed, iterations: 20 },
  );
  return { centroids, anchorDomain: assignment };
}

export function assignYear4Domain(domains: Year4Domains, vector: Float32Array): { domain: number; sim: number } {
  if (domains.centroids.length === 0) return { domain: -1, sim: Number.NaN };
  const { index, sim } = nearestCentroid(vector, domains.centroids);
  return { domain: index, sim };
}

export interface Year4DomainCalibration {
  /** Sorted leave-group-out raw top-k cosines across ALL anchors (global gate). */
  globalRawScores: Float64Array;
  /** Sorted leave-group-out debiased scores per domain (density-free within-domain rank). */
  domainScores: readonly Float64Array[];
  /** Share of anchors in each domain (sums to 1 when anchors exist). */
  domainWeights: readonly number[];
}

/**
 * Build per-domain and global leave-group-out anchor score distributions so
 * each item's relevance can be calibrated against its nearest domain (removing
 * inter-domain density bias) while keeping global distance to ALL Year 4
 * anchors as the eligibility gate.
 */
export function buildYear4DomainCalibration(
  domains: Year4Domains,
  anchorRawScores: readonly number[] | Float64Array,
  anchorScores: readonly number[] | Float64Array,
): Year4DomainCalibration {
  const k = domains.centroids.length;
  const byDomain: number[][] = Array.from({ length: k }, () => []);
  const counts = new Float64Array(k);
  let total = 0;
  for (let i = 0; i < domains.anchorDomain.length; i++) {
    const d = domains.anchorDomain[i];
    if (d < 0 || d >= k) continue;
    counts[d] += 1;
    total += 1;
    const s = anchorScores[i];
    if (Number.isFinite(s)) byDomain[d].push(s);
  }
  return {
    globalRawScores: sortedFinite(anchorRawScores),
    domainScores: byDomain.map((arr) => sortedFinite(arr)),
    domainWeights: Array.from(counts, (c) => (total > 0 ? c / total : 0)),
  };
}

/**
 * Calibrate one item: `percentile` is its position within its nearest anchor
 * domain's leave-group-out distribution (so a typical GP item and a typical
 * neurosurg item both land near 0.5); `globalPercentile` is its raw cosine
 * position against ALL Year 4 anchors (keeping far-away items out).
 */
export function calibrateYear4Item(
  calibration: Year4DomainCalibration,
  domain: number,
  rawScore: number,
  score: number,
): { percentile: number; globalPercentile: number } {
  const globalPercentile = percentileOf(calibration.globalRawScores, rawScore);
  const domainRef = domain >= 0 && domain < calibration.domainScores.length && calibration.domainScores[domain].length > 0
    ? calibration.domainScores[domain]
    : calibration.globalRawScores;
  const percentile = percentileOf(domainRef, score);
  return { percentile, globalPercentile };
}
