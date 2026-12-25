#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FAIL=0

pass() { printf "PASS  %s\n" "$1"; }
fail() { printf "FAIL  %s\n" "$1" >&2; FAIL=1; }

# 1. Required files and license separation
for f in LICENSE NOTICE CREDITS README.md Cargo.toml src/main.rs src/url.rs src/system.rs src/native_host.rs upstream/runtime.lock.json patches/series bridge/bridge.manifest.json bridge/policies.json bridge/site-search.json bridge/user.js bridge/autoconfig.js bridge/flourish.cfg ui/tokens.css ui/theme.js ui/userChrome.css ui/userContent.css ui/newtab.html ui/newtab.css ui/newtab.js ui/error.html ui/error.css ui/error.js ui/onboarding.html ui/onboarding.css ui/onboarding.js ui/downloads.html ui/downloads.css ui/downloads.js ui/settings.html ui/settings.css ui/settings.js ui/ipc.js ui/bridge.html packaging/org.finnos.Flourish.desktop packaging/native-messaging/org.finnos.flourish.json config/mozconfig.artifact config/mozconfig.x86_64 config/mozconfig.aarch64 docs/BUILD_PATHS.md docs/PHASE_5_SYSTEM_INTEGRATION.md docs/FINNUI_GECKO_GATE.md docs/ARCHITECTURE_NORANEKO_ALIGNMENT.md .github/workflows/ci.yml .github/workflows/upstream-update.yml scripts/build-artifact.sh scripts/install-desktop.sh scripts/sync-tokens.py scripts/test-bridge.py scripts/test-branding.py scripts/test-profile-sync.py scripts/test-ui.py scripts/test-native-host.py scripts/test-site-search.py scripts/test-platform-portal.py scripts/test-platform-mpris.py scripts/test-platform-drag.py scripts/sync-site-search.py vendor/site-search-dumps/LICENSE vendor/site-search-dumps/UPSTREAM.md vendor/site-search-dumps/scripts/sites.py; do
  if [[ -f "$ROOT/$f" ]]; then
    pass "exists: $f"
  else
    fail "missing: $f"
  fi
done

# 2. JSON validation
for j in upstream/runtime.lock.json bridge/bridge.manifest.json bridge/policies.json bridge/site-search.json packaging/native-messaging/org.finnos.flourish.json; do
  if jq empty "$ROOT/$j" >/dev/null 2>&1; then
    pass "valid JSON: $j"
  else
    fail "invalid JSON: $j"
  fi
done

# 3. Runtime lockfile covers sourceArchive + x86_64 and aarch64 with valid 64-char SHA-256
src_sha="$(jq -r '.upstream.sourceArchiveSha256 // empty' "$ROOT/upstream/runtime.lock.json")"
if [[ "$src_sha" =~ ^[0-9a-f]{64}$ ]]; then
  pass "lockfile sourceArchiveSha256 valid"
else
  fail "lockfile sourceArchiveSha256 invalid: $src_sha"
fi
for arch in x86_64 aarch64; do
  sha="$(jq -r --arg a "$arch" '.targets[$a].sha256 // empty' "$ROOT/upstream/runtime.lock.json")"
  if [[ "$sha" =~ ^[0-9a-f]{64}$ ]]; then
    pass "lockfile sha256 valid ($arch)"
  else
    fail "lockfile sha256 invalid ($arch): $sha"
  fi
done

# 4. Shell syntax validation
for s in "$ROOT"/scripts/*.sh; do
  if bash -n "$s"; then
    pass "bash -n: $(basename "$s")"
  else
    fail "bash -n: $(basename "$s")"
  fi
done

# 5. Patch series consistency & build-artifact lock verification
if "$ROOT/scripts/apply-patches.sh" --check >/dev/null; then
  pass "patch series check"
else
  fail "patch series check"
fi
if "$ROOT/scripts/build-artifact.sh" --verify-lock >/dev/null; then
  pass "build-artifact.sh --verify-lock"
else
  fail "build-artifact.sh --verify-lock"
fi
if command -v python3 >/dev/null 2>&1; then
  if python3 -B -m py_compile "$ROOT/scripts/test-bridge.py" "$ROOT/scripts/test-branding.py" "$ROOT/scripts/test-profile-sync.py" "$ROOT/scripts/test-ui.py" "$ROOT/scripts/test-native-host.py" "$ROOT/scripts/test-site-search.py" "$ROOT/scripts/test-platform-portal.py" "$ROOT/scripts/test-platform-mpris.py" "$ROOT/scripts/test-platform-drag.py" "$ROOT/scripts/sync-site-search.py" "$ROOT/scripts/sync-tokens.py"; then
    pass "python3 syntax: test-bridge.py, test-branding.py, test-profile-sync.py, test-ui.py, test-native-host.py, test-site-search.py, test-platform-portal.py, test-platform-mpris.py, test-platform-drag.py, sync-site-search.py, sync-tokens.py"
  else
    fail "python3 syntax: test-bridge.py, test-branding.py, test-profile-sync.py, test-ui.py, test-native-host.py, test-site-search.py, test-platform-portal.py, test-platform-mpris.py, test-platform-drag.py, sync-site-search.py, sync-tokens.py"
  fi
  if python3 -B "$ROOT/scripts/sync-tokens.py" --check >/dev/null; then
    pass "tokens.css in sync with design/tokens.json"
  else
    fail "tokens.css out of sync with design/tokens.json"
  fi
  if python3 -B "$ROOT/scripts/test-overlay.py" --clean "${FLOURISH_CLEAN:-/tmp/opencode/ffsrc}" >/dev/null 2>&1; then
    pass "test-overlay.py"
  else
    fail "test-overlay.py"
  fi
  if python3 -B "$ROOT/scripts/test-tokens.py" >/dev/null 2>&1; then
    pass "test-tokens.py"
  else
    fail "test-tokens.py"
  fi
  if python3 -B "$ROOT/scripts/sync-site-search.py" --check >/dev/null; then
    pass "site-search data in sync with vendored site-search-dumps"
  else
    fail "site-search data out of sync; run scripts/sync-site-search.py --write"
  fi
fi

# 6. Bridge hygiene: zero Floorp Shared Source / private hacks (ignore explicit exclusion list in bridge.manifest.json)
if grep -rqi "Floorp Shared Source" "$ROOT/ui" "$ROOT/patches" "$ROOT/bridge/user.js" "$ROOT/bridge/policies.json"; then
  fail "unexpected Floorp Shared Source reference in bridge/ui/patches"
else
  pass "no Floorp Shared Source code in bridge/ui/patches"
fi

# 6b. UI copy hygiene: no em dash in own pages and no visible engine branding
if grep -nE "—" "$ROOT"/ui/*.html "$ROOT"/ui/*.js >/dev/null 2>&1; then
  fail "em dash found in ui HTML/JS"
else
  pass "no em dash in ui HTML/JS"
fi
if grep -nE "Firefox|Mozilla" "$ROOT"/ui/*.html "$ROOT"/ui/*.js >/dev/null 2>&1; then
  fail "engine branding found in ui HTML/JS"
else
  pass "no Firefox/Mozilla branding in ui HTML/JS"
fi
# Required icon assets must be present for chrome masks and page masks.
missing_icon=0
for icon in arrow-left arrow-right download globe lock menu plus refresh search settings sidebar-toggle x; do
  if [[ ! -f "$ROOT/ui/icons/$icon.svg" ]]; then
    fail "missing icon: ui/icons/$icon.svg"
    missing_icon=1
  fi
done
if [[ "$missing_icon" -eq 0 ]]; then
  pass "all chrome icon assets present"
fi

# 7. Check Wayland & Portal prefs present
for pref in 'toolkit.legacyUserProfileCustomizations.stylesheets' 'widget.use-xdg-desktop-portal.file-picker' 'widget.use-xdg-desktop-portal.open-uri' 'sidebar.verticalTabs' 'browser.tabs.splitView.enabled' 'browser.ml.linkPreview.enabled' 'browser.ai.control.linkPreviewKeyPoints'; do
  if grep -q "$pref" "$ROOT/bridge/user.js"; then
    pass "pref present: $pref"
  else
    fail "pref missing: $pref"
  fi
done

# 8. Optional Rust launcher unit tests (does not fail if cargo is not installed)
if command -v cargo >/dev/null 2>&1 && [[ -f "$ROOT/Cargo.toml" ]]; then
  if cargo test --manifest-path "$ROOT/Cargo.toml" --offline >/dev/null 2>&1; then
    pass "cargo test --offline (flourish-launcher)"
  else
    fail "cargo test --offline (flourish-launcher)"
  fi
fi

# 9. Optional local runtime check (does not fail if not fetched yet)
HOST_ARCH="$(uname -m)"
[[ "$HOST_ARCH" == "arm64" ]] && HOST_ARCH="aarch64"
RUNTIME_CHECK_BIN="$ROOT/.runtime/$HOST_ARCH/flourish/flourish"
if [[ ! -x "$RUNTIME_CHECK_BIN" ]]; then RUNTIME_CHECK_BIN="$ROOT/.runtime/$HOST_ARCH/firefox/firefox"; fi
if [[ -x "$RUNTIME_CHECK_BIN" ]]; then
  pass "fetched runtime executable ($HOST_ARCH)"
  VER="$("$RUNTIME_CHECK_BIN" --version 2>/dev/null || true)"
  LOCK_VER="$(jq -r '.upstream.version' "$ROOT/upstream/runtime.lock.json")"
  if [[ "$VER" == *"$LOCK_VER"* ]]; then
    pass "runtime version matches lockfile ($VER)"
  else
    fail "runtime version mismatch: got '$VER', expected '$LOCK_VER'"
  fi
  DIST_POLICY="$(dirname "$RUNTIME_CHECK_BIN")/distribution/policies.json"
  if [[ -f "$DIST_POLICY" ]] && cmp -s "$ROOT/bridge/policies.json" "$DIST_POLICY"; then
    pass "runtime distribution/policies.json matches bridge/policies.json"
  else
    fail "runtime distribution/policies.json missing or out of sync with bridge/policies.json"
  fi
fi

exit "$FAIL"
