#!/usr/bin/env bash
# Regenerates sw.js from scripts/sw.template.js.
# VERSION = first 16 chars of the SHA-256 of all precached file contents.
#
# Run after changing any precached file, and commit the result.
set -euo pipefail
cd "$(dirname "$0")/.."

FILES=(
  index.html manifest.webmanifest
  css/fonts.css css/variables.css css/base.css css/ui.css
  js/main.js js/button.js js/sw-register.js js/version.js
  vendor/compromise.js vendor/compromise-dates.min.js
  assets/favicon.svg assets/reducktor.svg
  assets/fontawesome/css/all.min.css assets/fontawesome/webfonts/fa-solid-900.woff2
  assets/fonts/syne-mono-latin.woff2 assets/fonts/press-start-2p-latin.woff2
  assets/icons/icon-192.png assets/icons/icon-512.png
  assets/icons/maskable-192.png assets/icons/maskable-512.png
)

# Check files
for f in "${FILES[@]}"; do
  [ -f "$f" ] || {
    echo "MISSING precached file: $f"
    exit 1
  }
done

# Hash the content of all files
HASH=$(cat "${FILES[@]}" | sha256sum | cut -c1-16)
URLS=$(printf '  "%s",\n' "${FILES[@]}" | sed '$ s/,$//')

sed -e "s/__VERSION__/$HASH/" -e "s|__PRECACHE_URLS__|[\n$URLS\n]|" \
  scripts/sw.template.js >sw.js

echo "sw.js generated, VERSION=$HASH"
