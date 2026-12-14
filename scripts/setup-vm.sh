#!/usr/bin/env bash
# Prepare a fresh Ubuntu/Debian VM and install Fuenzer Bot. Kept for old links; it is a thin
# wrapper around the installer:
#
#   install.sh --provision --skip-onboard   (swap, git, ffmpeg, build tools, UFW, Node 22, PM2, fuenzer-bot)
#
# Usage: ./scripts/setup-vm.sh [more install.sh options]
#   or:  curl -fsSL https://raw.githubusercontent.com/Yogs4R/fuenzer-bot/main/scripts/setup-vm.sh | bash
# Then run: fuenzer-bot onboard
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]:-$0}")" 2>/dev/null && pwd || true)"
if [ -n "$HERE" ] && [ -f "$HERE/../install.sh" ]; then
  exec bash "$HERE/../install.sh" --provision --skip-onboard "$@"
fi
curl -fsSL https://raw.githubusercontent.com/Yogs4R/fuenzer-bot/main/install.sh | bash -s -- --provision --skip-onboard "$@"
