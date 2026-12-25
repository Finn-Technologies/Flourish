#!/usr/bin/env bash
set -euo pipefail

# Deploy the patched artifact-build runtime into .runtime/<arch>/flourish.
# The artifact dist/bin tree contains absolute symlinks into the source tree;
# this script dereferences them so the runtime works from its destination.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARCH="${1:-$(uname -m)}"
[[ "$ARCH" == "arm64" ]] && ARCH="aarch64"
if [[ "$ARCH" != "x86_64" ]]; then
  echo "error: artifact build is available for x86_64 only (requested: $ARCH)" >&2
  exit 1
fi

SRC_BIN="$ROOT/upstream/firefox-source/obj-artifact/dist/bin"
if [[ ! -x "$SRC_BIN/flourish" ]]; then
  echo "error: patched artifact build not found at $SRC_BIN/flourish" >&2
  echo "run: ./scripts/build-artifact.sh" >&2
  exit 1
fi

LOCK="$ROOT/upstream/runtime.lock.json"
VERSION="$(jq -r '.upstream.version' "$LOCK")"
EXPECTED_SHA="$(jq -r --arg a "$ARCH" '.targets[$a].sha256 // empty' "$LOCK")"
DEST_DIR="$ROOT/.runtime/$ARCH"
DEST="$DEST_DIR/flourish"
TMP="$DEST.tmp"

mkdir -p "$DEST_DIR"
rm -rf "$TMP"
mkdir -p "$TMP"
tar -chf - -C "$SRC_BIN" . | tar -xf - -C "$TMP"

if find "$TMP" -type l -print -quit | grep -q .; then
  echo "error: deployed artifact tree still contains symlinks" >&2
  rm -rf "$TMP"
  exit 1
fi

rm -rf "$DEST"
mv "$TMP" "$DEST"
mkdir -p "$DEST/distribution"
cp -f "$ROOT/bridge/policies.json" "$DEST/distribution/policies.json"
if [[ -d "$ROOT/distribution/flourish" ]]; then
  mkdir -p "$DEST/distribution/flourish"
  cp -f "$ROOT/distribution/flourish/"* "$DEST/distribution/flourish/" 2>/dev/null || true
fi
printf '%s\n' "$VERSION" > "$DEST_DIR/.version"
printf '%s\n' "$EXPECTED_SHA" > "$DEST_DIR/.sha256"
printf '%s\n' "$VERSION" > "$DEST_DIR/.runtime-kind"
printf 'artifact+patches\n' >> "$DEST_DIR/.runtime-kind"

echo "Ready (patched artifact build): $DEST/flourish ($VERSION, $ARCH)"
