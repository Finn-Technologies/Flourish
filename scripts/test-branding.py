#!/usr/bin/env python3
"""Live check for the Flourish branding patch (patches/0002-flourish-branding.patch).

Runs the patched runtime headless and verifies the actual user-visible branding:
  1. Browser window title uses "Flourish Browser" (brand.ftl).
  2. resource://flourish-brand/ illustrations resolve in the packaged runtime.
  3. about:preferences (opened raw, bypassing the Flourish Settings bridge)
     starts on paneHome instead of the Mozilla Account paneSync page.
  4. moz-page-nav's Shadow-DOM logo renders the Flourish mark SVG.
  5. about:neterror's <net-error-card> uses the Flourish offline illustration
     and the browser window title still shows "Flourish Browser".

Zero external Python dependencies. Reuses the Marionette client from
scripts/test-bridge.py.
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
_spec = importlib.util.spec_from_file_location("finnos_test_bridge", ROOT / "scripts" / "test-bridge.py")
tb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(tb)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--firefox", help="Path to Firefox binary")
    parser.add_argument("--launcher", help="Path to flourish-launcher binary")
    parser.add_argument("--profile-root", help="Directory for temporary profile copies")
    args = parser.parse_args()

    arch = platform.machine()
    if arch == "arm64":
        arch = "aarch64"
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "firefox" / "firefox"
    launcher = Path(args.launcher) if args.launcher else ROOT / "target" / "release" / "flourish-launcher"
    for label, path in (("firefox", ff), ("flourish-launcher", launcher)):
        if not path.is_file():
            print(f"FAIL  {label} binary not found: {path}", file=sys.stderr)
            return 1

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

    rt_dir = ff.parent
    if os.access(rt_dir, os.W_OK):
        (rt_dir / "defaults" / "pref").mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "bridge" / "autoconfig.js", rt_dir / "defaults" / "pref" / "autoconfig.js")
        shutil.copy2(ROOT / "bridge" / "flourish.cfg", rt_dir / "flourish.cfg")
        (rt_dir / "distribution").mkdir(exist_ok=True)
        shutil.copy2(ROOT / "bridge" / "policies.json", rt_dir / "distribution" / "policies.json")

    tmp_ctx = tempfile.TemporaryDirectory(prefix="finnos-branding-test-", dir=args.profile_root)
    tmp = Path(tmp_ctx.name)
    home = tmp / "home"
    home.mkdir()
    profile = tmp / "profile"
    env = dict(os.environ)
    env["HOME"] = str(home)
    env.setdefault("MOZ_ENABLE_WAYLAND", "1")
    env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"

    synced = subprocess.run(
        [str(launcher), "--sync-profile", "--profile", str(profile)],
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )
    if synced.returncode != 0:
        print(f"FAIL  launcher --sync-profile: {synced.stderr.strip()}", file=sys.stderr)
        tmp_ctx.cleanup()
        return 1

    port = tb.free_port()
    with (profile / "user.js").open("a") as f:
        f.write(f'\nuser_pref("marionette.port", {port});\n')
    log = (tmp / "firefox.log").open("wb")
    proc = subprocess.Popen(
        [str(ff), "--headless", "--no-remote", "--marionette", "--profile", str(profile), "about:blank"],
        env=env,
        stdout=log,
        stderr=subprocess.STDOUT,
    )
    client = None
    try:
        client = tb.MarionetteClient("127.0.0.1", port, timeout=25.0)
        client.cmd("WebDriver:NewSession", {"capabilities": {}})
        client.cmd("Marionette:SetContext", {"value": "chrome"})
        time.sleep(1.5)

        brand = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": r"""
                    return {
                      title: document.title,
                      appName: Services.appinfo.name,
                      version: Services.appinfo.version,
                      titleHasFlourish: document.title.includes("Flourish Browser"),
                    };
                """,
                "args": [],
            },
        )["value"]
        check(
            "Browser window title uses the Flourish brand name",
            brand["titleHasFlourish"] and brand["version"] == "162.0.2",
            repr(brand),
        )

        resources = client.cmd(
            "WebDriver:ExecuteAsyncScript",
            {
                "script": r"""
                    const cb = arguments[arguments.length - 1];
                    (async () => {
                      const out = {};
                      const { NetUtil } = ChromeUtils.importESModule("resource://gre/modules/NetUtil.sys.mjs");
                      const fetchLen = (uri) => new Promise((resolve) => {
                        try {
                          NetUtil.asyncFetch({ uri, loadUsingSystemPrincipal: true }, (stream, status) => {
                            let len = 0;
                            try { len = stream.available(); } catch (_) {}
                            resolve({ status, len });
                          });
                        } catch (e) { resolve({ status: -1, len: 0, err: String(e) }); }
                      });
                      out.mark = await fetchLen("resource://flourish-brand/flourish-mark.svg");
                      out.offline = await fetchLen("resource://flourish-brand/error-offline.svg");
                      out.security = await fetchLen("resource://flourish-brand/error-security.svg");
                      cb(out);
                    })();
                """,
                "args": [],
            },
        )["value"]
        check(
            "resource://flourish-brand illustrations are packaged and readable",
            all(resources[k]["status"] == 0 and resources[k]["len"] > 100 for k in ("mark", "offline", "security")),
            repr(resources),
        )

        # Open about:preferences raw so the bridge does not redirect to Flourish Settings.
        client.cmd("WebDriver:ExecuteScript", {"script": "window.openPreferences(undefined, {__flourishRaw: true}); return true;", "args": []})
        prefs = {}
        deadline = time.time() + 12.0
        while time.time() < deadline:
            try:
                client.cmd("Marionette:SetContext", {"value": "content"})
                prefs = client.cmd(
                    "WebDriver:ExecuteScript",
                    {
                        "script": r"""
                            const cats = document.getElementById("categories");
                            const nav = document.querySelector("moz-page-nav");
                            const logo = nav && nav.shadowRoot ? nav.shadowRoot.querySelector(".logo") : null;
                            return {
                              href: location.href,
                              currentView: cats ? cats.currentView || "" : "",
                              logoBg: logo ? getComputedStyle(logo).backgroundImage : "",
                              navPresent: !!nav,
                              ready: document.readyState,
                            };
                        """,
                        "args": [],
                    },
                )["value"] or {}
            except RuntimeError:
                prefs = {}
            if prefs.get("currentView"):
                break
            time.sleep(0.3)

        check(
            "about:preferences defaults to paneHome instead of Mozilla Account paneSync",
            prefs.get("href") == "about:preferences" and prefs.get("currentView") == "paneHome",
            repr({k: prefs.get(k) for k in ("href", "currentView")}),
        )
        check(
            "Settings moz-page-nav Shadow-DOM logo uses the Flourish mark SVG",
            "flourish-brand/flourish-mark.svg" in (prefs.get("logoBg") or ""),
            repr(prefs.get("logoBg")),
        )

        client.cmd("Marionette:SetContext", {"value": "chrome"})
        time.sleep(0.3)
        prefs_title = client.cmd("WebDriver:ExecuteScript", {"script": "return document.title;", "args": []})["value"]
        check(
            "about:preferences window title carries the Flourish brand name",
            "Flourish Browser" in (prefs_title or ""),
            repr(prefs_title),
        )

        # Trigger a real connection-failure error page in the content tab.
        client.cmd("Marionette:SetContext", {"value": "content"})
        try:
            client.cmd("WebDriver:Navigate", {"url": "http://127.0.0.1:59999/"})
        except RuntimeError:
            pass
        neterror = {}
        deadline = time.time() + 10.0
        while time.time() < deadline:
            try:
                neterror = client.cmd(
                    "WebDriver:ExecuteScript",
                    {
                        "script": r"""
                            const cards = document.querySelectorAll("net-error-card");
                            const card = cards[0] || null;
                            const img = card && card.shadowRoot ? card.shadowRoot.querySelector("img, image") : null;
                            return {
                              url: location.href,
                              cards: cards.length,
                              imgSrc: img ? (img.getAttribute("src") || img.getAttribute("href") || "") : "",
                            };
                        """,
                        "args": [],
                    },
                )["value"] or {}
            except RuntimeError:
                neterror = {}
            if neterror.get("cards"):
                break
            time.sleep(0.3)

        check(
            "about:neterror <net-error-card> uses the Flourish offline illustration",
            neterror.get("cards", 0) >= 1 and neterror.get("imgSrc") == "resource://flourish-brand/error-offline.svg",
            repr(neterror),
        )

        client.cmd("Marionette:SetContext", {"value": "chrome"})
        time.sleep(0.5)
        error_title = client.cmd("WebDriver:ExecuteScript", {"script": "return document.title;", "args": []})["value"] or ""
        check(
            "Error page window title carries the Flourish brand name without Firefox/Nightly",
            "Flourish Browser" in error_title and "Firefox" not in error_title and "Nightly" not in error_title,
            repr(error_title),
        )
    finally:
        if client is not None:
            try:
                client.close()
            except Exception:
                pass
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)
        try:
            log.close()
        except Exception:
            pass
        tmp_ctx.cleanup()

    if failures:
        print(f"\nFAILED checks: {', '.join(failures)}", file=sys.stderr)
        return 1
    print(f"\nAll {passed} branding checks PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
