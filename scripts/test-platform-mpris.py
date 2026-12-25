#!/usr/bin/env python3
"""Live MPRIS media-key check (requires a D-Bus session bus).

Plays a generated local WAV from a real trusted click, verifies Firefox owns
its MPRIS2 service on the session bus, then sends PlayPause over D-Bus and
checks that playback pauses and resumes. Runs headless; skipped when D-Bus or
gdbus is unavailable.
"""

import argparse
import base64
import importlib.util
import io
import json
import math
import os
import platform
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def load_bridge_module():
    spec = importlib.util.spec_from_file_location("finnos_bridge_test", ROOT / "scripts" / "test-bridge.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def mpris_names() -> set[str]:
    out = subprocess.run(
        ["gdbus", "call", "--session", "--dest", "org.freedesktop.DBus",
         "--object-path", "/org/freedesktop/DBus", "--method", "org.freedesktop.DBus.ListNames"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    return {
        token.strip("',\"[]()")
        for token in out.replace(",", " ").split()
        if token.strip("',\"[]()").startswith("org.mpris.MediaPlayer2.firefox.instance_")
    }


def make_test_wav() -> str:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(22050)
        frames = b"".join(
            struct.pack("<h", int(6000 * math.sin(2 * math.pi * 440 * i / 22050)))
            for i in range(int(22050 * 4))
        )
        w.writeframes(frames)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--firefox", help="Path to Firefox binary")
    parser.add_argument("--profile-root", help="Directory for temporary profiles")
    args = parser.parse_args()

    if not os.environ.get("DBUS_SESSION_BUS_ADDRESS"):
        print("SKIP  no DBUS_SESSION_BUS_ADDRESS (requires a D-Bus session)")
        return 0
    if shutil.which("gdbus") is None:
        print("SKIP  gdbus not installed")
        return 0

    lock = json.loads((ROOT / "upstream" / "runtime.lock.json").read_text())
    arch = platform.machine()
    if arch == "arm64":
        arch = "aarch64"
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "firefox" / "firefox"
    if not ff.is_file():
        print(f"FAIL  firefox binary not found: {ff}", file=sys.stderr)
        return 1

    tb = load_bridge_module()
    tmp_ctx = tempfile.TemporaryDirectory(prefix="finnos-mpris-test-", dir=args.profile_root)
    base = Path(tmp_ctx.name)
    profile_dir = base / "profile"
    chrome_dir = profile_dir / "chrome"
    chrome_dir.mkdir(parents=True)
    home_dir = base / "home"
    home_dir.mkdir()

    shutil.copy2(ROOT / "bridge" / "user.js", profile_dir / "user.js")
    shutil.copy2(ROOT / "bridge" / "site-search.json", chrome_dir / "site-search.json")
    port = tb.free_port()
    with (profile_dir / "user.js").open("a") as f:
        f.write(f'\nuser_pref("marionette.port", {port});\n')
        f.write('user_pref("media.autoplay.default", 0);\n')

    rt_dir = ff.parent
    if os.access(rt_dir, os.W_OK):
        (rt_dir / "defaults" / "pref").mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "bridge" / "autoconfig.js", rt_dir / "defaults" / "pref" / "autoconfig.js")
        shutil.copy2(ROOT / "bridge" / "flourish.cfg", rt_dir / "flourish.cfg")

    wav = make_test_wav()
    html = (
        "data:text/html,<title>MprisTest</title>"
        "<button id='b' style='width:200px;height:80px'>Play</button>"
        f"<audio id='a' loop src='data:audio/wav;base64,{wav}'></audio>"
    )
    before = mpris_names()
    env = dict(os.environ)
    env["HOME"] = str(home_dir)
    env.setdefault("MOZ_ENABLE_WAYLAND", "1")
    env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"
    proc = subprocess.Popen(
        [str(ff), "--headless", "--no-remote", "--marionette", "--profile", str(profile_dir), "about:blank"],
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

    def playback_state():
        return client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": "const a=document.getElementById('a');"
                "return {paused:a.paused, ct:a.currentTime};",
                "args": [],
            },
        )["value"]

    new_names: set[str] = set()
    try:
        client = tb.MarionetteClient("127.0.0.1", port, timeout=25.0)
        client.cmd("WebDriver:NewSession", {"capabilities": {}})
        client.cmd("WebDriver:Navigate", {"url": html})
        time.sleep(0.5)
        info = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": "document.getElementById('b').addEventListener('click',()=>{"
                "try{navigator.mediaSession.metadata=new MediaMetadata({title:'Flourish MPRIS Test',artist:'FinnOS'});}"
                "catch(_){}document.getElementById('a').play();});"
                "const r=document.getElementById('b').getBoundingClientRect();"
                "return {x:r.left+r.width/2,y:r.top+r.height/2};",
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
        deadline = time.time() + 5.0
        while time.time() < deadline:
            new_names = mpris_names() - before
            if new_names:
                break
            time.sleep(0.2)
        state = playback_state()
        check("local test audio is playing after a real click", state["paused"] is False, repr(state))
        check("Firefox registers its MPRIS2 service on the session bus", bool(new_names), repr(new_names))
        if new_names:
            dest = sorted(new_names)[0]
            call = lambda method: subprocess.run(
                ["gdbus", "call", "--session", "--dest", dest,
                 "--object-path", "/org/mpris/MediaPlayer2",
                 "--method", f"org.mpris.MediaPlayer2.Player.{method}"],
                capture_output=True,
                text=True,
            )
            call("PlayPause")
            time.sleep(0.4)
            paused = playback_state()
            check("MPRIS PlayPause pauses playback", paused["paused"] is True, repr(paused))
            call("PlayPause")
            time.sleep(0.4)
            resumed = playback_state()
            check("second MPRIS PlayPause resumes playback", resumed["paused"] is False, repr(resumed))
    except Exception as exc:
        check("MPRIS browser interaction", False, str(exc))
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
        print(f"\n{len(failures)} MPRIS check(s) FAILED.", file=sys.stderr)
        return 1
    print(f"\nAll {passed} MPRIS checks PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
