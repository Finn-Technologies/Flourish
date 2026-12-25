#!/usr/bin/env python3
"""End-to-end check: full visual state survives a fresh profile.

Phase 1: launch headless Firefox on a launcher-synced profile, drive the real
         Settings -> chrome IPC with a distinctive visual state, and assert the
         bridge persisted it to ~/.config/finn/flourish-state.json.
Phase 2: run flourish-launcher --sync-profile into a brand-new profile and
         assert profile-defaults.json/.js, user.js and launch prefs carry the
         full state and engine.
Phase 3: launch Firefox on the fresh profile and assert chrome attributes,
         Gecko prefs, a fresh Settings page and a fresh New Tab page show the
         previous profile's theme, accent, radius, density, toolbar and layout.

Zero external Python dependencies. Reuses the Marionette client from
scripts/test-bridge.py.
"""

import argparse
import importlib.util
import json
import os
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

    import platform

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

    # Install the Layer B autoconfig bootstrap next to the tested runtime.
    rt_dir = ff.parent
    if os.access(rt_dir, os.W_OK):
        (rt_dir / "defaults" / "pref").mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / "bridge" / "autoconfig.js", rt_dir / "defaults" / "pref" / "autoconfig.js")
        shutil.copy2(ROOT / "bridge" / "flourish.cfg", rt_dir / "flourish.cfg")
        (rt_dir / "distribution").mkdir(exist_ok=True)
        shutil.copy2(ROOT / "bridge" / "policies.json", rt_dir / "distribution" / "policies.json")

    tmp_ctx = tempfile.TemporaryDirectory(prefix="finnos-profile-sync-test-", dir=args.profile_root)
    tmp = Path(tmp_ctx.name)
    home = tmp / "home"
    home.mkdir()
    profile_a = tmp / "profile-a"
    profile_b = tmp / "profile-b"

    def base_env():
        env = dict(os.environ)
        env["HOME"] = str(home)
        env.setdefault("MOZ_ENABLE_WAYLAND", "1")
        env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"
        return env

    def sync(profile: Path):
        return subprocess.run(
            [str(launcher), "--sync-profile", "--profile", str(profile)],
            env=base_env(),
            capture_output=True,
            text=True,
            timeout=60,
        )

    def launch(profile: Path, log_name: str):
        port = tb.free_port()
        with (profile / "user.js").open("a") as f:
            f.write(f'\nuser_pref("marionette.port", {port});\n')
        log = (tmp / log_name).open("wb")
        proc = subprocess.Popen(
            [str(ff), "--headless", "--no-remote", "--marionette", "--profile", str(profile), "about:blank"],
            env=base_env(),
            stdout=log,
            stderr=subprocess.STDOUT,
        )
        client = tb.MarionetteClient("127.0.0.1", port, timeout=25.0)
        client.cmd("WebDriver:NewSession", {"capabilities": {}})
        return proc, client, log

    def stop(proc, client, log):
        try:
            if client is not None:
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

    state = {
        "layout": "sidebar",
        "scheme": "dark",
        "accent": "#BE123C",
        "tint": "#15803D",
        "tintStrength": 6,
        "radius": 13,
        "frameGap": 9,
        "compactMode": "toolbar",
        "density": "compact",
        "fontScale": 110,
        "sidebarSide": "right",
        "expandOnHover": True,
        "engine": "bing",
        "smoothMotion": False,
        "splitView": True,
        "splitGap": 12,
        "linkPreview": False,
        "pageZoom": "110",
        "startup": "restore",
        "homepage": "example.org",
        "showClock": False,
        "showFavorites": False,
        "toolbarButtons": {
            "back": False,
            "reload": True,
            "sidebar": True,
            "split": False,
            "downloads": True,
            "extensions": True,
            "bookmark": True,
        },
    }

    try:
        # ---- Phase 1: real bridge persists the full state -------------------
        synced_a = sync(profile_a)
        check("Launcher --sync-profile creates first profile", synced_a.returncode == 0 and (profile_a / "chrome" / "settings.html").is_file(), synced_a.stderr.strip()[:120])

        proc_a, client_a, log_a = launch(profile_a, "firefox-a.log")
        state_file = home / ".config" / "finn" / "flourish-state.json"
        saved = None
        try:
            client_a.cmd("Marionette:SetContext", {"value": "content"})
            client_a.cmd("WebDriver:Navigate", {"url": (profile_a / "chrome" / "settings.html").as_uri()})
            time.sleep(1.0)
            client_a.cmd(
                "WebDriver:ExecuteScript",
                {
                    "script": "const state = " + json.dumps(state) + "; if (!window.FlourishIPC) return false; window.FlourishIPC.send({op:'state', state}); return true;",
                    "args": [],
                },
            )
            deadline = time.time() + 6.0
            while time.time() < deadline:
                if state_file.is_file():
                    try:
                        saved = json.loads(state_file.read_text())
                        if saved.get("scheme") == "dark" and saved.get("radius") == 13:
                            break
                    except (json.JSONDecodeError, OSError):
                        pass
                time.sleep(0.1)
        finally:
            stop(proc_a, client_a, log_a)

        saved = saved or {}
        tb_map = saved.get("toolbarButtons") or {}
        check(
            "Settings state is persisted to ~/.config/finn/flourish-state.json",
            saved.get("layout") == "sidebar"
            and saved.get("scheme") == "dark"
            and str(saved.get("accent", "")).lower() == "#be123c"
            and saved.get("radius") == 13
            and saved.get("frameGap") == 9
            and saved.get("compactMode") == "toolbar"
            and saved.get("density") == "compact"
            and saved.get("fontScale") == 110
            and saved.get("sidebarSide") == "right"
            and saved.get("engine") == "bing",
            repr({k: saved.get(k) for k in ("layout", "scheme", "accent", "radius", "frameGap", "compactMode", "density", "fontScale", "sidebarSide", "engine")}),
        )
        check(
            "Persisted state keeps toolbar buttons, split view and startup behaviour",
            tb_map.get("back") is False
            and tb_map.get("bookmark") is True
            and tb_map.get("split") is False
            and saved.get("splitView") is True
            and saved.get("linkPreview") is False
            and saved.get("startup") == "restore"
            and str(saved.get("pageZoom")) == "110",
            repr({"tb": tb_map, "splitView": saved.get("splitView"), "linkPreview": saved.get("linkPreview"), "startup": saved.get("startup"), "zoom": saved.get("pageZoom")}),
        )

        # ---- Phase 2: launcher carries state into a brand-new profile ------
        synced_b = sync(profile_b)
        check("Launcher --sync-profile creates fresh profile", synced_b.returncode == 0, synced_b.stderr.strip()[:120])

        defaults_json_path = profile_b / "chrome" / "profile-defaults.json"
        defaults_js_path = profile_b / "chrome" / "profile-defaults.js"
        defaults = json.loads(defaults_json_path.read_text()) if defaults_json_path.is_file() else {}
        seeded_state = defaults.get("state") or {}
        check(
            "Fresh profile profile-defaults.json carries full visual state + engine",
            defaults.get("engine") == "bing"
            and seeded_state.get("layout") == "sidebar"
            and seeded_state.get("scheme") == "dark"
            and str(seeded_state.get("accent", "")).lower() == "#be123c"
            and seeded_state.get("radius") == 13
            and seeded_state.get("frameGap") == 9
            and seeded_state.get("compactMode") == "toolbar"
            and seeded_state.get("density") == "compact"
            and seeded_state.get("fontScale") == 110
            and (seeded_state.get("toolbarButtons") or {}).get("back") is False
            and (seeded_state.get("toolbarButtons") or {}).get("bookmark") is True,
            repr({k: seeded_state.get(k) for k in ("layout", "scheme", "accent", "radius", "frameGap", "compactMode", "density", "fontScale")}),
        )

        js_text = defaults_js_path.read_text() if defaults_js_path.is_file() else ""
        prefix = "/* Generated by flourish-launcher for this profile (MIT) */\nwindow.FlourishProfileDefaults = "
        js_payload = None
        if js_text.startswith(prefix) and js_text.rstrip().endswith(";"):
            try:
                js_payload = json.loads(js_text[len(prefix):].rstrip()[:-1])
            except json.JSONDecodeError:
                js_payload = None
        check(
            "profile-defaults.js is valid escaped JS mirroring the JSON",
            js_payload == defaults and "\u2028" not in js_text and "\u2029" not in js_text,
        )

        user_js = (profile_b / "user.js").read_text()
        check(
            "Fresh profile user.js carries layout, engine and sidebar prefs",
            'user_pref("finnos.layout.default", "sidebar");' in user_js
            and 'user_pref("finnos.engine.default", "bing");' in user_js
            and 'user_pref("sidebar.verticalTabs", true);' in user_js
            and 'user_pref("sidebar.revamp", true);' in user_js,
        )

        # ---- Phase 3: fresh profile hydrates in chrome and in Settings -----
        proc_b, client_b, log_b = launch(profile_b, "firefox-b.log")
        hydrated = {}
        try:
            client_b.cmd("Marionette:SetContext", {"value": "chrome"})
            deadline = time.time() + 10.0
            while time.time() < deadline:
                try:
                    hydrated = client_b.cmd(
                        "WebDriver:ExecuteScript",
                        {
                            "script": r"""
                                const root = document.documentElement;
                                return {
                                  schemeAttr: root.getAttribute("data-fl-scheme"),
                                  compact: root.getAttribute("data-fl-compact"),
                                  densityAttr: root.getAttribute("data-fl-density"),
                                  side: root.getAttribute("data-fl-sidebar-side"),
                                  tbBack: root.getAttribute("data-fl-tb-back"),
                                  tbBookmark: root.getAttribute("data-fl-tb-bookmark"),
                                  tbSplit: root.getAttribute("data-fl-tb-split"),
                                  accent: root.style.getPropertyValue("--finn-accent").trim(),
                                  radius: root.style.getPropertyValue("--fl-radius-ui").trim(),
                                  gap: root.style.getPropertyValue("--fl-frame-gap").trim(),
                                  font: root.style.getPropertyValue("--fl-font-scale").trim(),
                                  layout: root.getAttribute("data-fl-layout"),
                                };
                            """,
                            "args": [],
                        },
                    )["value"]
                except RuntimeError:
                    hydrated = {}
                if hydrated.get("schemeAttr") == "dark" and hydrated.get("compact") == "toolbar":
                    break
                time.sleep(0.25)

            prefs = client_b.cmd(
                "WebDriver:ExecuteScript",
                {
                    "script": r"""
                        return {
                          vt: Services.prefs.getBoolPref("sidebar.verticalTabs", false),
                          revamp: Services.prefs.getBoolPref("sidebar.revamp", true),
                          posStart: Services.prefs.getBoolPref("sidebar.position_start", true),
                          linkPreview: Services.prefs.getBoolPref("browser.ml.linkPreview.enabled", true),
                          splitView: Services.prefs.getBoolPref("browser.tabs.splitView.enabled", false),
                          startup: Services.prefs.getIntPref("browser.startup.page", 1),
                          homepage: Services.prefs.getStringPref("browser.startup.homepage", ""),
                          zoom: gBrowser.selectedBrowser.fullZoom,
                        };
                    """,
                    "args": [],
                },
            )["value"]

            check(
                "Fresh profile chrome window hydrates layout/theme/toolbar from state",
                hydrated.get("layout") == "sidebar"
                and hydrated.get("schemeAttr") == "dark"
                and hydrated.get("compact") == "toolbar"
                and hydrated.get("densityAttr") == "compact"
                and hydrated.get("side") == "right"
                and hydrated.get("tbBack") == "off"
                and hydrated.get("tbBookmark") == "on"
                and hydrated.get("tbSplit") == "off",
                repr(hydrated),
            )
            check(
                "Fresh profile applies visual tokens (accent/radius/gap/font scale)",
                hydrated.get("accent", "").lower() == "#be123c"
                and hydrated.get("radius") == "13px"
                and hydrated.get("gap") == "9px"
                and hydrated.get("font") == "110%",
                repr({k: hydrated.get(k) for k in ("accent", "radius", "gap", "font")}),
            )
            check(
                "Fresh profile applies seeded Gecko prefs (tabs, sidebar side, link preview, split view, startup, zoom)",
                prefs["vt"] is True
                and prefs["revamp"] is True
                and prefs["posStart"] is False
                and prefs["linkPreview"] is False
                and prefs["splitView"] is True
                and prefs["startup"] == 3
                and prefs["homepage"].startswith("https://example.org")
                and abs(float(prefs["zoom"]) - 1.10) < 0.01,
                repr(prefs),
            )

            # Fresh Settings page (empty localStorage) must show the seeded state.
            client_b.cmd("Marionette:SetContext", {"value": "content"})
            client_b.cmd("WebDriver:Navigate", {"url": (profile_b / "chrome" / "settings.html").as_uri() + "?fresh=1"})
            time.sleep(1.2)
            fresh = client_b.cmd(
                "WebDriver:ExecuteScript",
                {
                    "script": r"""
                        const cs = window.FlourishChromeState || {};
                        const root = document.documentElement;
                        const q = (k) => {
                          const el = document.querySelector('[data-key="' + k + '"]');
                          return el ? el.value : null;
                        };
                        return {
                          chromeState: cs,
                          engine: q("engine"),
                          compactMode: q("compactMode"),
                          density: q("density"),
                          radius: q("radius"),
                          frameGap: q("frameGap"),
                          fontScale: q("fontScale"),
                          sidebarSide: q("sidebarSide"),
                          layout: (document.querySelector(".st-layout-option.is-selected") || {dataset:{}}).dataset.layout || "",
                          accentPicker: (document.getElementById("st-accent-picker") || {}).value || "",
                          schemeActive: (document.querySelector(".st-seg-btn.is-active[data-scheme]") || {dataset:{}}).dataset.scheme || "",
                          tbBack: !!document.querySelector('.st-chip[data-tb="back"]')?.classList.contains("is-active"),
                          tbBookmark: !!document.querySelector('.st-chip[data-tb="bookmark"]')?.classList.contains("is-active"),
                          theme: root.dataset.theme || "",
                          densityAttr: root.dataset.density || "",
                          accentCss: root.style.getPropertyValue("--finn-accent").trim(),
                          radiusCss: root.style.getPropertyValue("--fl-ui-radius").trim(),
                          gapCss: root.style.getPropertyValue("--fl-frame-gap").trim(),
                          fontSize: root.style.fontSize || "",
                        };
                    """,
                    "args": [],
                },
            )["value"]
            cs = fresh.get("chromeState") or {}
            check(
                "Fresh Settings page reads seeded state from profile-state.js",
                cs.get("layout") == "sidebar"
                and cs.get("scheme") == "dark"
                and str(cs.get("accent", "")).lower() == "#be123c"
                and cs.get("radius") == 13
                and cs.get("frameGap") == 9
                and cs.get("compactMode") == "toolbar"
                and cs.get("density") == "compact"
                and cs.get("fontScale") == 110
                and cs.get("engine") == "bing"
                and (cs.get("toolbarButtons") or {}).get("back") is False
                and (cs.get("toolbarButtons") or {}).get("bookmark") is True,
                repr({k: cs.get(k) for k in ("layout", "scheme", "accent", "radius", "frameGap", "compactMode", "density", "fontScale", "engine")}),
            )
            check(
                "Fresh Settings controls show seeded engine, theme, accent, radius, density, toolbar and layout",
                fresh["engine"] == "bing"
                and fresh["compactMode"] == "toolbar"
                and fresh["density"] == "compact"
                and fresh["radius"] == "13"
                and fresh["frameGap"] == "9"
                and fresh["fontScale"] == "110"
                and fresh["sidebarSide"] == "right"
                and fresh["layout"] == "sidebar"
                and fresh["accentPicker"].lower() == "#be123c"
                and fresh["schemeActive"] == "dark"
                and fresh["tbBack"] is False
                and fresh["tbBookmark"] is True,
                repr({k: fresh[k] for k in ("engine", "compactMode", "density", "radius", "frameGap", "fontScale", "sidebarSide", "layout", "accentPicker", "schemeActive", "tbBack", "tbBookmark")}),
            )
            check(
                "Fresh Settings page renders dark theme + seeded accent/radius/gap/font size",
                fresh["theme"] == "dark"
                and fresh["densityAttr"] == "compact"
                and fresh["accentCss"].lower() == "#be123c"
                and fresh["radiusCss"] == "13px"
                and fresh["gapCss"] == "9px"
                and fresh["fontSize"] == "110%",
                repr({k: fresh[k] for k in ("theme", "densityAttr", "accentCss", "radiusCss", "gapCss", "fontSize")}),
            )

            # Fresh New Tab page loads the launcher's profile-defaults.js.
            client_b.cmd("WebDriver:Navigate", {"url": (profile_b / "chrome" / "newtab.html").as_uri() + "?fresh=1"})
            time.sleep(1.0)
            fresh_tab = client_b.cmd(
                "WebDriver:ExecuteScript",
                {
                    "script": r"""
                        const pd = window.FlourishProfileDefaults || null;
                        const root = document.documentElement;
                        return {
                          hasDefaults: !!pd,
                          engine: pd ? pd.engine : "",
                          stateScheme: pd && pd.state ? (pd.state.scheme || "") : "",
                          theme: root.dataset.theme || "",
                          accentCss: root.style.getPropertyValue("--finn-accent").trim(),
                          radiusCss: root.style.getPropertyValue("--fl-ui-radius").trim(),
                        };
                    """,
                    "args": [],
                },
            )["value"]
            check(
                "Fresh New Tab page reads launcher profile-defaults.js and renders seeded theme",
                fresh_tab["hasDefaults"] is True
                and fresh_tab["engine"] == "bing"
                and fresh_tab["stateScheme"] == "dark"
                and fresh_tab["theme"] == "dark"
                and fresh_tab["accentCss"].lower() == "#be123c"
                and fresh_tab["radiusCss"] == "13px",
                repr(fresh_tab),
            )
        finally:
            stop(proc_b, client_b, log_b)
    finally:
        tmp_ctx.cleanup()

    if failures:
        print(f"\nFAILED checks: {', '.join(failures)}", file=sys.stderr)
        return 1
    print(f"\nAll {passed} profile-sync checks PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
