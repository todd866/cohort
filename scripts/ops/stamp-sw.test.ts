import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const REPO_ROOT = process.cwd();
const STAMP_SCRIPT = join(REPO_ROOT, 'scripts/ops/stamp-sw.sh');

function tempSw(contents: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'sw-stamp-'));
  const f = join(dir, 'sw.js');
  writeFileSync(f, contents);
  return f;
}

describe('public/sw.js build stamp (recurrence guard)', () => {
  it('keeps the __BUILD_STAMP__ placeholder so each deploy ships a fresh, updatable SW', () => {
    // If this fails, someone committed the post-stamp output and froze the SW —
    // browsers will never fetch a new service worker. Restore with:
    //   git checkout -- public/sw.js
    const sw = readFileSync(join(REPO_ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toContain('__BUILD_STAMP__');
  });

  it('caches only immutable same-origin build assets', () => {
    const sw = readFileSync(join(REPO_ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toContain('url.origin !== self.location.origin');
    expect(sw).toContain("url.pathname.startsWith('/_next/static/')");
    expect(sw).not.toContain('md3-sessions-v1');
    expect(sw).not.toContain('staleWhileRevalidateSession');
    expect(sw).not.toContain('event.respondWith(networkFirst');
  });

  it('purges every cache outside the keep-list on activation', () => {
    const sw = readFileSync(join(REPO_ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toContain("const CACHE_NAME = 'md3-static-v2'");
    expect(sw).toContain("const FIGURE_CACHE = 'md3-figures-v1'");
    // The keep-list is the whole allowance: build assets, the credentialless
    // offline shell, and figure bytes explicitly stored after entitlement.
    expect(sw).toContain('const KEEP_CACHES = [CACHE_NAME, SHELL_CACHE, FIGURE_CACHE]');
    expect(sw).toContain(
      'keys.filter((key) => !KEEP_CACHES.includes(key)).map((key) => caches.delete(key))',
    );
  });

  it('passes Next RSC requests through without caching and reports failures to the client', () => {
    const sw = readFileSync(join(REPO_ROOT, 'public/sw.js'), 'utf8');
    expect(sw).toContain("request.headers.get('RSC') === '1'");
    expect(sw).toContain("url.searchParams.has('_rsc')");
    expect(sw).toContain('url.pathname,');
    expect(sw).toContain('event.clientId,');

    const start = sw.indexOf('async function networkThenReportRscFailure');
    const end = sw.indexOf('async function networkThenShell', start);
    const handler = sw.slice(start, end);
    expect(handler).toContain('return await fetchNavigationNetwork(request)');
    expect(handler).toContain("client?.postMessage({ type: 'md3-rsc-navigation-failed', path })");
    expect(handler).toContain('throw err');
    expect(handler).not.toContain('cache.put');
    expect(handler).not.toContain('cache.add');
    expect(handler).not.toContain('caches.match');
    expect(sw).toContain('const NAVIGATION_NETWORK_DEADLINE_MS = 10_000');
    // Documents and RSC payloads both treat an origin 500 as a failed
    // navigation: the worker reports the RSC failure to the page, while a
    // document can fall back to the credentialless offline shell. Keep this
    // assertion aligned with the runtime contract in sw-offline-navigation.test.ts.
    expect(sw).toContain('const TRANSIENT_GATEWAY_STATUSES = [500, 502, 503, 504]');
  });

  it('never writes a navigation response to a cache', () => {
    // v1 cached navigations by URL, which retained one user's rendered pages
    // across logout. The offline fallback must not reintroduce that: navigations
    // are served from the network and forgotten, and the ONLY document in a
    // cache is /offline, which is fetched unauthenticated and is user-agnostic.
    const sw = readFileSync(join(REPO_ROOT, 'public/sw.js'), 'utf8');
    const handler = sw.slice(sw.indexOf('async function networkThenShell'));
    expect(handler).not.toContain('cache.put');
    expect(handler).not.toContain('cache.add');
    expect(sw).toContain("const OFFLINE_ROUTE = '/offline'");
  });
});

describe('stamp-sw.sh', () => {
  it('uses validated Vercel commit metadata when an archive has no Git directory', () => {
    const f = tempSw('// build: __BUILD_STAMP__\n');
    execFileSync('sh', [STAMP_SCRIPT, f], { cwd: dirname(f), env: { ...process.env, VERCEL_GIT_COMMIT_SHA: 'abcdef0123'.repeat(4) }, stdio: 'pipe' });
    expect(readFileSync(f, 'utf8')).toBe('// build: abcdef012\n');
  });
  it('prefers the real checkout over unrelated metadata and refuses malformed archive metadata', () => {
    // The public artifact intentionally has no .git. Create an independent
    // checkout so this precedence assertion works in both distributions.
    const checkout = mkdtempSync(join(tmpdir(), 'md3-stamp-git-'));
    execFileSync('git', ['init', '--quiet', checkout], { stdio: 'pipe' });
    execFileSync('git', ['-c', 'user.name=Stamp fixture', '-c', 'user.email=stamp@demo.invalid',
      '-c', 'commit.gpgsign=false', 'commit', '--quiet', '--allow-empty', '-m', 'Stamp fixture'], { cwd: checkout, stdio: 'pipe' });
    const f = tempSw('// build: __BUILD_STAMP__\n');
    const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: checkout, encoding: 'utf8' }).trim();
    execFileSync('sh', [STAMP_SCRIPT, f], { cwd: checkout, env: { ...process.env, VERCEL_GIT_COMMIT_SHA: 'a'.repeat(40) }, stdio: 'pipe' });
    expect(readFileSync(f, 'utf8')).toBe(`// build: ${sha}\n`);
    for (const invalid of ['abc1234', 'a'.repeat(39), 'a'.repeat(40) + '\n', '$(not-a-command)', 'a'.repeat(39) + '/']) {
      const target = tempSw('// build: __BUILD_STAMP__\n');
      expect(() => execFileSync('sh', [STAMP_SCRIPT, target], { cwd: dirname(target), env: { ...process.env, VERCEL_GIT_COMMIT_SHA: invalid }, stdio: 'pipe' })).toThrow();
      expect(readFileSync(target, 'utf8')).toContain('__BUILD_STAMP__');
    }
  });
  it('replaces the placeholder with a build stamp (on a file passed as $1)', () => {
    const f = tempSw('// build: __BUILD_STAMP__\nconst x = 1;\n');
    execFileSync('sh', [STAMP_SCRIPT, f], { cwd: REPO_ROOT });
    const out = readFileSync(f, 'utf8');
    expect(out).not.toContain('__BUILD_STAMP__');
    expect(out).toMatch(/^\/\/ build: \S+/);
  });

  it('fails loudly (non-zero exit) when the placeholder is missing', () => {
    // An already-stamped / frozen file must break the build, not silently no-op.
    const f = tempSw('// build: abc1234\nconst x = 1;\n');
    expect(() =>
      execFileSync('sh', [STAMP_SCRIPT, f], { cwd: REPO_ROOT, stdio: 'pipe' })
    ).toThrow();
  });
});

it('excludes the external question-bank symlink itself as well as a directory during deployment', () => {
  const lines = readFileSync(join(REPO_ROOT, '.vercelignore'), 'utf8').split(/\r?\n/);
  expect(lines).toContain('/question-bank/');
  expect(lines).toContain('/question-bank');
});

describe('shell cache is build-stamped', () => {
  it('names SHELL_CACHE with the build placeholder, not a fixed version', () => {
    // A fixed 'md3-shell-v1' survived every deploy. networkThenShell serves that
    // cached shell whenever a navigation fetch times out, so a learner on a slow
    // connection got a months-old shell whose router did not know routes added
    // since — rendering "Page not found" for a live route returning 200.
    const sw = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');
    expect(sw).toMatch(/const SHELL_CACHE = 'md3-shell-__BUILD_STAMP__';/);
    expect(sw).not.toMatch(/const SHELL_CACHE = 'md3-shell-v\d+';/);
  });

  it('keeps the stamped shell in KEEP_CACHES so activate() prunes the previous build', () => {
    const sw = readFileSync(resolve(process.cwd(), 'public/sw.js'), 'utf8');
    expect(sw).toMatch(/KEEP_CACHES = \[[^\]]*SHELL_CACHE/);
  });
});

describe('restore-sw-stamp.sh', () => {
  it('returns every stamped placeholder, so a local build never leaves sw.js stamped', () => {
    // 3 Oct 2026: SW_BUILD (the build the worker reports to the page) was
    // stamped by stamp-sw.sh but not restored. A committed stamp would ship an
    // old build id and the page would reload on every update again.
    const original = readFileSync(resolve(REPO_ROOT, 'public/sw.js'), 'utf8');
    const f = tempSw(original);
    const env = { ...process.env, VERCEL: '' };
    execFileSync('sh', [STAMP_SCRIPT, f], { cwd: REPO_ROOT, env, stdio: 'pipe' });
    expect(readFileSync(f, 'utf8')).not.toContain('__BUILD_STAMP__');
    execFileSync('sh', [join(REPO_ROOT, 'scripts/ops/restore-sw-stamp.sh'), f], { cwd: REPO_ROOT, env });
    expect(readFileSync(f, 'utf8')).toBe(original);
  });

  it('keeps the stamp when a server deploy serves public/ from the build checkout', () => {
    // next start serves public/sw.js from disk, so restoring the placeholder after the
    // build un-stamps the live worker. 28 Nov 2026: md3.info served __BUILD_STAMP__.
    const original = readFileSync(resolve(REPO_ROOT, 'public/sw.js'), 'utf8');
    const f = tempSw(original);
    const env = { ...process.env, VERCEL: '', MD3_KEEP_SW_STAMP: '1' };
    execFileSync('sh', [STAMP_SCRIPT, f], { cwd: REPO_ROOT, env, stdio: 'pipe' });
    execFileSync('sh', [join(REPO_ROOT, 'scripts/ops/restore-sw-stamp.sh'), f], { cwd: REPO_ROOT, env });
    expect(readFileSync(f, 'utf8')).not.toContain('__BUILD_STAMP__');
  });
});
