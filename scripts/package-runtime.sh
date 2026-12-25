#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Stage a Flourish install tree and write dist/flourish-<version>-linux-<arch>.tar.xz.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCK="$ROOT/upstream/runtime.lock.json"
ARCH="${1:-$(uname -m)}"
[[ "$ARCH" == "arm64" ]] && ARCH="aarch64"
VERSION="$(jq -r '.upstream.version' "$LOCK")"
SRC="$ROOT/.runtime/$ARCH/flourish"
[ -x "$SRC/flourish" ] || { echo "error: runtime not found at $SRC/flourish" >&2; exit 1; }

STAGE="$(mktemp -d "${TMPDIR:-/tmp}/flourish-package-XXXXXX")"
trap 'rm -rf "$STAGE"' EXIT
TREE="$STAGE/flourish"
mkdir -p "$TREE"

# Copy the runtime with symlinks dereferenced into a real file tree.
cp -RL "$SRC/." "$TREE/"
if [[ -d "$ROOT/distribution/flourish" ]]; then
  mkdir -p "$TREE/distribution/flourish"
  cp -f "$ROOT/distribution/flourish/"* "$TREE/distribution/flourish/" 2>/dev/null || true
fi

if [[ -x "$ROOT/target/release/flourish-launcher" ]]; then
  install -m 0755 "$ROOT/target/release/flourish-launcher" "$TREE/flourish-launcher"
else
  echo "error: launcher binary target/release/flourish-launcher not found; run cargo build --release" >&2
  exit 1
fi

install -m 0644 "$ROOT/LICENSE" "$TREE/LICENSE"
install -m 0644 "$ROOT/NOTICE" "$TREE/NOTICE"
install -m 0644 "$ROOT/CREDITS" "$TREE/CREDITS"
mkdir -p "$TREE/licenses"
cp -f "$ROOT/licenses/"* "$TREE/licenses/" 2>/dev/null || true

if find "$TREE" -type l -print -quit | grep -q .; then
  echo "error: staged tree still contains symlinks" >&2
  exit 1
fi
if grep -rIlF "$ROOT/upstream/firefox-source" "$TREE/application.ini" "$TREE/distribution" "$TREE/browser/chrome/browser/content/browser/flourish" 2>/dev/null | grep -q .; then
  echo "error: staged tree contains build-host source paths" >&2
  exit 1
fi

mkdir -p "$ROOT/dist"
OUT="$ROOT/dist/flourish-${VERSION}-linux-${ARCH}.tar.xz"
rm -f "$OUT" "$OUT.sha256"
tar -cJf "$OUT" -C "$STAGE" flourish
(cd "$ROOT/dist" && sha256sum "$(basename "$OUT")" > "$(basename "$OUT").sha256")
echo "packaged: $OUT"
