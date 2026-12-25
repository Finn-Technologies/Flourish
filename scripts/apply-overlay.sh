#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copy the Quiet Glass overlay into a Firefox source checkout.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OVERLAY="$ROOT/overlay"
TARGET=""
DRY_RUN=0
CLEAN=0

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --clean) CLEAN=1 ;;
    -*) echo "error: unknown option '$arg'" >&2; exit 1 ;;
    *) TARGET="$arg" ;;
  esac
done

if [[ -z "$TARGET" || ! -d "$TARGET" ]]; then
  echo "error: target source dir not found: ${TARGET:-<empty>}" >&2
  exit 1
fi

REPLACED_FILE="$OVERLAY/REPLACED_FILES"
declare -A REPLACED=()
if [[ -f "$REPLACED_FILE" ]]; then
  while IFS= read -r line; do
    [[ -z "$line" || "$line" == \#* ]] && continue
    rel="$(awk '{print $1}' <<<"$line")"
    hash="$(awk '{print $2}' <<<"$line")"
    REPLACED["$rel"]="$hash"
  done < "$REPLACED_FILE"
fi

MARKER="$TARGET/.flourish-overlay-manifest"
declare -A OWNED=()
if [[ -f "$MARKER" ]]; then
  while IFS= read -r rel; do
    [[ -n "$rel" ]] && OWNED["$rel"]=1
  done < "$MARKER"
fi

copied=0
declare -a FILES=()
while IFS= read -r -d '' src; do
  rel="${src#"$OVERLAY"/}"
  case "$rel" in
    REPLACED_FILES|MPL_FILES) continue ;;
  esac
  dest="$TARGET/$rel"
  FILES+=("$rel")
  if [[ -e "$dest" && -z "${OWNED[$rel]:-}" ]]; then
    if cmp -s "$src" "$dest"; then
      OWNED["$rel"]=1
      continue
    fi
    if [[ -n "${REPLACED[$rel]:-}" ]]; then
      if [[ "$DRY_RUN" -eq 0 ]]; then
        actual="$(sha256sum "$dest" | awk '{print $1}')"
        if [[ "$actual" != "${REPLACED[$rel]}" ]]; then
          echo "error: base hash mismatch for replaced file $rel (expected ${REPLACED[$rel]}, got $actual)" >&2
          exit 1
        fi
      fi
    elif [[ "$CLEAN" -eq 1 ]]; then
      echo "error: overlay file already exists in target: $rel" >&2
      exit 1
    else
      echo "error: overlay would overwrite a stock file not listed in REPLACED_FILES: $rel" >&2
      exit 1
    fi
  fi
  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "would copy $rel"
  else
    mkdir -p "$(dirname "$dest")"
    cp -f "$src" "$dest"
  fi
  copied=$((copied + 1))
done < <(find "$OVERLAY" -type f -print0 | sort -z)

if [[ "$DRY_RUN" -eq 0 ]]; then
  printf '%s\n' "${FILES[@]}" | sort -u > "$MARKER"
fi
echo "overlay files copied: $copied"
