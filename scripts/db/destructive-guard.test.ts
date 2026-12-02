import { describe, it, expect, beforeAll } from 'vitest';

// Dynamic import avoids esbuild's static dep-scanner, which can't resolve a
// sibling .mjs from a .ts test. The runner (prisma-with-env.mjs) loads this
// same module under plain node, so .mjs is required for runtime.
//
// NB: fixture URLs deliberately omit `user:pass@` credentials so the
// pre-commit secret scan doesn't flag them — the guard only inspects the
// hostname, so credentials are irrelevant to what's under test.
let isDestructive: (args: string[]) => boolean;
let isLocalDatabaseUrl: (url: string | undefined) => boolean;
let checkDestructiveSafety: (o: { args: string[]; databaseUrl: string | undefined; override: boolean }) => { blocked: boolean; reason: string };

beforeAll(async () => {
  const mod = await import('./destructive-guard.mjs');
  isDestructive = mod.isDestructive;
  isLocalDatabaseUrl = mod.isLocalDatabaseUrl;
  checkDestructiveSafety = mod.checkDestructiveSafety;
});

describe('isDestructive', () => {
  it('flags --force-reset', () => {
    expect(isDestructive(['db', 'push', '--force-reset'])).toBe(true);
  });
  it('flags --accept-data-loss', () => {
    expect(isDestructive(['db', 'push', '--accept-data-loss'])).toBe(true);
  });
  it('flags migrate reset', () => {
    expect(isDestructive(['migrate', 'reset'])).toBe(true);
  });
  it('flags a plain db push because it bypasses migration review', () => {
    expect(isDestructive(['db', 'push'])).toBe(true);
  });
  it('does not flag db seed / generate / studio', () => {
    expect(isDestructive(['db', 'seed'])).toBe(false);
    expect(isDestructive(['generate'])).toBe(false);
    expect(isDestructive(['studio'])).toBe(false);
  });
});

describe('isLocalDatabaseUrl', () => {
  it('treats localhost as local', () => {
    expect(isLocalDatabaseUrl('postgresql://localhost/md3_mirror')).toBe(true);
    expect(isLocalDatabaseUrl('postgresql://127.0.0.1:5432/db')).toBe(true);
    expect(isLocalDatabaseUrl('postgres://[::1]:5432/db')).toBe(true);
  });
  it('treats a Neon prod host as NOT local', () => {
    expect(isLocalDatabaseUrl('postgresql://ep-cool-name-123.us-east-2.aws.neon.tech/db?sslmode=require')).toBe(false);
  });

  it('never treats the reviewed production tunnel target as local, even on 127.0.0.1', async () => {
    // VPS migration 895858ec0: production reaches this Mac through local
    // SSH-tunnel ports. A hostname-only check would let `db push
    // --force-reset` through against production. The pinned fingerprints must
    // outrank the hostname.
    const { EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256, EXPECTED_PRODUCTION_DATABASE_UNPOOLED_TARGET_SHA256 } =
      await import('../ops/verify-production-db-target.mjs');
    const { checkDestructiveSafety } = await import('./destructive-guard.mjs');
    const pooled = 'postgresql://md3:somepassword@127.0.0.1:15432/md3?sslmode=disable';
    const unpooled = 'postgresql://md3:somepassword@127.0.0.1:15433/md3?sslmode=disable';
    // the fixtures above must actually attest as production; otherwise the
    // test is proving nothing about the pinned target.
    const { fingerprintDatabaseTarget } = await import('../ops/verify-production-db-target.mjs');
    expect(fingerprintDatabaseTarget(pooled)).toBe(EXPECTED_PRODUCTION_DATABASE_TARGET_SHA256);
    expect(fingerprintDatabaseTarget(unpooled)).toBe(EXPECTED_PRODUCTION_DATABASE_UNPOOLED_TARGET_SHA256);
    expect(isLocalDatabaseUrl(pooled)).toBe(false);
    expect(isLocalDatabaseUrl(unpooled)).toBe(false);
    expect(checkDestructiveSafety({ args: ['db', 'push', '--force-reset'], databaseUrl: pooled }).blocked).toBe(true);
    expect(checkDestructiveSafety({ args: ['migrate', 'reset'], databaseUrl: unpooled }).blocked).toBe(true);
    // a DIFFERENT local port is still a disposable local database.
    expect(isLocalDatabaseUrl('postgresql://iantodd@127.0.0.1:5432/md3_mirror')).toBe(true);
  });
  // Security review 28 Nov and 2 Dec 2026: production is reached through SSH
  // tunnels on loopback ports (15432/15433 on the M5, 15434/15435 on the M2).
  // A hostname-only check, or one keyed to the fingerprint's exact spelling,
  // let `db push --force-reset` through against production.
  it.each([
    'postgres://md3:somepassword@127.0.0.1:15432/md3', // the other scheme spelling
    'postgres://md3:somepassword@127.0.0.1:15433/md3',
    'postgresql://md3:somepassword@localhost:15432/md3', // the other host spelling
    'postgresql://md3:somepassword@localhost:15433/md3',
    'postgres://[::1]:15433/md3',
    'postgres://someoneelse@127.0.0.1:15432/otherdb', // another role or database on the tunnel
    'postgresql://md3@127.0.0.1:15434/md3', // the M2's tunnels to the same server
    'postgresql://md3@127.0.0.1:15435/md3',
    'postgres://LOCALHOST:15433/md3',
    'postgresql://127.0.0.1:6432/md3', // the server's own pooled port, forwarded
  ])('treats every loopback port other than 5432 as NOT local: %s', (url) => {
    expect(isLocalDatabaseUrl(url)).toBe(false);
    expect(checkDestructiveSafety({ args: ['db', 'push', '--force-reset'], databaseUrl: url, override: false }).blocked).toBe(true);
  });

  it('keeps a genuinely local database on 5432 local, in either scheme spelling', () => {
    expect(isLocalDatabaseUrl('postgres://iantodd@127.0.0.1:5432/md3_mirror')).toBe(true);
    expect(isLocalDatabaseUrl('postgresql://localhost:5432/md3_mirror')).toBe(true);
    expect(isLocalDatabaseUrl('postgres://[::1]/md3_mirror')).toBe(true);
  });

  it('keeps the tunnel target attested as production however the scheme is spelled', async () => {
    const { isReviewedProductionDatabaseUrl } = await import('./destructive-guard.mjs');
    expect(isReviewedProductionDatabaseUrl('postgresql://md3:somepassword@127.0.0.1:15432/md3?sslmode=disable')).toBe(true);
    expect(isReviewedProductionDatabaseUrl('postgres://md3:somepassword@127.0.0.1:15432/md3?sslmode=disable')).toBe(true);
    expect(isReviewedProductionDatabaseUrl('postgres://md3:somepassword@127.0.0.1:15433/md3?sslmode=disable')).toBe(true);
  });

  it('treats an undefined/garbage URL as NOT local (fail safe)', () => {
    expect(isLocalDatabaseUrl(undefined)).toBe(false);
    expect(isLocalDatabaseUrl('')).toBe(false);
    expect(isLocalDatabaseUrl('not a url')).toBe(false);
  });
});

describe('checkDestructiveSafety', () => {
  const neon = 'postgresql://ep-x.aws.neon.tech/db';
  const local = 'postgresql://localhost/md3_mirror';

  it('blocks a destructive op against a non-local DB', () => {
    const r = checkDestructiveSafety({ args: ['db', 'push', '--force-reset'], databaseUrl: neon, override: false });
    expect(r.blocked).toBe(true);
    expect(r.reason).toMatch(/force-reset|destructive/i);
  });
  it('allows a destructive op against localhost', () => {
    const r = checkDestructiveSafety({ args: ['migrate', 'reset'], databaseUrl: local, override: false });
    expect(r.blocked).toBe(false);
  });
  it('blocks a plain db push against production', () => {
    const r = checkDestructiveSafety({ args: ['db', 'push'], databaseUrl: neon, override: false });
    expect(r.blocked).toBe(true);
    expect(r.reason).toMatch(/db push|destructive/i);
  });
  it('allows a destructive op against prod ONLY with explicit override', () => {
    const r = checkDestructiveSafety({ args: ['db', 'push', '--accept-data-loss'], databaseUrl: neon, override: true });
    expect(r.blocked).toBe(false);
  });
  it('never blocks a non-destructive op, even against prod', () => {
    const r = checkDestructiveSafety({ args: ['db', 'seed'], databaseUrl: neon, override: false });
    expect(r.blocked).toBe(false);
  });
  it('blocks destructive op when the URL is unknown (fail safe)', () => {
    const r = checkDestructiveSafety({ args: ['migrate', 'reset'], databaseUrl: undefined, override: false });
    expect(r.blocked).toBe(true);
  });
});
