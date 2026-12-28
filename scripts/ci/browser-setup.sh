#!/usr/bin/env bash
set -euo pipefail
if ! command -v xauth || ! command -v xvfb-run || ! command -v xdotool; then
  sudo apt-get -o Acquire::Retries=2 update
  sudo apt-get install -y --no-install-recommends xauth xvfb xdotool
fi
pnpm exec playwright install chromium --no-shell
