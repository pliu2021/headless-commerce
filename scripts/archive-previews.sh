#!/usr/bin/env bash
# Format conversion only: retain actual screenshot pixels/layout and dimensions,
# while keeping published Git evidence reasonably small. PNG originals stay ignored.
set -euo pipefail
cd "$(dirname "$0")/.."
command -v magick >/dev/null || { echo "ImageMagick required to archive WebP previews"; exit 1; }
shopt -s nullglob
for f in docs/evidence/*.png; do magick "$f" -quality 88 "${f%.png}.webp"; done
