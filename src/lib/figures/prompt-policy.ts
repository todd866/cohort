import type { ImageSidecar } from '@/lib/images/types';
import {
  isInternalFigureKey,
  JS_TRIM_WHITESPACE_CHARS,
  normalizeImageKey,
} from './image-key';

type SidecarLookup = (key: string | undefined) => ImageSidecar | undefined;

export type ImageRole = string | null | undefined;

/**
 * Shared ASCII-lowercase + ECMAScript-whitespace translation tables for
 * PostgreSQL `translate(COALESCE(stem, ''), FROM, TO)` so SQL stem-deixis
 * matching uses the exact same ASCII case-folding and 25-char `\s` set as JS
 * `FIGURE_DEIXIS` with zero locale or Unicode case-fold drift.
 */
const ASCII_UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ASCII_LOWER = 'abcdefghijklmnopqrstuvwxyz';
const JS_NON_SPACE_WHITESPACE_CHARS = JS_TRIM_WHITESPACE_CHARS.replace(' ', '');

export const FIGURE_DEIXIS_SQL_TRANSLATE_FROM = `${ASCII_UPPER}${JS_NON_SPACE_WHITESPACE_CHARS}`;
export const FIGURE_DEIXIS_SQL_TRANSLATE_TO = `${ASCII_LOWER}${' '.repeat(JS_NON_SPACE_WHITESPACE_CHARS.length)}`;

const DEIXIS_IN_ON_NOUNS = 'photograph|photo|image|figure|picture|diagram';
const DEIXIS_THIS_NOUNS = 'photograph|photo|image|figure|picture';
const DEIXIS_FOLLOWING_NOUNS = 'photograph|photo|image|figure|picture|diagram|drawing|illustration|radiograph|x-ray|ecg';
const DEIXIS_BELOW_NOUNS = 'image|x-ray|radiograph';

/**
 * PostgreSQL POSIX ARE regexes matching `FIGURE_DEIXIS` on a stem pre-normalised
 * with `translate(COALESCE(stem, ''), FIGURE_DEIXIS_SQL_TRANSLATE_FROM, FIGURE_DEIXIS_SQL_TRANSLATE_TO)`.
 *
 * The lookbehind-free branches run directly (`DIRECT`); the negative-lookbehind
 * branch (`(?<!\b(?:CT|CXR)\s)\b(?:image|x-ray|radiograph)\s+below\b`) masks
 * exact `\b(?:ct|cxr) (?:image|x-ray|radiograph)(?= +below\b)` hits with `\1#`
 * via `regexp_replace` before testing `BELOW`.
 */
export const FIGURE_DEIXIS_DIRECT_SQL_REGEX =
  `(?:^|[^a-z0-9_])(?:(?:in|on) +the +(?:${DEIXIS_IN_ON_NOUNS})|shown +(?:below|here|above)|pictured|this +(?:${DEIXIS_THIS_NOUNS})|the +(?:following|accompanying) +(?:${DEIXIS_FOLLOWING_NOUNS}))(?![a-z0-9_])`;
export const FIGURE_DEIXIS_CT_CXR_EXCLUSION_SQL_REGEX =
  `(^|[^a-z0-9_])(?:ct|cxr) (?:${DEIXIS_BELOW_NOUNS})(?= +below(?![a-z0-9_]))`;
export const FIGURE_DEIXIS_BELOW_SQL_REGEX =
  `(?:^|[^a-z0-9_])(?:${DEIXIS_BELOW_NOUNS}) +below(?![a-z0-9_])`;

/**
 * A question that POINTS AT the picture — "name structure 22 in the
 * photograph", "the rash shown below" — cannot be answered while the picture
 * is hidden.
 *
 * Deliberately deictic only. "an abdominal X-ray shows the mosaic pattern"
 * names a modality in the teaching text and refers to nothing on this card;
 * matching that would drag an ordinary recall card's reveal figure into the
 * prompt and give the answer away.
 */
const FIGURE_DEIXIS = new RegExp(
  `\\b(?:in|on)\\s+the\\s+(?:${DEIXIS_IN_ON_NOUNS})\\b|\\bshown\\s+(?:below|here|above)\\b|\\bpictured\\b|\\bthis\\s+(?:${DEIXIS_THIS_NOUNS})\\b|\\bthe\\s+(?:following|accompanying)\\s+(?:${DEIXIS_FOLLOWING_NOUNS})\\b|(?<!\\b(?:CT|CXR)\\s)\\b(?:${DEIXIS_BELOW_NOUNS})\\s+below\\b`,
  'i',
);
// The last two alternatives (28 Oct 2026): 47 imported or atlas cards said "the
// following image", "the X-ray below" or "the accompanying drawing" and rendered
// with the picture hidden until reveal.

/**
 * Candidate detector for human/audit review only. Clinical shorthand such as
 * "CT findings below" or "CXR below" can point at an image, but the image may
 * itself contain a diagnostic title, labels, or annotations. This detector must
 * never decide prompt delivery or imageRole on its own.
 */
const CLINICAL_FIGURE_CANDIDATE =
  /\b(?:the\s+)?(?:CT|CXR)\s+(?:findings?\s+)?(?:shown\s+)?(?:below|here|above)\b/i;

export function frontRequiresFigure(front: string | null | undefined): boolean {
  return !!front && FIGURE_DEIXIS.test(front);
}

export function frontMayNeedClinicalFigureReview(front: string | null | undefined): boolean {
  return !!front && CLINICAL_FIGURE_CANDIDATE.test(front);
}

/**
 * Client/runtime placement rule. An explicit database role is authoritative;
 * metadata is consulted only for legacy rows written before imageRole existed.
 *
 * A front that refers to the figure overrides both, because the alternative is
 * an unanswerable card. Measured live on 2026-09-19: "Posterior Abdominal Wall
 * — name structure 49 in the photograph" rendered with no image at all until
 * the answer was revealed, and 7,272 cards whose front refers to the picture
 * carried a null role, which renders reveal-only. Only 17 were marked prompt.
 */
export function itemImageIsPrompt(
  imageRole: ImageRole,
  meta: { class?: string; showWhen?: string } | null | undefined,
  front?: string | null,
): boolean {
  if (imageRole === 'prompt') return true;
  if (frontRequiresFigure(front)) return true;
  return imageRole == null
    && meta?.class === 'diagnostic'
    && meta.showWhen !== 'after-reveal';
}

export function imageKeyIsPromptWithLookup(
  imageKey: string | null | undefined,
  lookupSidecar: SidecarLookup,
): boolean {
  const normalized = normalizeImageKey(imageKey);
  if (!normalized || !isInternalFigureKey(normalized)) return false;
  const sidecar = lookupSidecar(normalized);
  // Internal figure keys absent from the serving index cannot be delivered.
  // Treat them as required so callers fail closed instead of downgrading an
  // image-dependent item. External URLs remain outside this legacy inference.
  if (!sidecar) return true;
  return sidecar.class === 'diagnostic' && sidecar.showWhen !== 'after-reveal';
}

export function questionImageIsPromptWithLookup(
  imageRole: string | null | undefined,
  imageKey: string | null | undefined,
  lookupSidecar: SidecarLookup,
  stem?: string | null,
): boolean {
  return itemImageIsPrompt(imageRole, null, stem)
    || (imageRole == null && imageKeyIsPromptWithLookup(imageKey, lookupSidecar));
}
