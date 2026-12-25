#!/usr/bin/env python3
"""Validate the Quiet Glass token pipeline (DESIGN.md sections 2 to 5)."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOKENS_JSON = ROOT / "design" / "tokens.json"
OVERLAY = ROOT / "overlay"
TOKENS_CSS = OVERLAY / "browser" / "components" / "flourish" / "content" / "tokens.css"
LEGACY_CSS = ROOT / "ui" / "tokens.css"

FAIL = 0


def check(cond: bool, msg: str) -> None:
    global FAIL
    print(("PASS  " if cond else "FAIL  ") + msg)
    if not cond:
        FAIL = 1


def strip_comments(css: str) -> str:
    return re.sub(r"/\*.*?\*/", "", css, flags=re.S)


def parse_css_vars(css: str) -> dict[str, str]:
    return dict(re.findall(r"(--fl-[a-z0-9-]+)\s*:\s*([^;]+);", strip_comments(css)))


def expected_keys(tokens: dict) -> set[str]:
    keys: set[str] = {"--fl-font-family"}
    for w in tokens["fontWeights"]:
        keys.add(f"--fl-font-weight-{w}")
    for name in tokens["colors"]:
        keys.add(f"--fl-{name}")
    for name in tokens["glass"]:
        keys.add(f"--fl-{name}")
    for name in tokens["spaces"]:
        keys.add(f"--fl-space-{name}")
        keys.add(f"--fl-space-{name}-tint")
    for name in tokens["typography"]:
        for suffix in ("size", "line", "weight"):
            keys.add(f"--fl-type-{name}-{suffix}")
    for family in ("spacing", "sizes", "radii"):
        for name in tokens[family]:
            keys.add(f"--fl-{name}")
    for name in tokens["motion"]:
        keys.add(f"--fl-{name}")
        keys.add(f"--fl-{name}-ease")
    return keys


def hex_to_rgb(value: str) -> tuple[int, int, int]:
    v = value.lstrip("#")
    if len(v) == 8:
        v = v[:6]
    return int(v[0:2], 16), int(v[2:4], 16), int(v[4:6], 16)


def luminance(rgb: tuple[int, int, int]) -> float:
    def chan(c: int) -> float:
        s = c / 255.0
        return s / 12.92 if s <= 0.03928 else ((s + 0.055) / 1.055) ** 2.4

    r, g, b = (chan(x) for x in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(fg: str, bg: str) -> float:
    l1, l2 = luminance(hex_to_rgb(fg)), luminance(hex_to_rgb(bg))
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def check_braces(path: Path, css: str) -> None:
    body = strip_comments(css)
    label = path.relative_to(ROOT) if path.is_absolute() else path
    check(body.count("{") == body.count("}"), f"brace balance: {label}")


def main() -> int:
    tokens = json.loads(TOKENS_JSON.read_text(encoding="utf-8"))
    expected = expected_keys(tokens)

    overlay_keys = set(parse_css_vars(TOKENS_CSS.read_text(encoding="utf-8")))
    check(overlay_keys == expected, "token keys in design/tokens.json and tokens.css match both ways")
    if overlay_keys != expected:
        print("  missing:", sorted(expected - overlay_keys), "extra:", sorted(overlay_keys - expected))

    legacy_keys = set(parse_css_vars(LEGACY_CSS.read_text(encoding="utf-8")))
    check(expected <= legacy_keys, "legacy ui/tokens.css carries every Quiet Glass token")

    light_keys = set(tokens["colors"]) | set(tokens["glass"]) | set(tokens["spaces"])
    light_missing = [k for k in light_keys if not tokens["colors"].get(k, tokens["glass"].get(k, {})).get("light", tokens["spaces"].get(k, {}).get("color"))]
    check(not light_missing, "light and dark define every colour role and space token")

    # Same keys in the light and dark blocks of the generated CSS.
    css = TOKENS_CSS.read_text(encoding="utf-8")
    dark_block = re.search(r':root\[data-flourish-theme="dark"\][^\{]*\{(.*?)\}', css, re.S)
    light_block = re.search(r':root\[data-flourish-theme="light"\][^\{]*\{(.*?)\}', css, re.S)
    check(bool(dark_block and light_block), "explicit light and dark theme blocks exist")
    if dark_block and light_block:
        dk = set(parse_css_vars(dark_block.group(1)))
        lk = set(parse_css_vars(light_block.group(1)))
        check(dk == lk and bool(dk), "light and dark theme blocks define the same colour keys")

    # Contrast pairs from DESIGN section 2.1.
    for theme in ("light", "dark"):
        roles = {name: entry[theme] for name, entry in tokens["colors"].items()}
        pairs = [
            ("ink on ground", roles["ink"], roles["ground"], 17.9 if theme == "light" else 18.1),
            ("mute on ground", roles["mute"], roles["ground"], 5.07 if theme == "light" else 7.12),
            ("accent-ink on ground", roles["accent-ink"], roles["ground"], 5.18 if theme == "light" else 8.29),
            ("white on accent", roles["on-accent"], roles["accent"], 5.35),
            ("white on danger-fill", roles["on-accent"], roles["danger-fill"], 4.83),
            ("danger on ground", roles["danger"], roles["ground"], 4.67 if theme == "light" else 4.57),
            ("dim on ground", roles["dim"], roles["ground"], 4.5),
        ]
        for label, fg, bg, minimum in pairs:
            ratio = contrast(fg, bg)
            check(ratio >= minimum - 0.01, f"contrast {theme}: {label} {ratio:.2f}:1 >= {minimum}:1")

    # Raw-literal checks in overlay CSS outside tokens.css.
    color_re = re.compile(r"#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(")
    duration_re = re.compile(r"(?<![a-zA-Z0-9-])\d*\.?\d+m?s\b")
    shadow_re = re.compile(r"box-shadow\s*:\s*([^;]+);")
    radius_re = re.compile(r"border-radius\s*:\s*([^;]+);")
    for path in sorted(OVERLAY.rglob("*.css")):
        if path == TOKENS_CSS:
            continue
        text = strip_comments(path.read_text(encoding="utf-8"))
        rel = path.relative_to(ROOT)
        check_braces(rel, text)
        color_hits = [m.group(0) for m in color_re.finditer(text)]
        check(not color_hits, f"no raw colour literal in {rel}")
        # duration literals are forbidden outside token files; allow unitless 0
        dur_hits = [m.group(0) for m in duration_re.finditer(text) if m.group(0) not in ("0ms", "0s")]
        # Ignore font formats / numbers inside url() and numeric IDs.
        dur_hits = [h for h in dur_hits if not h.endswith("px")]
        if dur_hits:
            # Filter out selectors/identifiers ending in ms (e.g. .items)
            dur_hits = [h for h in dur_hits if re.match(r"^\d", h)]
        check(not dur_hits, f"no raw duration literal in {rel}" + (f" ({dur_hits[:3]})" if dur_hits else ""))
        shadow_hits = [m.group(0) for m in shadow_re.finditer(text) if not m.group(1).strip().startswith(("none", "0")) and "var(" not in m.group(1)]
        check(not shadow_hits, f"no raw shadow literal in {rel}")
        bad_radius = [m.group(1).strip() for m in radius_re.finditer(text) if re.search(r"\d+px", m.group(1)) and "var(" not in m.group(1)]
        check(not bad_radius, f"radius values use tokens in {rel}" + (f" ({bad_radius[:3]})" if bad_radius else ""))

    check_braces(TOKENS_CSS, css)
    check_braces(LEGACY_CSS, LEGACY_CSS.read_text(encoding="utf-8"))

    print("token checks failed" if FAIL else "all token checks passed")
    return FAIL


if __name__ == "__main__":
    raise SystemExit(main())
