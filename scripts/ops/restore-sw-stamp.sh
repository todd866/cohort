#!/bin/sh
# Restore the __BUILD_STAMP__ placeholder after a local build so the concrete
# stamped SHA isn't accidentally committed — committing it freezes the service
# worker (every deploy ships a byte-identical sw.js and browsers never update).
#
# On Vercel the stamped file MUST persist into the deployment artifact, so skip
# the restore there. The self-hosted server's `next start` serves public/ from
# the build checkout itself, so its deploy sets MD3_KEEP_SW_STAMP=1 (28 Nov 2026:
# restoring there un-stamped the live worker).
[ -n "$VERCEL" ] && exit 0
[ "$MD3_KEEP_SW_STAMP" = "1" ] && exit 0

SW_FILE="${1:-public/sw.js}"
[ -f "$SW_FILE" ] || exit 0

sed \
  -e "s|^// build: .*|// build: __BUILD_STAMP__|" \
  -e "s|^const SHELL_CACHE = 'md3-shell-[^']*';$|const SHELL_CACHE = 'md3-shell-__BUILD_STAMP__';|" \
  -e "s|^const SW_BUILD = '[^']*';$|const SW_BUILD = '__BUILD_STAMP__';|" \
  "$SW_FILE" > "$SW_FILE.tmp" && mv "$SW_FILE.tmp" "$SW_FILE"
