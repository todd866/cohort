import { Fragment, type ReactNode } from 'react';

/**
 * NSW Health policy-document codes (PD2010_017, GL2026_011, IB2023_004) in
 * learner-facing text become links to the published PDF.
 *
 * Owner flags, 22 Nov 2026: "weird context, what's PD2010_017?" and "'NSW
 * GL2017_002' could we make this a hyperlink?". A bare code tells a learner
 * nothing; the document it names does. The URL form is the one
 * content/jurisdiction-variants/nsw.json already cites.
 *
 * Both shared inline renderers call this: InlineMarkdown wraps every leaf with
 * it, and GlossaryText (the leaf every card, context and option passes through)
 * splits codes out before glossary and chemistry tokenising. A code that sits
 * inside a URL or path is left alone so a cited link is never double-linked.
 */

const POLICY_CODE = /\b(?:PD|GL|IB)\d{4}_\d{3}\b/g;
const URL_SPAN = /(?:https?:\/\/|www\d*\.)\S+/gi;


/**
 * Codes whose ActivePDSDocuments PDF returned 200 on 22 Nov 2026. Only these
 * link: 13 of the 62 codes cited then were 404 there (rescinded, superseded or
 * mistyped), and a link that goes nowhere is worse than a bare code. A test
 * fails when content cites a code on neither list, so a new citation is
 * checked before it ships.
 */
export const VERIFIED_NSW_POLICY_CODES: ReadonlySet<string> = new Set([
  'GL2010_002',
  'GL2010_004',
  'GL2014_004',
  'GL2014_006',
  'GL2014_015',
  'GL2015_007',
  'GL2017_002',
  'GL2018_019',
  'GL2020_011',
  'GL2020_013',
  'GL2021_006',
  'GL2021_013',
  'GL2021_015',
  'GL2021_019',
  'GL2022_009',
  'GL2023_001',
  'GL2023_021',
  'GL2025_003',
  'GL2025_004',
  'GL2025_013',
  'GL2025_016',
  'GL2025_018',
  'GL2026_001',
  'GL2026_011',
  'GL2026_017',
  'IB2023_006',
  'IB2025_032',
  'IB2026_017',
  'PD2010_017',
  'PD2012_022',
  'PD2013_007',
  'PD2014_030',
  'PD2017_044',
  'PD2018_015',
  'PD2018_034',
  'PD2020_006',
  'PD2022_032',
  'PD2022_043',
  'PD2022_046',
  'PD2022_050',
  'PD2022_053',
  'PD2023_003',
  'PD2023_009',
  'PD2023_019',
  'PD2023_032',
  'PD2024_013',
  'PD2024_045',
  'PD2025_014',
  'PD2025_034',
  'PD2026_021',
  'PD2026_032',
  'PD2026_038',
]);

/** Cited but not at the ActivePDSDocuments address on 22 Nov 2026: shown as plain text. */
export const UNLINKED_NSW_POLICY_CODES: ReadonlySet<string> = new Set([
  'GL2008_011',
  'GL2018_004',
  'GL2021_007',
  'GL2022_002',
  'GL2026_002',
  'PD2009_003',
  'PD2011_076',
  'PD2012_069',
  'PD2017_001',
  'PD2019_036',
  'PD2020_004',
  'PD2023_034',
  'PD2023_035',
]);

export function nswPolicyDocumentUrl(code: string): string {
  return `https://www1.health.nsw.gov.au/pds/ActivePDSDocuments/${code}.pdf`;
}

export type NswPolicySegment = { type: 'text' | 'code'; value: string };

export function splitNswPolicyCodes(text: string): NswPolicySegment[] {
  if (!text || !/(?:PD|GL|IB)\d{4}_\d{3}/.test(text)) return [{ type: 'text', value: text }];

  const urlSpans: Array<[number, number]> = [];
  for (const m of text.matchAll(URL_SPAN)) urlSpans.push([m.index!, m.index! + m[0].length]);

  const segments: NswPolicySegment[] = [];
  let cursor = 0;
  for (const m of text.matchAll(POLICY_CODE)) {
    const start = m.index!;
    const end = start + m[0].length;
    const insideUrl = urlSpans.some(([a, b]) => start >= a && end <= b);
    // A bare path ("ActivePDSDocuments/PD2025_034.pdf") is part of a link too.
    const inPath = text[start - 1] === '/' || /^\.pdf\b|^\//i.test(text.slice(end));
    if (insideUrl || inPath || !VERIFIED_NSW_POLICY_CODES.has(m[0])) continue;
    if (start > cursor) segments.push({ type: 'text', value: text.slice(cursor, start) });
    segments.push({ type: 'code', value: m[0] });
    cursor = end;
  }
  if (segments.length === 0) return [{ type: 'text', value: text }];
  if (cursor < text.length) segments.push({ type: 'text', value: text.slice(cursor) });
  return segments;
}

export function NswPolicyLink({ code }: { code: string }): ReactNode {
  return (
    <a
      href={nswPolicyDocumentUrl(code)}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[var(--md-primary)] underline underline-offset-2"
    >
      {code}
    </a>
  );
}

/**
 * Render `text` with each policy code as a link and every other run through
 * `renderText`. Text without a code is handed to `renderText` unchanged, so the
 * common case returns exactly what the caller's renderer returns.
 */
export function linkNswPolicyCodes(text: string, renderText: (text: string) => ReactNode): ReactNode {
  const segments = splitNswPolicyCodes(text);
  if (segments.length === 1 && segments[0].type === 'text') return renderText(text);
  return segments.map((seg, i) => seg.type === 'code'
    ? <NswPolicyLink key={i} code={seg.value} />
    : <Fragment key={i}>{renderText(seg.value)}</Fragment>);
}
