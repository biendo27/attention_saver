#!/usr/bin/env bash
set -euo pipefail
# Xvfb isolates native input. Chrome can still see the desktop lock and send
# notifications through the host's session bus unless we isolate that too.
bus=()
if command -v dbus-run-session >/dev/null; then
  bus=(dbus-run-session --config-file="$(dirname "$0")/test-session.conf" --)
fi
exec xvfb-run --auto-servernum --server-args="-screen 0 1720x1100x24 -s 0" \
  env -u WAYLAND_DISPLAY -u DBUS_SESSION_BUS_ADDRESS ATTENTION_TEST_DISPLAY=isolated \
  "${bus[@]}" pnpm exec playwright test "$@"
