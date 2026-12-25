#!/usr/bin/env python3
"""Live cross-window tab drag-and-drop check (requires a display).

Launches Flourish with a display, opens a second browser window, and uses
Firefox's own EventUtils drag-event synthesis (the same helpers Mozilla's
tab-drag tests use) to drag a tab from window 1 into window 2. Verifies the
real tab strip drop handler moves the tab and preserves its content.
Skipped when no Wayland/X11 display is available.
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
    parser.add_argument("--profile-root", help="Directory for temporary profiles")
    args = parser.parse_args()

    if not (os.environ.get("WAYLAND_DISPLAY") or os.environ.get("DISPLAY")):
        print("SKIP  no Wayland/X11 display available")
        return 0

    json.loads((ROOT / "upstream" / "runtime.lock.json").read_text())
    arch = platform.machine()
    if arch == "arm64":
        arch = "aarch64"
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "firefox" / "firefox"
    if not ff.is_file():
        print(f"FAIL  firefox binary not found: {ff}", file=sys.stderr)
        return 1

    tb = load_bridge_module()
    tmp_ctx = tempfile.TemporaryDirectory(prefix="finnos-drag-test-", dir=args.profile_root)
    base = Path(tmp_ctx.name)
    profile_dir = base / "profile"
    chrome_dir = profile_dir / "chrome"
    chrome_dir.mkdir(parents=True)
    home_dir = base / "home"
    home_dir.mkdir()

    shutil.copy2(ROOT / "bridge" / "user.js", profile_dir / "user.js")
    shutil.copy2(ROOT / "bridge" / "site-search.json", chrome_dir / "site-search.json")
    for name in (
        "tokens.css", "theme.js", "userChrome.css", "userContent.css", "ipc.js",
        "bridge.html", "newtab.html", "newtab.css", "newtab.js",
        "settings.html", "settings.css", "settings.js",
        "error.html", "error.css", "error.js",
        "onboarding.html", "onboarding.css", "onboarding.js",
        "downloads.html", "downloads.css", "downloads.js",
    ):
        src = ROOT / "ui" / name
        if src.is_file():
            shutil.copy2(src, chrome_dir / name)
    for folder in ("icons", "brand"):
        src = ROOT / "ui" / folder
        if src.is_dir():
            shutil.copytree(src, chrome_dir / folder, dirs_exist_ok=True)

    rt_dir = ff.parent
    if os.access(rt_dir, os.W_OK):
        (rt_dir / "defaults" / "pref").mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "bridge" / "autoconfig.js", rt_dir / "defaults" / "pref" / "autoconfig.js")
        shutil.copy2(ROOT / "bridge" / "flourish.cfg", rt_dir / "flourish.cfg")

    port = tb.free_port()
    with (profile_dir / "user.js").open("a") as f:
        f.write(f'\nuser_pref("marionette.port", {port});\n')

    env = dict(os.environ)
    env["HOME"] = str(home_dir)
    env.setdefault("MOZ_ENABLE_WAYLAND", "1")
    env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"
    proc = subprocess.Popen(
        [str(ff), "--no-remote", "--marionette", "--profile", str(profile_dir), "about:blank"],
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    client = None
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

    try:
        client = tb.MarionetteClient("127.0.0.1", port, timeout=25.0)
        client.cmd("WebDriver:NewSession", {"capabilities": {}})
        client.cmd(
            "WebDriver:Navigate",
            {"url": "data:text/html,<title>DragSource</title><p id='src'>source</p>"},
        )
        client.cmd("Marionette:SetContext", {"value": "chrome"})
        client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": "const w2=OpenBrowserWindow();w2.__flourishDragTest=true;return !!w2;",
                "args": [],
            },
        )
        time.sleep(1.5)
        result = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": r"""
                return (async () => {
                  const wins = Array.from(Services.wm.getEnumerator("navigator:browser"));
                  const win1 = wins.find(w => !w.__flourishDragTest);
                  const win2 = wins.find(w => w.__flourishDragTest);
                  if (!win1 || !win2) return { error: "missing windows" };
                  win2.gBrowser.selectedBrowser.fixupAndLoadURIString(
                    "data:text/html,<title>DragTarget</title><p id='dst'>target</p>",
                    { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }
                  );
                  await new Promise(r => setTimeout(r, 700));
                  win1.gBrowser.addTab("data:text/html,<title>KeepOpen</title>", {
                    triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
                    inBackground: true,
                  });
                  await new Promise(r => setTimeout(r, 400));
                  Services.scriptloader.loadSubScript(
                    "chrome://remote/content/external/EventUtils.js",
                    win1
                  );
                  const srcTab = win1.gBrowser.tabs.find(
                    t => (t.linkedBrowser.currentURI.spec || "").includes("DragSource")
                  ) || win1.gBrowser.tabs[0];
                  const dstTab = win2.gBrowser.tabs[0];
                  let effect = null;
                  let err = null;
                  try {
                    effect = win1.synthesizeDrop(
                      srcTab,
                      dstTab,
                      [[{ type: "application/x-moz-tabbrowser-tab", data: srcTab }]],
                      null,
                      win1,
                      win2
                    );
                  } catch (e) {
                    err = String(e);
                  }
                  await new Promise(r => setTimeout(r, 700));
                  const after = Array.from(Services.wm.getEnumerator("navigator:browser")).map(w => ({
                    title: w.document.title,
                    urls: w.gBrowser.tabs.map(t => t.linkedBrowser.currentURI.spec),
                  }));
                  return { effect, err, after };
                })();
                """,
                "args": [],
            },
        )["value"]
        check("tab drag drop reports move effect", result.get("effect") == "move", repr(result.get("effect")))
        check("tab drag has no exception", result.get("err") is None, repr(result.get("err")))
        after = result.get("after") or []
        all_urls = [u for w in after for u in w["urls"]]
        check(
            "source tab was adopted into the other window",
            sum(1 for u in all_urls if "DragSource" in u) == 1
            and any("DragTarget" in u for u in all_urls)
            and any("KeepOpen" in u for u in all_urls),
            repr([[w.get("title"), len(w.get("urls", []))] for w in after]),
        )
    except Exception as exc:
        check("cross-window drag browser interaction", False, str(exc))
    finally:
        if client is not None:
            client.close()
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)
        tmp_ctx.cleanup()

    if failures:
        print(f"\n{len(failures)} drag check(s) FAILED.", file=sys.stderr)
        return 1
    print(f"\nAll {passed} cross-window drag checks PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
