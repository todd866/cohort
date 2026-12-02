/**
 * Shared authoring/audit gate for measurement panels.
 *
 * A stem needs a results table for three labelled numeric measurements, or
 * a contiguous pair of distinct measurements each accompanied by a numeric
 * reference range, outside authored pipe-table rows. This is deliberately a count across the whole stem: separate
 * patient/time panels are an authoring concern for the repacker, while the
 * source gate still needs to catch them.
 */

import { extractMarkdownTables } from '../inline-markdown';

const NUMBER = String.raw`(?:[<>≤≥]\s*)?\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?(?:\s*/\s*\d+(?:[.,]\d+)?)?`;
const CONNECTOR = String.raw`\s*(?:(?:is|of|at|was|were|measured\s+at)\s*|[:=]\s*)?`;

// Each expression names one measurement family. Keeping families separate
// means HR 110 does not get counted again as a generic number in BP/RR logic.
const MEASUREMENT_PATTERNS: RegExp[] = [
  new RegExp(String.raw`\b(blood\s+pressure|BP)\b${CONNECTOR}${NUMBER}(?:\s*(?:mmHg|kPa))?`, 'gi'),
  new RegExp(String.raw`\b(heart\s+rate|pulse|HR)\b${CONNECTOR}${NUMBER}(?:\s*(?:bpm|beats?\s*/\s*min(?:ute)?s?))?`, 'gi'),
  new RegExp(String.raw`\b(respiratory\s+rate|respirations?|RR)\b${CONNECTOR}${NUMBER}(?:\s*(?:/\s*min(?:ute)?s?|breaths?\s*/\s*min(?:ute)?s?))?`, 'gi'),
  new RegExp(String.raw`\b(oxygen\s+saturation|oxygen\s+sat(?:uration)?|SpO(?:2|₂)|SaO(?:2|₂))(?=\s|[:=,.;)]|$)${CONNECTOR}${NUMBER}\s*%?`, 'gi'),
  new RegExp(String.raw`\b(temperature|core\s+temperature|temp)\b${CONNECTOR}${NUMBER}(?:\s*°?\s*[CF])?`, 'gi'),
  new RegExp(String.raw`\b(haemoglobin|hemoglobin|Hb|white\s+cell\s+count|leukocyte\s+count|WCC|WBC|platelets?|platelet\s+count|neutrophils?|lymphocytes?|ANC|red[- ]cell\s+count|MCV|reticulocytes?|ferritin|CK|CRP|ESR|INR|APTT|PT|LDH|troponin|BNP|TSH|T4|glucose|lactate|urea|creatinine|bilirubin|ALT|AST|GGT|ALP|albumin|calcium|magnesium|phosphate|sodium|Na[⁺+]?|potassium|K[⁺+]?|chloride|Cl[⁻-]?|bicarbonate|HCO(?:3|₃)[⁻-]?|pH|PaCO(?:2|₂)|pCO(?:2|₂)|PaO(?:2|₂)|pO(?:2|₂)|FiO(?:2|₂))(?=\s|[:=,.;)]|$)${CONNECTOR}${NUMBER}(?:\s*(?:%|g\s*/\s*L|mg\s*/\s*dL|mmol\s*/\s*L|µmol\s*/\s*L|mEq\s*/\s*L|IU\s*/\s*L|U\s*/\s*L|[x×]\s*10\^?\s*9\s*/\s*L|mmHg|kPa))?`, 'gi'),
];

type Measurement = { start: number; end: number; key: string };

const LAB_ALIASES: Record<string, string> = {
  hb: 'haemoglobin', hemoglobin: 'haemoglobin',
  whitecellcount: 'wcc', leukocytecount: 'wcc', wbc: 'wcc',
  platelet: 'platelets', plateletcount: 'platelets',
  redcellcount: 'rbc', na: 'sodium', k: 'potassium', cl: 'chloride',
  hco3: 'bicarbonate',
};

/** Mask non-measurements while retaining offsets into the original prose. */
function maskNonMeasurements(prose: string): string {
  return prose
    .replace(/\((?:normal|acceptable|reference|target)\b[^)]*\)/gi, (text) => ' '.repeat(text.length))
    // A treatment concentration is not a measured serum electrolyte.
    .replace(/\b(?:sodium|potassium|calcium)\s+chloride\s+\d+(?:\.\d+)?\s*%/gi, (text) => ' '.repeat(text.length));
}

function inlineMeasurements(prose: string): Measurement[] {
  const masked = maskNonMeasurements(prose);
  return MEASUREMENT_PATTERNS.flatMap((pattern, family) =>
    [...masked.matchAll(pattern)].map((match) => {
      const label = match[1].toLowerCase().replace(/₃/g, '3').replace(/[\s⁺+⁻-]/g, '');
      return {
        start: match.index!,
        end: match.index! + match[0].length,
        key: family < 5 ? String(family) : `lab:${LAB_ALIASES[label] ?? label}`,
      };
    }),
  ).sort((a, b) => a.start - b.start);
}

// Some counter patterns stop before a longer unit spelling or an oxygen
// condition. Only units/conditions may bridge the result and its reference;
// prose such as "after treatment" must not turn two narrative facts into a panel.
const REFERENCE_UNIT_WORDS = new Set('mm hg mmhg kpa mmol mol l dl ml g mg ug ng pg iu miu u fl meq mosm nmol pmol c f bpm beats beat breaths breath per min minute minutes s sec seconds x in on room air ra'.split(' '));
function referenceEnd(prose: string, measurementEnd: number): number | null {
  const match = prose.slice(measurementEnd).match(/^([^()\n]{0,35})\(([^()\n]*)\)/);
  if (!match || !/^[\d\s.,<>≤≥−+\-/%°×^⁰¹²³⁴⁵⁶⁷⁸⁹µμa-z]*$/i.test(match[1])) return null;
  if ((match[1].match(/[a-z]+/gi) ?? []).some((word) => !REFERENCE_UNIT_WORDS.has(word.toLowerCase()))) return null;
  // A range or threshold is evidence of a reference panel. Qualitative notes,
  // ages and isolated parenthetical counts do not satisfy this condition.
  if (!/(?:\d+(?:\.\d+)?\s*[-–—]\s*\d|[<>≤≥]\s*\d)/.test(match[2]) && !isWordThreshold(match[2])) return null;
  return measurementEnd + match[0].length;
}

// "(normal below 140/90)" is the same reference as "(normal <140/90)". The
// whole parenthetical must be the threshold plus units, so "(below 2 hours
// ago)" stays narrative.
const WORD_THRESHOLD = /^\s*(?:(?:normal|reference|ref|target|acceptable)(?:\s+range)?\s*:?\s+)?(?:below|under|above|over|less\s+than|greater\s+than|more\s+than|up\s+to|at\s+least|at\s+most)\s+\d+(?:[.,]\d+)?(?:\s*\/\s*\d+(?:[.,]\d+)?)?([^()]*)$/i;
function isWordThreshold(reference: string): boolean {
  const match = reference.match(WORD_THRESHOLD);
  if (!match || !/^[\s.,%°×^⁰¹²³⁴⁵⁶⁷⁸⁹µμ/a-z\d]*$/i.test(match[1])) return false;
  return (match[1].match(/[a-z]+/gi) ?? []).every((word) => REFERENCE_UNIT_WORDS.has(word.toLowerCase()));
}

export function countInlineMeasurements(stem: string): number {
  if (typeof stem !== 'string' || !stem.trim()) return 0;
  return inlineMeasurements(extractMarkdownTables(stem).prose).length;
}

export function needsResultsTable(stem: string): boolean {
  if (typeof stem !== 'string' || !stem.trim()) return false;
  const prose = extractMarkdownTables(stem).prose;
  const measurements = inlineMeasurements(prose);
  if (measurements.length >= 3) return true;
  if (measurements.length !== 2 || measurements[0].key === measurements[1].key) return false;
  const firstEnd = referenceEnd(prose, measurements[0].end);
  const secondEnd = referenceEnd(prose, measurements[1].end);
  if (firstEnd === null || secondEnd === null) return false;
  // The pair must be explicitly listed together, not merely occur somewhere
  // in the same stem or on opposite sides of an existing authored table.
  const between = prose.slice(firstEnd, measurements[1].start);
  return !/\n\s*\n/.test(between)
    && /^\s*(?:,\s*(?:and\s+)?|;\s*(?:and\s+)?|and\s+)(?:(?:his|her|the)\s+)?$/i.test(between);
}

// Laboratory analytes, matched anywhere in a table row's label so that
// "Sodium now", "Initial lactate" and "ABG on room air — pH" all count.
// Vital signs are deliberately absent: this contract is about lab values.
const LAB_ROW_LABEL = /(?:^|[\s(—–-])(?:pH|Pa?CO(?:2|₂)|Pa?O(?:2|₂)|HCO(?:3|₃)|bicarbonate|base\s+excess|anion\s+gap|lactate|sodium|Na[⁺+]|potassium|K[⁺+]|chloride|Cl[⁻-]|glucose|creatinine|Cr|urea|BUN|eGFR|haemoglobin|hemoglobin|Hb|Hgb|white\s+(?:blood\s+)?cell\s+count|WCC|WBC|neutrophils?|lymphocytes?|eosinophils?|platelets?|reticulocytes?|INR|APTT|fibrinogen|D-dimer|bilirubin|ALT|AST|ALP|GGT|aminotransferases|albumin|protein|calcium|magnesium|phosph(?:ate|orus)|uric\s+acid|urate|CK|troponin|BNP|NT[\s-]?proBNP|CRP|C-reactive\s+protein|ESR|procalcitonin|ferritin|TSH|free\s+T[34]|PTH|cortisol|beta-hydroxybutyrate|ketones|free\s+fatty\s+acids|osmolality|ammonia|HbA1c)(?=$|[\s,:)—–-])/i;
const REFERENCE_HEADER = /\b(?:normal|reference|range|interval|typical|expected|band|target|usual|baseline)\b/i;
const IN_CELL_REFERENCE = /\(\s*(?:normal\s*)?(?:[<>≤≥]\s*\d|\d+(?:\.\d+)?\s*[-–—]\s*\d)/i;

/**
 * True when an authored results table lists two or more laboratory values
 * that the learner has nothing to interpret against: no reference-style
 * column and no parenthesised range in the row. USyd papers print reference
 * ranges; an item that wants to test recall of a range should be scaffolded
 * by a card that teaches it, not hide the range in a panel.
 */
export function labTableNeedsReferenceColumn(stem: string): boolean {
  if (typeof stem !== 'string' || !stem.includes('|')) return false;
  return extractMarkdownTables(stem).tables.some((table) => {
    if (table.headers.some((header) => REFERENCE_HEADER.test(header))) return false;
    const bareLabRows = table.rows.filter((row) => {
      const [label = '', ...values] = row;
      if (!LAB_ROW_LABEL.test(label.trim())) return false;
      if (!values.some((value) => /\d/.test(value))) return false;
      return !values.some((value) => IN_CELL_REFERENCE.test(value)
        || [...value.matchAll(/\(([^()\n]*)\)/g)].some((match) => isWordThreshold(match[1])));
    });
    return bareLabRows.length >= 2;
  });
}

/**
 * Authored results tables four or more columns wide. The phone review region
 * is ~356px; a four-column panel measured 399px there, cutting the Reference
 * column off behind a horizontal scroll the learner has to discover (owner
 * flag cmx2ev3ap01m67rk8g6z4jy5j, 2026-11-30). The sanctioned form is one
 * three-column table per group with the group label as the first header
 * (e2e/review-results-table-pane.spec.ts). Serial/timepoint panels that need
 * the width stay four-column by reviewed exception
 * (question-bank/_quality-exceptions.json `wideResultsTable`).
 */
export function wideResultsTables(stem: string): number {
  if (typeof stem !== 'string' || !stem.includes('|')) return 0;
  return extractMarkdownTables(stem).tables.filter((table) => table.headers.length >= 4).length;
}
