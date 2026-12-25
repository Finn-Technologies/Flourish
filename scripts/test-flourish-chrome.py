#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Live Marionette checks for the Quiet Glass Layer C chrome (no test build needed)."""
import argparse, importlib.util, os, platform, socket, subprocess, sys, tempfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("tb", ROOT / "scripts" / "test-bridge.py")
tb = importlib.util.module_from_spec(spec); spec.loader.exec_module(tb)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--firefox")
    ap.add_argument("--profile-root")
    args = ap.parse_args()
    arch = "aarch64" if platform.machine() == "arm64" else platform.machine()
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "flourish" / "flourish"
    if not ff.is_file():
        print(f"FAIL runtime missing: {ff}"); return 1
    port = tb.free_port()
    tmp = tempfile.TemporaryDirectory(prefix="fl-chrome-test-", dir=args.profile_root)
    profile = Path(tmp.name) / "profile"; profile.mkdir(parents=True)
    home = Path(tmp.name) / "home"; home.mkdir()
    state = {"version": 2, "layout": "top", "spaces": [{"id": "s1", "name": "Work", "color": "blue", "userContextId": None}]}
    (profile / "flourish-state.json").write_text(__import__("json").dumps(state))
    (profile / "user.js").write_text(f'user_pref("marionette.port", {port});\nuser_pref("browser.startup.page", 0);\nuser_pref("browser.aboutwelcome.enabled", false);\n')
    env = dict(os.environ); env["HOME"] = str(home); env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] = "1"
    proc = subprocess.Popen([str(ff), "--no-remote", "--marionette", "--profile", str(profile), "about:blank"], env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    passed = 0; failed = 0
    def check(cond, name):
        nonlocal passed, failed
        if cond: passed += 1; print(f"PASS  {name}")
        else: failed += 1; print(f"FAIL  {name}", file=sys.stderr)
    try:
        c = tb.MarionetteClient("127.0.0.1", port, timeout=40)
        c.cmd("WebDriver:NewSession", {}); c.cmd("Marionette:SetContext", {"value": "chrome"})
        time.sleep(1.5)
        def ev(s): return c.cmd("WebDriver:ExecuteScript", {"script": s, "args": []}).get("value")
        check(ev("return document.documentElement.getAttribute('data-fl-ready') === 'true'"), "window ready attributes")
        check(ev("return ['fl-downloads-button','fl-extensions-button','fl-spaces-button','fl-split-button','fl-menu-button'].every(id => !!document.getElementById(id))"), "toolbar buttons present")
        ev("document.getElementById('fl-menu-button').doCommand ? document.getElementById('fl-menu-button').doCommand() : document.getElementById('fl-menu-button').click(); return true;")
        time.sleep(0.3)
        labels = ev("var m=document.getElementById('fl-app-menu'); return m?[...m.querySelectorAll('.fl-menu-label')].map(e=>e.textContent):[];")
        check("New tab" in labels and "Settings" in labels and "No Help" not in labels, "application menu labels")
        ev("var m=document.getElementById('fl-app-menu'); if(m) m.remove(); return true;")
        ev("gBrowser.fixupAndLoadURIString('about:preferences#privacy',{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()}); return true;")
        time.sleep(1.0)
        check(ev("var w=Services.wm.getMostRecentWindow('flourish-settings'); return !!(w && w.location.href.includes('pane=privacy'));"), "about:preferences#privacy routes to Privacy & Data")
        ev("var w=Services.wm.getMostRecentWindow('flourish-settings'); if(w) w.close(); return true;")
        ev("var t=gBrowser.addTab('about:downloads',{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()}); gBrowser.selectedTab=t; return true;")
        time.sleep(1.0)
        check(ev("return !!Services.wm.getMostRecentWindow('flourish-downloads');"), "addTab about:downloads safety net opens Downloads")
        ev("var w=Services.wm.getMostRecentWindow('flourish-downloads'); if(w) w.close(); return true;")
        ev("gBrowser.fixupAndLoadURIString('about:firefoxview',{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()}); return true;")
        time.sleep(0.8)
        check(ev("return gBrowser.selectedBrowser.currentURI.spec === 'about:flourish-hidden' && gBrowser.selectedBrowser.contentDocument.body.innerText.includes('This internal page is not offered in Flourish.');"), "hidden page copy")
        ev("gBrowser.fixupAndLoadURIString('about:blank',{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()}); return true;")
        time.sleep(0.3)
        ev("gBrowser.fixupAndLoadURIString('about:config',{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()}); return true;")
        time.sleep(0.5)
        check(ev("var d=document.querySelector('.fl-dialog'); return !!(d && d.querySelector('.fl-dialog-title').textContent === 'Open advanced preferences?');"), "about:config gate dialog")
        ev("var b=document.querySelector('.fl-dialog .fl-primary'); if(b) b.click(); return true;")
        time.sleep(1.0)
        check(ev("return gBrowser.selectedBrowser.currentURI.spec === 'about:config' && !!document.getElementById('fl-advanced-warning');"), "confirm loads about:config with warning strip")
        ev("gBrowser.reload(); return true;"); time.sleep(0.7)
        check(ev("return !document.querySelector('.fl-dialog');"), "reload does not re-prompt")
        ev("gBrowser.fixupAndLoadURIString('about:blank',{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()}); return true;"); time.sleep(0.3)
        ev("gBrowser.fixupAndLoadURIString('about:config',{triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()}); return true;"); time.sleep(0.4)
        check(ev("return !!document.querySelector('.fl-dialog');"), "leaving and returning re-prompts")
        ev("var b=document.querySelector('.fl-dialog .fl-button:not(.fl-primary)'); if(b) b.click(); return true;")
        ev("var tab=gBrowser.selectedTab; tab.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:80,clientY:20})); return true;")
        time.sleep(0.2)
        check(ev("var m=document.getElementById('fl-tab-menu'); return !!(m && [...m.querySelectorAll('.fl-menu-label')].some(e=>e.textContent==='Auto-close timer...'));"), "tab context menu items")
        ev("var m=document.getElementById('fl-tab-menu'); if(m){var it=[...m.querySelectorAll('.fl-menu-item')].find(x=>x.textContent.includes('Auto-close')) ; it.click();} return true;")
        time.sleep(0.2)
        ev("var b=document.querySelector('.fl-dialog .fl-primary'); if(b) b.click(); return true;")
        time.sleep(0.2)
        check(ev("return !!gBrowser.selectedTab.getAttribute('data-fl-timer');"), "auto-close timer badge attribute")
        ev("document.getElementById('fl-split-button').doCommand ? document.getElementById('fl-split-button').doCommand() : document.getElementById('fl-split-button').click(); return true;")
        time.sleep(0.4)
        check(ev("return (gBrowser.splitViews || []).length === 1;"), "split view created")
        c.cmd("WebDriver:DeleteSession", {})
        print(f"All {passed} Quiet Glass chrome checks PASSED." if failed == 0 else f"{passed} passed, {failed} failed.")
        return 0 if failed == 0 else 1
    finally:
        proc.terminate()
        try: proc.wait(timeout=10)
        except Exception: proc.kill()

if __name__ == "__main__":
    raise SystemExit(main())
