#!/usr/bin/env python3
"""Generate Quiet Glass CSS custom properties from design/tokens.json.

Outputs:
  overlay/browser/components/flourish/content/tokens.css  (new chrome bundle)
  ui/tokens.css                                           (legacy prototype pages)
  ui/tokens-light.css / ui/tokens-dark.css                (explicit theme sheets)

Usage:
    python3 scripts/sync-tokens.py           # write the files
    python3 scripts/sync-tokens.py --check   # fail if any output is stale
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "design" / "tokens.json"
OVERLAY_CSS = ROOT / "overlay" / "browser" / "components" / "flourish" / "content" / "tokens.css"
LEGACY_CSS = ROOT / "ui" / "tokens.css"
LIGHT_CSS = ROOT / "ui" / "tokens-light.css"
DARK_CSS = ROOT / "ui" / "tokens-dark.css"

HEADER = """/*
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 The FinnOS contributors
 * Flourish Quiet Glass Design Tokens
 * GENERATED FILE: do not edit by hand.
 * Source: design/tokens.json (DESIGN.md sections 2 to 5)
 * Regenerate: python3 scripts/sync-tokens.py
 */
"""

FONT_FACES = """
@font-face {
  font-family: "Fixel Display";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("chrome://browser/content/flourish/fonts/FixelDisplay-Regular.woff2") format("woff2");
}

@font-face {
  font-family: "Fixel Display";
  font-style: normal;
  font-weight: 500;
  font-display: swap;
  src: url("chrome://browser/content/flourish/fonts/FixelDisplay-Medium.woff2") format("woff2");
}
"""


def load_tokens() -> dict:
    return json.loads(SOURCE.read_text(encoding="utf-8"))


def color_vars(tokens: dict, theme: str) -> list[tuple[str, str, str]]:
    out: list[tuple[str, str, str]] = []
    for name, entry in tokens["colors"].items():
        out.append((f"--fl-{name}", entry[theme], entry["description"]))
    for name, entry in tokens["glass"].items():
        out.append((f"--fl-{name}", entry[theme], entry["description"]))
    return out


def space_vars(tokens: dict, theme: str) -> list[tuple[str, str, str]]:
    tint = "tintLight" if theme == "light" else "tintDark"
    out: list[tuple[str, str, str]] = []
    for name, entry in tokens["spaces"].items():
        out.append((f"--fl-space-{name}", entry["color"], entry["description"]))
        out.append((f"--fl-space-{name}-tint", entry[tint], entry["description"]))
    return out


def static_vars(tokens: dict) -> list[tuple[str, str, str]]:
    out: list[tuple[str, str, str]] = []
    out.append(("--fl-font-family", tokens["fontFamily"], "Single UI family: Fixel Display."))
    for name, weight in tokens["fontWeights"].items():
        out.append((f"--fl-font-weight-{name}", str(weight), f"Fixel Display weight {weight}."))
    for name, entry in tokens["typography"].items():
        out.append((f"--fl-type-{name}-size", entry["size"], entry["description"]))
        out.append((f"--fl-type-{name}-line", entry["line"], entry["description"]))
        out.append((f"--fl-type-{name}-weight", str(entry["weight"]), entry["description"]))
    for name, entry in tokens["spacing"].items():
        out.append((f"--fl-{name}", entry["value"], entry["description"]))
    for name, entry in tokens["sizes"].items():
        out.append((f"--fl-{name}", entry["value"], entry["description"]))
    for name, entry in tokens["radii"].items():
        out.append((f"--fl-{name}", entry["value"], entry["description"]))
    for name, entry in tokens["motion"].items():
        out.append((f"--fl-{name}", entry["duration"], entry["description"]))
        out.append((f"--fl-{name}-ease", entry["easing"], entry["description"]))
    return out


def block(selector: str, entries: list[tuple[str, str, str]], indent: str = "  ") -> str:
    lines = [f"{selector} {{"]
    for name, value, description in entries:
        lines.append(f"{indent}/* {description} */")
        lines.append(f"{indent}{name}: {value};")
    lines.append("}")
    return "\n".join(lines)


def reduced_transparency(tokens: dict) -> str:
    lines = [":root {"]
    lines.append("  /* Every glass surface becomes a solid tile when transparency is reduced. */")
    lines.append("  --fl-glass-panel: var(--fl-tile);")
    lines.append("  --fl-glass-tile: var(--fl-tile);")
    lines.append("  --fl-blur-panel: 0px;")
    lines.append("  --fl-blur-notification: 0px;")
    lines.append("}")
    return "\n".join(lines)


def reduced_motion(tokens: dict) -> str:
    lines = [":root {"]
    for name in tokens["motion"]:
        lines.append(f"  --fl-{name}: 0ms;")
    lines.append("}")
    return "\n".join(lines)


def render_main(tokens: dict, include_fonts: bool) -> str:
    light = color_vars(tokens, "light") + space_vars(tokens, "light")
    dark = color_vars(tokens, "dark") + space_vars(tokens, "dark")
    static = static_vars(tokens)
    parts = [HEADER]
    if include_fonts:
        parts.append(FONT_FACES)
    parts.append(block(":root", light + static))
    parts.append(
        "@media (prefers-color-scheme: dark) {\n"
        "  :root:not([data-flourish-theme=\"light\"]):not([data-fl-theme=\"light\"]) {\n"
        + "\n".join(f"    --fl-{n[5:]}: {v};" for n, v, _ in dark)
        + "\n  }\n}"
    )
    parts.append(block(':root[data-flourish-theme="dark"],\n:root[data-fl-theme="dark"]', dark, indent="  "))
    parts.append(block(':root[data-flourish-theme="light"],\n:root[data-fl-theme="light"]', light, indent="  "))
    parts.append(
        "@media (prefers-reduced-transparency: reduce) {\n" + reduced_transparency(tokens) + "\n}"
    )
    parts.append(
        "@media (prefers-reduced-motion: reduce) {\n" + reduced_motion(tokens) + "\n}"
    )
    return "\n\n".join(parts) + "\n"


def render_theme(tokens: dict, theme: str) -> str:
    entries = color_vars(tokens, theme) + space_vars(tokens, theme)
    selector = ":root" if theme == "light" else ":root[data-flourish-theme=\"dark\"]"
    return HEADER + "\n" + block(selector, entries) + "\n"


def render_legacy(tokens: dict) -> str:
    """Legacy prototype stylesheet: new tokens plus --finn-* aliases still read by ui/*.css."""
    base = render_main(tokens, include_fonts=False)
    aliases = """
/* Legacy --finn-* aliases read by the prototype pages. */
:root {
  --finn-font-family: var(--fl-font-family);
  --finn-font-size-ui: 13px;
  --finn-font-size-brand: var(--fl-type-page-heading-size);
  --finn-font-weight-active: 500;
  --finn-tab-min-height: var(--fl-tab-height);
  --finn-tool-size: 30px;
  --finn-close-size: 22px;
  --finn-sp-0: var(--fl-space-0);
  --finn-sp-half: var(--fl-space-05);
  --finn-sp-1: var(--fl-space-1);
  --finn-sp-2: var(--fl-space-2);
  --finn-sp-3: var(--fl-space-3);
  --finn-sp-4: var(--fl-space-4);
  --finn-sp-5: var(--fl-space-5);
  --finn-sp-6: var(--fl-space-6);
  --finn-sp-8: var(--fl-space-8);
  --finn-sp-10: var(--fl-space-10);
  --finn-sp-12: var(--fl-space-12);
  --finn-sp-16: var(--fl-space-16);
  --finn-r-xs: var(--fl-radius-xs);
  --finn-r-sm: var(--fl-radius-sm);
  --finn-r-md: var(--fl-radius-md);
  --finn-r-lg: var(--fl-radius-lg);
  --finn-r-pill: var(--fl-radius-pill);
  --finn-bone: var(--fl-ground);
  --finn-tile: var(--fl-tile);
  --finn-hair: var(--fl-hairline);
  --finn-hair-soft: var(--fl-hairline-soft);
  --finn-ink: var(--fl-ink);
  --finn-mute: var(--fl-mute);
  --finn-dim: var(--fl-dim);
  --finn-accent: var(--fl-accent);
  --finn-nav-sel: var(--fl-nav-selected);
  --finn-surface-canvas: var(--fl-canvas);
  --finn-surface-input: var(--fl-input);
  --finn-surface-hover: var(--fl-hover);
  --finn-surface-pressed: var(--fl-press);
  --finn-danger: var(--fl-danger);
  --finn-success: var(--fl-success);
  --finn-warning: var(--fl-warning);
  --finn-paper: var(--fl-ground);
  --finn-raised: var(--fl-tile);
  --finn-motion-surface-open: var(--fl-motion-surface-open);
  --finn-motion-surface-close: var(--fl-motion-surface-close);
  --finn-motion-scrim-in: var(--fl-motion-scrim-in);
  --finn-motion-scrim-out: var(--fl-motion-scrim-out);
  --finn-motion-hover-in: var(--fl-motion-hover-in);
  --finn-motion-hover-out: var(--fl-motion-hover-out);
  --finn-motion-press-in: var(--fl-motion-press-in);
  --finn-motion-press-out: var(--fl-motion-press-out);
  --finn-motion-theme: var(--fl-motion-theme);
  --finn-radius-tab: var(--fl-radius-md);
  --finn-radius-tool: var(--fl-radius-sm);
  --finn-radius-close: var(--fl-radius-xs);
  --finn-radius-field: var(--fl-radius-pill);
  --finn-radius-window-top: var(--fl-radius-lg);
  --finn-tile-on: var(--fl-accent-wash-selected);
  --finn-track: var(--fl-hairline);
  --finn-knob: var(--fl-white);
  --finn-on: var(--fl-accent);
  --finn-fill: var(--fl-white);
  --finn-glass: var(--fl-glass-panel);
  --finn-notif-glass: var(--fl-glass-tile);
  --finn-lock-pill: var(--fl-glass-tile);
  --finn-oobe-selected: var(--fl-tile);
  --finn-hero-tint: var(--fl-canvas);
  --finn-sound-badge: var(--fl-danger);
  --finn-window-glaze: var(--fl-glass-panel);
  --finn-window-ink: var(--fl-ink);
  --finn-window-caption: var(--fl-mute);
  --finn-window-hint: var(--fl-mute);
  --finn-window-divider: var(--fl-hairline);
  --finn-window-selection: var(--fl-nav-selected);
  --finn-network-badge: var(--fl-accent);
  --finn-general-badge: var(--fl-mute);
  --finn-appearance-badge: var(--fl-ink);
  --finn-danger-hover: var(--fl-danger-fill);
  --finn-eye-tint: var(--fl-accent-wash-selected);
}
"""
    return base + aliases


def outputs() -> dict[Path, str]:
    data = load_tokens()
    return {
        OVERLAY_CSS: render_main(data, include_fonts=True),
        LEGACY_CSS: render_legacy(data),
        LIGHT_CSS: render_theme(data, "light"),
        DARK_CSS: render_theme(data, "dark"),
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    stale: list[Path] = []
    for path, content in outputs().items():
        if args.check:
            if not path.exists() or path.read_text(encoding="utf-8") != content:
                stale.append(path)
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8")
    if args.check:
        if stale:
            for path in stale:
                print(f"stale: {path.relative_to(ROOT)}", file=sys.stderr)
            return 1
        print("tokens.css is in sync with design/tokens.json")
        return 0
    print(f"wrote {len(outputs())} token files from design/tokens.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
