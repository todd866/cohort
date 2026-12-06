-- Precomputed canonical normalised image keys on Card and Question (2026-12-02).
--
-- Additive and lock-safe on live tables:
--   1. Defines IMMUTABLE PARALLEL SAFE `md3_normalize_image_key(TEXT)`, the exact
--      SQL counterpart of `normalizeImageKey` in `src/lib/figures/image-key.ts`
--      (idempotent: `md3_normalize_image_key(md3_normalize_image_key(x)) = md3_normalize_image_key(x)`).
--   2. Adds nullable `normalizedImageKey TEXT` to `"Card"` and `"Question"`
--      (instant metadata-only DDL in PostgreSQL 11+, no table rewrite).
--   3. Installs `BEFORE INSERT OR UPDATE OF "imageUrl"` triggers so every new
--      or modified row maintains `normalizedImageKey` automatically.
--
-- Indexes are created outside a transaction in the two following migrations
-- (`CREATE INDEX CONCURRENTLY`), and existing rows are backfilled in small
-- keyset batches by `npm run figures:backfill-normalized-keys -- --apply`.
--
-- Every statement is idempotent (`CREATE OR REPLACE`, `IF NOT EXISTS`). If a
-- trigger DDL wait hits `lock_timeout=5s`, mark the migration rolled back with
-- `prisma migrate resolve --rolled-back 20261202180000_normalized_image_key_columns`
-- and re-run once no seed/embed holds row locks on Card or Question.

CREATE OR REPLACE FUNCTION "md3_normalize_image_key"(raw_url TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $fn$
  WITH s AS (
    SELECT btrim(
      raw_url,
      E'\x09\x0a\x0b\x0c\x0d \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff'
    ) AS trimmed
  ),
  u AS (
    SELECT
      trimmed,
      btrim(
        split_part(split_part(translate(trimmed, E'\x09\x0a\x0d', ''), '?', 1), '#', 1),
        E'\x09\x0a\x0b\x0c\x0d \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff'
      ) AS url_base
    FROM s
  )
  SELECT CASE
    WHEN raw_url IS NULL THEN NULL
    WHEN u.trimmed = '' THEN NULL
    WHEN u.trimmed ~ E'^/[fF][iI][gG][uU][rR][eE][sS]/'
      THEN NULLIF(
        btrim(
          split_part(split_part(u.trimmed, '?', 1), '#', 1),
          E'\x09\x0a\x0b\x0c\x0d \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff'
        ),
        ''
      )
    WHEN u.url_base ~ E'^[hH][tT][tT][pP][sS]://[pP][uU][bB]-[a-fA-F0-9]{32}\\.[rR]2\\.[dD][eE][vV]/[lL][iI][tT][fF][lL]/([a-zA-Z0-9][a-zA-Z0-9-]*\\.(?:[jJ][pP][gG]|[jJ][pP][eE][gG]|[pP][nN][gG]|[wW][eE][bB][pP]|[sS][vV][gG]))$'
      THEN E'/figures/litfl/' || substring(
        u.url_base
        FROM E'^[hH][tT][tT][pP][sS]://[pP][uU][bB]-[a-fA-F0-9]{32}\\.[rR]2\\.[dD][eE][vV]/[lL][iI][tT][fF][lL]/([a-zA-Z0-9][a-zA-Z0-9-]*\\.(?:[jJ][pP][gG]|[jJ][pP][eE][gG]|[pP][nN][gG]|[wW][eE][bB][pP]|[sS][vV][gG]))$'
      )
    WHEN u.url_base ~ E'^[hH][tT][tT][pP][sS]?://[^/]+(/[fF][iI][gG][uU][rR][eE][sS]/.*)$'
      THEN NULLIF(
        btrim(
          substring(u.url_base FROM E'^[hH][tT][tT][pP][sS]?://[^/]+(/[fF][iI][gG][uU][rR][eE][sS]/.*)$'),
          E'\x09\x0a\x0b\x0c\x0d \u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff'
        ),
        ''
      )
    ELSE u.trimmed
  END
  FROM u;
$fn$;

ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "normalizedImageKey" TEXT;
ALTER TABLE "Question" ADD COLUMN IF NOT EXISTS "normalizedImageKey" TEXT;

CREATE OR REPLACE FUNCTION "md3_sync_normalized_image_key"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $fn$
BEGIN
  NEW."normalizedImageKey" := "md3_normalize_image_key"(NEW."imageUrl");
  RETURN NEW;
END;
$fn$;

CREATE OR REPLACE TRIGGER "Card_sync_normalized_image_key"
BEFORE INSERT OR UPDATE OF "imageUrl" ON "Card"
FOR EACH ROW EXECUTE FUNCTION "md3_sync_normalized_image_key"();

CREATE OR REPLACE TRIGGER "Question_sync_normalized_image_key"
BEFORE INSERT OR UPDATE OF "imageUrl" ON "Question"
FOR EACH ROW EXECUTE FUNCTION "md3_sync_normalized_image_key"();
