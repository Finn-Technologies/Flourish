#!/usr/bin/env python3
"""Generate ui/tokens.css from finn os/ui/_tokens.fui (read-only).

Keeps Flourish's Firefox-chrome CSS variables synchronized with FinnOS's single
source of truth without modifying finn os/.

Usage:
    python3 scripts/sync-tokens.py          # write ui/tokens.css
    python3 scripts/sync-tokens.py --check  # fail if ui/tokens.css is stale
"""

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SOURCE = ROOT.parent.parent / "finn os" / "ui" / "_tokens.fui"
DEFAULT_OUT = ROOT / "ui" / "tokens.css"

COLOR_RE = re.compile(
    r"^\s*color:\s*(\w+)_light\s+#([0-9A-Fa-f]{6,8})\s*,\s*\1_dark\s+#([0-9A-Fa-f]{6,8})",
    re.MULTILINE,
)
LINE_PAIR_RE = re.compile(r"^\s*(spacing|radius):\s*(.+)$", re.MULTILINE)
ITEM_RE = re.compile(r"\b([a-zA-Z_]\w*)\s+([0-9]+(?:\.[0-9]+)?)\b")
MOTION_RE = re.compile(r"^\s*motion:\s*([a-zA-Z_]\w*)\s+([0-9]+)ms\s+([a-zA-Z_]\w*)", re.MULTILINE)
FONT_RE = re.compile(r'^\s*font:\s*family\s+"([^"]+)"', re.MULTILINE)


def strip_comment(line: str) -> str:
    idx = line.find("//")
    return line if idx < 0 else line[:idx]


def argb_to_css_hex(value: str) -> str:
    """Convert FinnTokens #AARRGGBB or #RRGGBB to CSS #rrggbb[aa]."""
    v = value.upper()
    if len(v) == 6:
        return f"#{v}"
    if len(v) == 8:
        return f"#{v[2:]}{v[:2]}"
    raise ValueError(f"Unsupported hex color length: #{value}")


def parse_pairs(source: str, kind: str) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    for raw in source.splitlines():
        cleaned = strip_comment(raw)
        m = LINE_PAIR_RE.match(cleaned)
        if not m or m.group(1) != kind:
            continue
        out.extend(ITEM_RE.findall(m.group(2)))
    return out


def render_css(source: str) -> str:
    colors = COLOR_RE.findall(source)
    spacings = parse_pairs(source, "spacing")
    radii = parse_pairs(source, "radius")
    motions = MOTION_RE.findall(source)
    font_match = FONT_RE.search(source)
    font_family = font_match.group(1) if font_match else "Fixel Display"

    # Build lookup so aliases always reflect _tokens.fui
    light_map = {name: argb_to_css_hex(lval) for name, lval, _ in colors}
    dark_map = {name: argb_to_css_hex(dval) for name, _, dval in colors}
    radius_map = {name: val for name, val in radii}

    def fmt_px(v: str) -> str:
        return f"{v}px"

    lines: list[str] = [
        "/*",
        " * Flourish (FinnOS Browser) — Generated Design Tokens (MIT)",
        " * GENERATED FILE: do not edit by hand.",
        " * Source: finn os/ui/_tokens.fui",
        " * Regenerate: python3 scripts/sync-tokens.py",
        " */",
        "",
        ":root {",
        f'  --finn-font-family: "{font_family}", "DejaVu Sans", sans-serif;',
        "  --finn-font-size-ui: 13px;",
        "  --finn-font-size-brand: 26px;",
        "  --finn-font-weight-active: 600;",
        "  --finn-tab-min-height: 32px;",
        "  --finn-tool-size: 30px;",
        "  --finn-close-size: 22px;",
        "",
        "  /* Spacing (4px base) */",
    ]

    for name, val in spacings:
        lines.append(f"  --finn-{name.replace('_', '-')}: {fmt_px(val)};")

    lines.append("")
    lines.append("  /* Radii */")
    for name, val in radii:
        lines.append(f"  --finn-{name.replace('_', '-')}: {fmt_px(val)};")

    lines.append("")
    lines.append("  /* Motion */")
    for name, ms, _ease in motions:
        lines.append(f"  --finn-motion-{name.replace('_', '-')}: {ms}ms;")

    lines.append("")
    lines.append("  /* Palette (Light default) */")
    for name, lval, _ in colors:
        lines.append(f"  --finn-{name.replace('_', '-')}: {argb_to_css_hex(lval)};")

    # Semantic aliases consumed by userChrome.css / userContent.css
    lines.extend([
        "",
        "  /* Semantic browser-chrome aliases */",
        f"  --finn-paper: {light_map['bone']};",
        f"  --finn-raised: {light_map['tile']};",
        f"  --finn-ink: {light_map['ink']};",
        f"  --finn-accent: {light_map['accent']};",
        f"  --finn-radius-tab: {fmt_px(radius_map.get('r_md', '8.0'))};",
        f"  --finn-radius-tool: {fmt_px(radius_map.get('r_sm', '6.0'))};",
        f"  --finn-radius-close: {fmt_px(radius_map.get('r_xs', '4.0'))};",
        f"  --finn-radius-field: {fmt_px(radius_map.get('r_pill', '999'))};",
        f"  --finn-radius-window-top: {fmt_px(radius_map.get('r_lg', '12.0'))};",
        "}",
        "",
        "@media (prefers-color-scheme: dark) {",
        "  :root {",
    ])

    for name, _, dval in colors:
        lines.append(f"    --finn-{name.replace('_', '-')}: {argb_to_css_hex(dval)};")

    lines.extend([
        f"    --finn-paper: {dark_map['bone']};",
        f"    --finn-raised: {dark_map['tile']};",
        f"    --finn-ink: {dark_map['ink']};",
        f"    --finn-accent: {dark_map['accent']};",
        "  }",
        "}",
        "",
        "@media (prefers-reduced-motion: reduce) {",
        "  :root {",
    ])

    for name, _ms, _ease in motions:
        lines.append(f"    --finn-motion-{name.replace('_', '-')}: 0ms;")

    lines.extend([
        "  }",
        "}",
        "",
    ])

    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    if not args.source.is_file():
        print(f"error: token source not found: {args.source}", file=sys.stderr)
        return 1

    expected = render_css(args.source.read_text(encoding="utf-8"))

    if args.check:
        if not args.out.is_file():
            print(f"FAIL  missing generated token file: {args.out}", file=sys.stderr)
            return 1
        actual = args.out.read_text(encoding="utf-8")
        if actual != expected:
            print(f"FAIL  {args.out} is out of sync with {args.source}; run scripts/sync-tokens.py", file=sys.stderr)
            return 1
        print(f"PASS  {args.out.name} matches {args.source.name}")
        return 0

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(expected, encoding="utf-8")
    print(f"Generated {args.out} from {args.source}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
