#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Apply patches/series in order, then copy the overlay into the source tree.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERIES="$ROOT/patches/series"
TARGET_DIR=""
CHECK_ONLY=0
OVERLAY_ONLY=0
CLEAN=0

for arg in "$@"; do
  case "$arg" in
    --check) CHECK_ONLY=1 ;;
    --overlay-only) OVERLAY_ONLY=1 ;;
    --clean) CLEAN=1 ;;
    -*) echo "error: unknown option '$arg'" >&2; exit 1 ;;
    *) TARGET_DIR="$arg" ;;
  esac
done

if [[ ! -f "$SERIES" ]]; then
  echo "error: missing $SERIES" >&2
  exit 1
fi

mapfile -t PATCHES < <(grep -vE '^\s*(#|$)' "$SERIES" || true)

if [[ "${#PATCHES[@]}" -eq 0 ]]; then
  echo "patches/series: 0 patches listed (clean upstream runtime)."
else
  for p in "${PATCHES[@]}"; do
    p_path="$ROOT/patches/$p"
    if [[ ! -f "$p_path" ]]; then
      echo "error: patch listed in series not found: $p_path" >&2
      exit 1
    fi
  done
fi

if [[ "$CHECK_ONLY" -eq 1 ]]; then
  if [[ "$OVERLAY_ONLY" -eq 0 ]]; then
    echo "patches/series: ${#PATCHES[@]} patch(es) verified present."
  fi
  echo "overlay: $(find "$ROOT/overlay" -type f | wc -l) file(s) present."
  exit 0
fi

if [[ -z "$TARGET_DIR" || ! -d "$TARGET_DIR" ]]; then
  echo "error: target source dir not found: ${TARGET_DIR:-<empty>}" >&2
  exit 1
fi

if [[ "$OVERLAY_ONLY" -eq 0 ]]; then
  for p in "${PATCHES[@]}"; do
    p_path="$ROOT/patches/$p"
    if git -C "$TARGET_DIR" apply --reverse --check "$p_path" >/dev/null 2>&1; then
      echo "Patch $p already applied; skipping."
      continue
    fi
    echo "Checking patch $p..."
    git -C "$TARGET_DIR" apply --check "$p_path"
    echo "Applying patch $p..."
    git -C "$TARGET_DIR" apply "$p_path"
  done
  echo "All ${#PATCHES[@]} patch(es) applied cleanly."
fi

if [[ "$CLEAN" -eq 1 ]]; then
  "$ROOT/scripts/apply-overlay.sh" --clean "$TARGET_DIR"
else
  "$ROOT/scripts/apply-overlay.sh" "$TARGET_DIR"
fi
