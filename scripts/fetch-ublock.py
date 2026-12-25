#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Fetch the signed uBlock Origin XPI from addons.mozilla.org and write its manifest."""
from __future__ import annotations
import hashlib, json, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "distribution" / "flourish"
API = "https://addons.mozilla.org/api/v5/addons/addon/ublock-origin/"
EXPECTED_ID = "uBlock0@raymondhill.net"

def main() -> int:
    req = urllib.request.Request(API, headers={"User-Agent": "Flourish/2.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        detail = json.load(r)
    if detail.get("guid") != EXPECTED_ID:
        print(f"error: unexpected add-on guid {detail.get('guid')}", file=sys.stderr)
        return 1
    if detail.get("slug") != "ublock-origin":
        print(f"error: unexpected slug {detail.get('slug')}", file=sys.stderr)
        return 1
    version = detail.get("current_version", {}).get("version")
    file_info = detail.get("current_version", {}).get("file", {})
    url = file_info.get("url")
    if not version or not url or not str(url).startswith("https://addons.mozilla.org/"):
        print("error: current version/file missing", file=sys.stderr)
        return 1
    OUT.mkdir(parents=True, exist_ok=True)
    xpi = OUT / f"ublock-origin-{version}.xpi"
    req = urllib.request.Request(url, headers={"User-Agent": "Flourish/2.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        data = r.read()
    xpi.write_bytes(data)
    manifest = {
        "id": EXPECTED_ID,
        "name": "uBlock Origin",
        "version": version,
        "license": "GPL-3.0-only",
        "file": xpi.name,
        "size": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "url": url,
    }
    (OUT / "ublock-origin.manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    (OUT / "uBlock-Origin-LICENSE.txt").write_text(
        "uBlock Origin is licensed under GPL-3.0-only.\n"
        "Source: https://github.com/gorhill/uBlock\n"
        "This is an unmodified signed build from addons.mozilla.org.\n"
    )
    (OUT / "uBlock-Origin-SOURCE.txt").write_text(
        f"Source: https://github.com/gorhill/uBlock\nVersion: {version}\nFile: {url}\n"
    )
    print(f"wrote {xpi} ({len(data)} bytes) sha256={manifest['sha256']}")
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
