/**
 * classify-lane — route an open card/question flag into an ACTIONABLE lane so a
 * morning-check agent works every fixable flag, not just the loud ones.
 *
 * Product feedback required every actionable flag to be handled without a
 * manual reminder, and easy cards to be scaffolded with harder variants. The
 * lanes encode the right treatment per flag kind — crucially,
 * too-easy/giveaway clozes go to `augment` (keep + add a harder variant), NOT
 * a rewrite/hand-fix.
 *
 * Pure + deterministic so the morning-check worklist is reproducible and the
 * classifier is unit-tested (no LLM variance in the routing itself).
 */

export type FlagLane =
  | 'factual' // grounded factual audit found a clinical-truth defect → verify vs the guideline, fix at source
  | 'jurisdiction' // compare requested local guidance; twin only real AU-vs-US differences
  | 'augment' // too-easy / giveaway → KEEP the easy rung, add a harder companion (loop 8c)
  | 'image' // needs image/picture/diagram/figure → image-gaps loop (8f)
  | 'decode' // TLA/acronym hover-decode missing → glossary decode:true (8d)
  | 'hand-fix' // construction defect (formatting, grammar, truncation, unclear) → fix at source
  | 'teach' // "what *is* X" / needs scaffolding/teaching content → author C1 teaching
  | 'judgment' // ambiguous subjective report → human call, maybe wont-fix
  | 'systemic' // a detector-generated ContentIssue (audit-systemic-flags), NOT a user flag
  | 'needs-read' // has real prose but matched no rule → UNREVIEWED; read it and route it
  | 'unclassified'; // blank / no-reason → read the card to diagnose

export const LANE_ACTION: Record<FlagLane, string> = {
  factual: 'Clinical-truth defect from the grounded audit. VERIFY each against the named Australian guideline (RCH CPG / RANZCOG / eTG) before editing — a grounded verdict is a candidate, not a finding, and adjudication historically rejects over half of them. Then fix at source and re-seed. NOTE: an open issue withholds the item from serving, so leaving it open silently removes content from the queue.',
  jurisdiction: 'For AU state-pathway requests, compare the held local guideline before changing teaching or citations; never relabel a Queensland chart as NSW. For genuine AU-vs-US differences, retain the AU card and author a US sibling with the same conceptId. Other source or population mismatches are not US twins. This issue type does not withhold the AU card.',
  augment: 'KEEP the easy card; append a harder multi-format companion (harder cloze + MCQ). Never rewrite/delete the easy rung. → augment loop (step 8c).',
  image: 'Fill it: acquire and inspect a real figure, scan, photo or clip, draw a reviewed original, or fix the image the note names (crop, caption, side). Only if none is possible, wont-fix with the reason. The flag ledger requires 10 closed per morning check.',
  decode: 'Review the item and its siblings; save context-specific abbreviations on each item (step 8d), then verify served tooltips. Never resolve collisions through the global glossary.',
  'hand-fix': 'Fix the construction defect at source (formatting / grammar / truncated context / unclear), then re-seed.',
  teach: 'Author a complexity-1 teaching companion (KeyPoint) for the concept the flag says is under-explained.',
  judgment: 'The report is subjective or ambiguous — make a keep/wont-fix call; do not silently leave it open.',
  systemic: 'Detector-generated (audit-systemic-flags), NOT a user flag — managed by `audit:systemic:apply` (auto-resolves when the pattern is fixed). Work it via the systemic queue (step 6), not user-flag triage.',
  'needs-read':
    'The reporter wrote something the classifier could not route. It is UNREVIEWED, not unactionable — read the note, do the work it names, and if the phrasing is one that will recur, add it to classifyFlagLane so the next run routes it automatically.',
  unclassified: 'No reason text and not a known detector — open the card and diagnose by reading it (a blank flag still has a reason).',
};

/** Strip the leading "Other:" prefix and normalise. */
function normalise(text: string | null | undefined): string {
  return (text ?? '')
    .replace(/^\s*other\s*:/i, '')
    .toLowerCase()
    .trim();
}

/**
 * The premortem harness records ContentIssues as `premortem-<lane>`; it has
 * already judged AND adversarially verified each defect, so its output is the
 * most-vetted queue in the system and must land in a lane that gets worked.
 */
const PREMORTEM_LANES: Record<string, FlagLane> = {
  factual: 'factual',
  'too-easy': 'augment',
  'acronym-decode': 'decode',
  'context-teaches': 'teach',
};

/**
 * Classify a flag's free-text reason into a lane. Order encodes precedence:
 * premortem (already judged) → decode (a TLA signal is specific) → augment (the
 * keep-but-scaffold directive) → image → jurisdiction → teach → hand-fix → judgment.
 *
 * Anything non-blank that matches none of them is `needs-read`, NOT
 * `unclassified` — see the fallthrough comment below.
 */
export function classifyFlagLane(text: string | null | undefined): FlagLane {
  const t = normalise(text);
  if (!t) return 'unclassified';

  // Detector output recorded as `premortem-<lane>` routes to that lane's treatment.
  const premortem = /^premortem-(.+)$/.exec(t);
  if (premortem) return PREMORTEM_LANES[premortem[1]] ?? 'needs-read';

  // decode first: "needs tla decode" must not be swallowed by the generic "needs … image" check
  if (/\btlas?\b|\bdecodes?\b|\bacronyms?\b/.test(t)) return 'decode';

  // augment: the keep-but-scaffold directive owns too-easy / giveaway / answer-visible.
  // Widened 2026-09-16 to cover the terse shorthand reporters actually use
  // for this lane, not just the full phrasings the rubric names.
  if (
    /too.?easy|give.?away|answer is visible|answer.{0,12}(visible|obvious|given)|\banswer\b.{0,40}\bis (?:already )?in the (?:question(?!\s+bank\b)|stem)\b|keep but augment|keep.{0,20}augment|supplement.{0,12}harder|harder (variant|card|version)|scaffold.{0,15}harder|what'?s the point|\beasy (cloze|question|guess)|trivially easy|very easy|seen (it|this).{0,20}a lot|makes this c1|quiz differently/.test(
      t,
    )
  ) {
    return 'augment';
  }

  // image / picture / diagram / figure / x-ray / a described tracing with no media
  if (
    /\bimages?\b|\biamge\b|\bpictures?\b|\bpics?\b|\bdiagrams?\b|x-?ray|\bfigures?\b|\bphotos?\b|\bcrop(ped|ping)?\b|\bcaption\b|\bvideos?\b|\bclips?\b|koplik|no xray|(cannot|can'?t|couldn'?t) see|should have the right (ecg|cxr|tracing|film)|discusses an ecg|\bbox (is )?(incorrectly drawn|in the wrong (place|spot))\b/.test(
      t,
    )
  ) {
    return 'image';
  }

  // jurisdiction: reporter requests a different AU state pathway (e.g. QLD→NSW).
  // Distinct from AU↔US practice-locale twins, but the same morning-check queue.
  if (
    /\b(?:qld|queensland|nsw|wa|vic|victoria)\b.{0,50}\bcards?\b.{0,40}\bto\s+(?:qld|queensland|nsw|wa|vic|victoria)\b/.test(t)
    || /\bchange\b.{0,40}\b(?:qld|queensland|nsw|wa|vic|victoria)\b.{0,50}\bcards?\b/.test(t)
    // "this should be a nsw-first card" / "make this NSW first" (Nov 2026 production note)
    || /\b(?:qld|queensland|nsw|wa|vic|victoria)[- ]first\b/.test(t)
    // "use nsw guidelines not qld"
    || /\b(?:qld|queensland|nsw|wa|vic|victoria)\b.{0,30}\bguidelines?\b.{0,20}\b(?:not|instead of|rather than)\s+(?:the\s+)?(?:qld|queensland|nsw|wa|vic|victoria)\b/.test(t)
    // "this should be a NSW reference not QLD" / "this needs to be a nsw question" / "make this a qld card" (20 Nov 2026)
    || /\b(?:should|needs? to|make (?:this|it))\b.{0,12}\b(?:be\s+)?an?\s+(?:qld|queensland|nsw|wa|vic|victoria)\s+(?:reference|question|card|item|source)\b/.test(t)
  ) {
    return 'jurisdiction';
  }

  // teach: requests for an explanation / more scaffolding of the underlying concept
  if (/what \*?is|what is |need to know more|scaffolding content|flesh(ed)? out|could be fleshed|better explain|explain(s|ing)? (what|the concept)|needs? context explain|context needs to remind|remind what|context needs expansion|expansion of what/.test(t)) {
    return 'teach';
  }

  // hand-fix: concrete construction defects
  if (/broken formatting|formatting|(?:poorly|badly) formatted|broken grammar|grammar|cut.?off|truncat|doesn'?t make sense|don'?t understand|doesn'?t understand|restates|makes no sense|(not|isn'?t) (really )?(sure|clear)|\b(?:needs|should)(?:\s+to)?\s+be\s+(?:(?:made\s+)?(?:more\s+)?clear|clearer)\b|phrased poorly|poorly phrased|badly (worded|phrased)|not a good (question|card)|too.?long context|context is too long|awkward phrasing|\brewrite\b|context needs fixing|needs fixing|\bspecify (that )?you mean\b|\bclarify (that )?you mean\b|\bspell out (that )?you mean\b|\bflicker(?:ing)?\s+(?:card|question)s?\b|\b(?:card|question)s?\s+(?:is\s+|are\s+)?flicker(?:ing)?\b|\b(?:broken|glitchy)\s+render(?:ing)?\b|\brender(?:ing)?\s+(?:glitch|bug|broken)\b/.test(t)) {
    return 'hand-fix';
  }

  // judgment: explicit ambivalence
  if (/not really the vibe|not the vibe|\bvibe\b|i guess keep|\bdumb (card|question)|useless (card|question)|doesn'?t need to be a flashcard/.test(t)) return 'judgment';

  // Terse reporter shorthand, mined 2026-09-16 from the approved flag-note
  // corpus: over two fifths of notes were falling to `needs-read`, and six
  // recurring families made up most of that residue. All six want the same
  // treatment the lane above describes — fix the construction at source and
  // re-seed — so they route there rather than growing the lane union. Real
  // notes are a few words long, so these match fragments, not sentences.
  //
  // Placement is load-bearing, and it runs LAST of the content rules. After
  // decode, augment, image and teach so "easy cloze" stays an augment and
  // "needs context explaining the concept" stays a teach; and after judgment,
  // because "this cloze doesn't need to be a flashcard" is a keep/wont-fix
  // call, not a construction defect. Only leftover construction complaints
  // land here.
  if (
    // context quality: bare "context", "context sucks", "needs more context"
    /\bcontext\b/.test(t)
    // presentation: "line breaks please", "paragraph break"
    || /\b(line|paragraph)s?\s?breaks?\b/.test(t)
    // cloze shape: "1-2 words per cloze", "should be two clozes", "multicloze"
    || /\bclozes?\b|multicloze/.test(t)
    // MCQ construction tell: the longest option being the correct one
    || /longest (answer|option)/.test(t)
    // answer length: "too-long answer", "answer too long"
    || /too.?long answer|answer (is )?too.?long/.test(t)
    // Reported 23 October: paragraph length and an unnamed referent are
    // construction complaints; preserve higher-priority media/teaching lanes.
    || /\btoo[ -]long paragraphs?\b|\bparagraphs? (?:is |are )?too[ -]long\b/.test(t)
    || /^(?:a |the )?method of what\??$/.test(t)
    // context or explanation referring to option letters, which shuffle
    || /specific (letters|options)/.test(t)
    // Dense clinical data presentation requests, not arbitrary mentions of tables.
    || /\b(?:vital signs|vitals|labs?|numbers|measurements|numeric (?:data|values|results))\b.{0,90}\b(?:in|into|as)\s+(?:(?:a|the)\s+)?table\b|\btabulate\b.{0,60}\b(?:vital signs|vitals|labs?|numbers|measurements|numeric (?:data|values|results))\b|\breference ranges?\b/.test(t)
  ) {
    return 'hand-fix';
  }

  // The reporter wrote something real. Silent exclusion here is the recurring
  // defect (see detector-lane.test.ts): unmatched prose is UNREVIEWED work.
  return 'needs-read';
}

/**
 * Lane for a DETECTOR-generated issue, keyed on `metadata.detectedBy`.
 *
 * Returns null for user flags so the free-text classifier still owns those.
 * Grounded factual defects get their own lane rather than `systemic`: they are
 * hand-fixable content work with a written correction attached, whereas
 * `systemic` is the auto-resolving construction queue.
 */
export function laneForDetectedIssue(
  detectedBy: string | null | undefined,
  issueType?: string | null,
): FlagLane | null {
  if (!detectedBy) return null;
  if (issueType === 'jurisdiction-twin') return 'jurisdiction';
  return detectedBy === 'factual-audit' ? 'factual' : 'systemic';
}
