/**
 * Exact, case-insensitive email comparison for Prisma filters.
 *
 * Every lookup that decides WHICH account an address belongs to (sign-in,
 * provider linking, alias ownership, deletion scope) must go through here.
 *
 * Why not `{ equals: email, mode: 'insensitive' }`: Prisma (probed on 7.9.1
 * against Postgres) compiles that to `"email" ILIKE $1` with no escaping, so
 * `_` matches any one character and `%` any run. A provider-verified
 * `j_hn.doe@…` then matched `john.doe@…`, and a native Apple/Google sign-in
 * attached itself to the other person's account.
 *
 * `{ in: [...], mode: 'insensitive' }` compiles to
 * `LOWER("email") IN (LOWER($1), ...)`: plain equality after case folding, so
 * `_`, `%` and `\` are ordinary characters and nothing needs escaping. Do NOT
 * escape the values: under LOWER IN an escaped `\_` is a literal backslash and
 * the real address would stop matching.
 *
 * The compiled SQL is a Prisma implementation detail that mocked tests cannot
 * see. After a Prisma upgrade, re-run a read-only mirror probe (an address with
 * `_` must not match its one-character neighbour) before trusting this file.
 * `src/lib/email-match-scan.test.ts` keeps call sites on this helper.
 */
export function emailMatches(email: string): { in: string[]; mode: 'insensitive' } {
  return { in: [email], mode: 'insensitive' };
}

/** Exact, case-insensitive match against any of several addresses. */
export function emailMatchesAny(emails: Iterable<string>): { in: string[]; mode: 'insensitive' } {
  return { in: [...emails], mode: 'insensitive' };
}
