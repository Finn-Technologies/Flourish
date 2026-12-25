#!/usr/bin/env python3
"""Regenerate or validate bridge/site-search.json from vendored site-search-dumps data."""

import argparse
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = ROOT / "vendor" / "site-search-dumps"
GENERATOR = UPSTREAM / "scripts" / "sites.py"
OUTPUT = ROOT / "bridge" / "site-search.json"


def run(args: list[str]) -> int:
    return subprocess.run([sys.executable, str(GENERATOR), *args], cwd=UPSTREAM).returncode


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="validate data and compare generated JSON")
    mode.add_argument("--write", action="store_true", help="write bridge/site-search.json")
    args = parser.parse_args()

    if run(["check"]) != 0:
        print("site-search-dumps validation failed", file=sys.stderr)
        return 1

    if args.write:
        OUTPUT.parent.mkdir(parents=True, exist_ok=True)
        return run(["build", "--output", str(OUTPUT)])

    with tempfile.TemporaryDirectory(prefix="flourish-site-search-") as td:
        tmp = Path(td) / "site-search.json"
        if run(["build", "--output", str(tmp)]) != 0:
            return 1
        expected = tmp.read_bytes()
    if not OUTPUT.is_file():
        print(f"missing {OUTPUT.relative_to(ROOT)}; run scripts/sync-site-search.py --write", file=sys.stderr)
        return 1
    if OUTPUT.read_bytes() != expected:
        print(
            f"{OUTPUT.relative_to(ROOT)} is stale; run scripts/sync-site-search.py --write",
            file=sys.stderr,
        )
        return 1
    print(f"site-search data OK ({OUTPUT.relative_to(ROOT)})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
