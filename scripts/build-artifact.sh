#!/usr/bin/env bash
set -euo pipefail

# Reproducible Firefox artifact-build driver.
# Fetches the pinned Mozilla source archive from upstream/runtime.lock.json,
# verifies its SHA-256 strictly, applies patches/series, and runs ./mach build
# with config/mozconfig.artifact.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCK="$ROOT/upstream/runtime.lock.json"
CACHE_DIR="$ROOT/.cache"
SRC_PARENT="$ROOT/upstream"
SRC_DIR="$SRC_PARENT/firefox-source"
MODE="${1:-build}"

VERSION="$(jq -r '.upstream.version' "$LOCK")"
URL="$(jq -r '.upstream.sourceArchive' "$LOCK")"
EXPECTED_SHA="$(jq -r '.upstream.sourceArchiveSha256' "$LOCK")"
ARCHIVE="$CACHE_DIR/firefox-${VERSION}.source.tar.xz"

if [[ -z "$URL" || ! "$EXPECTED_SHA" =~ ^[0-9a-f]{64}$ ]]; then
  echo "error: invalid sourceArchive metadata in $LOCK" >&2
  exit 1
fi

if [[ "$MODE" == "--verify-lock" ]]; then
  echo "sourceArchive: $URL"
  echo "sourceArchiveSha256: $EXPECTED_SHA"
  exit 0
fi

mkdir -p "$CACHE_DIR" "$SRC_PARENT"

if [[ ! -f "$ARCHIVE" ]]; then
  echo "Downloading Firefox $VERSION source archive (~789 MiB)..."
  curl -fL --retry 3 -o "$ARCHIVE.part" "$URL"
  mv "$ARCHIVE.part" "$ARCHIVE"
fi

echo "Verifying source archive SHA-256..."
echo "${EXPECTED_SHA}  ${ARCHIVE}" | sha256sum -c -

if [[ ! -d "$SRC_DIR" ]]; then
  echo "Extracting source into $SRC_DIR..."
  mkdir -p "$SRC_DIR"
  tar -xJf "$ARCHIVE" --strip-components=1 -C "$SRC_DIR"
fi

if [[ "$MODE" == "--fetch-only" ]]; then
  echo "Source ready at $SRC_DIR"
  exit 0
fi

# Copy Flourish MIT brand SVGs and register resource://flourish-brand/ for
# patches/0002-flourish-branding.patch (net-error-illustrations.mjs).
BRAND_SRC="$ROOT/ui/brand"
BRAND_DST="$SRC_DIR/toolkit/content/flourish-brand"
TOOLKIT_JAR_MN="$SRC_DIR/toolkit/content/jar.mn"
mkdir -p "$BRAND_DST"
cp -f "$BRAND_SRC/flourish-mark.svg" "$BRAND_SRC/error-offline.svg" "$BRAND_SRC/error-security.svg" "$BRAND_DST/"
if [[ -f "$TOOLKIT_JAR_MN" ]] && ! grep -q "resource flourish-brand" "$TOOLKIT_JAR_MN"; then
  cat >> "$TOOLKIT_JAR_MN" <<'JAR'

# Flourish brand illustrations (MIT, copied by scripts/build-artifact.sh)
% resource flourish-brand %contentaccessible/flourish-brand/ contentaccessible=yes
  contentaccessible/flourish-brand/flourish-mark.svg (flourish-brand/flourish-mark.svg)
  contentaccessible/flourish-brand/error-offline.svg (flourish-brand/error-offline.svg)
  contentaccessible/flourish-brand/error-security.svg (flourish-brand/error-security.svg)
JAR
fi

"$ROOT/scripts/apply-patches.sh" "$SRC_DIR"

export MOZCONFIG="$ROOT/config/mozconfig.artifact"
echo "Running mach artifact build with MOZCONFIG=$MOZCONFIG..."
"$SRC_DIR/mach" build
