#!/usr/bin/env python3
"""Live integration test for site-search-dumps keyword bookmarks.

Launches the pinned runtime with an isolated profile, waits for Layer B's
ensureSiteSearch() to register the primary keyword of every vendored site
definition, verifies the keyword bookmarks and the real URL-bar result row,
then restarts the same profile to prove the setup is idempotent.
"""

import argparse
import importlib.util
import json
import os
import platform
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_bridge_module():
    spec = importlib.util.spec_from_file_location("finnos_bridge_test", ROOT / "scripts" / "test-bridge.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--firefox", help="Path to Firefox binary")
    parser.add_argument("--profile-root", help="Directory for temporary profiles (e.g. /tmp)")
    args = parser.parse_args()

    if subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "sync-site-search.py"), "--check"],
        cwd=ROOT,
    ).returncode != 0:
        print("FAIL  vendored site-search data validation", file=sys.stderr)
        return 1

    lock = json.loads((ROOT / "upstream" / "runtime.lock.json").read_text())
    version = lock["upstream"]["version"]
    arch = platform.machine()
    if arch == "arm64":
        arch = "aarch64"
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "firefox" / "firefox"
    if not ff.is_file():
        print(f"FAIL  firefox binary not found: {ff}", file=sys.stderr)
        return 1

    sites = json.loads((ROOT / "bridge" / "site-search.json").read_text())["sites"]
    expected = {
        site["keywords"][0]: site["searchUrl"].replace("{searchTerms}", "%s")
        for site in sites
    }

    tb = load_bridge_module()

    tmp_ctx = tempfile.TemporaryDirectory(prefix="finnos-site-search-test-", dir=args.profile_root)
    base = Path(tmp_ctx.name)
    profile_dir = base / "profile"
    chrome_dir = profile_dir / "chrome"
    chrome_dir.mkdir(parents=True)
    home_dir = base / "home"
    home_dir.mkdir()

    shutil.copy2(ROOT / "bridge" / "user.js", profile_dir / "user.js")
    shutil.copy2(ROOT / "bridge" / "site-search.json", chrome_dir / "site-search.json")

    rt_dir = ff.parent
    (rt_dir / "defaults" / "pref").mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / "bridge" / "autoconfig.js", rt_dir / "defaults" / "pref" / "autoconfig.js")
    shutil.copy2(ROOT / "bridge" / "flourish.cfg", rt_dir / "flourish.cfg")

    def start(port: int):
        with (profile_dir / "user.js").open("a") as f:
            f.write(f'\nuser_pref("marionette.port", {port});\n')
        env = dict(os.environ)
        env["HOME"] = str(home_dir)
        env.setdefault("MOZ_ENABLE_WAYLAND", "1")
        env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"
        proc = subprocess.Popen(
            [str(ff), "--headless", "--no-remote", "--marionette", "--profile", str(profile_dir), "about:blank"],
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        client = tb.MarionetteClient("127.0.0.1", port, timeout=20.0)
        client.cmd("WebDriver:NewSession", {"capabilities": {}})
        client.cmd("Marionette:SetContext", {"value": "chrome"})
        return proc, client

    failures = []
    passed = 0

    def check(label: str, cond: bool, detail: str = ""):
        nonlocal passed
        if cond:
            passed += 1
            print(f"PASS  {label}" + (f" ({detail})" if detail else ""))
        else:
            print(f"FAIL  {label}" + (f" ({detail})" if detail else ""), file=sys.stderr)
            failures.append(label)

    def probe(client, expected_map: dict, check_urlbar: bool):
        script = r"""
        return (async () => {
          const expected = JSON.parse(arguments[0]);
          const deadline = Date.now() + 8000;
          let status = "none";
          while (Date.now() < deadline) {
            try { status = Services.prefs.getStringPref("finnos.siteSearch.status", "none"); } catch (_) {}
            if (status === "ready" || status === "error") break;
            await new Promise(r => setTimeout(r, 100));
          }
          const { PlacesUtils } = ChromeUtils.importESModule(
            "resource://gre/modules/PlacesUtils.sys.mjs"
          );
          const installed = Services.prefs.getIntPref("finnos.siteSearch.installed", -1);
          const folderGuid = Services.prefs.getStringPref("finnos.siteSearch.folderGuid", "");
          let folderCount = 0;
          const keywords = {};
          for (const kw of Object.keys(expected)) {
            const found = await PlacesUtils.keywords.fetch({ keyword: kw });
            keywords[kw] = found ? found.url : null;
          }
          if (folderGuid) {
            try {
              const found = await PlacesUtils.bookmarks.search({ query: "Search " });
              folderCount = (found || []).filter(
                b => b.url && b.parentGuid === folderGuid
              ).length;
            } catch (_) {}
          }
          let urlbarRow = "";
          let urlbarSelected = false;
          if (arguments[1] === "1") {
            try {
              gURLBar.focus();
              gURLBar.value = "yt cats";
              gURLBar.inputField.dispatchEvent(new Event("input", { bubbles: true }));
              await new Promise(r => setTimeout(r, 700));
              const view = gURLBar.view;
              if (view && view.panel) {
                const rows = Array.from(view.panel.querySelectorAll(".urlbarView-row"));
                if (rows.length) {
                  urlbarRow = rows[0].querySelector(".urlbarView-title")?.textContent || "";
                  urlbarSelected = rows[0].hasAttribute("selected");
                }
              }
            } catch (err) {
              urlbarRow = "ERROR: " + err;
            }
          }
          return { status, installed, folderGuid, folderCount, keywords, urlbarRow, urlbarSelected };
        })();
        """
        return client.cmd(
            "WebDriver:ExecuteScript",
            {"script": script, "args": [json.dumps(expected_map), "1" if check_urlbar else "0"]},
        )["value"]

    first = None
    second = None
    proc = client = None
    try:
        port = tb.free_port()
        proc, client = start(port)
        first = probe(client, expected, True)
        check("Layer B site search status ready", first["status"] == "ready", first["status"])
        check("site search installed 8 primary keywords", first["installed"] == len(expected), str(first["installed"]))
        check("Flourish Site Search folder contains one bookmark per site", first["folderCount"] == len(expected), str(first["folderCount"]))
        bad = {k: v for k, v in first["keywords"].items() if v != expected.get(k)}
        check("all site keywords resolve to their search URLs", not bad, repr(bad))
        check(
            "URL bar shows the keyword search result for 'yt cats'",
            "youtube.com: cats" in first["urlbarRow"] and first["urlbarSelected"],
            repr(first["urlbarRow"]),
        )
        client.close()
        client = None
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)
        proc = None

        # Second run on the same profile must be a no-op.
        time.sleep(0.4)
        proc, client = start(tb.free_port())
        second = probe(client, expected, False)
        check("second startup keeps status ready", second["status"] == "ready", second["status"])
        check("second startup adds no duplicate keywords", second["installed"] == 0, str(second["installed"]))
        check("second startup still has one bookmark per site", second["folderCount"] == len(expected), str(second["folderCount"]))
    finally:
        if client is not None:
            client.close()
        if proc is not None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
        tmp_ctx.cleanup()

    if failures:
        print(f"\n{len(failures)} site-search check(s) FAILED.", file=sys.stderr)
        return 1
    print(f"\nAll {passed} site-search checks PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
