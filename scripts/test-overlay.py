#!/usr/bin/env python3
"""SPDX-License-Identifier: MIT
Validate patches/series + overlay against a clean Firefox 162.0.2 export or a patched tree.
"""
from __future__ import annotations

import argparse
import hashlib
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CLEAN = Path("/tmp/opencode/ffsrc")
FAIL = 0
ALLOWED_GPL_SENTENCE = "This program is free software"


def check(cond: bool, msg: str) -> None:
    global FAIL
    print(("PASS  " if cond else "FAIL  ") + msg)
    if not cond:
        FAIL = 1


def patch_paths(patch: Path) -> list[str]:
    paths: list[str] = []
    for line in patch.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\+\+\+ b/(.+)$", line)
        if m and m.group(1) not in paths:
            paths.append(m.group(1))
    return paths


def spdx_ok(path: Path) -> bool:
    text = path.read_text(encoding="utf-8", errors="replace")
    head = "\n".join(text.splitlines()[:12])
    return "SPDX-License-Identifier:" in head


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", help="already patched Firefox source tree")
    ap.add_argument("--clean", default=str(DEFAULT_CLEAN), help="clean Firefox 162.0.2 export")
    args = ap.parse_args()

    series = [l.strip() for l in (ROOT / "patches" / "series").read_text().splitlines() if l.strip() and not l.startswith("#")]
    for name in series:
        if not (ROOT / "patches" / name).is_file():
            check(False, f"patch listed in series exists: {name}")
    check(True, f"{len(series)} patches listed and present")

    # License headers and GPL boundary on tracked source trees.
    gpl_re = re.compile(r"SPDX-License-Identifier:\s*GPL", re.I)
    gnu_re = re.compile(r"GNU General Public License")
    bad_license: list[str] = []
    for tree in ("overlay", "patches", "scripts", "src", "bridge"):
        base = ROOT / tree
        if not base.exists():
            continue
        for path in base.rglob("*"):
            if not path.is_file() or path.suffix in (".woff2", ".png", ".pyc"):
                continue
            text = path.read_text(encoding="utf-8", errors="replace")
            if gpl_re.search(text):
                bad_license.append(str(path.relative_to(ROOT)))
            if gnu_re.search(text) and ALLOWED_GPL_SENTENCE not in text:
                bad_license.append(str(path.relative_to(ROOT)) + " (GPL text)")
    check(not bad_license, "no GPL SPDX identifier or non-allowlisted GPL text" + (f" {bad_license[:3]}" if bad_license else ""))

    # Overlay files need an SPDX header (MIT, or MPL-2.0 when listed in MPL_FILES).
    mpl_files = set()
    mpl_list = ROOT / "overlay" / "MPL_FILES"
    if mpl_list.exists():
        for line in mpl_list.read_text().splitlines():
            if line.strip() and not line.startswith("#"):
                mpl_files.add(line.split()[0])
    header_fail: list[str] = []
    for path in (ROOT / "overlay").rglob("*"):
        if not path.is_file() or path.name in ("REPLACED_FILES", "MPL_FILES"):
            continue
        rel = str(path.relative_to(ROOT / "overlay"))
        if path.suffix == ".woff2":
            continue
        if not spdx_ok(path):
            header_fail.append(rel)
    check(not header_fail, "overlay files carry SPDX headers" + (f" {header_fail[:3]}" if header_fail else ""))

    # distribution/flourish may only hold the XPI, manifest, -LICENSE and -SOURCE texts.
    dist_ok = True
    dist_dir = ROOT / "distribution" / "flourish"
    if dist_dir.exists():
        for p in dist_dir.iterdir():
            if not (p.suffix == ".xpi" or p.name.endswith(("-LICENSE.txt", "-SOURCE.txt")) or p.name == "ublock-origin.manifest.json"):
                dist_ok = False
    check(dist_ok, "distribution/flourish contents allowlist")

    # Base hash and collision checks for overlay targets.
    replaced: dict[str, str] = {}
    rf = ROOT / "overlay" / "REPLACED_FILES"
    if rf.exists():
        for line in rf.read_text().splitlines():
            if line.strip() and not line.startswith("#"):
                parts = line.split()
                if len(parts) >= 2:
                    replaced[parts[0]] = parts[1]
    check(True, "REPLACED_FILES parsed")

    if args.source:
        src = Path(args.source)
        missing = [str(p.relative_to(ROOT / "overlay")) for p in (ROOT / "overlay").rglob("*") if p.is_file() and p.name not in ("REPLACED_FILES", "MPL_FILES") and not (src / p.relative_to(ROOT / "overlay")).exists()]
        check(not missing, "overlay files present in patched source" + (f" {missing[:3]}" if missing else ""))
        for rel, _ in replaced.items():
            check((src / rel).exists(), f"replaced file present: {rel}")
        print("source mode: checks complete")
        return FAIL

    clean = Path(args.clean)
    if not (clean / "browser").exists():
        check(False, f"clean source export not available at {clean}")
        return FAIL
    tmp = Path(tempfile.mkdtemp(prefix="flourish-overlay-"))
    try:
        for name in series:
            patch = ROOT / "patches" / name
            for rel in patch_paths(patch):
                target = tmp / rel
                if not target.exists():
                    src_file = clean / rel
                    if src_file.exists():
                        target.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(src_file, target)
            r = subprocess.run(["git", "-C", str(tmp), "apply", "--check", str(patch)], capture_output=True, text=True)
            check(r.returncode == 0, f"patch applies cleanly: {name}" + ("" if r.returncode == 0 else f" ({r.stderr.strip()[:200]})"))
            if r.returncode == 0:
                subprocess.run(["git", "-C", str(tmp), "apply", str(patch)], check=True)
        # Collision/base-hash checks against the clean export.
        overlays = [p for p in (ROOT / "overlay").rglob("*") if p.is_file() and p.name not in ("REPLACED_FILES", "MPL_FILES")]
        collisions = []
        bad_hashes = []
        for p in overlays:
            rel = str(p.relative_to(ROOT / "overlay"))
            clean_file = clean / rel
            if clean_file.exists():
                if rel not in replaced:
                    collisions.append(rel)
                else:
                    actual = hashlib.sha256(clean_file.read_bytes()).hexdigest()
                    if actual != replaced[rel]:
                        bad_hashes.append(rel)
        check(not collisions, "no overlay/source collisions outside REPLACED_FILES" + (f" {collisions[:3]}" if collisions else ""))
        check(not bad_hashes, "REPLACED_FILES base hashes match" + (f" {bad_hashes[:3]}" if bad_hashes else ""))
        # Apply overlay into the temp patched tree.
        for p in overlays:
            rel = p.relative_to(ROOT / "overlay")
            dest = tmp / rel
            if dest.exists() and str(rel) not in replaced:
                check(False, f"overlay collision: {rel}")
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(p, dest)
        check(True, f"overlay applied to temp tree ({len(overlays)} files)")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print("overlay checks failed" if FAIL else "all overlay checks passed")
    return FAIL


if __name__ == "__main__":
    raise SystemExit(main())
