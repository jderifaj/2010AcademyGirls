#!/bin/sh
# Regenerates the share image (src/assets/meta/og-image.jpg) from design/og.html.
# Needs Google Chrome and ImageMagick (brew install imagemagick). Run from anywhere: sh design/render.sh
# After changing it, bump the ?v= number on og:image / twitter:image in src/index.njk so previews refresh.
set -e
cd "$(dirname "$0")/.."
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

"$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --allow-file-access-from-files --virtual-time-budget=4000 \
  --window-size=1200,630 --screenshot="$TMP/og.png" "file://$PWD/design/og.html" >/dev/null 2>&1
magick "$TMP/og.png" -strip -quality 88 -sampling-factor 4:2:0 src/assets/meta/og-image.jpg

echo "Rendered src/assets/meta/og-image.jpg"
