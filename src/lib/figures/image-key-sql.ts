import { Prisma } from '@prisma/client';
import {
  LEGACY_PUBLIC_R2_LITFL_ASCII_REGEX,
  LITFL_FIGURE_PREFIX,
} from './open-figure-access';
import {
  ABSOLUTE_FIGURE_URL_SQL_REGEX,
  JS_TRIM_WHITESPACE_CHARS,
  RELATIVE_FIGURES_PREFIX_SQL_REGEX,
  URL_IGNORED_CONTROL_CHARS,
} from './image-key';

function pgEscapeConstantLiteral(value: string): string {
  const escaped = value
    .replaceAll('\\', '\\\\')
    .replaceAll("'", "''")
    .replace(/[\x01-\x1f\x7f]/g, (ch) => `\\x${ch.charCodeAt(0).toString(16).padStart(2, '0')}`)
    .replace(/[^\x20-\x7e]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return `E'${escaped}'`;
}

const TRIM_CHARS_SQL = Prisma.raw(pgEscapeConstantLiteral(JS_TRIM_WHITESPACE_CHARS));
const URL_IGNORED_SQL = Prisma.raw(pgEscapeConstantLiteral(URL_IGNORED_CONTROL_CHARS));
const REL_FIGURES_RE_SQL = Prisma.raw(pgEscapeConstantLiteral(RELATIVE_FIGURES_PREFIX_SQL_REGEX));
const LEGACY_R2_RE_SQL = Prisma.raw(pgEscapeConstantLiteral(LEGACY_PUBLIC_R2_LITFL_ASCII_REGEX));
const ABS_FIGURE_RE_SQL = Prisma.raw(pgEscapeConstantLiteral(ABSOLUTE_FIGURE_URL_SQL_REGEX));
const LITFL_PREFIX_SQL = Prisma.raw(pgEscapeConstantLiteral(LITFL_FIGURE_PREFIX));

export const NORMALIZED_IMAGE_KEY_SQL_FUNCTION = 'md3_normalize_image_key';

/**
 * Exact PostgreSQL SQL counterpart of `normalizeImageKey` in
 * `src/lib/figures/image-key.ts` (idempotent: `f(f(x)) = f(x)` for every text
 * input):
 *
 *   1. `NULL` or ECMAScript-whitespace-only -> `NULL`.
 *   2. Relative `/figures/...` (case-insensitive): strip `?query` / `#fragment`
 *      and trim any newly exposed trailing ECMAScript whitespace.
 *   3. Absolute URLs (with ASCII `\t`, `\n`, `\r` removed as WHATWG URL parsing
 *      does, then `?query` / `#fragment` stripped and trimmed):
 *        a. Legacy public-R2 LITFL URLs -> `/figures/litfl/<filename>`.
 *        b. Absolute `http(s)://<host>/figures/...` -> `/figures/...` path.
 *   4. Genuine external URLs -> trimmed original string (preserving query/fragment).
 */
export function buildNormalizedImageKeySql(
  columnSql: Prisma.Sql = Prisma.sql`q."imageUrl"`,
): Prisma.Sql {
  const trimmed = Prisma.sql`btrim(${columnSql}, ${TRIM_CHARS_SQL})`;
  const relStripped = Prisma.sql`btrim(split_part(split_part(${trimmed}, '?', 1), '#', 1), ${TRIM_CHARS_SQL})`;
  const urlBase = Prisma.sql`btrim(split_part(split_part(translate(${trimmed}, ${URL_IGNORED_SQL}, ''), '?', 1), '#', 1), ${TRIM_CHARS_SQL})`;
  return Prisma.sql`(CASE
    WHEN ${columnSql} IS NULL THEN NULL
    WHEN ${trimmed} = '' THEN NULL
    WHEN ${trimmed} ~ ${REL_FIGURES_RE_SQL}
      THEN NULLIF(${relStripped}, '')
    WHEN ${urlBase} ~ ${LEGACY_R2_RE_SQL}
      THEN ${LITFL_PREFIX_SQL} || substring(${urlBase} FROM ${LEGACY_R2_RE_SQL})
    WHEN ${urlBase} ~ ${ABS_FIGURE_RE_SQL}
      THEN NULLIF(btrim(substring(${urlBase} FROM ${ABS_FIGURE_RE_SQL}), ${TRIM_CHARS_SQL}), '')
    ELSE ${trimmed}
  END)`;
}

/**
 * Lowercase internal `/figures/...` key extracted via `buildNormalizedImageKeySql`
 * (or `NULL` when the normalised reference is not an internal figure key).
 * Exact SQL counterpart of `figureKeyOf(ref)?.toLowerCase() ?? null`.
 */
export function buildNormalizedInternalFigureKeySql(
  columnSql: Prisma.Sql = Prisma.sql`q."imageUrl"`,
): Prisma.Sql {
  const normalized = buildNormalizedImageKeySql(columnSql);
  return Prisma.sql`(
    SELECT CASE
      WHEN nk.k IS NOT NULL AND nk.k ~ ${REL_FIGURES_RE_SQL}
        THEN lower(nk.k)
      ELSE NULL
    END
    FROM (SELECT ${normalized} AS k) nk
  )`;
}
