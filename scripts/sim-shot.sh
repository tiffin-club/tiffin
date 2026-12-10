#!/usr/bin/env bash
# Capture the iPhone PWA Simulator window to a PNG (local Mac only).
#   scripts/sim-shot.sh [name]      -> prints JSON, file lands in $TIFFIN_SHOTS_DIR
# Send the printed path to the user with SendUserFile.
# Needs: macOS, the simulator window visible (Shift+Cmd+S shows/hides it), Screen Recording permission.
set -euo pipefail

OWNER="${TIFFIN_SIM_OWNER:-iPhone PWA Simulator}"
DIR="${TIFFIN_SHOTS_DIR:-$(cd "$(dirname "$0")/.." && pwd)/.shots}"
NAME="${1:-sim}"
OUT="$DIR/${NAME}-$(date +%Y%m%d-%H%M%S).png"

log() { printf '{"ts":"%s","scope":"sim-shot","level":"%s","msg":"%s"%s}\n' "$(date -u +%FT%TZ)" "$1" "$2" "${3:+,$3}"; }

if [ "$(uname)" != "Darwin" ]; then
  log error "not macOS: use scripts/web-shot.mjs in cloud" '"recovery":"scripts/web-shot.mjs"' >&2; exit 2
fi

# CGWindowID of the first on-screen window owned by the simulator.
wid="$(OWNER="$OWNER" swift - <<'SWIFT' 2>/dev/null || true
import CoreGraphics
import Foundation
let owner = ProcessInfo.processInfo.environment["OWNER"] ?? ""
let list = (CGWindowListCopyWindowInfo([.optionOnScreenOnly], kCGNullWindowID) as? [[String: Any]]) ?? []
// The main window is the titled one (pinned ones sit above layer 0; the app also owns untitled helper windows).
if let w = list.first(where: { ($0[kCGWindowOwnerName as String] as? String) == owner && (($0[kCGWindowName as String] as? String) ?? "").isEmpty == false }),
   let n = w[kCGWindowNumber as String] as? Int { print(n) }
SWIFT
)"

if [ -z "$wid" ]; then
  log error "simulator window not found" "\"owner\":\"$OWNER\",\"recovery\":\"launch the app, press Shift+Cmd+S to show its window, retry\"" >&2
  exit 3
fi

mkdir -p "$DIR"
if ! screencapture -x -o -l "$wid" "$OUT"; then
  log error "screencapture failed" "\"window\":$wid,\"recovery\":\"grant Screen Recording to the terminal/Claude app in System Settings\"" >&2
  exit 4
fi
log info "captured" "\"window\":$wid,\"path\":\"$OUT\""
