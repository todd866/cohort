import fs from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { afterEach, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';
import {
  PUBLIC_API_ROUTE_PATHS,
  PUBLIC_APP_HANDLER_ROUTE_PATHS,
  PUBLIC_APP_SHELL_PATHS,
  PUBLIC_METADATA_ROUTE_PATHS,
  PUBLIC_PAGE_ROUTE_PATHS,
  PROTECTED_PUBLIC_FALLBACKS,
  LEARNER_IDENTIFIER_DIGESTS,
  auditDistributionBoundary,
  exportDistribution,
  findLearnerIdentifierInLine,
  loadDistributionPolicy,
  parseDistributionArgs,
  writeReviewedPathManifest,
} from './distribution';

const temporaryRoots: string[] = [];

function fixture(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'md3-foss-boundary-test-'));
  temporaryRoots.push(root);
  fs.mkdirSync(path.join(root, 'app'), { recursive: true });
  fs.mkdirSync(path.join(root, 'open-content/usmle/step1'), { recursive: true });
  fs.mkdirSync(path.join(root, 'foss'), { recursive: true });
  fs.writeFileSync(path.join(root, 'app/index.ts'), 'export const value = 1;\n');
  fs.writeFileSync(
    path.join(root, 'open-content/usmle/step1/item.json'),
    '{"licence":"CC-BY-4.0"}\n',
  );
  fs.writeFileSync(
    path.join(root, 'open-content/usmle/step1/sources.json'),
    `${JSON.stringify({
      sources: [
        {
          id: 'government-source',
          canonicalUrl: 'https://example.gov/source',
          attribution: 'U.S. Government fixture',
          licence: {
            cls: 'foss',
            id: 'us-gov',
            url: 'https://example.gov/rights',
          },
          passages: [{
            id: 'government-passage',
            locator: 'Fixture section',
            quote: 'An exact government fixture passage.',
          }],
        },
        {
          id: 'cc-source',
          canonicalUrl: 'https://example.org/source',
          attribution: 'CC BY fixture',
          licence: {
            cls: 'foss',
            id: 'cc-by-4.0',
            url: 'https://creativecommons.org/licenses/by/4.0/',
          },
          passages: [{
            id: 'cc-passage',
            locator: 'Fixture section',
            quote: 'An exact Creative Commons fixture passage.',
          }],
        },
      ],
    })}\n`,
  );
  fs.writeFileSync(path.join(root, 'LICENSE'), 'MIT fixture\n');
  fs.writeFileSync(path.join(root, 'foss/distribution-paths.txt'), '');
  fs.writeFileSync(path.join(root, 'foss/distribution-policy.json'), `${JSON.stringify({
    schemaVersion: 1,
    pathManifest: 'foss/distribution-paths.txt',
    includeRoots: ['app', 'open-content/usmle/step1'],
    includeFiles: [
      'LICENSE',
      'foss/distribution-paths.txt',
      'foss/distribution-policy.json',
    ],
    excludePrefixes: [],
    excludeFiles: ['app/generated-fallback.json'],
    forbiddenPrefixes: ['content', 'question-bank', 'audit', 'data'],
    allowedTextExtensions: ['', '.css', '.json', '.md', '.mjs', '.prisma', '.sh', '.sql', '.ts', '.tsx', '.txt'],
    allowedBinaryFiles: [],
    licenceOverrides: [{
      path: 'open-content/usmle/step1/sources.json',
      licence: 'MIXED-PER-SOURCE',
    }],
    generatedTextFiles: [{
      path: 'app/generated-fallback.json',
      text: '{}\n',
      licence: 'MIT',
    }],
    maximumFileBytes: 1_000_000,
  }, null, 2)}\n`);
  return root;
}

afterEach(() => {
  for (const root of temporaryRoots.splice(0)) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

describe('FOSS distribution boundary', () => {
  it('replaces private card abbreviation maps with an empty public implementation', () => {
    const policy = loadDistributionPolicy(process.cwd());
    const replacement = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/card-abbreviations.ts',
    );
    expect(replacement).toBeDefined();
    expect(replacement?.text).toContain("export const CARD_ABBREVIATIONS_PATH = '';");
    expect(replacement?.text).toContain('return { version: 1, cards: {} };');
    expect(replacement?.text).toContain('return 0;');
    expect(replacement?.text).not.toContain('fs.readFileSync');
    expect(replacement?.text).not.toContain('card-abbreviations.json');
    expect(replacement?.text).not.toMatch(/Rapid Sequence Intubation|Ventricular Fibrillation/);
    expect(PROTECTED_PUBLIC_FALLBACKS).toContainEqual(expect.objectContaining({
      path: 'src/lib/card-abbreviations.ts',
      licence: 'MIT',
    }));
  });

  it('keeps private exam content out while allowing only generic session storage and progress helpers', () => {
    const root = process.cwd();
    const policy = loadDistributionPolicy(root);
    const reviewed = fs.readFileSync(path.join(root, policy.pathManifest), 'utf8').split(/\r?\n/);
    const privatePrefixes = [
      'src/app/api/exam-papers',
      // The public practice paper is md3's: its paper file lives under the
      // forbidden content/ root and its page is already under practice-exam.
      'src/app/api/practice-exam',
      'src/app/practice-exam',
      'src/app/practice-exams',
      'src/components/exam-paper',
      'src/components/practice-exam',
      'src/lib/exam-paper',
      'src/lib/practice-exam',
    ];

    expect(policy.excludePrefixes).toEqual(expect.arrayContaining([
      ...privatePrefixes,
      'open-content/modules/original-card-drafts',
    ]));
    expect(policy.includeFiles).toEqual(expect.arrayContaining([
      'open-content/anatomy-scaffolds/focus-figures/manifest.json',
      'open-content/anatomy-scaffolds/source-figures/manifest.json',
    ]));
    expect(policy.excludeFiles).toEqual(expect.arrayContaining([
      'open-content/anatomy-scaffolds/focus-figures/heart-valves-focus.png',
      'open-content/anatomy-scaffolds/focus-figures/hip-bone-focus.png',
      'open-content/anatomy-scaffolds/focus-figures/lungs-focus.png',
    ]));
    expect(reviewed).toContain('prisma/schema/exam-paper.prisma');
    expect(reviewed).toContain('prisma/migrations/20260921090000_exam_paper_sessions/migration.sql');
    expect(reviewed).toContain('src/lib/study/progress-pool.ts');
    expect(reviewed.some((entry) => privatePrefixes.some((prefix) => (
      entry === prefix || entry.startsWith(`${prefix}/`)
    )))).toBe(false);
    expect(reviewed.some((entry) => entry.startsWith('open-content/modules/original-card-drafts/'))).toBe(false);

    const publicPackage = JSON.parse(
      policy.generatedTextFiles.find((entry) => entry.path === 'package.json')!.text,
    ) as { scripts: Record<string, string> };
    const publicEnvironment = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
    const reviewUi = fs.readFileSync(path.join(root, 'src/components/review/UnifiedReview.tsx'), 'utf8');
    expect(Object.values(publicPackage.scripts).some((script) => script.includes('exam:check'))).toBe(false);
    expect(publicPackage.scripts.prebuild).toContain('images:index');
    expect(publicEnvironment).not.toContain('NEXT_PUBLIC_PRACTICE_EXAMS_ENABLED');
    expect(reviewUi).toContain('process.env.NEXT_PUBLIC_PRACTICE_EXAMS_ENABLED === "true"');
  });

  it('allows a larger reviewed binary only through its exact per-file cap and hash', () => {
    const root = fixture();
    const policyPath = path.join(root, 'foss/distribution-policy.json');
    const raw = JSON.parse(fs.readFileSync(policyPath, 'utf8'));
    const bytes = Buffer.alloc(raw.maximumFileBytes + 1, 7);
    fs.writeFileSync(path.join(root, 'app/original.png'), bytes);
    raw.allowedBinaryFiles.push({
      path: 'app/original.png',
      sha256: createHash('sha256').update(bytes).digest('hex'),
      licence: 'MIT',
      notice: 'LICENSE',
      maximumFileBytes: bytes.length,
    });
    fs.writeFileSync(policyPath, JSON.stringify(raw));
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    expect(auditDistributionBoundary(root, policy).ok).toBe(true);

    // The global bound still protects every other candidate, and a larger or
    // merely different asset cannot inherit the original's exact permission.
    fs.writeFileSync(path.join(root, 'app/unreviewed.txt'), 'a'.repeat(bytes.length));
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(expect.objectContaining({
      code: 'file-too-large', path: 'app/unreviewed.txt',
    }));
    fs.writeFileSync(path.join(root, 'app/original.png'), Buffer.concat([bytes, Buffer.from([8])]));
    const issues = auditDistributionBoundary(root, policy).issues;
    expect(issues).toContainEqual(expect.objectContaining({ code: 'file-too-large', path: 'app/original.png' }));
    expect(issues).toContainEqual(expect.objectContaining({ code: 'third-party-binary-hash-mismatch', path: 'app/original.png' }));
  });

  it.each([0, -1, 1.5, '3000000', Number.MAX_SAFE_INTEGER + 1])(
    'rejects an invalid per-binary size cap %s', (maximumFileBytes) => {
      const root = fixture();
      const policyPath = path.join(root, 'foss/distribution-policy.json');
      const raw = JSON.parse(fs.readFileSync(policyPath, 'utf8'));
      raw.allowedBinaryFiles.push({ path: 'app/original.png', sha256: 'a'.repeat(64), licence: 'MIT', notice: 'LICENSE', maximumFileBytes });
      fs.writeFileSync(policyPath, JSON.stringify(raw));
      expect(() => loadDistributionPolicy(root)).toThrow(/maximumFileBytes/);
    },
  );

  it('limits source-tree mode to non-mutating audits', () => {
    expect(parseDistributionArgs(['--source-tree', '--json'])).toEqual({
      action: 'audit',
      exportPath: null,
      json: true,
      sourceTree: true,
    });
    expect(() => parseDistributionArgs(['--source-tree', '--write-paths']))
      .toThrow(/valid only for an audit/i);
    expect(() => parseDistributionArgs(['--source-tree', '--export', '/tmp/export']))
      .toThrow(/valid only for an audit/i);
  });

  it('audits a reviewed manifest and classifies only the open corpus as content', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);

    const report = auditDistributionBoundary(root, policy);

    expect(report.ok).toBe(true);
    expect(report.issues).toEqual([]);
    expect(report.fileCount).toBe(7);
    expect(report.licenseCounts).toEqual({
      'CC-BY-4.0': 1,
      MIT: 5,
      'MIXED-PER-SOURCE': 1,
    });
  });

  it('preserves an exact CC BY-SA classification in the export manifest', () => {
    const root = fixture();
    const policyPath = path.join(root, 'foss/distribution-policy.json');
    const raw = JSON.parse(fs.readFileSync(policyPath, 'utf8')) as {
      licenceOverrides: Array<{ path: string; licence: string }>;
    };
    raw.licenceOverrides.push({
      path: 'open-content/usmle/step1/item.json',
      licence: 'CC-BY-SA-4.0',
    });
    fs.writeFileSync(policyPath, `${JSON.stringify(raw, null, 2)}\n`);

    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    const report = auditDistributionBoundary(root, policy);

    expect(report.ok).toBe(true);
    expect(report.licenseCounts).toEqual({
      'CC-BY-SA-4.0': 1,
      MIT: 5,
      'MIXED-PER-SOURCE': 1,
    });
  });

  it('atomically replaces the reviewed path lock without leaving a temp file', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    const lockPath = path.join(root, policy.pathManifest);
    fs.writeFileSync(lockPath, 'stale/path.ts\n');

    const report = writeReviewedPathManifest(root, policy);

    expect(report.ok).toBe(true);
    expect(fs.readFileSync(lockPath, 'utf8')).toContain('app/index.ts\n');
    expect(
      fs.readdirSync(path.dirname(lockPath))
        .filter((name) => name.startsWith(`.${path.basename(lockPath)}.tmp-`)),
    ).toEqual([]);
  });

  it('refreshes a public source lock even when its embedded export manifest is stale', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    const output = path.join(
      os.tmpdir(),
      `md3-foss-stale-manifest-write-${process.pid}-${Date.now()}`,
    );
    temporaryRoots.push(output);
    exportDistribution(root, policy, output);
    fs.writeFileSync(path.join(output, 'app/new.ts'), 'export const added = true;\n');
    const exportedPolicy = loadDistributionPolicy(output);

    const report = writeReviewedPathManifest(output, exportedPolicy);

    expect(report.ok).toBe(true);
    expect(fs.readFileSync(path.join(output, exportedPolicy.pathManifest), 'utf8'))
      .toContain('app/new.ts\n');
    expect(auditDistributionBoundary(output, exportedPolicy, {
      verifyExistingExportManifest: false,
    }).ok).toBe(true);
    expect(auditDistributionBoundary(output, exportedPolicy).issues).toContainEqual(
      expect.objectContaining({ code: 'export-manifest-mismatch' }),
    );
  });

  it('re-exports a stale public source only after a new candidate enters the path lock', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    const published = path.join(
      os.tmpdir(),
      `md3-foss-published-source-${process.pid}-${Date.now()}`,
    );
    const refreshed = `${published}-refreshed`;
    temporaryRoots.push(published, refreshed);
    exportDistribution(root, policy, published);
    fs.writeFileSync(path.join(published, 'app/new.ts'), 'export const added = true;\n');
    const publishedPolicy = loadDistributionPolicy(published);

    expect(() => exportDistribution(published, publishedPolicy, refreshed))
      .toThrow(/boundary audit failed/i);
    expect(fs.existsSync(refreshed)).toBe(false);

    writeReviewedPathManifest(published, publishedPolicy);
    exportDistribution(published, publishedPolicy, refreshed);

    expect(fs.readFileSync(path.join(refreshed, 'app/new.ts'), 'utf8'))
      .toBe('export const added = true;\n');
    expect(auditDistributionBoundary(refreshed).ok).toBe(true);
  });

  it('does not let a stale receipt bypass unsafe selected source', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    const published = path.join(
      os.tmpdir(),
      `md3-foss-unsafe-source-${process.pid}-${Date.now()}`,
    );
    const refused = `${published}-refused`;
    temporaryRoots.push(published, refused);
    exportDistribution(root, policy, published);
    const credential = ['sk-proj', 'abcdefghijklmnopqrstuvwxyz0123456789'].join('-');
    fs.writeFileSync(
      path.join(published, 'app/unsafe.ts'),
      `export const credential = '${credential}';\n`,
    );
    const lockPath = path.join(published, policy.pathManifest);
    const reviewedPaths = fs.readFileSync(lockPath, 'utf8').trim().split('\n');
    reviewedPaths.push('app/unsafe.ts');
    fs.writeFileSync(lockPath, `${reviewedPaths.sort().join('\n')}\n`);
    const publishedPolicy = loadDistributionPolicy(published);

    expect(() => exportDistribution(published, publishedPolicy, refused))
      .toThrow(/boundary audit failed/i);
    expect(fs.existsSync(refused)).toBe(false);
    expect(auditDistributionBoundary(published, publishedPolicy, {
      verifyExistingExportManifest: false,
    }).issues).toContainEqual(expect.objectContaining({
      code: 'credential-shaped-text',
      path: 'app/unsafe.ts',
    }));
  });

  it('flags a home directory on disk but not a /home/ segment inside a web URL', () => {
    const root = fixture();
    const filePath = path.join(root, 'app/links.ts');
    fs.writeFileSync(filePath, "export const guideline = 'https://resus.org.au/home/first-aid/';\n");
    const policy = loadDistributionPolicy(root);
    expect(writeReviewedPathManifest(root, policy).ok).toBe(true);

    // Assembled at runtime so this shipped test file is not itself a home-path hit.
    const home = ['/ho', 'me/alice/'].join('');
    const users = ['/Us', 'ers/alice/'].join('');
    for (const local of [`'${home}notes.md'`, `'${users}notes.md'`, `'file://${users}notes.md'`]) {
      fs.writeFileSync(filePath, `export const local = ${local};\n`);
      expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
        expect.objectContaining({ code: 'credential-shaped-text', path: 'app/links.ts' }),
      );
    }
  });

  it('fails closed when a candidate is added or a reviewed path disappears', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);

    fs.writeFileSync(path.join(root, 'app/new.ts'), 'export const newValue = 2;\n');
    let report = auditDistributionBoundary(root, policy);
    expect(report.ok).toBe(false);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: 'unreviewed-candidate',
      path: 'app/new.ts',
    }));

    fs.rmSync(path.join(root, 'app/index.ts'));
    report = auditDistributionBoundary(root, policy);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: 'reviewed-path-missing',
      path: 'app/index.ts',
    }));
  });

  it('requires tests under included roots to be explicitly allowlisted', () => {
    const root = fixture();
    const unlistedTest = 'app/private-course.test.ts';
    fs.writeFileSync(
      path.join(root, unlistedTest),
      "it('contains private fixtures', () => undefined);\n",
    );
    const policy = loadDistributionPolicy(root);

    let report = writeReviewedPathManifest(root, policy);
    expect(report.ok).toBe(true);
    expect(fs.readFileSync(path.join(root, policy.pathManifest), 'utf8'))
      .not.toContain(`${unlistedTest}\n`);

    policy.includeFiles.push(unlistedTest);
    report = writeReviewedPathManifest(root, policy);
    expect(report.ok).toBe(true);
    expect(fs.readFileSync(path.join(root, policy.pathManifest), 'utf8'))
      .toContain(`${unlistedTest}\n`);
  });

  it('rejects forbidden reviewed paths, symlinks, binaries, and credentials', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'md3-foss-boundary-outside-'));
    temporaryRoots.push(outside);

    fs.appendFileSync(path.join(root, policy.pathManifest), 'content/legacy.mdx\n');
    fs.symlinkSync(path.join(root, 'LICENSE'), path.join(root, 'app/link.ts'));
    fs.writeFileSync(path.join(outside, 'through.ts'), 'export const escaped = true;\n');
    fs.symlinkSync(outside, path.join(root, 'linked'));
    policy.includeFiles.push('linked/through.ts');
    fs.writeFileSync(path.join(root, 'app/blob.bin'), Buffer.from([0, 1, 2]));
    const credential = ['sk-proj', 'abcdefghijklmnopqrstuvwxyz0123456789'].join('-');
    fs.writeFileSync(path.join(root, 'app/credential.ts'), `export const credential = '${credential}';\n`);
    fs.writeFileSync(
      path.join(root, 'app/self-exempting.ts'),
      `export const credential = '${credential}'; // secret-scan: allow\n`,
    );
    fs.writeFileSync(
      path.join(root, 'app/personal.ts'),
      `export const owner = '${['private.person', 'rights-scan.invalid'].join('@')}';\n`,
    );

    const report = auditDistributionBoundary(root, policy);
    const codes = new Set(report.issues.map((issue) => issue.code));
    expect(codes.has('forbidden-reviewed-path')).toBe(true);
    expect(codes.has('selected-symlink')).toBe(true);
    expect(codes.has('unsupported-file-type')).toBe(true);
    expect(codes.has('credential-shaped-text')).toBe(true);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: 'credential-shaped-text',
      path: 'app/self-exempting.ts',
    }));
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: 'credential-shaped-text',
      path: 'app/personal.ts',
    }));
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: 'selected-symlink',
      path: 'linked/through.ts',
    }));
  });

  it('screens learner identifiers by digest with whole-word, case-insensitive matching', () => {
    // The real screened identifiers are covered by an unshipped test; publishing
    // them as fixtures would publish the names this detector exists to withhold.
    // A synthetic identifier exercises the same matcher.
    const digest = (value: string) => createHash('sha256').update(value).digest('hex');
    const digests = new Map([
      [digest('plantedlearner'), 'planted-name'],
      [digest('planted.handle'), 'planted-handle'],
    ]);
    expect(findLearnerIdentifierInLine('export const learner = "PlantedLearner";', digests))
      .toBe('planted-name');
    expect(findLearnerIdentifierInLine('// reported by plantedlearner\'s account', digests))
      .toBe('planted-name');
    expect(findLearnerIdentifierInLine('mail planted.handle@example.invalid', digests))
      .toBe('planted-handle');
    expect(findLearnerIdentifierInLine('a.planted.handle.b', digests)).toBe('planted-handle');
    expect(findLearnerIdentifierInLine('plantedlearners plantedlearner_x xplantedlearner', digests))
      .toBeNull();
    expect(findLearnerIdentifierInLine('planted handle', digests)).toBeNull();
  });

  it('publishes only digests for the screened learner identifiers', () => {
    expect(LEARNER_IDENTIFIER_DIGESTS.size).toBeGreaterThan(0);
    for (const [key] of LEARNER_IDENTIFIER_DIGESTS) {
      expect(key).toMatch(/^[a-f0-9]{64}$/);
    }
  });

  it('rejects a generated fallback that collides with a copied file', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    policy.generatedTextFiles.push({
      path: 'app/index.ts',
      text: 'export const replacement = true;\n',
      licence: 'MIT',
    });

    const report = auditDistributionBoundary(root, policy);
    expect(report.ok).toBe(false);
    expect(report.issues).toContainEqual(expect.objectContaining({
      code: 'generated-path-collision',
      path: 'app/index.ts',
    }));
  });

  it('rejects case-folded and ancestor generated-path collisions', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    policy.generatedTextFiles.push(
      {
        path: 'app/Generated-Fallback.json',
        text: '{}\n',
        licence: 'MIT',
      },
      {
        path: 'app/tree',
        text: 'parent\n',
        licence: 'MIT',
      },
      {
        path: 'app/tree/child.json',
        text: '{}\n',
        licence: 'MIT',
      },
    );

    const issues = auditDistributionBoundary(root, policy).issues;
    expect(issues).toContainEqual(expect.objectContaining({
      code: 'generated-path-collision',
      path: 'app/Generated-Fallback.json',
    }));
    expect(issues).toContainEqual(expect.objectContaining({
      code: 'generated-path-collision',
      path: 'app/tree',
    }));
  });

  it('pins dataset-free generated adapters for embedded teaching-data paths', () => {
    const root = process.cwd();
    const policy = loadDistributionPolicy(root);
    const fallback = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/content-index.ts',
    );
    expect(fallback).toBeDefined();
    fallback!.text += '// unexpected course-derived teaching data\n';
    const copiedRotationIndex = policy.excludeFiles.indexOf('src/lib/rotation-metadata.json');
    expect(copiedRotationIndex).toBeGreaterThanOrEqual(0);
    policy.excludeFiles.splice(copiedRotationIndex, 1);

    const issues = auditDistributionBoundary(root, policy, {
      verifyExistingExportManifest: false,
    }).issues;
    expect(issues).toContainEqual(expect.objectContaining({
      code: 'non-foss-source-text',
      path: 'src/lib/content-index.ts',
    }));
    expect(issues).toContainEqual(expect.objectContaining({
      code: 'non-foss-source-text',
      path: 'src/lib/rotation-metadata.json',
    }));
    // This assertion deliberately walks the checked-in distribution rather
    // than a toy fixture, so its cost scales with the reviewed artifact.
  }, 30_000);

  it('pins the neutral public prep provider and excludes private readiness adapters', () => {
    const root = process.cwd();
    const policy = loadDistributionPolicy(root);
    expect(policy.excludeFiles).toEqual(expect.arrayContaining([
      'src/lib/study/session-prep-blend.server.ts',
      'src/lib/study/session-prep-events.ts',
      'src/lib/study/session-prep-readiness.ts',
      'src/lib/study/session-prep-snapshot.ts',
    ]));
    const fallback = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/study/session-prep-blend.server.ts',
    )!;
    expect(fallback.text).toContain('return null;');
    fallback.text += '// unexpected private preparation data\n';
    expect(auditDistributionBoundary(root, policy, {
      verifyExistingExportManifest: false,
    }).issues).toContainEqual(expect.objectContaining({
      code: 'non-foss-source-text',
      path: fallback.path,
    }));
  }, 30_000);

  it('requires every exported source to use an accepted FOSS licence record', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    const sourcesPath = path.join(root, 'open-content/usmle/step1/sources.json');

    fs.writeFileSync(sourcesPath, `${JSON.stringify({
      sources: [{
        attribution: 'Unknown-rights fixture',
        licence: {
          cls: 'unknown',
          id: 'unknown',
          url: 'https://example.test/rights',
        },
      }],
    })}\n`);
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({
        code: 'non-foss-source-text',
        path: 'open-content/usmle/step1/sources.json',
      }),
    );

    fs.writeFileSync(sourcesPath, `${JSON.stringify({
      sources: [{
        attribution: 'Invented licence fixture',
        licence: {
          cls: 'foss',
          id: 'invented-open-terms',
          url: 'https://example.test/rights',
        },
      }],
    })}\n`);
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({
        code: 'invalid-per-source-rights',
        path: 'open-content/usmle/step1/sources.json',
      }),
    );
  });

  it('requires an exact reviewed licence override for each selected authored document', () => {
    const root = fixture();
    fs.mkdirSync(path.join(root, 'docs'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'docs/unreviewed.md'),
      '# Unreviewed document\n',
    );
    const policy = loadDistributionPolicy(root);
    policy.includeFiles.push('docs/unreviewed.md');

    expect(() => writeReviewedPathManifest(root, policy)).toThrow(
      /non-foss-source-text:docs\/unreviewed\.md/,
    );

    policy.licenceOverrides.push({
      path: 'docs/unreviewed.md',
      licence: 'CC-BY-4.0',
    });
    const report = writeReviewedPathManifest(root, policy);

    expect(report.ok).toBe(true);
    expect(report.issues).toEqual([]);
    expect(report.licenseCounts['CC-BY-4.0']).toBe(2);
  });

  it('rejects licensed monographs even when the export includes no dependent questions', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    const file = 'open-content/usmle/step1/sources.json';
    const registry = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
    registry.sources[0].canonicalUrl = 'https://medlineplus.gov/druginfo/meds/example.html';
    fs.writeFileSync(path.join(root, file), JSON.stringify(registry));
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({ code: 'invalid-open-content-rights', path: file }),
    );
  });

  it('requires every exported question to resolve to the exact registered passage and licence', () => {
    const root = fixture();
    const questionPath = path.join(
      root,
      'open-content/usmle/step1/questions/domain/item.json',
    );
    fs.mkdirSync(path.dirname(questionPath), { recursive: true });
    const question = {
      cite: 'government-source#government-passage',
      publicUsmle: {
        itemText: { licence: 'CC-BY-4.0', attribution: 'Fixture contributors' },
        evidence: {
          kind: 'passage',
          sourceId: 'government-source',
          passageId: 'government-passage',
          licence: { cls: 'foss', id: 'us-gov' },
        },
      },
    };
    fs.writeFileSync(questionPath, `${JSON.stringify(question)}\n`);
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    expect(auditDistributionBoundary(root, policy).ok).toBe(true);

    question.publicUsmle.evidence.passageId = 'unregistered-passage';
    fs.writeFileSync(questionPath, `${JSON.stringify(question)}\n`);
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({
        code: 'invalid-open-content-rights',
        path: 'open-content/usmle/step1/questions/domain/item.json',
      }),
    );
  });

  it('requires every exported Cohort module question to carry CC BY item rights and an unquoted reference', () => {
    const root = fixture();
    const questionPath = path.join(root, 'open-content/modules/questions/paeds/q-0123456789ab.v1.json');
    fs.mkdirSync(path.dirname(questionPath), { recursive: true });
    const question = {
      publicModule: {
        itemText: { licence: 'CC-BY-4.0', attribution: 'MD3 contributors' },
        evidence: { kind: 'reference', sourceId: 'rch-fever' } as Record<string, unknown>,
      },
    };
    fs.writeFileSync(questionPath, `${JSON.stringify(question)}\n`);
    const policy = loadDistributionPolicy(root);
    policy.includeRoots.push('open-content/modules');
    const manifest = writeReviewedPathManifest(root, policy);
    expect(manifest.ok).toBe(true);
    // Selected, so the clean pass below is a verdict on this file, not on its absence.
    expect(fs.readFileSync(path.join(root, policy.pathManifest), 'utf8'))
      .toContain('open-content/modules/questions/paeds/q-0123456789ab.v1.json');
    expect(auditDistributionBoundary(root, policy).ok).toBe(true);

    // A guideline cited as a reference may be readable-not-redistributable, so its words never ship.
    question.publicModule.evidence.quote = 'Infants under 3 months need a full septic screen';
    fs.writeFileSync(questionPath, `${JSON.stringify(question)}\n`);
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({
        code: 'invalid-open-content-rights',
        path: 'open-content/modules/questions/paeds/q-0123456789ab.v1.json',
      }),
    );

    fs.writeFileSync(questionPath, `${JSON.stringify({ stem: 'no envelope' })}\n`);
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({ code: 'invalid-open-content-rights' }),
    );
  });

  it('covers authored original questions and excludes the private draft lane', () => {
    const root = fixture();
    const sourcePath = path.join(root, 'open-content/modules/original-question-sources/anatomy/regional.json');
    const questionPath = path.join(root, 'open-content/modules/original-questions/anatomy/q-test.v1.json');
    const draftPath = path.join(root, 'open-content/modules/original-card-drafts/anatomy/draft.json');
    fs.mkdirSync(path.dirname(sourcePath), { recursive: true });
    fs.mkdirSync(path.dirname(questionPath), { recursive: true });
    fs.mkdirSync(path.dirname(draftPath), { recursive: true });
    fs.writeFileSync(sourcePath, `${JSON.stringify({
      schemaVersion: 1,
      discipline: 'anatomy',
      licence: 'CC-BY-4.0',
      attribution: 'MD3 contributors',
      items: [{
        originalId: 'q-test',
        stem: 'Which structure is shown?',
        options: [{ label: 'A', text: 'Structure A', isCorrect: true }],
        sources: [{ title: 'Open anatomy reference', url: 'https://example.org/anatomy' }],
      }],
    })}\n`);
    fs.writeFileSync(questionPath, `${JSON.stringify({
      publicModule: {
        itemText: { licence: 'CC-BY-4.0', attribution: 'MD3 contributors' },
        evidence: { kind: 'reference', sourceId: 'original-q-test' },
      },
    })}\n`);
    fs.writeFileSync(draftPath, '{"private":true}\n');
    const policy = loadDistributionPolicy(root);
    policy.includeRoots.push('open-content/modules');
    policy.excludePrefixes.push('open-content/modules/original-card-drafts');
    const manifest = writeReviewedPathManifest(root, policy);
    expect(manifest.ok).toBe(true);
    const paths = fs.readFileSync(path.join(root, policy.pathManifest), 'utf8');
    expect(paths).toContain('open-content/modules/original-question-sources/anatomy/regional.json');
    expect(paths).toContain('open-content/modules/original-questions/anatomy/q-test.v1.json');
    expect(paths).not.toContain('open-content/modules/original-card-drafts/anatomy/draft.json');
    expect(auditDistributionBoundary(root, policy).ok).toBe(true);

    fs.writeFileSync(sourcePath, `${JSON.stringify({
      schemaVersion: 1,
      discipline: 'anatomy',
      licence: 'All rights reserved',
      attribution: '',
      items: [],
    })}\n`);
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({
        code: 'invalid-open-content-rights',
        path: 'open-content/modules/original-question-sources/anatomy/regional.json',
      }),
    );
  });

  it('requires every exported Cohort module card shard to carry CC BY rights and unquoted references only', () => {
    const root = fixture();
    const shardPath = path.join(root, 'open-content/modules/cards/paeds/0.json');
    fs.mkdirSync(path.dirname(shardPath), { recursive: true });
    const shard = {
      schemaVersion: 1,
      discipline: 'paeds',
      licence: 'CC-BY-4.0',
      attribution: 'MD3 contributors',
      cards: [{ id: 'cohort:paeds:c-0123456789ab:v1', front: 'x [___]', back: 'y', reference: null } as Record<string, unknown>],
    };
    fs.writeFileSync(shardPath, `${JSON.stringify(shard)}\n`);
    const policy = loadDistributionPolicy(root);
    policy.includeRoots.push('open-content/modules');
    expect(writeReviewedPathManifest(root, policy).ok).toBe(true);
    expect(fs.readFileSync(path.join(root, policy.pathManifest), 'utf8')).toContain('open-content/modules/cards/paeds/0.json');
    expect(auditDistributionBoundary(root, policy).ok).toBe(true);

    shard.cards[0].reference = { title: 'Guideline', url: 'https://example.org', quote: 'copied words' };
    fs.writeFileSync(shardPath, `${JSON.stringify(shard)}\n`);
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({ code: 'invalid-open-content-rights', path: 'open-content/modules/cards/paeds/0.json' }),
    );

    fs.writeFileSync(shardPath, `${JSON.stringify({ ...shard, cards: [{ id: 'x' }], licence: 'All rights reserved' })}\n`);
    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({ code: 'invalid-open-content-rights', path: 'open-content/modules/cards/paeds/0.json' }),
    );
  });

  it('rejects invalid UTF-8 even when a file has an allowed text extension', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    fs.writeFileSync(path.join(root, 'app/invalid.ts'), Buffer.from([0xc3, 0x28]));

    expect(auditDistributionBoundary(root, policy).issues).toContainEqual(
      expect.objectContaining({
        code: 'unsupported-file-type',
        path: 'app/invalid.ts',
      }),
    );
  });

  it('rejects contradictory and control-character policy paths', () => {
    const root = fixture();
    const policyPath = path.join(root, 'foss/distribution-policy.json');
    const policyInput = JSON.parse(fs.readFileSync(policyPath, 'utf8')) as {
      excludeFiles: string[];
      includeFiles: string[];
    };
    policyInput.excludeFiles.push('LICENSE');
    fs.writeFileSync(policyPath, `${JSON.stringify(policyInput, null, 2)}\n`);
    expect(() => loadDistributionPolicy(root)).toThrow(/included file is also excluded/i);

    policyInput.excludeFiles.pop();
    policyInput.includeFiles.push('app/control\npath.ts');
    fs.writeFileSync(policyPath, `${JSON.stringify(policyInput, null, 2)}\n`);
    expect(() => loadDistributionPolicy(root)).toThrow(/POSIX repo-relative path/i);
  });

  it('refuses to replace a symlinked reviewed-path lock', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'md3-foss-lock-outside-'));
    temporaryRoots.push(outside);
    const outsideLock = path.join(outside, 'paths.txt');
    fs.writeFileSync(outsideLock, 'sentinel\n');
    fs.rmSync(path.join(root, policy.pathManifest));
    fs.symlinkSync(outsideLock, path.join(root, policy.pathManifest));

    expect(() => writeReviewedPathManifest(root, policy)).toThrow(/selected-symlink/i);
    expect(fs.readFileSync(outsideLock, 'utf8')).toBe('sentinel\n');
  });

  it('exports only reviewed files and refuses to overwrite a destination', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    const output = path.join(os.tmpdir(), `md3-foss-export-test-${process.pid}-${Date.now()}`);
    const secondOutput = `${output}-second`;
    temporaryRoots.push(output);
    temporaryRoots.push(secondOutput);

    const first = exportDistribution(root, policy, output);
    const manifestText = fs.readFileSync(
      path.join(output, 'FOSS-DISTRIBUTION-MANIFEST.json'),
      'utf8',
    );
    const manifest = JSON.parse(manifestText) as {
      fileCount: number;
      files: Array<{ path: string; licence: string }>;
    };

    expect(first.fileCount).toBe(7);
    expect(manifest.fileCount).toBe(7);
    expect(manifest.files.map((file) => file.path)).not.toContain('content/legacy.mdx');
    expect(manifest.files).toContainEqual(expect.objectContaining({
      path: 'open-content/usmle/step1/item.json',
      licence: 'CC-BY-4.0',
    }));
    expect(manifest.files).toContainEqual(expect.objectContaining({
      path: 'open-content/usmle/step1/sources.json',
      licence: 'MIXED-PER-SOURCE',
    }));
    expect(fs.readFileSync(path.join(output, 'app/generated-fallback.json'), 'utf8')).toBe('{}\n');
    exportDistribution(root, policy, secondOutput);
    expect(fs.readFileSync(
      path.join(secondOutput, 'FOSS-DISTRIBUTION-MANIFEST.json'),
      'utf8',
    )).toBe(manifestText);
    expect(auditDistributionBoundary(output).ok).toBe(true);
    fs.mkdirSync(path.join(secondOutput, 'extra'));
    fs.writeFileSync(path.join(secondOutput, 'extra/private.txt'), 'not in manifest\n');
    expect(auditDistributionBoundary(secondOutput).issues).toContainEqual(expect.objectContaining({
      code: 'export-manifest-mismatch',
      path: 'extra/private.txt',
    }));
    fs.writeFileSync(path.join(output, 'app/generated-fallback.json'), '{"changed":true}\n');
    expect(auditDistributionBoundary(output).issues).toContainEqual(expect.objectContaining({
      code: 'export-manifest-mismatch',
      path: 'app/generated-fallback.json',
    }));
    const symlinkHolder = fs.mkdtempSync(path.join(os.tmpdir(), 'md3-foss-output-parent-'));
    temporaryRoots.push(symlinkHolder);
    const symlinkParent = path.join(symlinkHolder, 'repo-link');
    fs.symlinkSync(root, symlinkParent);
    expect(() => exportDistribution(
      root,
      policy,
      path.join(symlinkParent, 'escaped-export'),
    )).toThrow(/outside the source repository/i);
    expect(() => exportDistribution(root, policy, output)).toThrow(/already exists/i);
  });

  it('rejects a post-audit path-manifest mutation instead of exporting a non-candidate', () => {
    const root = fixture();
    const policy = loadDistributionPolicy(root);
    writeReviewedPathManifest(root, policy);
    fs.mkdirSync(path.join(root, 'private'));
    fs.writeFileSync(path.join(root, 'private/not-a-candidate.txt'), 'must not ship\n');
    const output = path.join(os.tmpdir(), `md3-foss-export-race-${process.pid}-${Date.now()}`);
    temporaryRoots.push(output);

    expect(() => exportDistribution(root, policy, output, {
      afterInitialAudit: () => {
        fs.appendFileSync(
          path.join(root, policy.pathManifest),
          'private/not-a-candidate.txt\n',
        );
      },
    })).toThrow(/inconsistent export snapshot|reviewed path manifest changed/i);
    expect(fs.existsSync(output)).toBe(false);
  });

  it('keeps private voice, MCP and billing out while shared review fallbacks stay inert', async () => {
    const root = process.cwd();
    const policy = loadDistributionPolicy(root);
    const paths = [
      ...fs.readFileSync(path.join(root, policy.pathManifest), 'utf8').split('\n').filter(Boolean),
      ...policy.generatedTextFiles.map(entry => entry.path),
    ];
    for (const prefix of ['src/app/api/mcp/', 'src/app/api/user/mcp-token/', 'src/app/api/tutor/', 'src/app/dot-review/', 'src/lib/mcp/']) {
      expect(paths.filter(file => file.startsWith(prefix))).toEqual([]);
    }
    for (const file of [
      'prisma/schema/browser-voice.prisma', 'prisma/schema/mcp.prisma', 'prisma/schema/openai-budget.prisma', 'prisma/schema/tutor-usage-archive.prisma',
      'src/lib/local-review-runtime.ts', 'src/components/review/UnifiedReview.voice.test.tsx',
      'src/components/tutor/liveVoice.ts', 'src/components/tutor/liveVoiceBrowser.ts',
      'src/lib/tutor/openai-budget.server.ts', 'src/lib/tutor/voice-reasoning.server.ts',
      'src/lib/tutor/usage-archive.server.ts', 'src/lib/tutor/openai-budget-claim.server.ts',
      'src/lib/tutor/native-voice-finalization.server.ts',
      'src/lib/tutor/native-voice-finalization.server.db.test.ts',
      'src/lib/tutor/openai-promo-grant.ts', 'src/lib/tutor/openai-voice-config.server.ts',
    ]) expect(paths).not.toContain(file);
    for (const migration of [
      '20261116120000_voice_recording_consent', '20261116130000_mcp_review_token',
      '20261117040000_tutor_voice_reasoning_round', '20261117130000_openai_global_budget',
      '20261117140000_browser_voice_session', '20261117150000_openai_personal_baseline',
      '20261117170000_tutor_usage_archive',
      '20261117192000_openai_budget_opened_index', '20261117192100_openai_budget_reconciled_index',
      '20261117200000_voice_budget_schema_alignment',
    ]) expect(paths).not.toContain(`prisma/migrations/${migration}/migration.sql`);
    expect(paths).toContain('src/components/review/UnifiedReview.test.tsx');

    const fallback = (file: string) => {
      const entry = policy.generatedTextFiles.find(candidate => candidate.path === file);
      expect(entry, file).toBeDefined();
      const compiled = ts.transpileModule(entry!.text, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      });
      const exports: Record<string, unknown> = {};
      // No browser, network, storage or module loader is available to the stub.
      runInNewContext(compiled.outputText, { exports });
      return exports;
    };
    const support = fallback('src/components/tutor/useReviewVoiceSupport.ts').useReviewVoiceSupport as (owner: string, enabled: boolean) => unknown;
    expect(support('public-learner', true)).toBeNull();
    expect(support('public-learner', false)).toBeNull();
    const bridge = fallback('src/components/tutor/useNativeReviewBridge.ts').useNativeReviewBridge as (enabled: boolean) => unknown;
    expect(bridge(true)).toBe(false);
    expect(bridge(false)).toBe(false);
    const clear = fallback('src/lib/voice-secret-cache.ts').clearVoiceSecrets as () => unknown;
    expect(clear()).toBeUndefined();
    const control = fallback('src/components/tutor/AiReviewControl.tsx').AiReviewControl as (props: object) => unknown;
    expect(control({ access: 'owner', target: null, label: 'AI', voiceSupport: null })).toBeNull();
    const cookies = fallback('src/lib/auth-cookie-policy.ts').authCookieConfiguration as (env: NodeJS.ProcessEnv) => unknown;
    expect(cookies({ NODE_ENV: 'production', MD3_LOCAL_REVIEW_PREVIEW: '1', AUTH_URL: 'http://localhost:3100' })).toEqual({
      sessionToken: { name: '__Secure-next-auth.session-token' },
      callbackUrl: { name: '__Secure-next-auth.callback-url' },
      csrfToken: { name: '__Host-next-auth.csrf-token' },
    });
    expect(cookies({ NODE_ENV: 'development' })).toMatchObject({ sessionToken: { name: 'next-auth.session-token' } });
    const recording = fallback('src/lib/tutor/voice-recording.server.ts');
    const forbiddenDelete = () => { throw new Error('Public cleanup must not request private object deletion.'); };
    const clearRecording = recording.deleteVoiceRecordingPrefix as (db: unknown, id: string, remove: unknown) => Promise<number>;
    expect(await clearRecording({}, 'guest-fixture', forbiddenDelete)).toBe(0);
    const deletes: unknown[] = [];
    const purge = recording.purgeGuestUsers as (db: unknown, ids: string[], remove: unknown) => Promise<number>;
    expect(await purge({ user: { deleteMany: async (args: unknown) => { deletes.push(args); return { count: 1 }; } } }, ['guest-fixture'], forbiddenDelete)).toBe(1);
    expect(deletes).toEqual([{ where: { id: 'guest-fixture', email: null, name: 'Guest' } }]);
    const unavailablePrivateDb = new Proxy({}, { get() { throw new Error('Public hooks must not touch private accounting.'); } });
    const lockClaim = recording.lockGuestUsageClaim as (db: unknown) => Promise<void>;
    const claimUsage = recording.claimGuestOpenAiUsage as (db: unknown, guest: string, user: string) => Promise<void>;
    const hasOwner = recording.hasUnresolvedGuestVoiceOwnership as (db: unknown, guest: string) => Promise<boolean>;
    await expect(lockClaim(unavailablePrivateDb)).resolves.toBeUndefined();
    await expect(claimUsage(unavailablePrivateDb, 'guest-fixture', 'account-fixture')).resolves.toBeUndefined();
    await expect(hasOwner(unavailablePrivateDb, 'guest-fixture')).resolves.toBe(false);
    const deleteObjects = fallback('src/lib/r2.ts').deleteR2Objects as (keys: string[]) => Promise<void>;
    await expect(deleteObjects([])).resolves.toBeUndefined();
    await expect(deleteObjects(['private-object'])).rejects.toThrow('Object storage is unavailable');
    const embed = fallback('src/lib/tutor/openai-metered-request.server.ts').createMeteredContentLakeEmbedding as (input: unknown) => Promise<unknown>;
    await expect(embed({ input: 'Visible review text' })).resolves.toEqual({ data: [] });
    const base = policy.generatedTextFiles.find(entry => entry.path === 'prisma/schema/base.prisma')!.text;
    expect(base).not.toMatch(/McpAccessToken|McpReviewCursor|McpToolCall|OpenAiBudget|BrowserVoiceSession|TutorVoiceReasoningRound|TutorUsageArchive/);
  });

  it('keeps the checked-in repository boundary green and structurally excludes unsafe roots', () => {
    const root = process.cwd();
    const policy = loadDistributionPolicy(root);
    const report = auditDistributionBoundary(root, policy, {
      // npm ci/build products intentionally make an installed validation copy
      // differ from its pristine artifact manifest. CLI self-audit remains strict.
      verifyExistingExportManifest: false,
    });

    expect(report.ok, JSON.stringify(report.issues, null, 2)).toBe(true);
    expect(policy.includeRoots).not.toContain('open-content/usmle/step1');
    expect(policy.includeFiles).toEqual(expect.arrayContaining([
      'open-content/usmle/step1/baseline-v1.json',
      'open-content/usmle/step1/release-v1.json',
      'open-content/usmle/step1/sources.json',
      'open-content/usmle/step1/visual-assets-v1.json',
    ]));
    expect(policy.forbiddenPrefixes).toEqual(expect.arrayContaining([
      'audit',
      'content',
      'data',
      'public/figures',
      'question-bank',
      'rights-managed',
    ]));
    expect(policy.excludePrefixes).toEqual(expect.arrayContaining([
      'src/app/api/anki',
      'src/app/profile/anki',
      'src/lib/anki',
      'src/app/(usyd-md1)',
      'src/app/(usyd-md2)',
      'src/app/__qa-wba4',
      'src/app/admin',
      'src/app/api/admin',
      'src/app/api/analytics',
      'src/app/api/audit',
      'src/app/api/cah-stream',
      'src/app/api/cards',
      'src/app/api/citations',
      'src/app/api/concepts',
      'src/app/api/content-audit',
      'src/app/api/content-lake',
      'src/app/api/content-quality',
      'src/app/api/cron',
      'src/app/api/deck',
      'src/app/api/deep-dive',
      'src/app/api/ecg',
      'src/app/api/exams',
      'src/app/api/figures',
      'src/app/api/glossary',
      'src/app/api/integrations',
      'src/app/api/knowledge',
      'src/app/api/learn',
      'src/app/api/manifold',
      'src/app/api/map',
      'src/app/api/mastery',
      'src/app/api/mobile',
      'src/app/api/modules',
      'src/app/api/profile/today-usage',
      'src/app/api/question-bank',
      'src/app/api/questions',
      'src/app/api/quiz',
      'src/app/api/sandbox',
      'src/app/api/smp',
      'src/app/api/study',
      'src/app/api/sync',
      'src/app/api/terminology',
      'src/app/api/user/context',
      'src/app/api/user/documents',
      'src/app/api/videos',
      'src/app/auth/verify-email',
      'src/app/cards',
      'src/app/content',
      'src/app/deep-dive',
      'src/app/docs',
      'src/app/download/harvester',
      'src/app/f',
      'src/app/learn',
      'src/app/practice',
      'src/app/profile/documents',
      'src/app/profile/owner-usage',
      'src/app/questions',
      'src/app/qa-wba4',
      'src/app/qa-wba4-checklist',
      'src/app/review',
      'src/app/sandbox',
      'src/app/study',
      'src/app/x',
      'src/components/cah-stream',
      'src/data',
      'src/generated/cah-stream',
      'src/lib/cah-stream',
      'src/lib/analytics/owner-usage',
      'src/lib/generated',
      'src/lib/integrations',
      'src/app/wba',
    ]));
    const distributedPaths = [
      ...fs.readFileSync(path.join(root, policy.pathManifest), 'utf8').split('\n').filter(Boolean),
      ...policy.generatedTextFiles.map(entry => entry.path),
    ];
    for (const prefix of ['src/app/api/profile/today-usage/', 'src/app/profile/owner-usage/', 'src/lib/analytics/owner-usage/']) {
      expect(distributedPaths.filter(file => file.startsWith(prefix))).toEqual([]);
    }
    expect(policy.excludeFiles).toEqual(expect.arrayContaining([
      'src/components/content/AlgorithmSteps.tsx',
      'src/components/content/Citation.tsx',
      'src/components/content/QuestionBankMCQ.tsx',
      'src/components/content/glossary-autowrap.test.ts',
      'src/components/review/ABGContextPanel.test.ts',
      'src/components/TermProvider.tsx',
      'src/components/Navigation.tsx',
      'src/components/offline/OfflineTabShell.tsx',
      'src/hooks/useActiveModules.ts',
      'src/lib/anking-scaffold-content.test.ts',
      'src/lib/cah-stream-access.server.ts',
      'src/lib/card-generator.test.ts',
      'src/lib/card-validators.test.ts',
      'src/lib/content-gen/liked-variants.test.ts',
      'src/lib/content-quality/mdx-authoring.test.ts',
      'src/lib/content-index.ts',
      'src/lib/current-study.ts',
      'src/lib/curriculum/index.ts',
      'src/lib/curriculum/usyd-md3-2026-topic-aliases.ts',
      'src/lib/curriculum/usyd-md1-2026.ts',
      'src/lib/curriculum/usyd-md2-2026.ts',
      'src/lib/curriculum/usyd-md3-2026.ts',
      'src/lib/inline-markdown.test.tsx',
      'src/lib/institution-rotations.ts',
      'src/lib/legacy-api-quarantine.ts',
      'src/lib/manifold/question-complexity.ts',
      'src/lib/manifold/exam-calibration.test.ts',
      'src/lib/question-groups/abg-cases.ts',
      'src/lib/personal-decks.ts',
      'src/lib/toc-guide-access.server.ts',
      'src/lib/personal-brief-harvest.ts',
      'src/lib/personal-brief-offline.test.ts',
      'src/lib/personal-brief.test.ts',
      'src/lib/r2.ts',
      'src/lib/user-document-lifecycle.ts',
      'src/app/profile/profile-documents.tsx',
      'src/app/page.tsx',
      'src/app/review-authenticated-bootstrap.tsx',
      'src/app/review-page-client.tsx',
      'src/app/review-session-boundary.tsx',
      'src/app/profile/settings/PersonalDocumentsDestination.tsx',
      'src/lib/question-bank/contrast-set.test.ts',
      'src/lib/question-bank/validate.test.ts',
      'src/lib/questions/private-access-session.ts',
      'src/lib/questions/private-access.ts',
      'src/lib/retired-medkit-api.ts',
      'src/lib/review/scheduler-config.ts',
      'src/lib/rotation-context.ts',
      'src/lib/rotation-labels.ts',
      'src/lib/rotation-metadata.json',
      'src/lib/rotations.ts',
      'src/lib/usmle/anki-parser.ts',
      'src/lib/source-registry-data.json',
      'src/lib/utils/split-sentences.test.ts',
      'vitest.setup.ts',
    ]));
    const reviewedPaths = fs.readFileSync(
      path.join(root, policy.pathManifest),
      'utf8',
    ).trim().split('\n');
    expect(reviewedPaths).toEqual(expect.arrayContaining([
      'prisma/migrations/20260811120000_anki_import_jobs/migration.sql',
      'prisma/schema/anki-import.prisma',
    ]));
    expect(reviewedPaths).not.toEqual(expect.arrayContaining([
      'src/app/(usyd-md1)/layout.tsx',
      'src/app/(usyd-md1)/md1/layout.tsx',
      'src/app/(usyd-md1)/md1/page.tsx',
      'src/app/(usyd-md1)/md1/study/page.tsx',
      'src/app/(usyd-md2)/layout.tsx',
      'src/app/(usyd-md2)/md2/layout.tsx',
      'src/app/(usyd-md2)/md2/page.tsx',
      'src/app/(usyd-md2)/md2/study/page.tsx',
      'src/components/review/ABGContextPanel.test.ts',
      'src/lib/anking-scaffold-content.test.ts',
      'src/lib/manifold/exam-calibration.test.ts',
      'src/lib/personal-brief-offline.test.ts',
      'src/lib/personal-brief.test.ts',
    ]));
    expect(policy.includeRoots).toEqual(expect.arrayContaining([
      'prisma/migrations',
      'prisma/schema',
    ]));
    expect(policy.includeRoots).not.toContain('prisma');
    expect(policy.includeRoots).not.toContain('tests/integration');
    expect(policy.includeFiles).toEqual(expect.arrayContaining([
      'scripts/content-lake/storage.ts',
      'scripts/content-lake/types.ts',
      'scripts/db/destructive-guard.mjs',
      'scripts/db/destructive-guard.test.ts',
      'scripts/lib/db.ts',
    ]));
    expect(policy.includeFiles).not.toContain('docs/curriculum/usmle-step1.md');
    expect(policy.includeFiles).toContain('src/app/about/page.test.tsx');
    expect(policy.includeFiles).not.toContain('next.config.ts');
    expect(policy.includeFiles).not.toContain('next.config.test.ts');
    const selectedAuthoredDocuments = policy.includeFiles.filter(
      (filePath) => filePath.startsWith('docs/')
        || filePath === 'CONTRIBUTING.md'
        || filePath === 'LICENSE-CONTENT.md',
    );
    for (const filePath of selectedAuthoredDocuments) {
      expect(policy.licenceOverrides).toContainEqual({
        path: filePath,
        licence: 'CC-BY-4.0',
      });
    }
    expect(policy.includeFiles).not.toEqual(expect.arrayContaining([
      'package.json',
      'README.md',
    ]));
    expect(policy.generatedTextFiles).toContainEqual(expect.objectContaining({
      path: 'prisma.config.ts',
    }));
    expect(policy.generatedTextFiles).toContainEqual(expect.objectContaining({
      path: 'prisma/schema/base.prisma',
      text: expect.stringContaining('ankiImportJobs'),
    }));
    expect(policy.generatedTextFiles.find(entry => entry.path === 'prisma/schema/base.prisma')?.text).toContain('examPaperSessions ExamPaperSession[]');
    const publicBaseSchema = policy.generatedTextFiles.find(
      (entry) => entry.path === 'prisma/schema/base.prisma',
    )?.text ?? '';
    expect(publicBaseSchema).toMatch(/reviewChallenge\s+Int\s+@default\(0\)/);
    expect(publicBaseSchema).toMatch(/reviewChallengeRevision\s+Int\s+@default\(0\)/);
    // Shared live/background selectors read this nullable user field. The
    // public fallback ignores its private simulation semantics, but its
    // Prisma schema must match the distributed additive migration.
    expect(publicBaseSchema).toMatch(/simulationGoal\s+Json\?/);
    const publicUserDocument = publicBaseSchema.match(/model UserDocument \{[\s\S]*?\n\}/)?.[0] ?? '';
    expect(publicUserDocument).toMatch(/purpose\s+String\s+@default\("document"\)/);
    expect(publicUserDocument).toMatch(/flagIssueId\s+String\?\s+@unique/);
    expect(publicUserDocument).toMatch(/flagIssue\s+ContentIssue\?\s+@relation\(fields: \[flagIssueId\], references: \[id\], onDelete: SetNull\)/);
    // Lifecycle fields selected by the distributed feedback-image routes must
    // survive the schema redaction as well as the relation itself.
    for (const field of ['userId', 'r2Key', 'mimeType', 'sizeBytes', 'status', 'uploadUrlExpiresAt', 'deletionRequestedAt', 'deleteAfter', 'metadata']) {
      expect(publicUserDocument).toMatch(new RegExp(`\\b${field}\\s+`));
    }
    const publicContentSchema = policy.generatedTextFiles.find(
      (entry) => entry.path === 'prisma/schema/content.prisma',
    );
    const publicQuestionModel = publicContentSchema?.text.match(
      /model Question \{[\s\S]*?\n\}/,
    )?.[0];
    expect(publicQuestionModel).toMatch(/\n\s*imageRole\s+String\?/);
    expect(policy.generatedTextFiles).toContainEqual(expect.objectContaining({
      path: 'src/lib/personal-decks.ts',
    }));
    expect(policy.generatedTextFiles).toContainEqual(expect.objectContaining({
      path: 'src/lib/content-index.ts',
      licence: 'CC-BY-4.0',
    }));
    expect(policy.generatedTextFiles).toContainEqual(expect.objectContaining({
      path: 'src/lib/rotation-metadata.json',
      text: '{}\n',
    }));
    const publicInstitutionRotations = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/institution-rotations.ts',
    );
    expect(publicInstitutionRotations?.text).toContain(
      'export const REACHABLE_ROTATIONS: ReadonlySet<string>',
    );
    expect(publicInstitutionRotations?.text).toContain(
      'reachable: ReadonlySet<string> = REACHABLE_ROTATIONS',
    );
    expect(publicInstitutionRotations?.text).not.toContain('ALL_ROTATIONS');
    // The public rewrite must export every symbol the exported sources import
    // from it, or the clean artifact fails to typecheck. This broke on
    // 2026-08-21: defaultPrimaryRotation was added privately and imported by
    // exported server-bootstrap.ts, but the rewrite never grew it, and only
    // CI's foss-export build caught it.
    expect(publicInstitutionRotations?.text).toContain(
      'export function defaultPrimaryRotation',
    );
    // ...without carrying the private acquisition default into the artifact.
    expect(publicInstitutionRotations?.text).not.toContain('DEFAULT_ONBOARDING_ROTATION');
    expect(publicInstitutionRotations?.text).not.toContain("'cah'");
    for (const generatedPath of [
      'src/lib/current-study.ts',
      'src/lib/institution.ts',
      'src/lib/institution-rotations.ts',
      'src/lib/offline/fill.ts',
      'src/lib/offline/figures.ts',
      'src/lib/offline/image-key.ts',
      'src/lib/figures/original-image-alternatives.ts',
      'src/app/profile/settings/PersonalDocumentsDestination.tsx',
      'src/lib/rotation-labels.ts',
      'src/lib/rotations.ts',
      'src/app/brief/page.tsx',
      'src/app/privacy/page.tsx',
      'src/app/terms/page.tsx',
      'src/lib/questions/private-access-session.ts',
      'src/lib/questions/private-access.ts',
      'src/lib/review/scheduler-config.ts',
      'vitest.setup.ts',
    ]) {
      expect(policy.generatedTextFiles).toContainEqual(expect.objectContaining({
        path: generatedPath,
        licence: 'MIT',
      }));
    }
    expect(policy.generatedTextFiles).toContainEqual(expect.objectContaining({
      path: 'src/components/content/AlgorithmSteps.tsx',
    }));
    expect(policy.generatedTextFiles).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: '.github/workflows/ci.yml' }),
      expect.objectContaining({ path: 'next.config.ts' }),
      expect.objectContaining({ path: 'package.json' }),
      expect.objectContaining({ path: 'README.md' }),
      expect.objectContaining({ path: 'src/app/privacy/page.tsx' }),
      expect.objectContaining({ path: 'src/app/page.tsx' }),
      expect.objectContaining({ path: 'src/app/content/page.tsx' }),
      expect.objectContaining({ path: 'src/app/terms/page.tsx' }),
      expect.objectContaining({ path: 'src/components/Navigation.tsx' }),
      expect.objectContaining({ path: 'src/components/TermProvider.tsx' }),
      expect.objectContaining({ path: 'src/components/content/Citation.tsx' }),
      expect.objectContaining({ path: 'src/components/content/QuestionBankMCQ.tsx' }),
      expect.objectContaining({ path: 'src/components/offline/OfflineTabShell.tsx' }),
      expect.objectContaining({ path: 'src/lib/curriculum/index.ts' }),
      expect.objectContaining({
        path: 'src/lib/curriculum/usyd-md3-2026-topic-aliases.ts',
      }),
      expect.objectContaining({ path: 'src/lib/curriculum/usyd-md3-2026.ts' }),
      expect.objectContaining({ path: 'src/lib/manifold/question-complexity.ts' }),
      expect.objectContaining({ path: 'src/lib/rotation-context.ts' }),
      expect.objectContaining({ path: 'src/hooks/useActiveModules.ts' }),
      expect.objectContaining({ path: 'vercel.json' }),
    ]));
    const isExcludedSourcePath = (filePath: string) => (
      policy.excludeFiles.includes(filePath)
      || policy.excludePrefixes.some((prefix) => (
        filePath === prefix || filePath.startsWith(`${prefix}/`)
      ))
    );
    const generatedReplacementPaths = policy.generatedTextFiles
      .filter((file) => isExcludedSourcePath(file.path))
      .map((file) => file.path)
      .sort();
    const pinnedReplacementPaths = PROTECTED_PUBLIC_FALLBACKS
      .filter((file) => isExcludedSourcePath(file.path))
      .map((file) => file.path)
      .sort();
    expect(new Set(PROTECTED_PUBLIC_FALLBACKS.map((file) => file.path)).size)
      .toBe(PROTECTED_PUBLIC_FALLBACKS.length);
    expect(pinnedReplacementPaths).toEqual(generatedReplacementPaths);
    const unpinnedPolicy = structuredClone(policy);
    unpinnedPolicy.generatedTextFiles.push({
      path: 'src/lib/personal-brief-harvest.ts',
      text: 'export {};\n',
      licence: 'MIT',
    });
    expect(auditDistributionBoundary(root, unpinnedPolicy, {
      verifyExistingExportManifest: false,
    }).issues).toContainEqual(expect.objectContaining({
      code: 'non-foss-source-text',
      path: 'src/lib/personal-brief-harvest.ts',
    }));
    const publicPackageDefinition = policy.generatedTextFiles.find(
      (entry) => entry.path === 'package.json',
    );
    const publicReadme = policy.generatedTextFiles.find(
      (entry) => entry.path === 'README.md',
    )!.text;
    expect(publicReadme).toContain('leave AUTH_URL and NEXTAUTH_URL unset');
    expect(publicReadme).toContain('AUTH_TRUST_MD3_COHORT_HOSTS=true');
    expect(publicReadme).toContain(
      '/usmle is a public early product: guests and signed-in users can study',
    );
    expect(publicReadme).toContain('https://md3.info/api/auth/callback/google');
    expect(publicReadme).toContain('https://cohort.md/api/auth/callback/google');
    expect(publicReadme).toContain('not affiliated with or endorsed by the USMLE program');
    expect(publicReadme).toContain('https://www.usmle.org/about-usmle');
    expect(publicReadme).toContain(
      'https://www.usmle.org/what-to-know/exam-security-fairness',
    );
    expect(publicReadme).not.toMatch(
      /docs\/(?:ARCHITECTURE|REVIEW_SYSTEM|AGENT_DATA_GUIDE|CARD_QUALITY|CONTENT_PIPELINE)\.md|CLAUDE\.md/,
    );
    const publicPackage = JSON.parse(publicPackageDefinition!.text) as {
      scripts: Record<string, string>;
    };
    expect(Object.keys(publicPackage.scripts)).toHaveLength(38);
    // A self-hoster needs both: the manifold is empty without vectors, and the
    // module questions have no other public loader.
    expect(publicPackage.scripts['manifold:embed:open']).toContain('scripts/manifold/embed-open-corpus.ts');
    expect(publicPackage.scripts['db:seed:cohort-modules']).toContain('scripts/content/seed-cohort-modules.ts');
    expect(publicPackage.scripts['db:seed:cohort-module-cards']).toContain('scripts/content/seed-cohort-module-cards.ts');
    // The public product renders broken images without this: 345 of the 556
    // released questions carry an imageUrl, and `public/figures` is a forbidden
    // prefix, so the artifact ships the diagrams under open-content instead.
    expect(publicPackage.scripts['usmle:figures:install']).toContain(
      'scripts/foss/install-open-figures.ts',
    );
    const publicTestPaths = [...publicPackage.scripts['foss:test'].matchAll(
      /(?:^|\s)["']?([^\s"']+\.test\.tsx?)["']?/g,
    )].map((match) => match[1]);
    expect(publicTestPaths).toHaveLength(105);
    expect(publicTestPaths).toEqual(expect.arrayContaining([
      'src/components/review/ReviewKeyboardHelp.test.tsx',
      'src/components/review/hooks/useCohortCardGrade.test.ts',
      'src/app/api/cohort/card-grade/route.test.ts',
    ]));
    expect(publicTestPaths).toContain('scripts/content/curated-starters.test.ts');
    expect(policy.includeFiles).toEqual(expect.arrayContaining(publicTestPaths));
    expect(JSON.stringify(publicPackage.scripts)).not.toMatch(
      /(?:^|\s)question-bank\/|anki-import|scripts\/personal|audit:tooling-contract|seed-private/i,
    );
    expect(JSON.stringify(publicPackage.scripts)).not.toContain('cah-stream');
    expect(publicPackage.scripts.test).toBe('npm run foss:test');
    expect(publicPackage.scripts['foss:boundary:audit']).toContain('--source-tree');
    const offlineGenerationPrerequisites = publicPackage.scripts['typecheck:scripts'].replace(
      / && tsc --noEmit -p tsconfig\.scripts\.json$/,
      '',
    );
    expect(publicPackage.scripts['prefoss:test']).toBe(offlineGenerationPrerequisites);
    expect(publicPackage.scripts['prefoss:test']).toContain(
      'scripts/content/generate-content-map.ts',
    );
    expect(publicPackage.scripts['prefoss:test']).toContain(
      'scripts/content/generate-starter-sessions.ts',
    );
    expect(publicPackage.scripts['typecheck:scripts']).toContain('prisma generate');
    expect(publicPackage.scripts['foss:test']).toContain(
      'reinforcement-card-egress-contract.test.ts',
    );
    expect(publicPackage.scripts['foss:test']).toContain(
      'scripts/foss/public-navigation.test.ts',
    );
    expect(publicPackage.scripts['foss:test']).toContain(
      'scripts/ops/public-answer-artifacts.test.ts',
    );
    expect(publicPackage.scripts['foss:test']).toContain(
      'src/lib/auth-verification-email.test.ts',
    );
    expect(publicPackage.scripts['usmle:reinforcement:test']).toContain(
      'reinforcement-card-egress-contract.test.ts',
    );
    expect(publicPackage.scripts['usmle:release:fingerprints:write']).toContain(
      '--write-release-fingerprints',
    );
    const publicWorkflow = policy.generatedTextFiles.find(
      (entry) => entry.path === '.github/workflows/ci.yml',
    )!.text;
    expect(() => parseYaml(publicWorkflow)).not.toThrow();
    expect(publicWorkflow).toContain('npm run foss:export');
    expect(publicWorkflow).toContain('Strictly audit fresh artifact');
    expect(publicWorkflow).not.toContain('Capture pristine tracked artifact');
    expect(publicWorkflow).toContain('npm run typecheck:scripts');
    expect(publicWorkflow).toContain('npm run lint');
    expect(publicWorkflow.match(/working-directory: \$\{\{ runner\.temp \}\}\/md3-foss-current/g))
      .toHaveLength(9);
    const publicRotationContext = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/rotation-context.ts',
    )!.text;
    const publicContentIndex = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/content-index.ts',
    )!.text;
    const publicInstitution = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/institution.ts',
    )!.text;
    const publicBrief = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/app/brief/page.tsx',
    )!.text;
    const publicDocumentsDestination = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/app/profile/settings/PersonalDocumentsDestination.tsx',
    )!.text;
    const publicTermProvider = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/components/TermProvider.tsx',
    )!.text;
    const publicQuestionBankMcq = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/components/content/QuestionBankMCQ.tsx',
    )!.text;
    const publicCitation = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/components/content/Citation.tsx',
    )!.text;
    const publicHome = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/app/page.tsx',
    )!.text;
    const publicContent = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/app/content/page.tsx',
    )!.text;
    const publicNavigation = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/components/Navigation.tsx',
    )!.text;
    const publicActiveModules = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/hooks/useActiveModules.ts',
    )!.text;
    const publicOfflineFill = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/offline/fill.ts',
    )!.text;
    const publicOfflineShell = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/components/offline/OfflineTabShell.tsx',
    )!.text;
    const publicOfflineFigures = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/lib/offline/figures.ts',
    )!.text;
    const publicNextConfig = policy.generatedTextFiles.find(
      (entry) => entry.path === 'next.config.ts',
    )!.text;
    const publicPrivacy = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/app/privacy/page.tsx',
    )!.text;
    const publicTerms = policy.generatedTextFiles.find(
      (entry) => entry.path === 'src/app/terms/page.tsx',
    )!.text;
    const publicVercel = JSON.parse(policy.generatedTextFiles.find(
      (entry) => entry.path === 'vercel.json',
    )!.text) as Record<string, unknown>;
    expect(publicRotationContext).toContain('export type RotationId = string;');
    expect(publicRotationContext).toContain("return 'open-learning';");
    expect(publicContentIndex).toContain("id: 'open-learning' as const");
    expect(publicInstitution).toContain('export const SUPPORTS_PERSONAL_BRIEF = false;');
    expect(publicInstitution).toContain('export const SUPPORTS_PERSONAL_DOCUMENTS = false;');
    expect(publicInstitution).toContain('export const SUPPORTS_CLINICAL_EXAMS = false;');
    expect(publicBrief).toContain("redirect('/profile')");
    expect(publicDocumentsDestination).toContain('return null;');
    expect(publicDocumentsDestination).not.toContain('/profile/documents');
    expect(publicTermProvider).not.toMatch(/\bfetch\s*\(|\/api\/glossary/);
    expect(publicQuestionBankMcq).not.toMatch(/\bfetch\s*\(|\/api\/question-bank/);
    expect(publicCitation).not.toMatch(/\bfetch\s*\(|\/api\/citations/);
    expect(publicHome).toContain("@/components/cohort/PublicReviewEntry");
    expect(publicHome).not.toContain("COHORT_PRODUCTS");
    expect(publicHome).not.toMatch(/redirect\(\s*['"`]\/usmle/);
    expect(publicContent).toContain("redirect('/usmle/step1')");
    expect(publicNavigation).toContain('ReviewNavigation');
    expect(publicNavigation).toContain('isCohortHost?: boolean');
    expect(publicNavigation).not.toMatch(/\/content|\/clinical|\/practice-exams/);
    expect(publicActiveModules).not.toMatch(/\bfetch\s*\(|\/api\/modules/);
    expect(publicOfflineFill).not.toMatch(/\/api\/study\/offline-pack|\bfetch\s*\(/);
    expect(publicOfflineShell).toContain('does not download answer-bearing study sessions');
    expect(publicOfflineShell).toContain('href="/usmle/step1"');
    expect(publicOfflineShell).not.toMatch(
      /ClinicalLesson|ExamProtocol|UnifiedReview|BriefView|\/api\//,
    );
    expect(publicOfflineFigures).not.toMatch(/\/api\/figures|['"`]\/figures\//);
    expect(publicOfflineFigures).toContain('md3-public-open-media-v1');
    expect(publicOfflineFigures).toContain('export async function readCachedFigure');
    expect(publicOfflineFigures).toContain('export async function ensureFiguresCached');
    expect(publicNextConfig).toContain('configuredHttpsUrl');
    expect(publicNextConfig).toContain('vercelAnalyticsCspSources');
    expect(publicNextConfig).toContain('${analyticsScriptSourceList}');
    expect(publicNextConfig).toContain('${analyticsConnectSourceList}');
    expect(publicNextConfig).not.toMatch(
      /https:\/\/(?:va\.vercel-scripts\.com|vitals\.vercel-insights\.com)/,
    );
    expect(publicNextConfig).not.toContain('/static-queues');
    expect(publicNextConfig).not.toMatch(
      /source:\s*['"]\/figures|destination:\s*`?\$\{base\}\/figures|Cache-Control[^]*\/figures/,
    );
    expect(publicNextConfig).not.toMatch(
      /07a71a4e03927825c004e38b1c2ed9d1|pub-65e46a1a34f14c58abccbea86fffdac9|pub-c376f836c4cc4ecfae4c8b545e006a47|md3-anatomy|md3-videos-private|md3-user-documents-private|md3-figures|\/figures\/ecg-db/,
    );
    expect(publicPrivacy).toContain(
      'artifact itself provides no self-service account-data export or account deletion',
    );
    expect(publicPrivacy).toContain('Before onboarding learners');
    expect(publicPrivacy).not.toContain('reference application provides account export');
    expect(publicTerms).toContain('LICENSE-CONTENT.md');
    expect(publicTerms).toContain('must not contradict');
    expect(publicVercel).toEqual({
      framework: 'nextjs',
      buildCommand: 'npm run build:release',
    });
    const sensitiveFallbackText = policy.generatedTextFiles
      .filter((entry) => [
        'src/components/content/AlgorithmSteps.tsx',
        'src/app/brief/page.tsx',
        'src/lib/curriculum/index.ts',
        'src/lib/institution.ts',
        'src/lib/manifold/question-complexity.ts',
        'src/lib/offline/fill.ts',
        'src/lib/rotation-context.ts',
      ].includes(entry.path))
      .map((entry) => entry.text)
      .join('\n');
    expect(sensitiveFallbackText).not.toMatch(
      /Academic Planner|Australian med|summative exam|KAT7|2026-0[1-9]-|DRSABCD \(Basic|\/md[12]\b|\/profile\/brief|\/api\/study\/offline-pack/i,
    );
    const artifactPaths = new Set([
      ...fs.readFileSync(path.join(root, policy.pathManifest), 'utf8').split('\n').filter(Boolean),
      ...policy.generatedTextFiles.map((entry) => entry.path),
    ]);
    // Keeping the shared lockfile does not make its private PDF reader public.
    expect([...artifactPaths].filter((filePath) => (
      filePath.includes('cah-stream') || filePath.startsWith('src/app/textbook/')
    ))).toEqual([]);
    const selectedApiRoutes = [...artifactPaths]
      .filter((filePath) => /^src\/app\/api\/.+\/route\.(?:js|jsx|ts|tsx)$/.test(filePath))
      .sort();
    expect(selectedApiRoutes).toEqual([...PUBLIC_API_ROUTE_PATHS].sort());
    const selectedPages = [...artifactPaths]
      .filter((filePath) => /^src\/app(?:\/.*)?\/page\.(?:js|jsx|ts|tsx)$/.test(filePath))
      .sort();
    expect(selectedPages).toEqual([...PUBLIC_PAGE_ROUTE_PATHS].sort());
    const selectedAppHandlers = [...artifactPaths]
      .filter((filePath) => (
        !filePath.startsWith('src/app/api/')
        && /^src\/app\/.+\/route\.(?:js|jsx|ts|tsx)$/.test(filePath)
      ))
      .sort();
    expect(selectedAppHandlers).toEqual([...PUBLIC_APP_HANDLER_ROUTE_PATHS].sort());
    const selectedAppShellFiles = [...artifactPaths]
      .filter((filePath) => (
        /^src\/app(?:\/.*)?\/(?:default|error|global-error|layout|loading|not-found|template)\.(?:js|jsx|ts|tsx)$/
          .test(filePath)
      ))
      .sort();
    expect(selectedAppShellFiles).toEqual([...PUBLIC_APP_SHELL_PATHS].sort());
    const selectedMetadataRoutes = [...artifactPaths]
      .filter((filePath) => (
        /^src\/app(?:\/.*)?\/(?:apple-icon|icon|manifest|opengraph-image|robots|sitemap|twitter-image)\.(?:js|jsx|ts|tsx)$/
          .test(filePath)
      ))
      .sort();
    expect(selectedMetadataRoutes).toEqual([...PUBLIC_METADATA_ROUTE_PATHS].sort());
    expect([...artifactPaths].filter((filePath) => filePath.startsWith('public/static-queues/')))
      .toEqual([]);
    expect(policy.includeFiles).not.toContain('scripts/content/generate-static-queues.ts');
    expect(publicPackage.scripts).not.toHaveProperty('generate:static-queues');
    expect(JSON.stringify(publicPackage.scripts)).not.toContain('generate-static-queues');

    const publicIcons = policy.allowedBinaryFiles.filter((entry) => (
      entry.path.startsWith('public/icons/')
    ));
    expect(publicIcons).toHaveLength(8);
    for (const icon of publicIcons) {
      expect(icon).toEqual(expect.objectContaining({ licence: 'MIT', notice: 'LICENSE' }));
      expect(policy.includeFiles).toContain(icon.path);
    }
    expect(policy.licenceOverrides).toContainEqual({
      path: 'open-content/usmle/step1/sources.json',
      licence: 'MIXED-PER-SOURCE',
    });
    // Whole-repository boundary walk: ~2s idle, but can exceed 30s when the
    // full suite shares the machine with another worker-heavy repository.
    // Same treatment as the harvester scan (a9efadd0) — assertions unchanged,
    // only the hang-detection budget.
  }, 60_000);

  // Keep each forbidden surface independent. Each audit walks the complete
  // export, so give each case its own timeout instead of charging six scans
  // to the single clean-boundary test's 60-second budget.
  it.each([
    { path: 'src/app/api/unreviewed/route.ts', text: 'export {}\n' },
    { path: 'src/app/unreviewed/page.js', text: 'export default function Page() { return null; }\n' },
    { path: 'src/app/unreviewed/route.js', text: 'export function GET() { return new Response(null); }\n' },
    { path: 'src/app/unreviewed/layout.jsx', text: 'export default function Layout({ children }) { return children; }\n' },
    { path: 'src/app/sitemap.js', text: 'export default function sitemap() { return []; }\n' },
  ])('rejects the sole unreviewed surface $path', (entry) => {
    const root = process.cwd();
    const policy = loadDistributionPolicy(root);
    policy.generatedTextFiles.push({ ...entry, licence: 'MIT' });
    expect(auditDistributionBoundary(root, policy, {
      verifyExistingExportManifest: false,
    }).issues).toContainEqual(expect.objectContaining({
      code: 'non-foss-source-text',
      path: entry.path,
    }));
  }, 60_000);

});

describe('private PWH textbook distribution', () => {
  it('keeps authored and generated textbook trees outside the public path set', () => {
    const policy = loadDistributionPolicy(process.cwd());
    const manifest = fs.readFileSync(policy.pathManifest, 'utf8').split('\n');
    // Assert the boundary even in an exported checkout where private files do not exist.
    const privateRoots = ['content/book', 'scripts/book', 'src/generated/textbook'];
    expect(policy.forbiddenPrefixes).toContain('content');
    expect(policy.excludePrefixes).toContain('src/generated/textbook');
    const paths = [...privateRoots, 'src/lib/textbook.ts', 'src/lib/textbook-media.ts'];
    for (const file of paths) {
      const matches = (prefix: string) => file === prefix || file.startsWith(`${prefix}/`);
      const included = policy.includeFiles.includes(file) || policy.includeRoots.some(matches);
      const excluded = policy.excludeFiles.includes(file) || policy.excludePrefixes.some(matches);
      const withinPrivatePath = (candidate: string) => candidate === file || candidate.startsWith(`${file}/`);
      expect(included && !excluded, file).toBe(false);
      expect(manifest.some(withinPrivatePath), file).toBe(false);
      expect(policy.generatedTextFiles.some(entry => withinPrivatePath(entry.path)), file).toBe(false);
    }
  });
});
