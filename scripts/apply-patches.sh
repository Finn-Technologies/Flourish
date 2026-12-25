#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SERIES="$ROOT/patches/series"
TARGET_DIR="${1:-}"
CHECK_ONLY=0

if [[ "$TARGET_DIR" == "--check" ]]; then
  CHECK_ONLY=1
  TARGET_DIR="${2:-}"
fi

if [[ ! -f "$SERIES" ]]; then
  echo "error: missing $SERIES" >&2
  exit 1
fi

mapfile -t PATCHES < <(grep -vE '^\s*(#|$)' "$SERIES" || true)

if [[ "${#PATCHES[@]}" -eq 0 ]]; then
  echo "patches/series: 0 patches listed (clean upstream runtime)."
  exit 0
fi

for p in "${PATCHES[@]}"; do
  p_path="$ROOT/patches/$p"
  if [[ ! -f "$p_path" ]]; then
    echo "error: patch listed in series not found: $p_path" >&2
    exit 1
  fi
done

if [[ "$CHECK_ONLY" -eq 1 || -z "$TARGET_DIR" ]]; then
  echo "patches/series: ${#PATCHES[@]} patch(es) verified present."
  exit 0
fi

if [[ ! -d "$TARGET_DIR" ]]; then
  echo "error: target source dir not found: $TARGET_DIR" >&2
  exit 1
fi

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
