#!/usr/bin/env bash
# Renders both formats. Usage: OM=/path/to/huashu-motion/bin/om tools/render.sh wide|tall [out.mp4]
# "tall" is the same film.js with the root set to 1080x1920; every shot has its own 9:16 layout in the L(wide, tall) values.
set -euo pipefail
cd "$(dirname "$0")/.."; OM=${OM:-npx huashu-motion}; F=${1:-wide}; B=${BUILD:-$(mktemp -d)}/$F; rm -rf "$B"; mkdir -p "$B"
cp -r index.html film.js logos.js assets vendor "$B"/
[ "$F" = tall ] && sed -i 's/data-width="1920" data-height="1080"/data-width="1080" data-height="1920"/' "$B/index.html"
if [ "${STILLS:-}" ]; then $OM still "$B" --at "$STILLS" --out "$B/st" >/dev/null; exit; fi
$OM sound "$B"
$OM render "$B" --fps "${FPS:-60}" ${RENDER_ARGS:-}
[ "${2:-}" ] && cp "$(ls -t "$B"/out/*.mp4 | head -1)" "$2" || true
