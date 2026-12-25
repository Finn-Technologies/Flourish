#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ARCH="$(uname -m)"
[[ "$ARCH" == "arm64" ]] && ARCH="aarch64"

RUNTIME_BIN="$ROOT/.runtime/$ARCH/flourish/flourish"
if [[ ! -x "$RUNTIME_BIN" && -x "$ROOT/.runtime/$ARCH/firefox/firefox" ]]; then
  RUNTIME_BIN="$ROOT/.runtime/$ARCH/firefox/firefox"
fi
PROFILE_DIR="$ROOT/.profile-dev"
HEADLESS=0
SMOKE_URL=""
DUMP_BRIDGE_CHECK=0
LAYOUT_OVERRIDE=""
EXTRA_ARGS=()

while [[ $# -gt 0 ]]; do
  case "$1" in
    --headless)
      HEADLESS=1
      shift
      ;;
    --layout)
      if [[ $# -lt 2 ]] || [[ "$2" != "classic" && "$2" != "sidebar" ]]; then
        echo "error: --layout requires 'classic' or 'sidebar'" >&2
        exit 1
      fi
      LAYOUT_OVERRIDE="$2"
      shift 2
      ;;
    --smoke-test)
      HEADLESS=1
      if [[ $# -ge 2 && "${2}" != --* ]]; then
        SMOKE_URL="$2"
        shift 2
      else
        SMOKE_URL="about:blank"
        shift
      fi
      ;;
    --dump-bridge-check)
      DUMP_BRIDGE_CHECK=1
      shift
      ;;
    --profile-dir)
      if [[ $# -lt 2 ]]; then
        echo "error: --profile-dir requires a path" >&2
        exit 1
      fi
      PROFILE_DIR="$2"
      shift 2
      ;;
    --use-system-firefox)
      RUNTIME_BIN="$(command -v firefox)"
      shift
      ;;
    *)
      EXTRA_ARGS+=("$1")
      shift
      ;;
  esac
done

if [[ ! -x "$RUNTIME_BIN" ]]; then
  echo "error: runtime not found at $RUNTIME_BIN" >&2
  echo "run: ./scripts/fetch-runtime.sh $ARCH" >&2
  exit 1
fi

if [[ "$DUMP_BRIDGE_CHECK" -eq 1 ]]; then
  echo "Running live Marionette bridge check with $RUNTIME_BIN..."
  exec python3 "$ROOT/scripts/test-bridge.py" --firefox "$RUNTIME_BIN" --profile-root "${TMPDIR:-/tmp}"
fi

mkdir -p "$PROFILE_DIR/chrome" "$ROOT/.cache"
cp "$ROOT/bridge/user.js" "$PROFILE_DIR/user.js"
cp "$ROOT/bridge/site-search.json" "$PROFILE_DIR/chrome/site-search.json"
if [[ "$LAYOUT_OVERRIDE" == "sidebar" ]]; then
  printf '\nuser_pref("sidebar.verticalTabs", true);\n' >> "$PROFILE_DIR/user.js"
elif [[ "$LAYOUT_OVERRIDE" == "classic" ]]; then
  printf '\nuser_pref("sidebar.verticalTabs", false);\n' >> "$PROFILE_DIR/user.js"
fi
cp "$ROOT/ui/tokens.css" "$PROFILE_DIR/chrome/tokens.css"
cp "$ROOT/ui/theme.js" "$PROFILE_DIR/chrome/theme.js"
cp "$ROOT/ui/userChrome.css" "$PROFILE_DIR/chrome/userChrome.css"
cp "$ROOT/ui/userContent.css" "$PROFILE_DIR/chrome/userContent.css"
for ui_f in newtab.html newtab.css newtab.js settings.html settings.css settings.js error.html error.css error.js onboarding.html onboarding.css onboarding.js downloads.html downloads.css downloads.js; do
  if [[ -f "$ROOT/ui/$ui_f" ]]; then
    cp "$ROOT/ui/$ui_f" "$PROFILE_DIR/chrome/$ui_f"
  fi
done
if [[ -d "$ROOT/ui/icons" ]]; then
  mkdir -p "$PROFILE_DIR/chrome/icons"
  cp "$ROOT/ui/icons/"* "$PROFILE_DIR/chrome/icons/"
fi
if [[ -d "$ROOT/ui/brand" ]]; then
  mkdir -p "$PROFILE_DIR/chrome/brand"
  cp "$ROOT/ui/brand/"* "$PROFILE_DIR/chrome/brand/"
fi

# Install Layer B autoconfig bootstrap (routes Ctrl+T -> newtab.html & Settings -> settings.html)
RT_DIR="$(dirname "$RUNTIME_BIN")"
if [[ -f "$ROOT/bridge/autoconfig.js" && -f "$ROOT/bridge/flourish.cfg" && -w "$RT_DIR" ]]; then
  mkdir -p "$RT_DIR/defaults/pref"
  cp "$ROOT/bridge/autoconfig.js" "$RT_DIR/defaults/pref/autoconfig.js"
  cp "$ROOT/bridge/flourish.cfg" "$RT_DIR/flourish.cfg"
fi

export MOZ_ENABLE_WAYLAND="${MOZ_ENABLE_WAYLAND:-1}"
export MOZ_DISABLE_RDD_SANDBOX="${MOZ_DISABLE_RDD_SANDBOX:-0}"

if [[ "$HEADLESS" -eq 1 ]]; then
  echo "Running headless smoke check with $RUNTIME_BIN..."
  "$RUNTIME_BIN" --headless --no-remote --profile "$PROFILE_DIR" \
    --screenshot "$ROOT/.cache/smoke.png" \
    "${SMOKE_URL:-about:blank}"
  ls -lh "$ROOT/.cache/smoke.png"
  exit 0
fi

exec "$RUNTIME_BIN" --no-remote --profile "$PROFILE_DIR" "${EXTRA_ARGS[@]}"
