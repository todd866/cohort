import { execFileSync } from 'node:child_process';

const FULL_SHA = /^[0-9a-f]{40}$/;

function readGitHead(): string {
  return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

/**
 * The commit this build was made from, for the `md3-build` meta tag: the page
 * tells its service worker which build it belongs to, and a release checks the
 * live site against the commit it pushed. Resolved once, at build time, from
 * the checkout itself, so it needs nothing from the hosting platform.
 */
export function resolveBuildSha(
  env: Record<string, string | undefined> = process.env,
  gitHead: () => string = readGitHead,
): string {
  const named = env.MD3_BUILD_SHA?.trim().toLowerCase() ?? '';
  if (FULL_SHA.test(named)) return named;
  try {
    const head = gitHead().trim().toLowerCase();
    return FULL_SHA.test(head) ? head : '';
  } catch {
    return '';
  }
}
