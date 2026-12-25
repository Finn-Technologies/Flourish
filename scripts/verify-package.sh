#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Verify a packaged Flourish tarball: hash, no symlinks, required files, --version.
set -euo pipefail

TARBALL="${1:-}"
if [[ -z "$TARBALL" || ! -f "$TARBALL" ]]; then
  echo "usage: $0 <flourish-<version>-linux-<arch>.tar.xz>" >&2
  exit 1
fi
FAIL=0
pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1" >&2; FAIL=1; }

if [[ -f "$TARBALL.sha256" ]]; then
  (cd "$(dirname "$TARBALL")" && sha256sum -c "$(basename "$TARBALL").sha256" >/dev/null) && pass "sha256" || fail "sha256"
else
  fail "sha256 file missing"
fi

TMP="$(mktemp -d "${TMPDIR:-/tmp}/flourish-verify-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
tar -xJf "$TARBALL" -C "$TMP"
ROOT="$TMP/flourish"
[[ -d "$ROOT" ]] || { echo "FAIL  archive root flourish/ missing" >&2; exit 1; }

if find "$TMP" -type l -print -quit | grep -q .; then fail "archive contains symlinks"; else pass "no symlinks"; fi
for f in flourish flourish-launcher application.ini LICENSE NOTICE CREDITS distribution/policies.json licenses/FixelDisplay-OFL.txt licenses/Hugeicons-MIT.txt; do
  if [[ -e "$ROOT/$f" ]]; then pass "present: $f"; else fail "missing: $f"; fi
done
if grep -rIlF "/upstream/firefox-source" "$ROOT/application.ini" "$ROOT/distribution" "$ROOT/browser/chrome/browser/content/browser/flourish" 2>/dev/null | grep -q .; then fail "build-host path text present"; else pass "no build-host path text"; fi
VER="$("$ROOT/flourish" --version 2>/dev/null | head -1 || true)"
if [[ -n "$VER" ]]; then pass "flourish --version: $VER"; else fail "flourish --version failed"; fi
exit "$FAIL"
