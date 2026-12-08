export type CardComplexity = 1 | 2 | 3 | 4 | 5;

/**
 * Card Generator - Parses MDX content and extracts cloze-deletion cards
 *
 * This is the main orchestration module. Extraction and validation logic
 * are split into separate files:
 * - card-extractors.ts — MDX component extraction (Mnemonic, KeyPoint, MCQ, etc.)
 * - card-validators.ts — Card quality validation
 *
 * Extraction policy: EXPLICIT Q&A ONLY for KeyPoint/Danger/ClinicalPearl.
 * No auto-blank from bold terms. See card-extractors.ts header for details.
 */

import * as fs from 'fs';
import { logger } from '@/lib/logger';
import * as path from 'path';
import { parseFrontmatter } from './frontmatter';
import { CONTENT_ROTATION_IDS, EXAM_PREP_ROTATION_IDS, resolveModuleRotation } from './rotations';
import { MD2_STAGED_ROTATION_IDS } from './md2-program';
import { parseCiteReference } from './cite-utils';
import { inferSingleSourceSlugFromSourceLines } from './source-registry';
import {authoredCardSet} from './authored-card-sets';

import {
  extractWeekFromFilename,
  extractHeadings,
  extractMnemonicCards,
  extractKeyPointCards,
  extractDangerCards,
  extractClinicalPearlCards,
  splitListAnswerToMultiCloze,
  resetExtractionStats,
  getExtractionStats,
} from './card-extractors';

// Re-export everything from extractors and validators for backward compatibility
export {
  extractWeekFromFilename,
  extractHeadings,
  extractMnemonicCards,
  extractKeyPointCards,
  extractDangerCards,
  extractClinicalPearlCards,
  stripMdxComponents,
  stripCardPrefixes,
  splitListAnswerToMultiCloze,
} from './card-extractors';
export type { Heading } from './card-extractors';

export {
  extractMCQOptions,
  validateCard,
  validateAllCards,
} from './card-validators';
export type { CardQualityIssue } from './card-validators';

export interface GeneratedCard {
  cardType: 'cloze' | 'mcq';
  rotation: string;
  week: number | null;
  sourceFile?: string; // e.g. 'week1-resuscitation'
  sourceComponent: 'Mnemonic' | 'KeyPoint' | 'MCQ' | 'Danger' | 'ClinicalPearl';
  front: string;
  back: string;
  backs?: string[] | null; // Array of answers for multi-cloze one-by-one cards (null after splitter sets to single-blank)
  context?: string;
  imageUrl?: string;
  /** Caption that names the finding and tells the student where to look.
   *  Required whenever imageUrl is set — the harness floor (see
   *  feedback_image_quality_floor + feedback_pedagogy_harness). Authored on
   *  the source <KeyPoint imageCaption="..."> attribute. */
  imageCaption?: string;
  /** 'prompt' = the image is the card stem (image-as-prompt, copyright-tier
   *  only); null/undefined = optional decoration. Authored via
   *  <KeyPoint imageRole="prompt">. Query/gate flag, not a render input. */
  imageRole?: string | null;
  /** Operative video clip, referenced by its stable slug. Resolved to a
   *  VideoClip id at seed time — MDX cannot know the cuid, which is minted when
   *  the media is cut, and the slug survives a re-cut. */
  clipSlug?: string | null;
  /** 'prompt' = the clip IS the card stem (clip-as-prompt, copyright-tier
   *  only). Null/absent = post-reveal teaching demonstration. */
  clipRole?: string | null;
  /** Says where to look without saying what is there. Shown pre-reveal. */
  clipCaption?: string | null;
  /** Exam views this card serves (e.g. ['gsse','neurosurg']). Undefined when
   *  the source declares none — distinct from [], which would clear existing
   *  assignments on a reseed. */
  moduleNodes?: string[];
  crosslinks?: {
    primary?: string;
    related?: string[];
    concepts?: string[];
  } | null;
  topics: string[];
  /**
   * 1 = trivial recall … 5 = board-style vignette.
   *
   * Widened from 1|2|3 on 2026-09-14. See docs/COMPLEXITY_LADDER.md: tiers 4
   * and 5 are the exam rungs, where the item asks for a mechanism after an
   * unscored diagnostic step and every distractor is eliminable on two
   * independent axes.
   */
  complexity: CardComplexity;
  /** Importance for scheduling priority - 1=normal, 2=important, 3=foundational (must-know) */
  importance?: 1 | 2 | 3;
  /** Jurisdiction for filtering - null=universal, 'nsw'|'wa'|'national' = jurisdiction-specific */
  jurisdiction?: string;
  /** Practice locale for AU/US twins - null=universal, 'au'|'us' */
  practiceLocale?: 'au' | 'us';
  /** Citation reference - format: source-slug:doc-id:version#section (e.g. arc:guideline-11.2:2024#adrenaline) */
  cite?: string;
  /** Concept ID for linking jurisdiction variants - cards with same conceptId are the same concept */
  conceptId?: string;
  /** Explicit cluster assignment for authored cards. Validated against Cluster.rotations before seed upsert. */
  clusterId?: string;
  /** Pre-assigned stable identifier (set by the cloze splitter for variants). */
  stableId?: string;
  /** Cloze variant group key (= base card stableId for siblings; null for non-variants). */
  variantGroupId?: string | null;
  /** 0..N-1 index of which blank this variant tests. */
  variantIndex?: number | null;
  /** 'cloze-blank' for v1 variants. */
  variantType?: string | null;
  /** Item-specific MDX expansions, overridden by a reviewed stableId-bound sidecar when present. */
  abbreviations?: Record<string, string> | null;
}

function extractUniqueComponentCites(content: string): string[] {
  const cites = new Set<string>();
  const citeRegex = /\bcite\s*=\s*(["'])(.+?)\1/g;

  let match: RegExpExecArray | null;
  while ((match = citeRegex.exec(content)) !== null) {
    const cite = match[2].trim();
    if (cite) {
      cites.add(cite);
    }
  }

  return [...cites];
}

function getFileCitationSection(filePath: string, rotation: string, filename: string): string {
  const contentDir = path.join(process.cwd(), 'content');
  const relativeToContent = path.relative(contentDir, filePath).replace(/\\/g, '/');
  if (!relativeToContent.startsWith('..')) {
    return relativeToContent;
  }
  return `${rotation}/${filename}`;
}

function toFileLevelCite(citeOrSourceSlug: string, fileCitationSection: string): string {
  const parsed = parseCiteReference(citeOrSourceSlug);
  if (!parsed) {
    return citeOrSourceSlug.trim();
  }
  return parsed.section ? citeOrSourceSlug.trim() : `${parsed.sourceSlug}#${fileCitationSection}`;
}

function inferDefaultCardCite(
  content: string,
  frontmatterCite: unknown,
  fileCitationSection: string
): string | undefined {
  // Mixed-source files can limit citations to components that name their source.
  if (frontmatterCite === false) return undefined;
  if (typeof frontmatterCite === 'string' && frontmatterCite.trim().length > 0) {
    return toFileLevelCite(frontmatterCite, fileCitationSection);
  }

  const uniqueComponentCites = extractUniqueComponentCites(content);
  if (uniqueComponentCites.length === 1) {
    return uniqueComponentCites[0];
  }

  const uniqueComponentSourceSlugs = new Set(
    uniqueComponentCites
      .map((cite) => parseCiteReference(cite)?.sourceSlug)
      .filter((sourceSlug): sourceSlug is string => Boolean(sourceSlug))
  );
  if (uniqueComponentSourceSlugs.size === 1) {
    return toFileLevelCite([...uniqueComponentSourceSlugs][0], fileCitationSection);
  }

  const inferredSourceSlug = inferSingleSourceSlugFromSourceLines(content);
  return inferredSourceSlug ? toFileLevelCite(inferredSourceSlug, fileCitationSection) : undefined;
}

/**
 * Optional file-level curriculum memberships.
 *
 * These are deliberately separate from the descriptive `topic` frontmatter
 * used by content pages. A card may belong to both a broad clinical domain
 * and a Canvas-derived applied-teaching unit, so curriculumTopics are merged
 * with (rather than substituted for) the component/heading topics extracted
 * from MDX.
 */
function parseCurriculumTopics(value: unknown, filePath: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error(`curriculumTopics must be an array in ${filePath}`);
  }

  const topics = value.map((topic, index) => {
    if (typeof topic !== 'string' || topic.trim().length === 0) {
      throw new Error(`curriculumTopics[${index}] must be a non-empty string in ${filePath}`);
    }
    return topic.trim();
  });
  return [...new Set(topics)];
}

/**
 * Parse a single MDX file and extract all cards
 */
export function parseContentFile(
  filePath: string,
  rotation: string
): GeneratedCard[] {
  const rawContent = fs.readFileSync(filePath, 'utf-8');
  const { data, content } = parseFrontmatter(rawContent);
  const filename = path.basename(filePath);
  const sourceFile = path.basename(filePath, path.extname(filePath));
  const week = extractWeekFromFilename(filename);
  const headings = extractHeadings(content);
  const fileCitationSection = getFileCitationSection(filePath, rotation, filename);
  const defaultCite = inferDefaultCardCite(content, data.cite, fileCitationSection);
  const curriculumTopics = parseCurriculumTopics(data.curriculumTopics, filePath);

  const cards: GeneratedCard[] = [];

  // Extract from each component type
  cards.push(...authoredCardSet(data.cardSet,rotation,sourceFile));
  cards.push(...extractMnemonicCards(content, rotation, week, headings));
  cards.push(...extractKeyPointCards(content, rotation, week, headings));
  cards.push(...extractDangerCards(content, rotation, week, headings));
  cards.push(...extractClinicalPearlCards(content, rotation, week, headings));

  // Post-process: auto-split list answers into multi-cloze
  // Enrich cards with reference ranges where appropriate and add sourceFile
  return cards.map((card) => {
    const split = splitListAnswerToMultiCloze(card);
    const processed = split
      ? { ...card, front: split.front, back: split.back, backs: split.backs }
      : card;
    return {
      ...processed,
      sourceFile,
      cite: processed.cite ?? defaultCite,
      topics: [...new Set([...processed.topics, ...curriculumTopics])],
    };
  });
}

/**
 * Parse all content files for a rotation
 */
export function parseRotationContent(
  contentDir: string,
  rotation: string
): GeneratedCard[] {
  const cards: GeneratedCard[] = [];

  if (!fs.existsSync(contentDir)) {
    logger.warn('Content directory not found', { contentDir });
    return cards;
  }

  const files = fs.readdirSync(contentDir).filter(f => f.endsWith('.mdx'));

  for (const file of files) {
    const filePath = path.join(contentDir, file);
    cards.push(...parseContentFile(filePath, rotation));
  }

  return cards;
}

/** One MDX file the seed reads, and the rotation its cards are seeded under. */
export interface ContentSourceFile {
  filePath: string;
  rotation: string;
}

function listRotationFiles(contentDir: string, rotation: string): ContentSourceFile[] {
  if (!fs.existsSync(contentDir)) {
    logger.warn('Content directory not found', { contentDir });
    return [];
  }
  return fs.readdirSync(contentDir)
    .filter((f) => f.endsWith('.mdx'))
    .map((file) => ({ filePath: path.join(contentDir, file), rotation }));
}

/**
 * Rotations a dry run or a reviewed, scoped publication asks the generator to
 * read although the canonical seed does not: `MD3_STAGED_ROTATIONS=a,b`. Only
 * the MD2 staged block rotations may be named; anything else throws, so a typo
 * (or a live rotation) can never be mistaken for "nothing to read". Unset, the
 * canonical `db:seed` reads none of them.
 */
export function stagedRotationIdsFromEnv(env: Record<string, string | undefined> = process.env): string[] {
  const requested = (env.MD3_STAGED_ROTATIONS ?? '').split(',').map((r) => r.trim()).filter(Boolean);
  const unknown = requested.filter((r) => !MD2_STAGED_ROTATION_IDS.includes(r));
  if (unknown.length > 0) {
    throw new Error(
      `MD3_STAGED_ROTATIONS names rotation(s) that are not staged: ${unknown.join(', ')}. ` +
      `Staged rotations: ${MD2_STAGED_ROTATION_IDS.join(', ')}`,
    );
  }
  return [...new Set(requested)];
}

/**
 * Every MDX file `parseAllContent` reads, in its order, with the rotation each
 * is parsed under. Exported so a caller that needs a card's SOURCE PATH (the
 * Cohort mirror's rights layer) sees exactly the seed's cards and stableIds.
 */
export function listContentSourceFiles(baseContentDir: string): ContentSourceFile[] {
  const files: ContentSourceFile[] = [];
  for (const rotation of CONTENT_ROTATION_IDS) {
    files.push(...listRotationFiles(path.join(baseContentDir, rotation), rotation));
  }

  // USMLE Step content lives at content/usmle/step1/ (nested, not flat like rotations)
  // The main loop tries content/usmle-step1/ (doesn't exist), so handle the real path here.
  const usmleStep1Dir = path.join(baseContentDir, 'usmle', 'step1');
  if (fs.existsSync(usmleStep1Dir)) {
    files.push(...listRotationFiles(usmleStep1Dir, 'usmle-step1'));
  }

  // Also process deep-dives (assign to critical-care rotation)
  const deepDivesDir = path.join(baseContentDir, 'deep-dives');
  if (fs.existsSync(deepDivesDir)) {
    files.push(...listRotationFiles(deepDivesDir, 'critical-care'));
  }

  // Anki-imported decks live in <rotation>/anki-imports*/ (auto-generated by
  // scripts/anki-import/ — e.g. anki-imports/, anki-imports-y3g/). Pick up
  // every anki-imports* subdir under the parent rotation so they join the
  // normal seed pipeline.
  for (const rotation of CONTENT_ROTATION_IDS) {
    const rotationDir = path.join(baseContentDir, rotation);
    if (!fs.existsSync(rotationDir)) continue;
    const ankiSubdirs = fs.readdirSync(rotationDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name.startsWith('anki-imports'))
      .map((d) => d.name);
    for (const sub of ankiSubdirs) {
      files.push(...listRotationFiles(path.join(rotationDir, sub), rotation));
    }
  }

  // Process Year 1/Year 2 KAT exam prep content
  for (const rotation of EXAM_PREP_ROTATION_IDS) {
    const examDir = path.join(baseContentDir, rotation);
    if (fs.existsSync(examDir)) {
      files.push(...listRotationFiles(examDir, rotation));
    }
  }

  // Staged rotations (unreviewed imports): read only when named explicitly.
  for (const rotation of stagedRotationIdsFromEnv()) {
    files.push(...listRotationFiles(path.join(baseContentDir, rotation), rotation));
  }

  // Process modules/ directory (cross-institution, cross-year content)
  const modulesDir = path.join(baseContentDir, 'modules');
  if (fs.existsSync(modulesDir)) {
    const disciplines = fs.readdirSync(modulesDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);

    for (const discipline of disciplines) {
      const disciplineDir = path.join(modulesDir, discipline);
      const years = fs.readdirSync(disciplineDir, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);

      for (const year of years) {
        const yearDir = path.join(disciplineDir, year);
        files.push(...listRotationFiles(yearDir, resolveModuleRotation(year, discipline)));
      }
    }
  }
  return files;
}

/**
 * Parse all rotations and return all cards
 */
export function parseAllContent(baseContentDir: string): GeneratedCard[] {
  resetExtractionStats();
  const cards: GeneratedCard[] = [];
  for (const { filePath, rotation } of listContentSourceFiles(baseContentDir)) {
    cards.push(...parseContentFile(filePath, rotation));
  }

  // Log extraction stats for pipeline transparency
  const stats = getExtractionStats();
  const totalSkipped = stats.keyPointSkipped + stats.dangerSkipped + stats.clinicalPearlSkipped;
  if (totalSkipped > 0) {
    logger.info('Teaching-only components skipped (no Q&A format)', {
      keyPoint: `${stats.keyPointTotal - stats.keyPointSkipped}/${stats.keyPointTotal} generated cards`,
      danger: `${stats.dangerTotal - stats.dangerSkipped}/${stats.dangerTotal} generated cards`,
      clinicalPearl: `${stats.clinicalPearlTotal - stats.clinicalPearlSkipped}/${stats.clinicalPearlTotal} generated cards`,
      totalSkipped,
    });
  }

  // Surface context-quality violations so they're visible at every seed.
  // These are non-fatal here (the systemic audit owns the hard gate), but the
  // raw counts make regressions obvious — a new MDX commit that introduces
  // 50 missing-context cards should be impossible to miss.
  const ctxViolations = stats.clozeMissingContext + stats.clozeStubContext + stats.clozeRestatesAnswer;
  if (ctxViolations > 0) {
    logger.warn('Cloze cards with substandard context (run audit:systemic for details)', {
      missingContext: stats.clozeMissingContext,
      stubContext: stats.clozeStubContext,
      restatesAnswer: stats.clozeRestatesAnswer,
      total: ctxViolations,
    });
  }

  return cards;
}
