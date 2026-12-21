#!/usr/bin/env bash
set -euo pipefail
# Keep native Chrome permission prompts and all test keystrokes on a private display.
exec xvfb-run --auto-servernum --server-args="-screen 0 1720x1100x24" \
  env -u WAYLAND_DISPLAY ATTENTION_TEST_DISPLAY=isolated pnpm exec playwright test "$@"
