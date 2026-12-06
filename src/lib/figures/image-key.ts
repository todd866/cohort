import { rewriteLitflFigureUrl } from './open-figure-access';

/**
 * Exact 25-character ECMAScript `String.prototype.trim()` whitespace set
 * (WhiteSpace + LineTerminator + BOM). Shared with PostgreSQL `btrim(...)`
 * so SQL key normalisation strips the exact same characters as JS `.trim()`.
 */
export const JS_TRIM_WHITESPACE_CHARS =
  '\t\n\v\f\r \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff';

/**
 * ASCII control characters stripped during WHATWG URL parsing (tab, LF, CR)
 * before scheme/host/path extraction.
 */
export const URL_IGNORED_CONTROL_CHARS = '\t\n\r';
const URL_IGNORED_CONTROL_CHARS_RE = /[\t\n\r]/g;

/** Case-insensitive `/figures/` prefix regex (ASCII-only for JS/PostgreSQL parity). */
export const RELATIVE_FIGURES_PREFIX_SQL_REGEX = '^/[fF][iI][gG][uU][rR][eE][sS]/';
const RELATIVE_FIGURES_PREFIX_RE = /^\/figures\//i;

/**
 * Anchored ASCII-safe absolute HTTP(S) figure URL regex shared with PostgreSQL
 * `~` after removing ASCII tab/LF/CR and stripping `?query` / `#fragment`.
 */
export const ABSOLUTE_FIGURE_URL_SQL_REGEX =
  '^[hH][tT][tT][pP][sS]?://[^/]+(/[fF][iI][gG][uU][rR][eE][sS]/.*)$';
const ABSOLUTE_FIGURE_URL_RE = /^https?:\/\/[^/]+(\/figures\/[\s\S]*)$/i;

/**
 * True when a normalised image key belongs to the internal `/figures/`
 * namespace (case-insensitive prefix so `/FIGURES/...` never falls through
 * as an external URL).
 */
export function isInternalFigureKey(key: string | null | undefined): boolean {
  return typeof key === 'string' && RELATIVE_FIGURES_PREFIX_RE.test(key);
}

/**
 * Single canonical, idempotent image-key normaliser used by BOTH SQL
 * eligibility (`md3_normalize_image_key` / `buildNormalizedImageKeySql`) and
 * JS delivery (`resolveImage`, `resolveAtomImage`, `matchesCandidateImage`,
 * `imageKeyIsPromptWithLookup`, `figureKeyOf`, and `findRelevantQuestionIds`):
 *
 *   1. Trim leading/trailing ECMAScript whitespace; empty -> `null`.
 *   2. Relative `/figures/...` (any case): strip `?query` and `#fragment`, then
 *      trim any newly exposed trailing ECMAScript whitespace so
 *      `normalizeImageKey(normalizeImageKey(x)) === normalizeImageKey(x)`
 *      (e.g. `/figures/litfl/ecg.png ?v=1` -> `/figures/litfl/ecg.png`).
 *   3. Absolute URLs (with ASCII `\t`, `\n`, `\r` removed as WHATWG URL
 *      parsing does, then `?query` / `#fragment` stripped and trimmed):
 *        a. Legacy public-R2 LITFL URLs -> `/figures/litfl/<filename>`.
 *        b. Absolute `http(s)://<host>/figures/...` -> `/figures/...` path.
 *   4. Genuine external URLs -> returned trimmed (preserving query/fragment).
 */
export function normalizeImageKey(reference: string | null | undefined): string | null {
  if (typeof reference !== 'string') return null;
  const trimmed = reference.trim();
  if (!trimmed) return null;

  if (RELATIVE_FIGURES_PREFIX_RE.test(trimmed)) {
    const stripped = trimmed.split(/[?#]/, 1)[0].trim();
    return stripped || null;
  }

  const urlClean = trimmed.replace(URL_IGNORED_CONTROL_CHARS_RE, '');
  const urlBase = urlClean.split(/[?#]/, 1)[0].trim();
  const rewrittenLitfl = rewriteLitflFigureUrl(urlBase);
  if (rewrittenLitfl !== urlBase) {
    return rewrittenLitfl;
  }
  const absolute = ABSOLUTE_FIGURE_URL_RE.exec(urlBase);
  if (absolute) {
    const extracted = absolute[1].trim();
    return extracted || null;
  }

  return trimmed;
}
