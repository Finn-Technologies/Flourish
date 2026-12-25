#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCK="$ROOT/upstream/runtime.lock.json"
ARCH=""
FROM_ARTIFACT=0
for arg in "$@"; do
  case "$arg" in
    --from-artifact) FROM_ARTIFACT=1 ;;
    -*) echo "error: unknown option '$arg'" >&2; exit 1 ;;
    *) ARCH="$arg" ;;
  esac
done
ARCH="${ARCH:-$(uname -m)}"

case "$ARCH" in
  x86_64|aarch64) ;;
  arm64) ARCH="aarch64" ;;
  *)
    echo "error: unsupported arch '$ARCH' (expected x86_64 or aarch64)" >&2
    exit 1
    ;;
esac

VERSION="$(jq -r '.upstream.version' "$LOCK")"
URL="$(jq -r --arg a "$ARCH" '.targets[$a].url // empty' "$LOCK")"
EXPECTED_SHA="$(jq -r --arg a "$ARCH" '.targets[$a].sha256 // empty' "$LOCK")"

if [[ -z "$URL" || -z "$EXPECTED_SHA" ]]; then
  echo "error: target '$ARCH' missing from $LOCK" >&2
  exit 1
fi

# Prefer the patched local artifact build when present; otherwise fall back to
# Mozilla's prebuilt binary (which does not carry the branding patches).
HOST_ARCH="$(uname -m)"
[[ "$HOST_ARCH" == "arm64" ]] && HOST_ARCH="aarch64"
ARTIFACT_BIN="$ROOT/upstream/firefox-source/obj-artifact/dist/bin/flourish"
if [[ "$FROM_ARTIFACT" -eq 1 || ( -x "$ARTIFACT_BIN" && "$ARCH" == "$HOST_ARCH" ) ]]; then
  exec "$ROOT/scripts/deploy-artifact-runtime.sh" "$ARCH"
fi

CACHE_DIR="$ROOT/.cache"
DEST_DIR="$ROOT/.runtime/$ARCH"
ARCHIVE="$CACHE_DIR/firefox-${VERSION}-linux-${ARCH}.tar.xz"

mkdir -p "$CACHE_DIR" "$DEST_DIR"

if [[ -f "$ARCHIVE" ]]; then
  ACTUAL_SHA="$(sha256sum "$ARCHIVE" | awk '{print $1}')"
  if [[ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]]; then
    echo "warning: cached archive checksum mismatch; re-downloading" >&2
    rm -f "$ARCHIVE"
  fi
fi

if [[ ! -f "$ARCHIVE" ]]; then
  echo "Downloading Firefox $VERSION ($ARCH)..."
  curl -fL --retry 3 -o "$ARCHIVE.part" "$URL"
  mv "$ARCHIVE.part" "$ARCHIVE"
fi

echo "Verifying SHA-256..."
echo "${EXPECTED_SHA}  ${ARCHIVE}" | sha256sum -c -

echo "Extracting into $DEST_DIR..."
rm -rf "$DEST_DIR/firefox"
tar -xJf "$ARCHIVE" -C "$DEST_DIR"

# Install FinnOS enterprise policy into the isolated runtime directory
mkdir -p "$DEST_DIR/firefox/distribution"
cp "$ROOT/bridge/policies.json" "$DEST_DIR/firefox/distribution/policies.json"

printf '%s\n' "$VERSION" > "$DEST_DIR/.version"
printf '%s\n' "$EXPECTED_SHA" > "$DEST_DIR/.sha256"

echo "Ready: $DEST_DIR/firefox/firefox ($VERSION, $ARCH)"
