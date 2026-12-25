#!/usr/bin/env python3
"""Capture full browser-chrome + content screenshots via Marionette (MIT).

Runs Firefox headless at a fixed viewport with the current Flourish bridge
(bridge/user.js + ui/*.css) and captures real chrome screenshots including
tabs, omnibox, sidebar, framing, and live websites.

Usage:
    python3 scripts/capture-ui.py --out-dir /tmp/shots --layout classic
    python3 scripts/capture-ui.py --out-dir /tmp/shots --layout sidebar --dark
"""

import argparse
import base64
import json
import os
import shutil
import socket
import subprocess
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

DEFAULT_SITES = [
    ("01_ardia", "https://ardia.dev/"),
    ("02_zen", "https://zen-browser.app/"),
    ("03_github", "https://github.com/"),
    ("04_wikipedia", "https://www.wikipedia.org/"),
    ("05_hn", "https://news.ycombinator.com/"),
]


class MarionetteClient:
    def __init__(self, port: int, timeout: float = 30.0):
        self.sock = self._connect(port, timeout)
        self.sock.settimeout(timeout)
        self.msg_id = 0
        self.hello = self._recv()

    def _connect(self, port: int, timeout: float) -> socket.socket:
        deadline = time.time() + timeout
        last_err = None
        while time.time() < deadline:
            try:
                return socket.create_connection(("127.0.0.1", port), timeout=2.0)
            except OSError as exc:
                last_err = exc
                time.sleep(0.2)
        raise RuntimeError(f"Could not connect to Marionette on port {port}: {last_err}")

    def _recv(self):
        buf = b""
        while b":" not in buf:
            chunk = self.sock.recv(1)
            if not chunk:
                raise RuntimeError("Marionette closed connection")
            buf += chunk
        length_s, rest = buf.split(b":", 1)
        length = int(length_s)
        while len(rest) < length:
            chunk = self.sock.recv(min(65536, length - len(rest)))
            if not chunk:
                raise RuntimeError("Marionette truncated response")
            rest += chunk
        return json.loads(rest.decode("utf-8"))

    def call(self, method: str, params: dict | None = None):
        self.msg_id += 1
        payload = json.dumps([0, self.msg_id, method, params or {}]).encode("utf-8")
        self.sock.sendall(f"{len(payload)}:".encode("ascii") + payload)
        resp = self._recv()
        if resp[2] is not None:
            raise RuntimeError(f"Marionette {method} failed: {resp[2]}")
        return resp[3]

    def close(self):
        try:
            self.call("WebDriver:DeleteSession")
        except Exception:
            pass
        try:
            self.sock.close()
        except Exception:
            pass


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", type=Path, required=True)
    ap.add_argument("--layout", choices=("classic", "sidebar"), default="classic")
    ap.add_argument("--sidebar-expanded", action="store_true")
    ap.add_argument("--pin-count", type=int, default=0)
    ap.add_argument("--dark", action="store_true")
    ap.add_argument("--width", type=int, default=1280)
    ap.add_argument("--height", type=int, default=800)
    ap.add_argument("--wait-ms", type=int, default=2200)
    ap.add_argument("--include-newtab", action="store_true")
    ap.add_argument("--reduced-motion", action="store_true")
    ap.add_argument("--open-menu", action="store_true")
    ap.add_argument("--focus-urlbar", action="store_true")
    ap.add_argument("--extra-label", default="")
    ap.add_argument("--single", action="append", help="name=url override")
    args = ap.parse_args()

    sites = list(DEFAULT_SITES)
    if args.single:
        sites = []
        for item in args.single:
            name, url = item.split("=", 1)
            sites.append((name, url))

    ff = ROOT / ".runtime" / "x86_64" / "firefox" / "firefox"
    if not ff.is_file():
        raise SystemExit(f"Firefox runtime not found: {ff}")

    args.out_dir.mkdir(parents=True, exist_ok=True)
    port = free_port()

    with tempfile.TemporaryDirectory(prefix="flourish-shot-") as td:
        profile = Path(td) / "profile"
        chrome = profile / "chrome"
        chrome.mkdir(parents=True)
        shutil.copy2(ROOT / "bridge" / "user.js", profile / "user.js")
        shutil.copy2(ROOT / "bridge" / "site-search.json", chrome / "site-search.json")
        shutil.copy2(ROOT / "ui" / "tokens.css", chrome / "tokens.css")
        shutil.copy2(ROOT / "ui" / "userChrome.css", chrome / "userChrome.css")
        shutil.copy2(ROOT / "ui" / "userContent.css", chrome / "userContent.css")
        for ui_file in (
            "newtab.html",
            "newtab.css",
            "newtab.js",
            "error.html",
            "error.css",
            "error.js",
            "onboarding.html",
            "onboarding.css",
            "onboarding.js",
            "downloads.html",
            "downloads.css",
            "downloads.js",
            "settings.html",
            "settings.css",
            "settings.js",
            "theme.js",
        ):
            src_ui = ROOT / "ui" / ui_file
            if src_ui.is_file():
                shutil.copy2(src_ui, chrome / ui_file)
        icons_src = ROOT / "ui" / "icons"
        if icons_src.is_dir():
            shutil.copytree(icons_src, chrome / "icons", dirs_exist_ok=True)
        brand_src = ROOT / "ui" / "brand"
        if brand_src.is_dir():
            shutil.copytree(brand_src, chrome / "brand", dirs_exist_ok=True)
        # Screenshot-harness ONLY: suppress Firefox's -marionette candy stripe
        # on .urlbar-background so screenshots show the actual Flourish UI.
        # Production ui/userChrome.css never overrides remote-control indicators.
        with (chrome / "userChrome.css").open("a", encoding="utf-8") as f:
            f.write(
                "\n/* capture-ui test-harness only: hide -marionette stripe */\n"
                ":root[remotecontrol] #urlbar .urlbar-background,\n"
                ":root[remotecontrol] #urlbar > .urlbar-background,\n"
                "#urlbar .urlbar-background {\n"
                "  background-image: none !important;\n"
                "}\n"
                "#remote-control-box {\n"
                "  display: none !important;\n"
                "}\n"
            )

        extra_prefs = [
            f'user_pref("marionette.port", {port});',
            'user_pref("marionette.enabled", true);',
            f'user_pref("sidebar.verticalTabs", {"true" if args.layout == "sidebar" else "false"});',
            f'user_pref("sidebar.visibility", "always-show");',
            f'user_pref("ui.systemUsesDarkTheme", {1 if args.dark else 0});',
            f'user_pref("layout.css.prefers-color-scheme.content-override", {0 if args.dark else 1});',
            f'user_pref("ui.prefersReducedMotion", {1 if args.reduced_motion else 0});',
            'user_pref("browser.startup.page", 0);',
            'user_pref("browser.startup.homepage", "about:blank");',
            'user_pref("browser.shell.checkDefaultBrowser", false);',
            'user_pref("browser.aboutwelcome.enabled", false);',
            'user_pref("browser.tabs.inTitlebar", 1);',
        ]
        with (profile / "user.js").open("a", encoding="utf-8") as f:
            f.write("\n// capture-ui overrides\n" + "\n".join(extra_prefs) + "\n")

        env = os.environ.copy()
        env["MOZ_HEADLESS"] = "1"
        env["MOZ_HEADLESS_WIDTH"] = str(args.width)
        env["MOZ_HEADLESS_HEIGHT"] = str(args.height)
        env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"
        env["HOME"] = td
        env["XDG_CONFIG_HOME"] = str(Path(td) / "config")
        env["XDG_CACHE_HOME"] = str(Path(td) / "cache")
        env["XDG_DATA_HOME"] = str(Path(td) / "data")

        log_path = Path(td) / "firefox.log"
        log_file = log_path.open("w+", encoding="utf-8")
        proc = subprocess.Popen(
            [
                str(ff),
                "-no-remote",
                "-headless",
                "-marionette",
                "-profile",
                str(profile),
            ],
            env=env,
            stdout=log_file,
            stderr=subprocess.STDOUT,
        )

        client = None
        try:
            client = MarionetteClient(port, timeout=35.0)
            client.call("WebDriver:NewSession", {})
            client.call("Marionette:SetContext", {"value": "chrome"})
            # Set explicit window size
            client.call(
                "WebDriver:ExecuteScript",
                {
                    "script": f"window.resizeTo({args.width}, {args.height}); return [window.outerWidth, window.outerHeight];",
                    "args": [],
                },
            )

            # Open all sites as real tabs so the tab bar/sidebar actually shows a realistic multi-tab state!
            open_script = """
                const [urls, isSidebar, expandSidebar, pinCount] = arguments;
                if (isSidebar) {
                    Services.prefs.setBoolPref("sidebar.verticalTabs", true);
                    Services.prefs.setBoolPref("sidebar.verticalTabs.dragToPinPromo.dismissed", true);
                    const sm = window.SidebarController?.sidebarMain || document.querySelector("sidebar-main");
                    if (sm) {
                        try { sm.expanded = true; } catch(e) {}
                        try { sm.setAttribute("expanded", ""); } catch(e) {}
                    }
                }
                const first = gBrowser.selectedTab;
                const tabs = [];
                for (let i = 0; i < urls.length; i++) {
                    const t = i === 0 ? first : gBrowser.addTab(urls[i], {
                        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
                    });
                    if (i === 0) {
                        gBrowser.loadURI(Services.io.newURI(urls[i]), {
                            triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
                        });
                    }
                    tabs.push(t);
                }
                for (let i = 0; i < Math.min(pinCount, tabs.length); i++) {
                    gBrowser.pinTab(tabs[i]);
                }
                return tabs.length;
            """
            # Switch to content context just to check; actually gBrowser is in chrome context
            client.call(
                "WebDriver:ExecuteScript",
                {
                    "script": open_script,
                    "args": [[u for _, u in sites], args.layout == "sidebar", args.sidebar_expanded, args.pin_count],
                },
            )

            # Give pages initial time to load in parallel
            time.sleep(max(3.5, args.wait_ms / 1000.0))

            tag = f"{args.layout}{'_exp' if args.sidebar_expanded else ''}_{'dark' if args.dark else 'light'}"

            # Optional New Tab shot
            if args.include_newtab:
                client.call(
                    "WebDriver:ExecuteScript",
                    {
                        "script": """
                            const t = gBrowser.addTab("about:newtab", {
                                triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
                            });
                            gBrowser.selectedTab = t;
                        """,
                        "args": [],
                    },
                )
                time.sleep(2.5)
                shot = client.call("WebDriver:TakeScreenshot", {"full": False})
                out_file = args.out_dir / f"{tag}_00_newtab.png"
                out_file.write_bytes(base64.b64decode(shot["value"]))
                print(f"SAVED {out_file.name} ({out_file.stat().st_size // 1024} KB)")
                client.call("WebDriver:ExecuteScript", {"script": "gBrowser.removeTab(gBrowser.selectedTab);", "args": []})

            # Activate each tab and capture full browser chrome + content
            for idx, (name, url) in enumerate(sites):
                client.call(
                    "WebDriver:ExecuteScript",
                    {
                        "script": "gBrowser.selectedTab = gBrowser.tabs[arguments[0]]; return gBrowser.selectedTab.linkedBrowser.currentURI.spec;",
                        "args": [idx],
                    },
                )
                time.sleep(args.wait_ms / 1000.0)
                if args.focus_urlbar and idx == 0:
                    client.call(
                        "WebDriver:ExecuteScript",
                        {
                            "script": "window.gURLBar.focus(); window.gURLBar.select(); window.gURLBar.setAttribute('focused', 'true'); return { focused: window.gURLBar.focused };",
                            "args": [],
                        },
                    )
                    time.sleep(0.35)
                if args.open_menu and idx == 0:
                    client.call(
                        "WebDriver:ExecuteScript",
                        {
                            "script": "const b = document.getElementById('PanelUI-menu-button'); if (b) { b.click(); } return { opened: true };",
                            "args": [],
                        },
                    )
                    time.sleep(0.55)
                if args.reduced_motion and idx == 0:
                    rm_info = client.call(
                        "WebDriver:ExecuteScript",
                        {
                            "script": """
                                const tabBg = document.querySelector('.tabbrowser-tab .tab-background');
                                return {
                                    prefersReducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
                                    tabTransitionDuration: tabBg ? getComputedStyle(tabBg).transitionDuration : null,
                                };
                            """,
                            "args": [],
                        },
                    )["value"]
                    print(f"REDUCED_MOTION_CHECK {rm_info}")
                shot = client.call("WebDriver:TakeScreenshot", {"full": False})
                suffix = f"_{args.extra_label}" if args.extra_label else ""
                out_file = args.out_dir / f"{tag}_{name}{suffix}.png"
                out_file.write_bytes(base64.b64decode(shot["value"]))
                print(f"SAVED {out_file.name} ({out_file.stat().st_size // 1024} KB) <- {url}")

        except Exception:
            log_file.flush()
            log_file.seek(0)
            content = log_file.read()
            if content:
                print(f"--- firefox.log ---\n{content[:3000]}")
            raise
        finally:
            if client:
                client.close()
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
            log_file.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
