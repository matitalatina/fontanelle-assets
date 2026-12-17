#!/usr/bin/env bash
# Fetch the binary assets that are not committed to this repository.
# The logo comes from the main fontanelle repository, the voiceover is
# described in the README (it is synthesized, then aligned word by word).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public
curl -fsSL -o public/logo.png \
  https://raw.githubusercontent.com/matitalatina/fontanelle/main/public/images/icons/icon-512x512.png
echo "public/logo.png downloaded"
if [ ! -f public/promo-voice-final.wav ]; then
  echo "Missing public/promo-voice-final.wav, see the voiceover section in README.md"
fi
