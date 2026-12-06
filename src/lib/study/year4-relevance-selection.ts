/**
 * Year 4 Mix selection by embedding relevance. Pure: no database, no clock.
 *
 * Owner, 2 Dec 2026: "the point is that you need to give me relevant content,
 * who cares how it's tagged. That's why we have embeddings." And 28 Nov 2026:
 * one queue across GP/medicine/surgery, score = P(examined) × P(forgotten by
 * exam day) / time cost, shared facts count once, a floor share per area as a
 * hedge, broad where evidence is thin.
 *
 * The rule this file implements, for the `year4` deck only:
 *
 *   1. Eligibility is relevance, not tags. An item from any allowed rotation is
 *      in if its Year 4 relevance percentile (anchor-referenced, see
 *      `src/lib/manifold/year4-relevance.ts`) plus a small tag prior clears
 *      the threshold. A tag adds `YEAR4_TAG_PRIOR`; it never excludes and it
 *      cannot carry a clearly irrelevant item in. The deck's own items are
 *      always in. An unscored tagged item is held at the threshold, so a
 *      corpus that has not been scored yet still serves what it served before.
 *   2. Due reviews come first, in the order given (most overdue first). They
 *      are never held back for balance.
 *   3. Unseen items are ranked by relevance × need. Need is 1 for an unseen
 *      item (P(forgotten) of something never learned), so the rank is the
 *      effective relevance; the cloze:MCQ time-cost split is the caller's.
 *   4. Balance: no relevance domain may hold more than `domainCapShare` of any
 *      prefix of the list (so whatever prefix the client consumes is mixed),
 *      and each Year 4 area keeps `floorScale` × its mix share as a floor while
 *      it has eligible supply. If the caps leave seats unfilled, they relax
 *      rather than serve a short pack.
 *   5. Shared facts count once: one item per variant group / fact.
 */

import { targetModuleNodesForRotation } from '@/lib/cross-source-rotations';
import { MD4_DECK, type Year4MixWeights } from '@/lib/md4-program';
import { deckStrandMixFor, deckStrandOf, type StrandIdentity } from './deck-strand-mix';

export const YEAR4_RELEVANCE_MIN_PERCENTILE = 0.1;
export const YEAR4_TAG_PRIOR = 0.05;
export const YEAR4_DOMAIN_CAP_SHARE = 0.25;
export const YEAR4_GP_AREA_FLOOR = 0.25;
export const YEAR4_OTHER_AREA_FLOOR = 0.05;
export const YEAR4_AREA_FLOOR_SCALE = 0.5;
export const YEAR4_MAX_DUE_SHARE = 0.4;
export const YEAR4_NATIVE_ROTATIONS: readonly string[] = ['year4', 'gp', 'trauma', 'neurosurg'];
export const YEAR4_EXCLUDED_SOURCE_ROTATIONS: ReadonlySet<string> = new Set([
  'anatomy',
  'surgical-sciences',
  'usmle-step1',
  'usmle-step1-open',
  'mnd',
  'year1-kat1',
  'year1-kat2',
  'year1-kat3',
  'year2-kat5',
  'year2-kat7',
  'kat1',
  'lp1',
  'gamsat',
  'md1-foundations',
]);

/**
 * Per-domain candidate cap applied inside stratified Year 4 relevance SQL
 * queries. Shared with callers that page across post-SQL rights filters so
 * a short page where a single domain hit its cap is not mistaken for exhaustion.
 */
export function year4PerDomainLimit(limit: number): number {
  const cap = Math.floor(limit);
  if (cap <= 0) return 0;
  return Math.min(cap, Math.max(Math.ceil(cap * 0.3), 30));
}

export interface Year4Relevance {
  /** Domain-normalised anchor percentile in [0, 1] (density-free within-domain rank). */
  percentile: number;
  /**
   * Global anchor percentile in [0, 1] (distance from ALL Year 4 anchors).
   * Acts as the eligibility gate so items far from every domain stay out.
   * Defaults to `percentile` when omitted.
   */
  globalPercentile?: number;
  score: number;
  /** Nearest anchor domain, or -1. */
  domain: number;
}

export interface Year4SelectionCandidate<T> {
  item: T;
  key: string;
  due: boolean;
  relevance: Year4Relevance | null;
  /** The item names a Year 4 target module (rotation or moduleNodes). */
  tagged: boolean;
  /** The item belongs to the Year 4 deck itself (rotation `year4`). */
  native: boolean;
  /** Year 4 area (deck strand) used for the floor hedge. */
  area: string;
  /** Variant group or fact: shared facts count once. */
  groupKey?: string | null;
}

export interface Year4SelectionOptions {
  limit: number;
  /** Year 4 mix share per area (deck strand). Areas absent here have no floor. */
  areaShares?: ReadonlyMap<string, number>;
  /**
   * Share of Year 4 anchors falling in each relevance domain. When supplied,
   * unseen seats are allocated by domain weight rather than equally or by raw
   * greedy score, with every domain still capped at `domainCapShare`.
   */
  domainWeights?: ReadonlyMap<number, number>;
  domainCapShare?: number;
  floorScale?: number;
  gpAreaFloor?: number;
  otherAreaFloor?: number;
  minPercentile?: number;
  tagPrior?: number;
  /**
   * Optional cap on the fraction of `limit` that due items may occupy before
   * unseen items are admitted. Any remaining eligible due items are saved and
   * used to top up `selected` after unseen items if `selected.length < limit`.
   */
  maxDueShare?: number;
}

/**
 * Normalise positive finite domain anchor weights to sum to 1, water-filling
 * any weight above `capShare` across uncapped domains when enough domains exist.
 */
export function normalizeYear4DomainWeights(
  weights: ReadonlyMap<number, number> | undefined,
  capShare: number = YEAR4_DOMAIN_CAP_SHARE,
): Map<number, number> {
  const out = new Map<number, number>();
  if (!weights || weights.size === 0) return out;
  const entries: Array<[number, number]> = [];
  for (const [domain, weight] of weights.entries()) {
    if (Number.isFinite(weight) && weight > 0) entries.push([domain, weight]);
  }
  if (entries.length === 0) return out;
  const cap = Number.isFinite(capShare) && capShare > 0 ? capShare : 1;
  if (entries.length * cap < 1 - 1e-9) {
    const sum = entries.reduce((acc, [, w]) => acc + w, 0);
    for (const [domain, weight] of entries) out.set(domain, weight / sum);
    return out;
  }

  let remainingMass = 1;
  let free = entries;
  while (free.length > 0) {
    const freeSum = free.reduce((acc, [, w]) => acc + w, 0);
    const over: Array<[number, number]> = [];
    const under: Array<[number, number]> = [];
    for (const entry of free) {
      const share = (entry[1] / freeSum) * remainingMass;
      if (share > cap + 1e-12) over.push(entry);
      else under.push(entry);
    }
    if (over.length === 0) {
      for (const [domain, weight] of under) out.set(domain, (weight / freeSum) * remainingMass);
      break;
    }
    for (const [domain] of over) {
      out.set(domain, cap);
      remainingMass -= cap;
    }
    free = under;
  }
  return out;
}

/**
 * Global gate relevance used for eligibility: checks the item's distance from
 * ALL Year 4 anchors (`globalPercentile`, falling back to `percentile`), plus
 * the small tag prior. Keeps items far from every domain out even if their
 * nearest domain is sparse.
 */
function year4GateRelevance(
  candidate: Pick<Year4SelectionCandidate<unknown>, 'relevance' | 'tagged' | 'native'>,
  options: Pick<Year4SelectionOptions, 'minPercentile' | 'tagPrior'> = {},
): number | null {
  const minPercentile = options.minPercentile ?? YEAR4_RELEVANCE_MIN_PERCENTILE;
  const prior = options.tagPrior ?? YEAR4_TAG_PRIOR;
  const rawGate = candidate.relevance
    ? (candidate.relevance.globalPercentile ?? candidate.relevance.percentile)
    : Number.NaN;
  const base = Number.isFinite(rawGate)
    ? rawGate
    : candidate.native
      ? 1
      : candidate.tagged
        ? minPercentile
        : null;
  if (base === null) return null;
  return base + (candidate.tagged || candidate.native ? prior : 0);
}

/** Effective relevance used for ranking (domain-normalised percentile + tag prior), or null when unscored & untagged. */
export function year4EffectiveRelevance(
  candidate: Pick<Year4SelectionCandidate<unknown>, 'relevance' | 'tagged' | 'native'>,
  options: Pick<Year4SelectionOptions, 'minPercentile' | 'tagPrior'> = {},
): number | null {
  const minPercentile = options.minPercentile ?? YEAR4_RELEVANCE_MIN_PERCENTILE;
  const prior = options.tagPrior ?? YEAR4_TAG_PRIOR;
  const base = candidate.relevance && Number.isFinite(candidate.relevance.percentile)
    ? candidate.relevance.percentile
    : candidate.native
      ? 1
      : candidate.tagged
        ? minPercentile
        : null;
  if (base === null) return null;
  return base + (candidate.tagged || candidate.native ? prior : 0);
}

export function isYear4Eligible(
  candidate: Pick<Year4SelectionCandidate<unknown>, 'relevance' | 'tagged' | 'native'>,
  options: Pick<Year4SelectionOptions, 'minPercentile' | 'tagPrior'> = {},
): boolean {
  if (candidate.native) return true;
  const gate = year4GateRelevance(candidate, options);
  return gate !== null && gate >= (options.minPercentile ?? YEAR4_RELEVANCE_MIN_PERCENTILE);
}

const YEAR4_TARGETS: readonly string[] = targetModuleNodesForRotation(MD4_DECK);

/** The item names a Year 4 target module by rotation or moduleNodes. */
export function year4Tagged(rotation: string, moduleNodes: readonly string[] | null | undefined): boolean {
  return YEAR4_TARGETS.includes(rotation) || Boolean(moduleNodes?.some((node) => YEAR4_TARGETS.includes(node)));
}

function isExplicitGpArea(item: StrandIdentity): boolean {
  const rotation = item.rotation ?? '';
  if (rotation === 'gp' || rotation === MD4_DECK) return true;
  return Boolean(item.moduleNodes?.some((node) => node === 'gp' || node === MD4_DECK));
}

/**
 * Area (deck strand) classifier and floor shares for the learner's Year 4 mix.
 * The tag-derived strand is used only as the floor hedge, never as a gate.
 */
export function year4AreaModel(year4Mix?: Year4MixWeights | null): {
  areaOf: (item: StrandIdentity) => string;
  areaShares: Map<string, number>;
} {
  const mix = deckStrandMixFor(MD4_DECK, { year4Mix })!;
  return {
    areaOf: (item) => {
      const strand = deckStrandOf(mix, item);
      if (strand === 'gp' && !isExplicitGpArea(item)) return 'general';
      return strand;
    },
    areaShares: new Map(mix.strands.filter((strand) => strand.share > 0).map((strand) => [strand.id, strand.share])),
  };
}

function domainOf(candidate: Year4SelectionCandidate<unknown>): number {
  return candidate.relevance?.domain ?? -1;
}

/**
 * Order Year 4 candidates: eligible due items first, then unseen items by
 * domain-normalised effective relevance under weighted domain seats, the
 * per-domain cap (<= 25%), and area floors (GP >= 25%, every other Year 4 area
 * >= 5% where supply exists). Returns at most `limit` candidates.
 */
export function orderYear4Candidates<T>(
  candidates: readonly Year4SelectionCandidate<T>[],
  options: Year4SelectionOptions,
): Year4SelectionCandidate<T>[] {
  const limit = Math.max(0, Math.floor(options.limit));
  if (limit === 0) return [];
  const capShare = options.domainCapShare ?? YEAR4_DOMAIN_CAP_SHARE;
  const floorScale = options.floorScale ?? YEAR4_AREA_FLOOR_SCALE;
  const gpAreaFloor = options.gpAreaFloor ?? YEAR4_GP_AREA_FLOOR;
  const otherAreaFloor = options.otherAreaFloor ?? YEAR4_OTHER_AREA_FLOOR;
  const areaShares = options.areaShares ?? new Map<string, number>();
  const domainWeights = normalizeYear4DomainWeights(options.domainWeights, capShare);

  const selected: Year4SelectionCandidate<T>[] = [];
  const takenKeys = new Set<string>();
  const takenGroups = new Set<string>();
  const domainCounts = new Map<number, number>();
  const areaCounts = new Map<string, number>();

  const take = (candidate: Year4SelectionCandidate<T>) => {
    selected.push(candidate);
    takenKeys.add(candidate.key);
    if (candidate.groupKey) takenGroups.add(candidate.groupKey);
    const domain = domainOf(candidate);
    domainCounts.set(domain, (domainCounts.get(domain) ?? 0) + 1);
    areaCounts.set(candidate.area, (areaCounts.get(candidate.area) ?? 0) + 1);
  };
  const available = (candidate: Year4SelectionCandidate<T>) =>
    !takenKeys.has(candidate.key) && !(candidate.groupKey && takenGroups.has(candidate.groupKey));

  // 1-2. Eligible due items first, in the order given. When `maxDueShare` is
  // set and unseen supply exists, cap the initial due block so a backlog of
  // overdue reviews cannot crowd out fresh items; remaining due items fill any
  // leftover seats at the end so packs never fall short.
  const hasEligibleUnseen = candidates.some((candidate) => !candidate.due && isYear4Eligible(candidate, options));
  const rawMaxDueShare = options.maxDueShare;
  const dueCap = typeof rawMaxDueShare === 'number'
    && Number.isFinite(rawMaxDueShare)
    && rawMaxDueShare > 0
    && rawMaxDueShare < 1
    && hasEligibleUnseen
    ? Math.max(1, Math.floor(limit * rawMaxDueShare))
    : limit;
  const overflowDue: Year4SelectionCandidate<T>[] = [];
  for (const candidate of candidates) {
    if (!candidate.due || !available(candidate) || !isYear4Eligible(candidate, options)) continue;
    if (selected.length < dueCap) {
      take(candidate);
    } else {
      overflowDue.push(candidate);
    }
  }
  if (selected.length >= limit) return selected;

  // 3. Unseen, ranked by domain-normalised effective relevance (stable for ties).
  const rankedUnseen = candidates
    .map((candidate, index) => ({ candidate, index, effective: year4EffectiveRelevance(candidate, options) ?? 0 }))
    .filter(({ candidate }) => !candidate.due && isYear4Eligible(candidate, options))
    .sort((a, b) => b.effective - a.effective || a.index - b.index);
  const unseen = rankedUnseen.map(({ candidate }) => candidate);
  const effectiveByKey = new Map(rankedUnseen.map(({ candidate, effective }) => [candidate.key, effective]));

  const rawFloors = [...areaShares.entries()]
    .filter(([, share]) => share > 0)
    .map(([area, share]) => ({
      area,
      floorShare: Math.max(share * floorScale, area === 'gp' ? gpAreaFloor : otherAreaFloor),
    }));
  const floorSum = rawFloors.reduce((acc, entry) => acc + entry.floorShare, 0);
  const floors = rawFloors
    .map(({ area, floorShare }) => ({ area, floorShare: floorSum > 1 ? floorShare / floorSum : floorShare }))
    .sort((a, b) => b.floorShare - a.floorShare || a.area.localeCompare(b.area));

  // 4. Greedy, prefix-balanced fill under weighted domain seats, area floors and the domain cap.
  while (selected.length < limit) {
    const n = selected.length + 1;
    const cap = Math.max(1, Math.floor(n * capShare + 1e-9));
    const underCap = (candidate: Year4SelectionCandidate<T>) => (domainCounts.get(domainOf(candidate)) ?? 0) < cap;

    let picked: Year4SelectionCandidate<T> | undefined;

    // Area floors: serve the area furthest below its floor that still has under-cap supply.
    // Midpoint rounding (`floorShare * n + 0.5`) avoids last-seat boundary pile-ups across areas.
    let bestDeficit = 0;
    for (const { area, floorShare } of floors) {
      const target = Math.floor(floorShare * n + 0.5 + 1e-9);
      const deficit = target - (areaCounts.get(area) ?? 0);
      if (deficit <= bestDeficit) continue;
      let fallbackInArea: Year4SelectionCandidate<T> | undefined;
      let weightedInArea: Year4SelectionCandidate<T> | undefined;
      for (const candidate of unseen) {
        if (candidate.area !== area || !available(candidate) || !underCap(candidate)) continue;
        fallbackInArea ??= candidate;
        if (domainWeights.size > 0) {
          const w = domainWeights.get(domainOf(candidate)) ?? 0;
          if (w * n - (domainCounts.get(domainOf(candidate)) ?? 0) > 0) {
            weightedInArea = candidate;
            break;
          }
        } else {
          break;
        }
      }
      const option = weightedInArea ?? fallbackInArea;
      if (option) {
        picked = option;
        bestDeficit = deficit;
      }
    }

    // Weighted domain seats: allocate seats in proportion to each domain's anchor share.
    if (!picked && domainWeights.size > 0) {
      const bestByDomain = new Map<number, Year4SelectionCandidate<T>>();
      for (const candidate of unseen) {
        if (!available(candidate) || !underCap(candidate)) continue;
        const d = domainOf(candidate);
        if (!bestByDomain.has(d) && (domainWeights.get(d) ?? 0) > 0) {
          bestByDomain.set(d, candidate);
        }
      }
      let bestDomainDeficit = Number.NEGATIVE_INFINITY;
      let bestEff = Number.NEGATIVE_INFINITY;
      for (const [domain, topCandidate] of bestByDomain.entries()) {
        const deficit = (domainWeights.get(domain) ?? 0) * n - (domainCounts.get(domain) ?? 0);
        const eff = effectiveByKey.get(topCandidate.key) ?? 0;
        if (deficit > bestDomainDeficit + 1e-9 || (Math.abs(deficit - bestDomainDeficit) <= 1e-9 && eff > bestEff)) {
          bestDomainDeficit = deficit;
          bestEff = eff;
          picked = topCandidate;
        }
      }
    }

    picked ??= unseen.find((candidate) => available(candidate) && underCap(candidate));
    // Caps relax rather than serve a short list.
    picked ??= unseen.find((candidate) => available(candidate));
    if (!picked) break;
    take(picked);
  }

  for (const candidate of overflowDue) {
    if (selected.length >= limit) break;
    if (!available(candidate)) continue;
    take(candidate);
  }

  return selected;
}
