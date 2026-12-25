#!/usr/bin/env bash
set -euo pipefail

# Phase 5 — Safe user-level installer for Flourish desktop integration.
# Default mode is --dry-run so nothing is modified unless explicitly requested.

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MODE="dry-run"
SET_DEFAULT=0

for arg in "$@"; do
  case "$arg" in
    --dry-run) MODE="dry-run" ;;
    --install) MODE="install" ;;
    --uninstall) MODE="uninstall" ;;
    --set-default) SET_DEFAULT=1 ;;
    -h|--help)
      echo "Usage: $(basename "$0") [--dry-run | --install | --uninstall] [--set-default]"
      exit 0
      ;;
    *)
      echo "Unknown flag: $arg" >&2
      exit 2
      ;;
  esac
done

DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
APPS_DIR="$DATA_HOME/applications"
ICONS_DIR="$DATA_HOME/icons/hicolor/scalable/apps"
NM_DIR="$HOME/.mozilla/native-messaging-hosts"

BIN_PATH="$ROOT/target/release/flourish-launcher"
DESKTOP_DST="$APPS_DIR/org.finnos.Flourish.desktop"
ICON_DST="$ICONS_DIR/org.finnos.Flourish.svg"
NM_DST="$NM_DIR/org.finnos.flourish.json"

if [[ "$MODE" == "dry-run" ]]; then
  echo "[dry-run] Would install:"
  echo "  desktop entry:  $DESKTOP_DST (Exec -> $BIN_PATH)"
  echo "  app icon:       $ICON_DST"
  echo "  native host:    $NM_DST (path -> $BIN_PATH, launched by Firefox with extension id)"
  if [[ "$SET_DEFAULT" -eq 1 ]]; then
    echo "  default browser: xdg-settings set default-web-browser org.finnos.Flourish.desktop"
  fi
  exit 0
fi

if [[ "$MODE" == "uninstall" ]]; then
  rm -f "$DESKTOP_DST" "$ICON_DST" "$NM_DST"
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
  echo "Removed Flourish user-level desktop integration files."
  exit 0
fi

mkdir -p "$APPS_DIR" "$ICONS_DIR" "$NM_DIR"
sed "s|Exec=flourish-launcher|Exec=$BIN_PATH|g" "$ROOT/packaging/org.finnos.Flourish.desktop" > "$DESKTOP_DST"
cp "$ROOT/ui/brand/flourish-mark.svg" "$ICON_DST"
jq --arg p "$BIN_PATH" '.path = $p' "$ROOT/packaging/native-messaging/org.finnos.flourish.json" > "$NM_DST"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi

if [[ "$SET_DEFAULT" -eq 1 ]] && command -v xdg-settings >/dev/null 2>&1; then
  # xdg-settings expects the config directory to exist before writing mimeapps.list.
  mkdir -p "${XDG_CONFIG_HOME:-$HOME/.config}"
  if xdg-settings set default-web-browser org.finnos.Flourish.desktop; then
    echo "Default browser set: org.finnos.Flourish.desktop"
  else
    echo "warning: xdg-settings could not set the default browser; set it in desktop settings" >&2
  fi
fi

echo "Installed Flourish user-level desktop integration:"
echo "  $DESKTOP_DST"
echo "  $ICON_DST"
echo "  $NM_DST"
