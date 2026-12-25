#!/usr/bin/env python3
"""Live XDG Desktop Portal file-picker check (requires a desktop session).

Launches Flourish with the XDG portal prefs enabled, triggers a real trusted
click on an <input type=file> element and watches the session bus for the
portal FileChooser.OpenFile request. Verifies the browser asks the portal
instead of opening a GTK dialog itself. Skipped when no display or session bus
is available.
"""

import argparse
import importlib.util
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

    if not os.environ.get("DBUS_SESSION_BUS_ADDRESS"):
        print("SKIP  no DBUS_SESSION_BUS_ADDRESS (requires a live desktop session)")
        return 0
    if not (os.environ.get("WAYLAND_DISPLAY") or os.environ.get("DISPLAY")):
        print("SKIP  no Wayland/X11 display available")
        return 0
    if shutil.which("dbus-monitor") is None:
        print("SKIP  dbus-monitor not installed")
        return 0

    lock = __import__("json").loads((ROOT / "upstream" / "runtime.lock.json").read_text())
    version = lock["upstream"]["version"]
    arch = platform.machine()
    if arch == "arm64":
        arch = "aarch64"
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "firefox" / "firefox"
    if not ff.is_file():
        print(f"FAIL  firefox binary not found: {ff}", file=sys.stderr)
        return 1

    tb = load_bridge_module()
    tmp_ctx = tempfile.TemporaryDirectory(prefix="finnos-portal-test-", dir=args.profile_root)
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

    monitor = subprocess.Popen(
        ["dbus-monitor", "--session", "interface='org.freedesktop.portal.FileChooser'"],
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    time.sleep(0.6)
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

    dbus_out = ""
    try:
        client = tb.MarionetteClient("127.0.0.1", port, timeout=25.0)
        client.cmd("WebDriver:NewSession", {"capabilities": {}})
        client.cmd(
            "WebDriver:Navigate",
            {
                "url": "data:text/html,<title>PortalTest</title>"
                "<input id='f' type='file'><p>flourish portal check</p>"
            },
        )
        time.sleep(0.7)
        info = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": "const r=document.getElementById('f').getBoundingClientRect();"
                "return {x: r.left + r.width/2, y: r.top + r.height/2};",
                "args": [],
            },
        )["value"]
        client.cmd(
            "WebDriver:PerformActions",
            {
                "actions": [
                    {
                        "type": "pointer",
                        "id": "mouse",
                        "parameters": {"pointerType": "mouse"},
                        "actions": [
                            {"type": "pointerMove", "x": int(info["x"]), "y": int(info["y"])},
                            {"type": "pointerDown", "button": 0},
                            {"type": "pointerUp", "button": 0},
                        ],
                    }
                ]
            },
        )
        time.sleep(3.0)
    except Exception as exc:
        check("portal test browser interaction", False, str(exc))
    finally:
        if client is not None:
            client.close()
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)
        time.sleep(0.5)
        monitor.terminate()
        try:
            dbus_out, _ = monitor.communicate(timeout=3)
        except subprocess.TimeoutExpired:
            monitor.kill()
        tmp_ctx.cleanup()

    check(
        "Firefox sends org.freedesktop.portal.FileChooser.OpenFile over D-Bus",
        "member=OpenFile" in dbus_out,
        "method call captured" if "member=OpenFile" in dbus_out else "no portal call",
    )
    check(
        "portal request carries the Flourish window title",
        "Flourish Browser" in dbus_out,
        next((line.strip() for line in dbus_out.splitlines() if "File Upload" in line), ""),
    )

    if failures:
        print(f"\n{len(failures)} portal check(s) FAILED.", file=sys.stderr)
        return 1
    print(f"\nAll {passed} portal checks PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
