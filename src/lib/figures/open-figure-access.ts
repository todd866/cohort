import originalFigurePaths from './original-figure-paths.json';

const originalPaths = new Set<string>(originalFigurePaths);

/**
 * Delivery boundary for repo-native, openly-licensed figures.
 *
 * `/figures/*` is fail-closed by default: it rewrites to a uniform 404 so that
 * rights-managed media (copyright-tier textbook scans, auth-tier clinical
 * images) can never be fetched by direct URL. That guard is correct and stays.
 *
 * The FOSS Step 1 corpus is a different case. Those figures are authored in
 * this repo, published under CC BY 4.0, and carry `accessTier: 'public'` in
 * their sidecars — they are part of the open corpus cohort.md exists to serve.
 * Blocking them made every Step 1 question that references a figure
 * undeliverable, which silently withheld 339 of 408 released questions,
 * including all 25 pinned baseline questions.
 *
 * The rewrite deliberately still matches ALL of `/figures/*`; the exemption
 * lives here, in reviewed and unit-tested code, rather than in a rewrite
 * pattern where a typo would unblock every rights-managed figure at once.
 *
 * The Step 1 exemption is a PATH PREFIX, which is only safe while every asset under
 * that prefix is independently declared public. `open-figure-access.test.ts`
 * asserts that invariant against the committed sidecars, so a rights-managed
 * asset dropped into the directory fails CI instead of shipping.
 * Original MIT PNGs have a separate exact manifest allowlist; an arbitrary
 * file in /figures/originals/ is never admitted by its directory alone.
 */

/** Legacy Step 1 namespace; originals are individually manifest-admitted. */
export const OPEN_FIGURE_PREFIX = '/figures/usmle/step1/';
/**
 * Same-origin namespace for LITFL teaching figures (CC BY-NC-SA 4.0).
 *
 * Intentionally separate from `OPEN_FIGURE_PREFIX` / `isOpenFigurePath`:
 * CC BY-NC-SA is non-commercial, so these figures are served only on md3.info
 * through `/api/figures/direct-block/litfl/*` and are never admitted into the
 * commercial-OK Cohort / FOSS Step 1 allow-list.
 */
export const LITFL_FIGURE_PREFIX = '/figures/litfl/';
/** One separately reviewed original anatomy scaffold; admission is exact-path and exact-bytes. */
export const REVIEWED_LOCAL_ANATOMY_FIGURE = '/figures/anatomy/abducens-local.svg';
export const REVIEWED_LOCAL_ANATOMY_SHA256 = '9815d8d62c2a1e9dc6a74be027151caeba174ea7825132e47956b7fe0af0f8eb';
export const REVIEWED_LOCAL_ANATOMY_LICENSE = 'MIT';

export function isReviewedLocalAnatomyPath(value: string | null | undefined): boolean {
  return value === REVIEWED_LOCAL_ANATOMY_FIGURE;
}


/** Filename inside the open corpus: no nesting, no traversal, SVG only. */
const OPEN_FIGURE_ASSET = /^[a-z0-9][a-z0-9-]*\.svg$/;

/**
 * Shared ASCII character-class constants for flat LITFL filenames.
 * Both JS (`isLitflFigurePath`, `rewriteLitflFigureUrl`) and PostgreSQL `~`
 * predicates compile their patterns directly from these constants so every
 * disallowed ASCII and Unicode character (e.g. `é`, `🫀`, `ſ`, `K`) gets the
 * exact same verdict in JS and SQL.
 */
export const LITFL_FILENAME_FIRST_CHAR_CLASS = 'a-zA-Z0-9';
export const LITFL_FILENAME_BODY_CHAR_CLASS = 'a-zA-Z0-9-';
export const LITFL_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'svg'] as const;

function asciiCaseInsensitiveLiteral(text: string): string {
  return [...text]
    .map((ch) => (/[a-zA-Z]/.test(ch) ? `[${ch.toLowerCase()}${ch.toUpperCase()}]` : ch))
    .join('');
}

/** Unanchored ASCII-only LITFL filename pattern (stem + image extension). */
export const LITFL_FILENAME_PATTERN =
  `[${LITFL_FILENAME_FIRST_CHAR_CLASS}][${LITFL_FILENAME_BODY_CHAR_CLASS}]*\\.(?:${LITFL_IMAGE_EXTENSIONS.map(asciiCaseInsensitiveLiteral).join('|')})`;

/** Anchored ASCII-only LITFL filename regex source shared by JS and PostgreSQL `~`. */
export const LITFL_FILENAME_ASCII_REGEX = `^${LITFL_FILENAME_PATTERN}$`;

/** Anchored ASCII-only legacy public-R2 LITFL URL regex source shared by JS and PostgreSQL `~`. */
export const LEGACY_PUBLIC_R2_LITFL_ASCII_REGEX =
  `^${asciiCaseInsensitiveLiteral('https')}://${asciiCaseInsensitiveLiteral('pub')}-[a-fA-F0-9]{32}\\.${asciiCaseInsensitiveLiteral('r2')}\\.${asciiCaseInsensitiveLiteral('dev')}/${asciiCaseInsensitiveLiteral('litfl')}/(${LITFL_FILENAME_PATTERN})$`;

/** Flat filename inside the LITFL teaching namespace: no nesting, no traversal, image extensions only. */
const LITFL_FIGURE_ASSET = new RegExp(LITFL_FILENAME_ASCII_REGEX);

/** Legacy public R2 development URL pointing at a flat LITFL object. */
const LEGACY_PUBLIC_R2_LITFL_URL = new RegExp(LEGACY_PUBLIC_R2_LITFL_ASCII_REGEX);

/**
 * True for a validated same-origin LITFL figure path (`/figures/litfl/<filename>`).
 * Kept separate from `isOpenFigurePath` because LITFL is CC BY-NC-SA 4.0 (non-commercial).
 */
export function isLitflFigurePath(path: string | null | undefined): boolean {
  if (typeof path !== 'string' || !path.startsWith(LITFL_FIGURE_PREFIX)) return false;

  const asset = path.slice(LITFL_FIGURE_PREFIX.length);
  if (asset.includes('%') || asset.includes('..') || asset.includes('/')) return false;
  return LITFL_FIGURE_ASSET.test(asset);
}

/** Extract the validated flat filename from `/figures/litfl/<filename>`, or null. */
export function litflFigureFilename(path: string | null | undefined): string | null {
  if (!isLitflFigurePath(path)) return null;
  return (path as string).slice(LITFL_FIGURE_PREFIX.length);
}

/**
 * Rewrite a legacy public-R2 LITFL URL (`https://pub-<id>.r2.dev/litfl/<file>`)
 * to its gated same-origin figure path (`/figures/litfl/<file>`).
 * Leaves every other URL untouched.
 */
export function rewriteLitflFigureUrl(url: string): string;
export function rewriteLitflFigureUrl(url: string | null | undefined): string | null | undefined;
export function rewriteLitflFigureUrl(
  url: string | null | undefined,
): string | null | undefined {
  if (typeof url !== 'string') return url;
  const match = LEGACY_PUBLIC_R2_LITFL_URL.exec(url);
  if (!match) return url;
  const candidate = `${LITFL_FIGURE_PREFIX}${match[1]}`;
  return isLitflFigurePath(candidate) ? candidate : url;
}

/**
 * True for the open Step 1 path format or an exact reviewed original PNG.
 *
 * Deliberately strict: the value reaches both the delivery predicate and the
 * rendered `src`, so anything that is not a plain lowercase SVG filename
 * directly under the prefix is rejected rather than normalised.
 */
export function isOpenFigurePath(path: string | null | undefined): boolean {
  if (typeof path === 'string' && (originalPaths.has(path) || isReviewedLocalAnatomyPath(path))) return true;
  if (typeof path !== 'string' || !path.startsWith(OPEN_FIGURE_PREFIX)) return false;

  const asset = path.slice(OPEN_FIGURE_PREFIX.length);
  // Reject percent-encoding outright: it is never used by the authoring script
  // and is the cheapest way to smuggle a traversal past the pattern below.
  if (asset.includes('%')) return false;
  return OPEN_FIGURE_ASSET.test(asset);
}
