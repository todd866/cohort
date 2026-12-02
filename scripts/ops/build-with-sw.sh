#!/bin/sh
# Stamp public/sw.js with the build SHA, run the Next build, and ALWAYS restore
# the __BUILD_STAMP__ placeholder afterwards — on success OR failure — via an
# EXIT trap.
#
# Why: the build chain used `stamp && next build && restore`. If `next build`
# failed (e.g. a stale .next webpack crash), restore never ran, leaving a
# concrete stamped SHA in the working tree. Committing that freezes the service
# worker forever (every deploy ships a byte-identical sw.js, so browsers never
# update). Codex hit exactly this on 2026-05-21. The trap closes that hole.
#
# On Vercel restore-sw-stamp.sh no-ops ($VERCEL set), so the stamped artifact
# still ships into the deployment.
set -e

SW_FILE="${1:-public/sw.js}"

sh scripts/ops/stamp-sw.sh "$SW_FILE"

# The stylesheet carries a stamp unique to this build, so the output can be checked against it.
# On 30 Nov and 1 Dec 2026 the server's webpack cache handed back the previous stylesheet for a
# release whose CSS had changed: the new JavaScript shipped without its styles and every
# post-deploy test passed. A second warm build of the same commit was stale too; only a build
# without the cache was right. The tracked file keeps its placeholder (restored on exit).
CSS_FILE="${MD3_CSS_STAMP_FILE:-src/app/globals.css}"
CSS_PLACEHOLDER='__CSS_BUILD_STAMP__'
CSS_STAMP=''
if [ -f "$CSS_FILE" ] && grep -q "$CSS_PLACEHOLDER" "$CSS_FILE"; then
  CSS_STAMP="md3css-$(date +%s)-$$"
  sed "s/$CSS_PLACEHOLDER/$CSS_STAMP/" "$CSS_FILE" > "$CSS_FILE.tmp" && mv "$CSS_FILE.tmp" "$CSS_FILE"
fi
restore_css_stamp() {
  [ -n "$CSS_STAMP" ] || return 0
  sed "s/$CSS_STAMP/$CSS_PLACEHOLDER/" "$CSS_FILE" > "$CSS_FILE.tmp" && mv "$CSS_FILE.tmp" "$CSS_FILE"
}
trap 'restore_css_stamp; sh scripts/ops/restore-sw-stamp.sh "$SW_FILE"' EXIT

# Local release builds OOM at Node's default ~4.1 GB heap. `npm run build`
# survives it, but `build:release` regenerates the content map, starter
# sessions and image index in release mode first, so the Next build has
# materially more to hold — on 2026-08-22 it died with "Ineffective
# mark-compacts near heap limit" at 4079 MB during the TypeScript pass.
#
# Same shape as the vitest heap fix in 846713bc.
#
# Vercel builds moved to Standard (4 cores, 8 GB) on 2026-10-02,
# because Standard builds are not billed per CPU-minute and the 30-core machine
# Elastic had picked sat idle for most of each build. Node's default heap there
# is about a quarter of RAM, ~2 GB, under the ~4.2 GB the TypeScript pass
# needs. Use a 5 GiB heap so webpack's native allocations and the parent process
# have room inside the 8 GB container. A cold full-content Next 16.3.8 build on
# 2026-10-04 passed at this cap; aggregate local RSS fell from 6.055 to 5.542 GiB
# versus the 6 GiB cap. macOS RSS is not proof of the Vercel container limit.
# On 2026-10-05 the exact a4c457c0f release was killed by container OOM during
# webpack on Standard, despite these optimizations. The same source passed on
# Enhanced (8 cores, 16 GB); MD3 now uses that fixed build-machine size. Keep the
# tested 5 GiB heap cap rather than consuming the new native-allocation headroom.
# An existing NODE_OPTIONS always wins.
if [ -z "$NODE_OPTIONS" ]; then
  if [ -n "$VERCEL" ]; then
    NODE_OPTIONS="--max-old-space-size=5120"
  else
    NODE_OPTIONS="--max-old-space-size=8192"
  fi
  export NODE_OPTIONS
fi

./node_modules/.bin/next build --webpack

stylesheet_is_current() {
  [ -z "$CSS_STAMP" ] && return 0
  [ -d .next/static/css ] && grep -rlq -- "$CSS_STAMP" .next/static/css
}
if ! stylesheet_is_current; then
  echo "build-with-sw: the built stylesheets do not carry this build's stamp ($CSS_STAMP)." >&2
  echo "build-with-sw: the build cache returned an old stylesheet; building once more without it." >&2
  rm -rf .next/cache/webpack
  ./node_modules/.bin/next build --webpack
  if ! stylesheet_is_current; then
    echo "build-with-sw: still no stamp after a build without the cache. Refusing to ship a stale stylesheet." >&2
    exit 1
  fi
  echo "build-with-sw: the second build carries the stamp." >&2
fi
