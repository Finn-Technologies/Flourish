#!/usr/bin/env python3
"""Real WebExtension -> Native Messaging end-to-end check (MIT).

Installs a temporary extension with id finnos-integration@finn-os.org into an
isolated profile, lets its extension page open a native port to
org.finnos.flourish, and verifies ping / get_layout / get_pins / set_layout
round trips through the real browser.runtime.connectNative API.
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
    ap = argparse.ArgumentParser()
    ap.add_argument("--firefox")
    ap.add_argument("--launcher")
    ap.add_argument("--profile-root")
    args = ap.parse_args()

    arch = platform.machine()
    if arch == "arm64":
        arch = "aarch64"
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "firefox" / "firefox"
    launcher = Path(args.launcher) if args.launcher else ROOT / "target" / "release" / "flourish-launcher"
    if not ff.is_file() or not launcher.is_file():
        print(f"FAIL  missing runtime/launcher: {ff} / {launcher}", file=sys.stderr)
        return 1

    failures = []
    passed = 0

    def check(label, cond, detail=""):
        nonlocal passed
        if cond:
            passed += 1
            print(f"PASS  {label}" + (f" ({detail})" if detail else ""))
        else:
            print(f"FAIL  {label}" + (f" ({detail})" if detail else ""), file=sys.stderr)
            failures.append(label)

    with tempfile.TemporaryDirectory(prefix="flourish-native-ext-", dir=args.profile_root) as td:
        td = Path(td)
        home = td / "home"
        home.mkdir()
        profile = td / "profile"
        chrome = profile / "chrome"
        chrome.mkdir(parents=True)
        shutil.copy2(ROOT / "bridge" / "user.js", profile / "user.js")
        port = tb.free_port()
        with (profile / "user.js").open("a") as f:
            f.write(f'\nuser_pref("marionette.port", {port});\n')
            f.write('user_pref("xpinstall.signatures.required", false);\n')
            f.write('user_pref("browser.shell.checkDefaultBrowser", false);\n')

        nm_dir = home / ".mozilla" / "native-messaging-hosts"
        nm_dir.mkdir(parents=True)
        (nm_dir / "org.finnos.flourish.json").write_text(json.dumps({
            "name": "org.finnos.flourish",
            "description": "FinnOS Browser (Flourish) Native Messaging Host",
            "path": str(launcher),
            "type": "stdio",
            "allowed_extensions": ["finnos-integration@finn-os.org"],
        }))

        ext = td / "ext"
        ext.mkdir()
        (ext / "manifest.json").write_text(json.dumps({
            "manifest_version": 2,
            "name": "Flourish Native Test",
            "version": "1.0",
            "browser_specific_settings": {"gecko": {"id": "finnos-integration@finn-os.org"}},
            "permissions": ["nativeMessaging"],
            "background": {"scripts": ["background.js"]},
        }))
        (ext / "background.js").write_text("")
        (ext / "page.html").write_text(
            '<!doctype html><meta charset="utf-8"><title>Native test</title>'
            '<body><pre id="out">waiting</pre><script src="test.js"></script></body>'
        )
        (ext / "test.js").write_text(r"""
const steps = [
  { type: "ping" },
  { type: "get_layout" },
  { type: "get_pins" },
  { type: "set_layout", layout: "sidebar" },
  { type: "get_layout" },
];
const results = [];
let i = 0;
const port = browser.runtime.connectNative("org.finnos.flourish");
port.onMessage.addListener((msg) => {
  results.push(msg);
  document.body.dataset.results = JSON.stringify(results);
  i += 1;
  next();
});
port.onDisconnect.addListener(() => {
  document.body.dataset.disconnected = browser.runtime.lastError
    ? browser.runtime.lastError.message
    : "closed";
});
function next() {
  if (i >= steps.length) {
    document.body.dataset.done = "1";
    return;
  }
  port.postMessage(steps[i]);
}
next();
""")
        import zipfile
        xpi = td / "ext.xpi"
        with zipfile.ZipFile(xpi, "w") as zf:
            for f in ext.iterdir():
                zf.write(f, f.name)

        env = dict(os.environ)
        env["HOME"] = str(home)
        env["XDG_CONFIG_HOME"] = str(td / "config")
        env["XDG_CACHE_HOME"] = str(td / "cache")
        env["XDG_DATA_HOME"] = str(td / "data")
        env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"
        env["MOZ_HEADLESS"] = "1"

        proc = subprocess.Popen(
            [str(ff), "--headless", "--no-remote", "--marionette", "--profile", str(profile), "about:blank"],
            env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        client = None
        try:
            client = tb.MarionetteClient("127.0.0.1", port, timeout=25.0)
            client.cmd("WebDriver:NewSession", {"capabilities": {}})
            client.cmd("Marionette:SetContext", {"value": "chrome"})
            installed = client.cmd("WebDriver:ExecuteScript", {
                "script": r"""
                    return (async () => {
                        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
                        const { FileUtils } = ChromeUtils.importESModule("resource://gre/modules/FileUtils.sys.mjs");
                        const addon = await AddonManager.installTemporaryAddon(new FileUtils.File(arguments[0]));
                        const pol = WebExtensionPolicy.getByID("finnos-integration@finn-os.org");
                        let pageUrl = "";
                        try { pageUrl = pol?.getURL("page.html") || ""; } catch (_) {}
                        return { id: addon?.id || "", policy: !!pol, uuid: pol?.extension?.uuid || "", pageUrl };
                    })();
                """,
                "args": [str(xpi)],
            })["value"]
            check("Temporary WebExtension installed", installed["id"] == "finnos-integration@finn-os.org" and installed["policy"], repr(installed))

            page_url = installed.get("pageUrl") or ""
            check("Temporary WebExtension resolves an extension page", page_url.startswith("moz-extension://"), page_url)
            client.cmd("Marionette:SetContext", {"value": "content"})
            client.cmd("WebDriver:Navigate", {"url": page_url})
            deadline = time.time() + 12
            state = None
            while time.time() < deadline:
                state = client.cmd("WebDriver:ExecuteScript", {
                    "script": r"""
                        return {
                          href: location.href,
                          done: document.body?.dataset.done || "",
                          results: document.body?.dataset.results || "",
                          disconnected: document.body?.dataset.disconnected || "",
                        };
                    """,
                    "args": [],
                })["value"]
                if state.get("done") or state.get("disconnected"):
                    break
                time.sleep(0.25)
            check("Extension page opened the native port", bool(state), repr(state))
            results = json.loads(state["results"]) if state["results"] else []
            check("Real connectNative ping round trip", len(results) >= 1 and results[0].get("ok") is True and results[0].get("app") == "flourish", repr(results[:1]))
            check("Real connectNative get_layout works", len(results) >= 2 and results[1].get("ok") is True and results[1].get("layout") in ("classic", "sidebar"), repr(results[1:2]))
            check("Real connectNative get_pins returns a list", len(results) >= 3 and results[2].get("ok") is True and isinstance(results[2].get("pins"), list), repr(results[2:3]))
            check("Real connectNative set_layout writes persisted layout", len(results) >= 4 and results[3].get("ok") is True and results[3].get("layout") == "sidebar", repr(results[3:4]))
            check("Real connectNative get_layout reflects update", len(results) >= 5 and results[4].get("layout") == "sidebar", repr(results[4:5]))
            layout_file = home / ".config" / "finn" / "flourish-layout"
            check("Native host persisted layout file under HOME", layout_file.is_file() and layout_file.read_text().strip() == "sidebar", str(layout_file))
        except Exception as exc:
            print(f"FAIL  native-host test exception: {exc}", file=sys.stderr)
            failures.append("native-host-exception")
        finally:
            if client is not None:
                client.close()
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait(timeout=5)

    if failures:
        print(f"\nFAILED native-host checks: {', '.join(failures)}", file=sys.stderr)
        return 1
    print(f"\nAll {passed} real WebExtension native messaging checks PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
