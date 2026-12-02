import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { buildWebManifest } from '../../src/lib/offline/manifest';
import {
  PUBLIC_API_ROUTE_PATHS,
  PUBLIC_APP_HANDLER_ROUTE_PATHS,
  PUBLIC_APP_SHELL_PATHS,
  PUBLIC_METADATA_ROUTE_PATHS,
  PUBLIC_PAGE_ROUTE_PATHS,
  type DistributionPolicy,
  loadDistributionPolicy,
} from './distribution';

interface ArtifactView {
  paths: Set<string>;
  policy: DistributionPolicy;
  textByPath: Map<string, string>;
}

const artifactViews = new Map<string, ArtifactView>();

function artifactView(repoRoot: string): ArtifactView {
  const cached = artifactViews.get(repoRoot);
  if (cached) return cached;

  const policy = loadDistributionPolicy(repoRoot);
  const reviewed = fs.readFileSync(path.join(repoRoot, policy.pathManifest), 'utf8')
    .split('\n')
    .filter(Boolean);
  const view = {
    paths: new Set([
      ...reviewed,
      ...policy.generatedTextFiles.map((file) => file.path),
    ]),
    policy,
    textByPath: new Map(policy.generatedTextFiles.map((file) => [file.path, file.text])),
  };
  artifactViews.set(repoRoot, view);
  return view;
}

function artifactPaths(repoRoot: string): Set<string> {
  return artifactView(repoRoot).paths;
}

function artifactText(repoRoot: string, filePath: string): string {
  const view = artifactView(repoRoot);
  const cached = view.textByPath.get(filePath);
  if (cached !== undefined) return cached;

  const source = fs.readFileSync(path.join(repoRoot, filePath), 'utf8');
  view.textByPath.set(filePath, source);
  return source;
}

function outgoingStaticTargets(source: string): string[] {
  const targets: string[] = [];
  const patterns = [
    /\bhref\s*=\s*\{?\s*['"`]([^'"`?#]*)/g,
    /\bhref\s*:\s*['"`]([^'"`?#]*)/g,
    /\b(?:router\.(?:push|replace)|redirect|fetch|fetchWithDeadline)\(\s*['"`]([^'"`?#]*)/g,
    /\bwindow\.location\.href\s*=\s*['"`]([^'"`?#]*)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) targets.push(match[1]);
  }
  return targets;
}

const SOURCE_MODULE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.json'];

function resolveArtifactImport(
  paths: Set<string>,
  fromPath: string,
  rawSpecifier: string,
): string | null {
  let specifier: string;
  if (rawSpecifier.startsWith('@/')) {
    specifier = `src/${rawSpecifier.slice(2)}`;
  } else if (rawSpecifier.startsWith('.')) {
    specifier = path.posix.normalize(path.posix.join(path.posix.dirname(fromPath), rawSpecifier));
  } else {
    return null;
  }
  const candidates = [specifier];
  if (!path.posix.extname(specifier)) {
    for (const extension of SOURCE_MODULE_EXTENSIONS) candidates.push(`${specifier}${extension}`);
    for (const extension of SOURCE_MODULE_EXTENSIONS) {
      candidates.push(`${specifier}/index${extension}`);
    }
  }
  return candidates.find((candidate) => paths.has(candidate)) ?? null;
}

function reachableArtifactModules(repoRoot: string): Set<string> {
  const paths = artifactPaths(repoRoot);
  const pending = [
    ...PUBLIC_APP_SHELL_PATHS,
    ...PUBLIC_METADATA_ROUTE_PATHS,
    ...PUBLIC_PAGE_ROUTE_PATHS,
  ];
  const reachable = new Set<string>();
  while (pending.length > 0) {
    const filePath = pending.pop();
    if (
      !filePath
      || reachable.has(filePath)
      || !paths.has(filePath)
      || !/\.(?:js|jsx|ts|tsx)$/.test(filePath)
    ) continue;
    reachable.add(filePath);
    const source = artifactText(repoRoot, filePath);
    const importSpecifiers = [
      ...source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g),
      ...source.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g),
      ...source.matchAll(/\bimport\s*['"]([^'"]+)['"]/g),
      ...source.matchAll(/\brequire\(\s*['"]([^'"]+)['"]\s*\)/g),
    ].map((match) => match[1]);
    for (const specifier of importSpecifiers) {
      const resolved = resolveArtifactImport(paths, filePath, specifier);
      if (resolved && !reachable.has(resolved)) pending.push(resolved);
    }
  }
  return reachable;
}

describe('public navigation and static assets', () => {
  const repoRoot = process.cwd();

  it('advertises only institution entry points with exported pages', () => {
    const paths = artifactPaths(repoRoot);
    const institution = artifactText(repoRoot, 'src/lib/institution.ts');
    const entryPaths = [...institution.matchAll(/\bentryPath:\s*'([^']+)'/g)]
      .map((match) => match[1]);

    expect(new Set(entryPaths)).toEqual(new Set(['/', '/usmle']));
    expect(paths.has('src/app/page.tsx')).toBe(true);
    expect(paths.has('src/app/usmle/page.tsx')).toBe(true);
    // cohort.md is the product, so its root is a front door listing what it
    // serves, not a redirect into one product that hides the others.
    const publicRoot = artifactText(repoRoot, 'src/app/page.tsx');
    expect(publicRoot).toContain("@/components/cohort/PublicReviewEntry");
    expect(publicRoot).not.toContain("COHORT_PRODUCTS");
    expect(publicRoot).not.toMatch(/redirect\(\s*['"`]\/usmle/);
    expect(institution).toContain('export const SUPPORTS_PERSONAL_BRIEF = false;');
    expect(institution).toContain('export const SUPPORTS_PERSONAL_DOCUMENTS = false;');
    expect(institution).toContain('export const SUPPORTS_CLINICAL_EXAMS = false;');
    expect(institution).toContain('export function isCohortHostname(hostname: string): boolean');
    expect(institution).not.toMatch(/\/md[12]\b|USyd|KAT\d/);

    const compiledInstitution = ts.transpileModule(institution, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const publicInstitutionModule = { exports: {} as Record<string, unknown> };
    vm.runInNewContext(compiledInstitution, {
      exports: publicInstitutionModule.exports,
      module: publicInstitutionModule,
    });
    const publicIsCohortHostname = publicInstitutionModule.exports.isCohortHostname as (
      hostname: string,
    ) => boolean;
    expect(publicIsCohortHostname('cohort.md')).toBe(true);
    expect(publicIsCohortHostname('www.cohort.md')).toBe(true);
    expect(publicIsCohortHostname('cohort.md:443')).toBe(true);
    expect(publicIsCohortHostname('localhost')).toBe(false);
    expect(publicIsCohortHostname('cohort.md.evil.test')).toBe(false);

    const hook = artifactText(repoRoot, 'src/hooks/useInstitution.ts');
    expect(hook.match(/isSupportedInstitution\(/g)?.length).toBeGreaterThanOrEqual(2);

    for (const excluded of [
      'src/app/(usyd-md1)/md1/page.tsx',
      'src/app/(usyd-md2)/md2/page.tsx',
      'src/app/clinical/page.tsx',
      'src/app/profile/brief/page.tsx',
    ]) {
      expect(paths.has(excluded), `${excluded} must not be exported`).toBe(false);
    }
  });

  it('keeps compatibility routes and optional surfaces honest', () => {
    const paths = artifactPaths(repoRoot);
    const brief = artifactText(repoRoot, 'src/app/brief/page.tsx');
    expect(brief).toContain("redirect('/profile')");
    expect(brief).not.toContain('/profile/brief');

    const fill = artifactText(repoRoot, 'src/lib/offline/fill.ts');
    expect(fill).not.toMatch(/\/api\/study\/offline-pack|\bfetch(?:WithDeadline)?\s*\(/);
    expect(fill).toContain('return false;');

    const navigation = artifactText(repoRoot, 'src/components/Navigation.tsx');
    expect(navigation).toContain('ReviewNavigation');
    expect(navigation).toContain('isCohortHost?: boolean');
    expect(navigation).toContain('isCohortHost?: boolean');
    expect(navigation).toContain("session?.user ? '/profile' : '/auth/signin'");
    expect(navigation).not.toMatch(/\/content|\/clinical|\/review/);
    const content = artifactText(repoRoot, 'src/app/content/page.tsx');
    expect(content).toContain("redirect('/usmle/step1')");
    const settings = artifactText(
      repoRoot,
      'src/app/profile/settings/ProfileSettingsClient.tsx',
    );
    expect(settings).toContain('<PersonalDocumentsDestination />');
    expect(settings).not.toContain('/profile/documents');
    const documentsDestination = artifactText(
      repoRoot,
      'src/app/profile/settings/PersonalDocumentsDestination.tsx',
    );
    expect(documentsDestination).toContain('return null;');
    expect(documentsDestination).not.toContain('/profile/documents');
    const termProvider = artifactText(repoRoot, 'src/components/TermProvider.tsx');
    expect(termProvider).not.toMatch(/\bfetch\s*\(|\/api\/glossary/);
    const questionBankMcq = artifactText(
      repoRoot,
      'src/components/content/QuestionBankMCQ.tsx',
    );
    expect(questionBankMcq).not.toMatch(/\bfetch\s*\(|\/api\/question-bank/);
    const citation = artifactText(repoRoot, 'src/components/content/Citation.tsx');
    expect(citation).not.toMatch(/\bfetch\s*\(|\/api\/citations/);
    const activeModules = artifactText(repoRoot, 'src/hooks/useActiveModules.ts');
    expect(activeModules).not.toMatch(/\bfetch\s*\(|\/api\/modules/);
    const offlineShell = artifactText(
      repoRoot,
      'src/components/offline/OfflineTabShell.tsx',
    );
    expect(offlineShell).toContain('does not download answer-bearing study sessions');
    expect(offlineShell).toContain('href="/usmle/step1"');
    expect(offlineShell).not.toMatch(
      /ClinicalLesson|ExamProtocol|UnifiedReview|BriefView|\/api\//,
    );
    const offlineFigures = artifactText(repoRoot, 'src/lib/offline/figures.ts');
    expect(offlineFigures).not.toMatch(/\/api\/figures|['"`]\/figures\//);
    expect(offlineFigures).toContain('md3-public-open-media-v1');
    expect(offlineFigures).toContain('export async function readCachedFigure');
    expect(offlineFigures).toContain('export async function ensureFiguresCached');
    const offlineImageKey = artifactText(repoRoot, 'src/lib/offline/image-key.ts');
    expect(offlineImageKey).toContain("value.startsWith('/open-media/')");
    expect(offlineImageKey).not.toContain("'/figures/'");

    for (const prefix of [
      'src/app/api/auth/magic-link',
      'src/app/api/auth/verify',
      'src/app/admin',
      'src/app/api/admin',
      'src/app/api/analytics',
      'src/app/api/audit',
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
      'src/app/deep-dive',
      'src/app/__qa-wba4',
      'src/app/docs',
      'src/app/download/harvester',
      'src/app/f',
      'src/app/learn',
      'src/app/practice',
      'src/app/profile/documents',
      'src/app/questions',
      'src/app/qa-wba4',
      'src/app/qa-wba4-checklist',
      'src/app/review',
      'src/app/sandbox',
      'src/app/study',
      'src/app/x',
    ]) {
      expect(
        [...paths].filter((filePath) => filePath === prefix || filePath.startsWith(`${prefix}/`)),
        `${prefix} must be absent from the public artifact`,
      ).toEqual([]);
    }

    const selectedApiRoutes = [...paths]
      .filter((filePath) => /^src\/app\/api\/.+\/route\.(?:js|jsx|ts|tsx)$/.test(filePath))
      .sort();
    expect(selectedApiRoutes).toEqual([...PUBLIC_API_ROUTE_PATHS].sort());
    const selectedPages = [...paths]
      .filter((filePath) => /^src\/app(?:\/.*)?\/page\.(?:js|jsx|ts|tsx)$/.test(filePath))
      .sort();
    expect(selectedPages).toEqual([...PUBLIC_PAGE_ROUTE_PATHS].sort());
    const selectedAppHandlers = [...paths]
      .filter((filePath) => (
        !filePath.startsWith('src/app/api/')
        && /^src\/app\/.+\/route\.(?:js|jsx|ts|tsx)$/.test(filePath)
      ))
      .sort();
    expect(selectedAppHandlers).toEqual([...PUBLIC_APP_HANDLER_ROUTE_PATHS].sort());
    const selectedAppShellFiles = [...paths]
      .filter((filePath) => (
        /^src\/app(?:\/.*)?\/(?:default|error|global-error|layout|loading|not-found|template)\.(?:js|jsx|ts|tsx)$/
          .test(filePath)
      ))
      .sort();
    expect(selectedAppShellFiles).toEqual([...PUBLIC_APP_SHELL_PATHS].sort());
    const selectedMetadataRoutes = [...paths]
      .filter((filePath) => (
        /^src\/app(?:\/.*)?\/(?:apple-icon|icon|manifest|opengraph-image|robots|sitemap|twitter-image)\.(?:js|jsx|ts|tsx)$/
          .test(filePath)
      ))
      .sort();
    expect(selectedMetadataRoutes).toEqual([...PUBLIC_METADATA_ROUTE_PATHS].sort());

    for (const prefix of [
      'src/app/admin',
      'src/app/auth/verify-email',
      'src/app/cards',
      'src/app/deep-dive',
      'src/app/f',
      'src/app/learn',
      'src/app/practice',
      'src/app/questions',
      'src/app/review',
      'src/app/sandbox',
      'src/app/study',
      'src/app/x',
    ]) {
      expect(
        [...paths].filter((filePath) => filePath === prefix || filePath.startsWith(`${prefix}/`)),
        `${prefix} must not expose a public page`,
      ).toEqual([]);
    }
  });

  it('contains no outgoing production reference to an omitted route', () => {
    const paths = artifactPaths(repoRoot);
    const forbidden = [
      '/md1',
      '/md2',
      '/profile/brief',
      '/api/study/offline-pack',
      '/api/auth/magic-link',
      '/api/auth/verify',
      '/api/citations',
      '/api/glossary',
      '/api/question-bank',
      '/auth/mobile-verify',
      '/api/sync/content/cards',
      '/api/sync/content/glossary',
      '/api/sync/content/questions',
      '/api/terminology',
      '/api/user/documents',
      '/docs/harvest',
      '/download/harvester',
      '/profile/documents',
      '/settings',
      '/x/admin',
    ];
    const findings: string[] = [];

    for (const filePath of [...paths].sort()) {
      if (!filePath.startsWith('src/')) continue;
      if (!/\.(?:ts|tsx)$/.test(filePath) || /\.test\.tsx?$/.test(filePath)) continue;
      const source = artifactText(repoRoot, filePath);
      for (const target of outgoingStaticTargets(source)) {
        const omitted = forbidden.find((route) => (
          target === route || target.startsWith(`${route}/`) || target.startsWith(`${route}?`)
        ));
        if (omitted) findings.push(`${filePath} -> ${target}`);
      }
    }

    expect(findings, `outgoing links target omitted routes:\n${findings.join('\n')}`).toEqual([]);
    // Whole-artifact scan: ~2s idle, but the 5s default encodes "a unit test
    // this slow is hung", which is the wrong premise for a boundary walk whose
    // cost tracks repo size. Same treatment as the harvester scan (a9efadd0).
  }, 30_000);

  it('keeps the reachable page graph on the reviewed Step 1 surface', () => {
    const reachable = reachableArtifactModules(repoRoot);
    const forbiddenModulePrefixes = [
      'src/components/brief/',
      'src/components/exams/',
    ];
    expect(
      [...reachable].filter((filePath) => (
        filePath !== 'src/components/review/LoadingSkeleton.tsx'
        && forbiddenModulePrefixes.some((prefix) => filePath.startsWith(prefix))
      )),
      'public pages must not import omitted Brief or Clinical interfaces',
    ).toEqual([]);

    expect(reachable.has('src/components/review/UnifiedReview.tsx')).toBe(true);
    expect(reachable.has('src/components/cohort/PublicReviewClient.tsx')).toBe(false);

    const allowedTargets = new Set([
      '/',
      '/about',
      '/auth/signin',
      '/brief',
      '/content',
      '/gamsat',
      '/anatomy',
      '/anatomy/abducens',
      '/api/anatomy/abducens',
      '/offline',
      '/privacy',
      '/profile',
      '/profile/settings',
      '/profile/stats',
      // The offline connectivity probe HEADs a tiny public asset (src/lib/offline/connectivity.ts).
      '/file.svg',
      '/tech',
      '/terms',
      '/usmle',
      '/usmle/step1',
      '/usmle/step1/study',
      '/api/auth/claim-guest-progress',
      '/api/auth/session',
      '/api/session/bootstrap',
      '/api/cohort/answer',
      '/api/cohort/card-grade',
      '/api/cohort/profile',
      '/api/cohort/turn',
      '/api/cohort/feedback',
      '/api/content/flag',
      // The GAMSAT session fetches its selection index, then one passage. The
      // passage target is a template literal, so it is listed in the same
      // interpolated form the static scan reports.
      '/api/gamsat/answer',
      '/api/gamsat/corpus',
      '/api/gamsat/passage/${encodeURIComponent(picked.id)}',
      '/api/help',
      '/api/track',
      '/api/user',
      '/api/user/cc-subrotation',
      '/api/user/email-aliases',
      '/api/usmle/step1/answer',
      '/api/usmle/step1/progress',
      '/api/usmle/step1/session',
    ]);
    // The same controller now serves both products. These exact references
    // belong to MD3 capabilities hidden on Cohort or to item kinds the public
    // turn parser refuses. Keep the source/target pairs explicit: an added
    // dependency still fails this scan. Public card/MCQ browser tests assert
    // these capabilities are not invoked; route allowlists remain independent.
    const hostGatedReviewTargets = new Set([
      'src/components/study/ContentBrowser.tsx -> /api/study/browser',
      'src/components/review/CardFeedback.tsx -> /api/cards/feedback',
      'src/components/review/CardImage.tsx -> /api/figures/delivery',
      'src/components/review/CardItemView.tsx -> /cards/${item.id}',
      'src/components/review/McqItemView.tsx -> /questions/${item.id}',
      'src/components/review/RotationOnboarding.tsx -> /api/user/curriculum-request',
      'src/components/review/RotationOnboarding.tsx -> /api/user/rotation',
      // The first-run and Year 4 rollover bands are not rendered on the Cohort host (review-page-client gates them).
      'src/components/review/YearPicker.tsx -> /api/user/rotation',
      'src/components/review/Year4CheckIn.tsx -> /api/user/year4-intake',
      'src/components/review/Year4CheckIn.tsx -> /onboarding',
      'src/components/review/StationChip.tsx -> /clinical/station-topics.json',
      'src/components/review/StationDrawer.tsx -> /clinical/${stationId}',
      'src/components/review/StationDrawer.tsx -> /api/clinical/stations/${encodeURIComponent(id)}',
      'src/components/review/UnifiedReview.tsx -> /practice-exam',
      'src/components/review/UnifiedReview.tsx -> /api/study/session-event',
      'src/components/review/VideoItemView.tsx -> /api/videos/${encodeURIComponent(item.id)}/delivery',
      'src/components/review/clip-url-recovery.ts -> /api/clips/${encodeURIComponent(clip.id)}/delivery',
      'src/components/review/hooks/useReviewSession.ts -> /api/study/record',
      'src/components/review/hooks/useReviewSession.ts -> /api/cards/feedback',
      'src/components/review/hooks/useTopicReadiness.ts -> /api/study/topic-readiness',
      // No videos / No images is not offered on Cohort (UnifiedReview's offerMediaChoice).
      'src/components/media/useReviewMediaPreferences.ts -> /api/study/media-preferences',
      // No exam follow-ups: signed-in md3 learners only; follow-ups never reach Cohort.
      'src/components/review/usePracticeFollowUpPreference.ts -> /api/study/follow-up-preference',
    ]);
    allowedTargets.add('/api/content/flag/images/${id}');
    allowedTargets.add('/api/content/flag/images/${data.attachmentId}');
    const findings: string[] = [];
    for (const filePath of [...reachable].sort()) {
      for (const target of outgoingStaticTargets(artifactText(repoRoot, filePath))) {
        if (target.startsWith('/') && !allowedTargets.has(target)
          && !hostGatedReviewTargets.has(`${filePath} -> ${target}`)) {
          findings.push(`${filePath} -> ${target}`);
        }
      }
    }
    expect(findings, `reachable page graph targets unreviewed routes:\n${findings.join('\n')}`)
      .toEqual([]);
  });

  it('ships truthful operator, alpha-access, and deployment contracts', () => {
    const paths = artifactPaths(repoRoot);
    for (const route of [
      'src/app/about/page.tsx',
      'src/app/privacy/page.tsx',
      'src/app/terms/page.tsx',
    ]) {
      expect(paths.has(route), `${route} must exist in the public artifact`).toBe(true);
    }

    const appShell = artifactText(repoRoot, 'src/components/AppShell.tsx');
    expect(appShell).toContain('href="/privacy"');
    expect(appShell).toContain('href="/terms"');
    const about = artifactText(repoRoot, 'src/app/about/page.tsx');
    expect(about).toContain('25 original');
    expect(about).toContain('not a comprehensive Step 1 bank');
    expect(about).toContain('https://www.usmle.org/about-usmle');
    expect(about).toContain('https://www.usmle.org/what-to-know/exam-security-fairness');
    expect(about).not.toMatch(
      /Never schedules reviews after your exam|Increases frequency in the final week|Ensures complete curriculum coverage|Every interaction feeds your knowledge state/,
    );
    const privacy = artifactText(repoRoot, 'src/app/privacy/page.tsx');
    expect(privacy).toContain(
      'artifact itself provides no self-service account-data export or account deletion',
    );
    expect(privacy).toContain('Before onboarding learners');
    const terms = artifactText(repoRoot, 'src/app/terms/page.tsx');
    expect(terms).toContain('LICENSE-CONTENT.md');
    expect(terms).toContain('must not contradict');

    const usmleLayout = artifactText(repoRoot, 'src/app/usmle/layout.tsx');
    expect(usmleLayout).not.toContain('adminGate');
    expect(usmleLayout).toContain('USMLE® is a registered trademark');
    expect(usmleLayout).toContain('USMLE_PUBLIC_SOURCE_URL');
    expect(usmleLayout).toContain('USMLE_PUBLIC_SOURCE_CTA');
    expect(artifactText(repoRoot, 'src/lib/usmle/public-source.ts')).toContain(
      'https://github.com/todd866/cohort',
    );
    expect(artifactText(repoRoot, 'src/lib/usmle/public-source.ts')).toContain(
      'Fork on GitHub',
    );
    const usmleLanding = artifactText(repoRoot, 'src/app/usmle/page.tsx');
    expect(usmleLanding).toContain('Start Step 1 study');
    expect(usmleLanding).toContain('USMLE_PUBLIC_SOURCE_URL');
    expect(usmleLanding).not.toContain('Steal this bank');
    const readme = artifactText(repoRoot, 'README.md');
    expect(readme).toContain(
      '/usmle is a public early product: guests and signed-in users can study',
    );
    // Derive the advertised counts from the corpus rather than pinning a
    // literal. A hardcoded number is how the published README came to claim 25
    // questions while the release carried 412 — the contract stayed green
    // because it was asserting the stale figure, not the truth.
    const release = JSON.parse(
      artifactText(repoRoot, 'open-content/usmle/step1/release-v1.json'),
    ) as { questionIds: string[] };
    const baseline = JSON.parse(
      artifactText(repoRoot, 'open-content/usmle/step1/baseline-v1.json'),
    ) as { questionIds: string[] };
    expect(release.questionIds.length).toBeGreaterThan(0);

    // A release manifest is not self-contained if its explicitly reviewed FOSS
    // artifact omits a released question or the prompt-media bytes it names.
    // Keep this derived from the artifact view so adding a release ID without
    // updating the distribution policy fails closed.
    const releasedQuestionFiles = new Map<string, {
      path: string;
      imageUrl?: string;
    }>();
    for (const filePath of [...paths].filter((candidate) => (
      candidate.startsWith('open-content/usmle/step1/questions/')
      && candidate.endsWith('.json')
    ))) {
      const question = JSON.parse(artifactText(repoRoot, filePath)) as {
        id?: unknown;
        imageUrl?: unknown;
      };
      if (typeof question.id !== 'string') continue;
      releasedQuestionFiles.set(question.id, {
        path: filePath,
        ...(typeof question.imageUrl === 'string' ? { imageUrl: question.imageUrl } : {}),
      });
    }
    const omittedReleasedIds = release.questionIds.filter((id) => !releasedQuestionFiles.has(id));
    expect(
      omittedReleasedIds,
      `FOSS artifact omits released questions:\n${omittedReleasedIds.join('\n')}`,
    ).toEqual([]);
    const omittedPromptMedia = release.questionIds.flatMap((id) => {
      const question = releasedQuestionFiles.get(id);
      if (!question?.imageUrl?.startsWith('/figures/usmle/step1/')) return [];
      const mediaPath = `open-content/usmle/step1/media/${path.posix.basename(question.imageUrl)}`;
      return paths.has(mediaPath) ? [] : [`${question.path} -> ${mediaPath}`];
    });
    expect(
      omittedPromptMedia,
      `FOSS artifact omits released prompt media:\n${omittedPromptMedia.join('\n')}`,
    ).toEqual([]);

    expect(readme).toMatch(
      new RegExp(`${release.questionIds.length} original, citation-backed`, 'i'),
    );
    expect(readme).toMatch(new RegExp(`${baseline.questionIds.length} original`, 'i'));
    // The module rows are counted too, and from the same manifests the seeds read.
    const moduleQuestions = JSON.parse(
      artifactText(repoRoot, 'open-content/modules/release-v1.json'),
    ) as { questionIds: string[] };
    const moduleCards = JSON.parse(
      artifactText(repoRoot, 'open-content/modules/cards-release-v1.json'),
    ) as { cardIds: string[] };
    const originalQuestions = JSON.parse(
      artifactText(repoRoot, 'open-content/modules/original-questions-release-v1.json'),
    ) as { questionIds: string[] };
    const originalCards = JSON.parse(
      artifactText(repoRoot, 'open-content/modules/original-card-ids-v1.json'),
    ) as { ids: string[] };
    expect(readme).toContain(`| ${moduleQuestions.questionIds.length} guideline-cited items`);
    expect(readme).toContain(`| ${moduleCards.cardIds.length.toLocaleString('en-US')} cloze cards`);
    expect(readme).toContain(`| ${originalQuestions.questionIds.length} written for Cohort`);
    expect(readme).toContain(`${originalCards.ids.length} of them are anatomy cards written for Cohort`);
    expect(readme).toContain('https://cohort.md');
    expect(readme).not.toContain(
      'Current /usmle routes are administrator-gated: set ADMIN_EMAILS',
    );
    expect(readme).toContain('AUTH_TRUST_MD3_COHORT_HOSTS=true');
    expect(readme).toContain('leave AUTH_URL and NEXTAUTH_URL unset');
    expect(artifactText(repoRoot, 'src/lib/question-groups/types.ts')).not.toMatch(
      /pub-[a-f0-9]+\.r2\.dev/i,
    );

    const sourceRepository = artifactText(repoRoot, 'src/lib/source-repository.ts');
    expect(sourceRepository).toContain("url.protocol !== 'https:'");
    expect(sourceRepository).toContain('url.username || url.password');
    const robots = artifactText(repoRoot, 'src/app/robots.ts');
    // '/practice-exam/cah' is md3's public, shareable practice paper (Facebook
    // previews obey robots.txt). The route is excluded from this artifact, so
    // here the allow is a no-op rather than a promise; the contract that
    // matters is disallow-by-default with no admin or sandbox exposure.
    expect(robots).toContain("allow: ['/about', '/privacy', '/terms', '/practice-exams', '/practice-exam/cah', '/practice-exam/critical-care', '/practice-exam/paam', '/practice-exam/pwh']");
    expect(robots).toContain("disallow: '/'");
    expect(robots).not.toMatch(/\/x\/|\/sandbox|\/admin/);
  });

  it('contains no private storage deployment or harvester defaults', () => {
    const policy = artifactView(repoRoot).policy;
    const paths = artifactPaths(repoRoot);
    const nextConfig = artifactText(repoRoot, 'next.config.ts');
    const analyticsConfig = artifactText(repoRoot, 'src/lib/analytics-config.ts');
    const vercel = JSON.parse(artifactText(repoRoot, 'vercel.json')) as Record<string, unknown>;
    const envExample = artifactText(repoRoot, '.env.example');
    expect(vercel).toEqual({
      framework: 'nextjs',
      buildCommand: 'npm run build:release',
    });
    expect(nextConfig).not.toMatch(
      /07a71a4e03927825c004e38b1c2ed9d1|pub-65e46a1a34f14c58abccbea86fffdac9|pub-c376f836c4cc4ecfae4c8b545e006a47|md3-anatomy|md3-videos-private|md3-user-documents-private|md3-figures|\/figures\/ecg-db/,
    );
    expect(nextConfig).toContain('vercelAnalyticsCspSources');
    expect(nextConfig).not.toMatch(
      /https:\/\/(?:va\.vercel-scripts\.com|vitals\.vercel-insights\.com)/,
    );
    expect(analyticsConfig).toContain('enabled: boolean = isVercelAnalyticsEnabled()');
    expect(analyticsConfig).toContain(': { script: [], connect: [] }');
    expect(envExample).not.toMatch(
      /07a71a4e03927825c004e38b1c2ed9d1|pub-65e46a1a34f14c58abccbea86fffdac9|pub-c376f836c4cc4ecfae4c8b545e006a47|md3-anatomy|md3-videos-private|md3-user-documents-private|md3-figures/,
    );
    for (const name of [
      'ANTHROPIC_API_KEY',
      'APPLE_SECRET',
      'BLOB_READ_WRITE_TOKEN',
      'CLOUDFLARE_API_TOKEN',
      'CLOUDFLARE_R2_ACCESS_KEY_ID',
      'CLOUDFLARE_R2_SECRET_ACCESS_KEY',
      'CRON_SECRET',
      'GEMINI_API_KEY',
      'GOOGLE_CLIENT_SECRET',
      'MD3_PAPERSCOPE_TOKEN',
      'NEXTAUTH_SECRET',
      'OPENAI_API_KEY',
      'OPS_ALERT_WEBHOOK_TOKEN',
      'QDRANT_API_KEY',
      'RESEND_API_KEY',
      'R2_FIGURES_ACCESS_KEY_ID',
      'R2_FIGURES_SECRET_ACCESS_KEY',
    ]) {
      expect(envExample).toMatch(new RegExp(`^${name}=""$`, 'm'));
    }
    expect(envExample).toMatch(/^EMAIL_FROM=""$/m);

    const forbiddenText = [
      'claude.ai/referral',
      'github.com/todd866/harvest',
    ];
    const findings: string[] = [];
    for (const filePath of [...paths].sort()) {
      if (/\.test\.tsx?$/.test(filePath)) continue;
      // Open Step 1 corpus/media dominate the path set; harvester leakage belongs
      // in app/scripts config, not in redistributable question JSON or SVGs.
      if (filePath.startsWith('open-content/usmle/step1/questions/')) continue;
      if (filePath.startsWith('open-content/usmle/step1/media/')) continue;
      if (!/\.(?:css|example|js|json|md|mjs|prisma|sh|sql|ts|tsx|yml)$/.test(filePath)) {
        continue;
      }
      const source = artifactText(repoRoot, filePath).toLowerCase();
      for (const needle of forbiddenText) {
        if (source.includes(needle)) findings.push(`${filePath}: ${needle}`);
      }
    }
    expect(findings, `private harvester references:\n${findings.join('\n')}`).toEqual([]);

    expect(policy.generatedTextFiles.filter((file) => file.path === 'next.config.ts'))
      .toHaveLength(1);
    expect(nextConfig).not.toContain('/static-queues');
    expect(nextConfig).not.toMatch(/source:\s*['"]\/figures|destination:\s*`?\$\{base\}\/figures/);
    expect([...paths].filter((filePath) => filePath.startsWith('public/static-queues/')))
      .toEqual([]);
    expect(policy.includeFiles).not.toContain('scripts/content/generate-static-queues.ts');
    const publicPackage = JSON.parse(artifactText(repoRoot, 'package.json')) as {
      scripts: Record<string, string>;
    };
    expect(publicPackage.scripts).not.toHaveProperty('generate:static-queues');
    expect(JSON.stringify(publicPackage.scripts)).not.toContain('generate-static-queues');
  }, 30_000);

  it('ships every branded icon referenced by the manifest and root metadata', () => {
    const policy = artifactView(repoRoot).policy;
    const paths = artifactPaths(repoRoot);
    const manifests = [buildWebManifest('md3.info'), buildWebManifest('cohort.md')];
    expect(manifests.map((manifest) => manifest.start_url)).toEqual([
      '/',
      '/',
    ]);
    expect(paths.has('src/app/usmle/step1/page.tsx')).toBe(true);
    const referenced = new Set(manifests.flatMap((manifest) => (
      // Strip the cache-busting ?v= that makes installed apps refresh their icon.
      manifest.icons.map((icon) => icon.src.slice(1).replace(/\?.*$/, ''))
    )));
    const layout = artifactText(repoRoot, 'src/app/layout.tsx');
    for (const match of layout.matchAll(/["'`]\/(icons\/[^"'`?]+apple-touch\.png)(?:\?[^"'`]*)?["'`]/g)) {
      referenced.add(match[1]);
    }

    expect(referenced).toEqual(new Set([
      'public/icons/cohort-192.png'.replace(/^public\//, ''),
      'public/icons/cohort-512.png'.replace(/^public\//, ''),
      'public/icons/cohort-apple-touch.png'.replace(/^public\//, ''),
      'public/icons/cohort-maskable-512.png'.replace(/^public\//, ''),
      'public/icons/md3-192.png'.replace(/^public\//, ''),
      'public/icons/md3-512.png'.replace(/^public\//, ''),
      'public/icons/md3-apple-touch.png'.replace(/^public\//, ''),
      'public/icons/md3-maskable-512.png'.replace(/^public\//, ''),
    ]));

    for (const relativeUrl of referenced) {
      const filePath = `public/${relativeUrl}`;
      expect(paths.has(filePath), `${filePath} is referenced but not exported`).toBe(true);
      const binary = policy.allowedBinaryFiles.find((entry) => entry.path === filePath);
      expect(binary).toEqual(expect.objectContaining({ licence: 'MIT', notice: 'LICENSE' }));
      expect(crypto.createHash('sha256')
        .update(fs.readFileSync(path.join(repoRoot, filePath)))
        .digest('hex')).toBe(binary?.sha256);
    }
  });
});
