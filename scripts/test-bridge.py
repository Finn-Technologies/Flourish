#!/usr/bin/env python3
"""Live Marionette integration test for the FinnOS Firefox bridge.

Zero external Python dependencies: launches the pinned Firefox runtime in
headless mode with --marionette, connects to the Marionette TCP socket,
switches into the privileged browser-chrome context, and verifies:
  1. Firefox version matches upstream/runtime.lock.json.
  2. userChrome.css and tokens.css are actually loaded into browser.xhtml.
  3. distribution/policies.json is active (DisableTelemetry, DisableFirefoxStudies, DontCheckDefaultBrowser).
  4. bridge/user.js prefs (Wayland/XDG portals, bridge marker) are active.
  5. Single gBrowser tab model preserves tabs when toggling verticalTabs.
"""

import argparse
import json
import os
import platform
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class MarionetteClient:
    def __init__(self, host: str, port: int, timeout: float = 15.0):
        deadline = time.time() + timeout
        last_err = None
        while time.time() < deadline:
            try:
                self.sock = socket.create_connection((host, port), timeout=2.0)
                self.sock.settimeout(15.0)
                break
            except OSError as exc:
                last_err = exc
                time.sleep(0.2)
        else:
            raise RuntimeError(f"Could not connect to Marionette on {host}:{port}: {last_err}")
        self.buf = b""
        self.msg_id = 0
        self.hello = self._recv()

    def _recv(self):
        while b":" not in self.buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise EOFError("Marionette socket closed")
            self.buf += chunk
        length_str, rest = self.buf.split(b":", 1)
        length = int(length_str)
        while len(rest) < length:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise EOFError("Marionette socket closed mid-frame")
            rest += chunk
        payload, self.buf = rest[:length], rest[length:]
        return json.loads(payload.decode("utf-8"))

    def cmd(self, name: str, params: dict | None = None):
        self.msg_id += 1
        frame = json.dumps([0, self.msg_id, name, params or {}]).encode("utf-8")
        self.sock.sendall(f"{len(frame)}:".encode("ascii") + frame)
        resp = self._recv()
        if resp[2] is not None:
            raise RuntimeError(f"Marionette error in {name}: {resp[2]}")
        return resp[3]

    def close(self):
        try:
            self.cmd("WebDriver:DeleteSession", {})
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
    parser = argparse.ArgumentParser()
    parser.add_argument("--firefox", help="Path to Firefox binary")
    parser.add_argument("--profile-root", help="Directory for temporary profile (e.g. /tmp)")
    args = parser.parse_args()

    lock = json.loads((ROOT / "upstream" / "runtime.lock.json").read_text())
    expected_version = lock["upstream"]["version"]

    arch = platform.machine()
    if arch == "arm64":
        arch = "aarch64"
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "firefox" / "firefox"
    if not ff.is_file():
        print(f"FAIL  firefox binary not found: {ff}", file=sys.stderr)
        return 1

    port = free_port()
    tmp_ctx = tempfile.TemporaryDirectory(prefix="finnos-bridge-test-", dir=args.profile_root)
    profile_dir = Path(tmp_ctx.name) / "profile"
    chrome_dir = profile_dir / "chrome"
    chrome_dir.mkdir(parents=True)

    shutil.copy2(ROOT / "bridge" / "user.js", profile_dir / "user.js")
    shutil.copy2(ROOT / "bridge" / "site-search.json", chrome_dir / "site-search.json")
    shutil.copy2(ROOT / "ui" / "tokens.css", chrome_dir / "tokens.css")
    shutil.copy2(ROOT / "ui" / "userChrome.css", chrome_dir / "userChrome.css")
    shutil.copy2(ROOT / "ui" / "userContent.css", chrome_dir / "userContent.css")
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
        "ipc.js",
        "bridge.html",
    ):
        src_ui = ROOT / "ui" / ui_file
        if src_ui.is_file():
            shutil.copy2(src_ui, chrome_dir / ui_file)
    icons_src = ROOT / "ui" / "icons"
    if icons_src.is_dir():
        shutil.copytree(icons_src, chrome_dir / "icons", dirs_exist_ok=True)
    brand_src = ROOT / "ui" / "brand"
    if brand_src.is_dir():
        shutil.copytree(brand_src, chrome_dir / "brand", dirs_exist_ok=True)

    # Install Layer B autoconfig bootstrap into the pinned runtime dir
    rt_dir = ff.parent
    ac_src = ROOT / "bridge" / "autoconfig.js"
    cfg_src = ROOT / "bridge" / "flourish.cfg"
    if ac_src.is_file() and cfg_src.is_file() and os.access(rt_dir, os.W_OK):
        (rt_dir / "defaults" / "pref").mkdir(parents=True, exist_ok=True)
        shutil.copy2(ac_src, rt_dir / "defaults" / "pref" / "autoconfig.js")
        shutil.copy2(cfg_src, rt_dir / "flourish.cfg")

    # Enable Marionette strictly on this isolated test profile
    with (profile_dir / "user.js").open("a") as f:
        f.write(f'\nuser_pref("marionette.port", {port});\n')

    env = dict(os.environ)
    env["HOME"] = str(Path(tmp_ctx.name) / "home")
    Path(env["HOME"]).mkdir(parents=True)
    env.setdefault("MOZ_ENABLE_WAYLAND", "1")
    # Required by Firefox 159+ for Marionette privileged chrome-context inspection in test runs.
    env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"

    proc = subprocess.Popen(
        [str(ff), "--headless", "--no-remote", "--marionette", "--profile", str(profile_dir), "about:blank"],
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    failures = []

    def check(label: str, cond: bool, detail: str = ""):
        if cond:
            print(f"PASS  {label}" + (f" ({detail})" if detail else ""))
        else:
            print(f"FAIL  {label}" + (f" ({detail})" if detail else ""), file=sys.stderr)
            failures.append(label)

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

    # Check distribution/policies.json matches bridge/policies.json byte-for-byte
    dist_policy = ff.parent / "distribution" / "policies.json"
    bridge_policy = ROOT / "bridge" / "policies.json"
    check(
        "distribution/policies.json matches bridge/policies.json",
        dist_policy.is_file() and dist_policy.read_bytes() == bridge_policy.read_bytes(),
        str(dist_policy),
    )

    client = None
    try:
        client = MarionetteClient("127.0.0.1", port, timeout=20.0)
        client.cmd("WebDriver:NewSession", {"capabilities": {}})

        # Content-context smoke check: verify real HTML navigation + DOM execution
        test_url = "data:text/html,<title>FlourishP2</title><p id='m'>bridge-content-ok</p>"
        client.cmd("WebDriver:Navigate", {"url": test_url})
        content_res = client.cmd(
            "WebDriver:ExecuteScript",
            {"script": "return { title: document.title, marker: document.getElementById('m')?.textContent };", "args": []},
        )["value"]
        check(
            "content page load & DOM execution",
            content_res.get("title") == "FlourishP2" and content_res.get("marker") == "bridge-content-ok",
            repr(content_res),
        )

        client.cmd("Marionette:SetContext", {"value": "chrome"})

        result = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": r"""
                    return (async () => {
                    const toolbox = document.getElementById("navigator-toolbox");
                    const cs = toolbox ? getComputedStyle(toolbox) : null;
                    const rootCs = getComputedStyle(document.documentElement);

                    // Policy status (1 == ACTIVE in Firefox 162)
                    const policyStatus = Services.policies.status;
                    const activePolicies = Services.policies.getActivePolicies();

                    // Tab model test: wait until the added tab commits its URI, then toggle horizontal <-> vertical
                    const initialTabs = gBrowser.tabs.length;
                    const testTabUrl = "data:text/plain,finnos-tab-persist";
                    const addedTab = gBrowser.addTrustedTab(testTabUrl);
                    const countBeforeToggle = gBrowser.tabs.length;
                    const deadline = Date.now() + 3000;
                    while (addedTab.linkedBrowser.currentURI.spec !== testTabUrl && Date.now() < deadline) {
                        await new Promise(r => setTimeout(r, 25));
                    }
                    const urlBefore = addedTab.linkedBrowser.currentURI.spec;
                    const layoutClassic = cs ? cs.getPropertyValue("--finnos-layout-mode").trim() : null;
                    Services.prefs.setBoolPref("sidebar.verticalTabs", true);
                    const countVertical = gBrowser.tabs.length;
                    const sameTabObject = gBrowser.tabs.includes(addedTab);
                    const urlVertical = addedTab.linkedBrowser.currentURI.spec;
                    const layoutSidebar = cs ? cs.getPropertyValue("--finnos-layout-mode").trim() : null;
                    Services.prefs.setBoolPref("sidebar.verticalTabs", false);
                    const countHorizontalAgain = gBrowser.tabs.length;
                    const urlHorizontal = addedTab.linkedBrowser.currentURI.spec;
                    gBrowser.removeTab(addedTab);

                    // Verify native Firefox Downloads subsystem is reachable for Phase 4 UI
                    let downloadsReady = false;
                    try {
                        const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
                        const list = await Downloads.getList(Downloads.ALL);
                        downloadsReady = list != null && typeof list.getAll === "function";
                    } catch (e) {
                        downloadsReady = false;
                    }

                    // Phase 4: Bookmarks & History via native PlacesUtils
                    let bookmarksOk = false;
                    let historyOk = false;
                    try {
                        const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
                        const bm = await PlacesUtils.bookmarks.insert({
                            parentGuid: PlacesUtils.bookmarks.unfiledGuid,
                            title: "Flourish Phase 4 Test",
                            url: "https://example.org/flourish-p4",
                        });
                        const fetched = await PlacesUtils.bookmarks.fetch(bm.guid);
                        bookmarksOk = !!fetched && fetched.title === "Flourish Phase 4 Test";
                        await PlacesUtils.bookmarks.remove(bm.guid);
                        historyOk = typeof PlacesUtils.history.fetch === "function";
                    } catch (e) {
                        bookmarksOk = false;
                        historyOk = false;
                    }

                    // Phase 4: Extensions / AddonManager subsystem
                    let extensionsReady = false;
                    try {
                        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
                        const addons = await AddonManager.getAllAddons();
                        extensionsReady = Array.isArray(addons);
                    } catch (e) {
                        extensionsReady = false;
                    }

                    // Phase 4: Tab duplicate / close / reopen & navigation controls
                    let tabLifecycleOk = false;
                    let navReady = false;
                    try {
                        const srcTab = gBrowser.addTrustedTab("data:text/plain,flourish-dup");
                        const dupTab = gBrowser.duplicateTab(srcTab);
                        const hadDup = gBrowser.tabs.includes(dupTab) && gBrowser.tabs.length >= initialTabs + 2;
                        gBrowser.removeTab(dupTab);
                        gBrowser.removeTab(srcTab);
                        navReady = typeof gBrowser.goBack === "function" && typeof gBrowser.goForward === "function" && typeof gBrowser.reload === "function";
                        tabLifecycleOk = hadDup && gBrowser.tabs.length === initialTabs;
                    } catch (e) {
                        tabLifecycleOk = false;
                    }

                    // Phase 4 & 5: Flourish custom UI pages exist in profile chrome/
                    const profDir = Services.dirsvc.get("ProfD", Ci.nsIFile);
                    const hasChromeFile = (name) => {
                        const f = profDir.clone();
                        f.append("chrome");
                        f.append(name);
                        return f.exists();
                    };
                    const newtabSynced = hasChromeFile("newtab.html");
                    const errorSynced = hasChromeFile("error.html");
                    const onboardingSynced = hasChromeFile("onboarding.html");
                    const downloadsSynced = hasChromeFile("downloads.html");
                    const settingsSynced = hasChromeFile("settings.html");
                    const layerBActive = document.documentElement.getAttribute("data-flourish-layer-b") === "1";
                    let aboutNewTabOverridden = false;
                    let bridgeSettingsUri = "";
                    try {
                        const { AboutNewTab } = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs");
                        aboutNewTabOverridden = (AboutNewTab.newTabURL || "").endsWith("/chrome/newtab.html");
                        bridgeSettingsUri = window.__flourishBridgeStatus?.settingsUri || "";
                    } catch (e) {
                        aboutNewTabOverridden = false;
                    }
                    const bridgeVersion = window.__flourishBridgeStatus?.version || "";
                    const touBypass = Services.prefs.getBoolPref("termsofuse.bypassNotification", false);

                    return {
                        appVersion: Services.appinfo.version,
                        bridgeMarker: cs ? cs.getPropertyValue("--finnos-bridge-loaded").trim() : null,
                        layoutClassic,
                        layoutSidebar,
                        tokenRadiusTab: rootCs.getPropertyValue("--finn-radius-tab").trim(),
                        tokenAccent: rootCs.getPropertyValue("--finn-accent").trim(),
                        tokenPaper: rootCs.getPropertyValue("--finn-paper").trim(),
                        tokenRaised: rootCs.getPropertyValue("--finn-raised").trim(),
                        policyStatus,
                        disableTelemetry: activePolicies.DisableTelemetry === true,
                        disableStudies: activePolicies.DisableFirefoxStudies === true,
                        dontCheckDefault: activePolicies.DontCheckDefaultBrowser === true,
                        noStalePocketKeys: !("DisablePocket" in activePolicies) && !("Pocket" in activePolicies),
                        prefBridgeVersion: Services.prefs.getStringPref("finnos.bridge.version", ""),
                        prefStylesheets: Services.prefs.getBoolPref("toolkit.legacyUserProfileCustomizations.stylesheets", false),
                        prefPortalFilePicker: Services.prefs.getIntPref("widget.use-xdg-desktop-portal.file-picker", -1),
                        prefPortalOpenUri: Services.prefs.getIntPref("widget.use-xdg-desktop-portal.open-uri", -1),
                        prefPortalMime: Services.prefs.getIntPref("widget.use-xdg-desktop-portal.mime-handler", -1),
                        prefSplitView: Services.prefs.getBoolPref("browser.tabs.splitView.enabled", false),
                        prefLinkPreview: Services.prefs.getBoolPref("browser.ml.linkPreview.enabled", false),
                        prefLinkPreviewAiBlocked: Services.prefs.getStringPref("browser.ai.control.linkPreviewKeyPoints", ""),
                        downloadsReady,
                        bookmarksOk,
                        historyOk,
                        extensionsReady,
                        tabLifecycleOk,
                        navReady,
                        newtabSynced,
                        errorSynced,
                        onboardingSynced,
                        downloadsSynced,
                        settingsSynced,
                        layerBActive,
                        aboutNewTabOverridden,
                        bridgeSettingsUri,
                        bridgeVersion,
                        touBypass,
                        initialTabs,
                        countBeforeToggle,
                        countVertical,
                        countHorizontalAgain,
                        sameTabObject,
                        urlBefore,
                        urlVertical,
                        urlHorizontal,
                        expectedTabUrl: testTabUrl,
                    };
                    })();
                """,
                "args": [],
            },
        )["value"]

        check("appVersion matches lockfile", result["appVersion"] == expected_version, result["appVersion"])
        check("userChrome.css loaded (--finnos-bridge-loaded)", "0.9.2" in (result["bridgeMarker"] or ""), repr(result["bridgeMarker"]))
        check("tokens.css loaded (--finn-radius-tab)", result["tokenRadiusTab"] in ("8px", "8.0px"), repr(result["tokenRadiusTab"]))
        check("tokens.css loaded (--finn-accent == #0066db)", result["tokenAccent"].lower() == "#0066db", repr(result["tokenAccent"]))
        check("tokens.css semantic surfaces (--finn-paper, --finn-raised)", bool(result["tokenPaper"]) and bool(result["tokenRaised"]), f"{result['tokenPaper']} / {result['tokenRaised']}")
        check("policies.json active (status==1)", result["policyStatus"] == 1, str(result["policyStatus"]))
        check("policy DisableTelemetry=true", result["disableTelemetry"])
        check("policy DisableFirefoxStudies=true", result["disableStudies"])
        check("policy DontCheckDefaultBrowser=true", result["dontCheckDefault"])
        check("policy has no stale Pocket keys", result["noStalePocketKeys"])
        check("pref finnos.bridge.version==0.9.2", result["prefBridgeVersion"] == "0.9.2", result["prefBridgeVersion"])
        check("pref legacyUserProfileCustomizations=true", result["prefStylesheets"] is True)
        check("pref portal file-picker==1", result["prefPortalFilePicker"] == 1)
        check("pref portal open-uri==1", result["prefPortalOpenUri"] == 1)
        check("pref portal mime-handler==1", result["prefPortalMime"] == 1)
        check("pref native splitView enabled", result["prefSplitView"] is True)
        check("pref zero-AI linkPreview enabled", result["prefLinkPreview"] is True and result["prefLinkPreviewAiBlocked"] == "blocked", result["prefLinkPreviewAiBlocked"])
        check("native Downloads.sys.mjs subsystem ready", result["downloadsReady"] is True)
        check("Phase 4 PlacesUtils bookmarks insert/fetch/remove", result["bookmarksOk"] is True)
        check("Phase 4 PlacesUtils history reachable", result["historyOk"] is True)
        check("Phase 4 AddonManager extensions subsystem ready", result["extensionsReady"] is True)
        check("Phase 4 tab lifecycle (duplicate/remove)", result["tabLifecycleOk"] is True)
        check("Phase 4 navigation controls (back/forward/reload)", result["navReady"] is True)
        check("Phase 4 calm Flourish newtab.html synced to profile", result["newtabSynced"] is True)
        check("Phase 5 error.html synced to profile", result["errorSynced"] is True)
        check("Phase 5 onboarding.html synced to profile", result["onboardingSynced"] is True)
        check("Phase 5 downloads.html synced to profile", result["downloadsSynced"] is True)
        check("Phase 5 settings.html synced to profile", result["settingsSynced"] is True)
        check("Layer B autoconfig active", result["layerBActive"] is True)
        check("Ctrl+T AboutNewTab routed to Flourish newtab.html", result["aboutNewTabOverridden"] is True)
        check("openPreferences routed to Flourish settings.html", (result["bridgeSettingsUri"] or "").endswith("/chrome/settings.html"), result["bridgeSettingsUri"])
        check("Layer B bridge version 0.9.2", result["bridgeVersion"] == "0.9.2", result["bridgeVersion"])
        check("Terms-of-Use bypass pref active", result["touBypass"] is True)
        check(
            "Classic <-> Sidebar layout marker switches cleanly",
            "classic" in (result["layoutClassic"] or "") and "sidebar" in (result["layoutSidebar"] or ""),
            f"classic={result['layoutClassic']} sidebar={result['layoutSidebar']}",
        )
        check(
            "single gBrowser tab model (horizontal <-> vertical)",
            result["countBeforeToggle"] == result["initialTabs"] + 1
            and result["countVertical"] == result["countBeforeToggle"]
            and result["countHorizontalAgain"] == result["countBeforeToggle"]
            and result["sameTabObject"] is True
            and result["urlVertical"] == result["expectedTabUrl"]
            and result["urlHorizontal"] == result["expectedTabUrl"],
            f"init={result['initialTabs']} v={result['countVertical']} h={result['countHorizontalAgain']} sameObj={result['sameTabObject']} urlV={result['urlVertical']} urlH={result['urlHorizontal']}",
        )
        # Live Settings -> chrome bridge through the file:// IPC iframe channel.
        state_js = r"""
            window.FlourishIPC.send({op:"state", state:{
              layout:"sidebar", scheme:"dark", accent:"#BE123C", compactMode:"toolbar",
              toolbarButtons:{back:false, extensions:true, bookmark:true},
              splitView:false, linkPreview:false, pageZoom:"125", startup:"restore",
              homepage:"example.org", sidebarSide:"right", engine:"bing"
            }});
            return true;
        """
        client.cmd("Marionette:SetContext", {"value": "content"})
        client.cmd("WebDriver:Navigate", {"url": (chrome_dir / "settings.html").as_uri()})
        time.sleep(1.0)
        client.cmd("WebDriver:ExecuteScript", {"script": state_js, "args": []})
        time.sleep(1.5)
        client.cmd("Marionette:SetContext", {"value": "chrome"})
        bridged = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": r"""
                    const root = document.documentElement;
                    return {
                      layout: root.getAttribute("data-fl-layout"),
                      scheme: root.getAttribute("data-fl-scheme"),
                      compact: root.getAttribute("data-fl-compact"),
                      side: root.getAttribute("data-fl-sidebar-side"),
                      tbBack: root.getAttribute("data-fl-tb-back"),
                      tbExt: root.getAttribute("data-fl-tb-extensions"),
                      accent: (root.style.getPropertyValue("--finn-accent") || "").trim(),
                      radius: (root.style.getPropertyValue("--fl-radius-ui") || "").trim(),
                      vt: Services.prefs.getBoolPref("sidebar.verticalTabs", false),
                      revamp: Services.prefs.getBoolPref("sidebar.revamp", true),
                      posStart: Services.prefs.getBoolPref("sidebar.position_start", true),
                      linkPreview: Services.prefs.getBoolPref("browser.ml.linkPreview.enabled", true),
                      homepage: Services.prefs.getStringPref("browser.startup.homepage", ""),
                      zoom: gBrowser.selectedBrowser.fullZoom,
                    };
                """,
                "args": [],
            },
        )["value"]
        check(
            "Settings state reaches chrome live (layout/theme/compact/sidebar side)",
            bridged["layout"] == "sidebar"
            and bridged["scheme"] == "dark"
            and bridged["compact"] == "toolbar"
            and bridged["side"] == "right",
            repr({k: bridged[k] for k in ("layout", "scheme", "compact", "side")}),
        )
        check(
            "Settings state toggles toolbar buttons live",
            bridged["tbBack"] == "off" and bridged["tbExt"] == "on",
            f"back={bridged['tbBack']} extensions={bridged['tbExt']}",
        )
        check(
            "Settings state applies custom accent + radius inline",
            bridged["accent"].lower() == "#be123c" and bridged["radius"] == "10px",
            f"accent={bridged['accent']} radius={bridged['radius']}",
        )
        check(
            "Settings state applies Gecko prefs (vertical tabs, sidebar side, link preview, homepage)",
            bridged["vt"] is True
            and bridged["posStart"] is False
            and bridged["linkPreview"] is False
            and bridged["homepage"].startswith("https://example.org"),
            f"vt={bridged['vt']} posStart={bridged['posStart']} lp={bridged['linkPreview']} hp={bridged['homepage']}",
        )
        check("Settings state applies default page zoom", abs(float(bridged["zoom"]) - 1.25) < 0.01, str(bridged["zoom"]))
        check("Sidebar layout enables sidebar.revamp (vertical tabs)", bridged["revamp"] is True, str(bridged["revamp"]))
        # Settings -> Search must change the real Firefox default engine, not only
        # the New Tab placeholder. SearchService is async, so poll briefly.
        engine_script = r"""
            const cb = arguments[arguments.length - 1];
            (async () => {
              try {
                const { SearchService } = ChromeUtils.importESModule("resource://gre/moz-src/toolkit/components/search/SearchService.sys.mjs");
                if (!SearchService.isInitialized) SearchService.init();
                await SearchService.promiseInitialized;
                cb(SearchService.defaultEngine ? SearchService.defaultEngine.id : null);
              } catch (e) { cb("err:" + e); }
            })();
        """
        engine_default = None
        engine_deadline = time.time() + 8
        while time.time() < engine_deadline:
            engine_default = client.cmd(
                "WebDriver:ExecuteAsyncScript",
                {"script": engine_script, "args": [], "scriptTimeout": 10000},
            )["value"]
            if engine_default == "bing":
                break
            time.sleep(0.3)
        check("Settings search engine switches Firefox default engine", engine_default == "bing", str(engine_default))

        # A fresh Settings page (empty localStorage, e.g. first open after
        # profile sync) must adopt the runtime state mirrored by the bridge,
        # and changing the engine there must not reset the layout to defaults.
        client.cmd("Marionette:SetContext", {"value": "content"})
        client.cmd("WebDriver:Navigate", {"url": (chrome_dir / "settings.html").as_uri()})
        time.sleep(1.0)
        client.cmd(
            "WebDriver:ExecuteScript",
            {"script": "try { localStorage.removeItem('flourish.settings.v2'); } catch (_) {} return true;", "args": []},
        )
        client.cmd("WebDriver:Navigate", {"url": (chrome_dir / "settings.html").as_uri() + "?fresh=1"})
        time.sleep(1.2)
        seeded = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": r"""
                    const sel = document.querySelector('select[data-key="engine"]');
                    const side = document.querySelector('input[data-key="expandOnHover"], .st-switch[data-key="expandOnHover"]');
                    const layout = document.querySelector('.st-layout-option.is-selected[data-layout]');
                    return {
                      engine: sel ? sel.value : null,
                      layout: layout ? layout.dataset.layout : null,
                      sideRight: document.querySelector('.st-seg-btn.is-active[data-sidebar-side="right"], .st-layout-side.is-selected[data-side="right"]') !== null,
                      mirrored: !!(window.FlourishChromeState && window.FlourishChromeState.layout === "sidebar"),
                    };
                """,
                "args": [],
            },
        )["value"]
        check(
            "Fresh Settings page shows runtime layout and engine, not defaults",
            seeded["engine"] == "bing" and seeded["layout"] == "sidebar" and seeded["mirrored"] is True,
            repr(seeded),
        )
        client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": r"""
                    const sel = document.querySelector('select[data-key="engine"]');
                    sel.value = "ddg";
                    sel.dispatchEvent(new Event("change", {bubbles: true}));
                    return sel.value;
                """,
                "args": [],
            },
        )
        time.sleep(1.5)
        client.cmd("Marionette:SetContext", {"value": "chrome"})
        after_engine = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": r"""
                    return {
                      layout: document.documentElement.getAttribute("data-fl-layout"),
                      layoutPref: Services.prefs.getStringPref("finnos.layout.default", ""),
                      engine: JSON.parse(Services.prefs.getStringPref("finnos.ui.state", "{}")).engine || "",
                      vt: Services.prefs.getBoolPref("sidebar.verticalTabs", false),
                      revamp: Services.prefs.getBoolPref("sidebar.revamp", true),
                    };
                """,
                "args": [],
            },
        )["value"]
        launch_prefs = (Path(tmp_ctx.name) / "home" / ".config" / "finn" / "flourish-launch-prefs").read_text()
        check(
            "Changing engine in fresh Settings keeps sidebar layout",
            after_engine["layout"] == "sidebar"
            and after_engine["layoutPref"] == "sidebar"
            and after_engine["engine"] == "ddg"
            and after_engine["vt"] is True
            and after_engine["revamp"] is True
            and 'user_pref("finnos.engine.default", "ddg");' in launch_prefs,
            repr(after_engine),
        )

        # Classic layout must switch sidebar.revamp back off so the launcher rail disappears.
        client.cmd("Marionette:SetContext", {"value": "content"})
        client.cmd("WebDriver:Navigate", {"url": (chrome_dir / "settings.html").as_uri()})
        time.sleep(1.0)
        client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": "window.FlourishIPC.send({op:'state', state:{layout:'classic', compactMode:'off'}}); return true;",
                "args": [],
            },
        )
        time.sleep(1.5)
        client.cmd("Marionette:SetContext", {"value": "chrome"})
        classic = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": "return {layout: document.documentElement.getAttribute('data-fl-layout'), revamp: Services.prefs.getBoolPref('sidebar.revamp', true), vt: Services.prefs.getBoolPref('sidebar.verticalTabs', false)};",
                "args": [],
            },
        )["value"]
        check(
            "Classic layout disables sidebar.revamp (no launcher rail)",
            classic["layout"] == "classic" and classic["revamp"] is False and classic["vt"] is False,
            repr(classic),
        )

        # Classic horizontal tabs: pinned tabs must stay compact at the start.
        pinned = client.cmd(
            "WebDriver:ExecuteScript",
            {
                "script": r"""
                    const t = gBrowser.addTrustedTab("data:text/plain,finnos-pin-check");
                    gBrowser.pinTab(t);
                    const r = t.getBoundingClientRect();
                    const info = { width: Math.round(r.width), height: Math.round(r.height), pinned: t.pinned };
                    gBrowser.removeTab(t);
                    return info;
                """,
                "args": [],
            },
        )["value"]
        check(
            "Classic pinned tab stays compact (width <= 40px)",
            pinned["pinned"] is True and pinned["width"] <= 40 and pinned["height"] >= 30,
            repr(pinned),
        )
    finally:
        if client is not None:
            client.close()
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=5)
        tmp_ctx.cleanup()

    if failures:
        print(f"\nFAILED checks: {', '.join(failures)}", file=sys.stderr)
        return 1
    print(f"\nAll {passed} Marionette bridge checks PASSED (Firefox {expected_version}).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
