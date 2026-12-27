#!/usr/bin/env python3
"""Interactive UI checks for Flourish internal pages (MIT).

Launches the pinned headless Firefox runtime with an isolated profile and
exercises the own pages: settings, onboarding, new tab, error pages and the
download preview. Zero external Python dependencies.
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
    spec = importlib.util.spec_from_file_location("test_bridge", ROOT / "scripts" / "test-bridge.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--firefox", help="Path to Firefox binary")
    ap.add_argument("--profile-root", help="Directory for the temporary profile")
    args = ap.parse_args()

    tb = load_bridge_module()
    arch = platform.machine()
    if arch == "arm64":
        arch = "aarch64"
    ff = Path(args.firefox) if args.firefox else ROOT / ".runtime" / arch / "firefox" / "firefox"
    if not ff.is_file():
        print(f"FAIL  firefox binary not found: {ff}", file=sys.stderr)
        return 1

    port = tb.free_port()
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

    with tempfile.TemporaryDirectory(prefix="flourish-ui-test-", dir=args.profile_root) as td:
        profile = Path(td) / "profile"
        chrome = profile / "chrome"
        chrome.mkdir(parents=True)
        shutil.copy2(ROOT / "bridge" / "user.js", profile / "user.js")
        shutil.copy2(ROOT / "bridge" / "site-search.json", chrome / "site-search.json")
        for name in (
            "tokens.css", "theme.js", "userChrome.css", "userContent.css",
            "ipc.js", "bridge.html", "newtab.html", "newtab.css", "newtab.js",
            "settings.html", "settings.css", "settings.js",
            "onboarding.html", "onboarding.css", "onboarding.js",
            "error.html", "error.css", "error.js",
            "downloads.html", "downloads.css", "downloads.js",
        ):
            src = ROOT / "ui" / name
            if src.is_file():
                shutil.copy2(src, chrome / name)
        for folder in ("icons", "brand"):
            src = ROOT / "ui" / folder
            if src.is_dir():
                shutil.copytree(src, chrome / folder, dirs_exist_ok=True)
        with (profile / "user.js").open("a") as f:
            f.write(f'\nuser_pref("marionette.port", {port});\n')
            f.write('user_pref("browser.shell.checkDefaultBrowser", false);\n')

        env = dict(os.environ)
        env["HOME"] = str(Path(td) / "home")
        Path(env["HOME"]).mkdir()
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

            def nav(page):
                client.cmd("WebDriver:Navigate", {"url": (chrome / page).as_uri()})
                time.sleep(0.7)

            def js(script, args=None):
                return client.cmd("WebDriver:ExecuteScript", {"script": script, "args": args or []})["value"]

            # --- New Tab ---
            nav("newtab.html")
            nt = js(r"""
                return {
                  title: document.title,
                  canvas: !!document.getElementById("nt-canvas"),
                  favCount: document.querySelectorAll(".nt-tile").length,
                  placeholder: document.getElementById("nt-search-input")?.placeholder || "",
                  empties: !!document.getElementById("nt-fav-empty"),
                };
            """)
            check(
                "New Tab renders title and search",
                nt["title"] == "New Tab"
                and nt["canvas"]
                and nt["favCount"] >= 4
                and nt["placeholder"].startswith("Search ")
                and nt["empties"],
                repr(nt),
            )
            check("New Tab starts with four favorites", nt["favCount"] == 4, str(nt["favCount"]))
            added = js(r"""
                document.getElementById("nt-add-toggle").click();
                const err = document.getElementById("nt-form-error");
                document.getElementById("nt-pin-label").value = "Example";
                document.getElementById("nt-pin-url").value = "not a url";
                document.getElementById("nt-add-form").dispatchEvent(new Event("submit", {bubbles:true, cancelable:true}));
                const invalidShown = !err.hidden;
                document.getElementById("nt-pin-url").value = "https://example.org";
                document.getElementById("nt-add-form").dispatchEvent(new Event("submit", {bubbles:true, cancelable:true}));
                return {invalidShown, count: document.querySelectorAll(".nt-tile").length, hidden: document.getElementById("nt-add-form").hidden};
            """)
            check("New Tab favorite form validates and adds", added["invalidShown"] and added["count"] == 5 and added["hidden"], repr(added))
            removed_all = js(r"""
                let guard = 0;
                while (document.querySelector(".nt-tile-remove") && guard < 20) {
                  document.querySelector(".nt-tile-remove").click();
                  guard += 1;
                }
                return {count: document.querySelectorAll(".nt-tile").length, empty: !document.getElementById("nt-fav-empty").hidden};
            """)
            check("New Tab shows empty state when favorites are removed", removed_all["count"] == 0 and removed_all["empty"], repr(removed_all))

            # --- Settings ---
            nav("settings.html")
            st = js(r"""
                const navs = document.querySelectorAll(".st-nav-item");
                const controls = document.querySelectorAll("select[data-key], input.st-input[data-key], .st-switch[data-key], input[type='range'][data-key]");
                const unnamed = Array.from(controls).filter((el) => !el.getAttribute("aria-label") && !el.labels?.length && !el.textContent.trim()).length;
                const panes = [];
                navs.forEach((b) => {
                  b.click();
                  panes.push(document.querySelector(".st-pane.is-active")?.id);
                });
                document.querySelector('.st-nav-item[data-pane="general"]').click();
                return {navCount: navs.length, panes, unnamed};
            """)
            check("Settings exposes 11 searchable panes", st["navCount"] == 11 and len(set(st["panes"])) == 11, str(st["navCount"]))
            check("Settings controls all have accessible names", st["unnamed"] == 0, str(st["unnamed"]))
            st2 = js(r"""
                const search = document.getElementById("st-search");
                search.value = "downloads";
                search.dispatchEvent(new Event("input", {bubbles:true}));
                const visibleNav = Array.from(document.querySelectorAll(".st-nav-item")).filter((b) => !b.hidden).map((b) => b.dataset.pane);
                search.value = "";
                search.dispatchEvent(new Event("input", {bubbles:true}));
                const sw = document.querySelector('.st-switch[data-key="smoothScroll"]');
                const before = sw.getAttribute("aria-checked");
                sw.click();
                const after = sw.getAttribute("aria-checked");
                const layout = document.querySelector('.st-layout-option[data-layout="sidebar"]');
                layout.click();
                const selected = document.querySelector('.st-layout-option.is-selected')?.dataset.layout;
                const handle = document.getElementById("st-split-handle");
                handle.focus();
                handle.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowRight", bubbles: true}));
                const splitFlex = document.getElementById("st-split-left").style.flex;
                const sample = document.getElementById("st-sample-link");
                const card = document.getElementById("st-preview-card");
                const wasOpen = card.classList.contains("is-open");
                sample.click();
                const toggled = card.classList.contains("is-open") !== wasOpen;
                return {visibleNav, before, after, selected, splitFlex, toggled};
            """)
            check("Settings search narrows categories", "downloads" in st2["visibleNav"] and "general" not in st2["visibleNav"], repr(st2["visibleNav"]))
            check("Settings switch updates state", st2["before"] == "true" and st2["after"] == "false", f"{st2['before']}->{st2['after']}")
            check("Settings layout picker switches to Sidebar", st2["selected"] == "sidebar", str(st2["selected"]))
            check("Settings split divider supports keyboard", st2["splitFlex"] and "55%" in st2["splitFlex"], str(st2["splitFlex"]))
            check("Settings link preview demo toggles", st2["toggled"] is True)
            json_export = js(r"""
                const clicks = [];
                const origClick = HTMLAnchorElement.prototype.click;
                HTMLAnchorElement.prototype.click = function(){ clicks.push({download:this.download, href:this.href.startsWith('blob:')}); };
                document.getElementById("st-export-json").click();
                HTMLAnchorElement.prototype.click = origClick;
                return clicks;
            """)
            check("Settings JSON export creates a download", json_export and json_export[0]["download"] == "flourish-settings.json", repr(json_export))

            # --- Onboarding ---
            nav("onboarding.html")
            ob = js(r"""
                const side = document.querySelector('.ob-card[data-layout="sidebar"]');
                side.click();
                const selected = document.querySelector('.ob-card.is-selected')?.dataset.layout;
                const status = document.getElementById("ob-status")?.textContent || "";
                side.dispatchEvent(new KeyboardEvent("keydown", {key: "ArrowLeft", bubbles: true}));
                const afterKey = document.querySelector('.ob-card.is-selected')?.dataset.layout;
                return {selected, status, afterKey, copyBtn: !!document.getElementById("ob-copy")};
            """)
            check("Onboarding switches layout and keeps status in sync", ob["selected"] == "sidebar" and "Sidebar" in ob["status"], repr(ob))
            check("Onboarding supports arrow-key selection", ob["afterKey"] == "classic", str(ob["afterKey"]))
            check("Onboarding no longer exposes a CLI command", ob["copyBtn"] is False)
            ob2 = js(r"""
                const steps = Array.from(document.querySelectorAll(".ob-step"));
                const panels = Array.from(document.querySelectorAll(".ob-panel"));
                const back = document.getElementById("ob-back");
                const visibleBefore = steps.map(s => !s.hidden);
                document.getElementById("ob-next").click();
                const afterNext = {step: window.__flourishOnboarding.step(), visible: steps.map(s => !s.hidden), panels: panels.map(p => !p.hidden), backDisabled: back.disabled, label: document.getElementById("ob-next-label").textContent};
                document.getElementById("ob-back").click();
                const afterBack = {step: window.__flourishOnboarding.step(), backDisabled: back.disabled};
                const stored = JSON.parse(localStorage.getItem("flourish.settings.v2") || "{}");
                return {count: steps.length, panels: panels.length, visibleBefore, afterNext, afterBack, storedLayout: stored.layout};
            """)
            check("Onboarding keeps six steps and panels in the DOM", ob2["count"] == 6 and ob2["panels"] == 6 and ob2["visibleBefore"].count(True) == 1 and ob2["visibleBefore"][0] is True, repr(ob2["visibleBefore"]))
            check("Onboarding Next and Back advance the step in sync", ob2["afterNext"]["step"] == 1 and ob2["afterNext"]["visible"][1] is True and ob2["afterNext"]["panels"][1] is True and ob2["afterNext"]["backDisabled"] is False and ob2["afterBack"]["step"] == 0 and ob2["afterBack"]["backDisabled"] is True, repr(ob2))
            check("Onboarding persists the chosen layout in settings", ob2["storedLayout"] == "classic", repr(ob2["storedLayout"]))

            # --- Error page ---
            client.cmd("WebDriver:Navigate", {"url": (chrome / "error.html").as_uri() + "?type=dns&preview=1"})
            time.sleep(0.7)
            er = js(r"""
                const links = document.querySelectorAll(".er-sw-btn");
                const before = document.getElementById("er-title").textContent;
                const dns = document.querySelector('.er-sw-btn.is-active')?.textContent || "";
                return {count: links.length, before, dns, host: document.getElementById("er-host").textContent, time: document.getElementById("er-time").textContent, code: document.getElementById("er-code").textContent, copyLabel: document.getElementById("er-copy").textContent};
            """)
            check("Error page previews all ten states", er["count"] == 10 and er["before"] == "Server not found", f"{er['count']} / {er['before']}")
            check("Error page details avoid placeholder dashes", er["host"] not in ("", "—") and er["time"] not in ("", "—"), repr(er))
            check("Error page copy control has a label", er["copyLabel"] == "Copy details", repr(er["copyLabel"]))

            # --- Downloads preview ---
            nav("downloads.html")
            dl = js(r"""
                const countAll = document.querySelectorAll(".dl-row").length;
                const search = document.getElementById("dl-search");
                search.value = "pdf"; search.dispatchEvent(new Event("input", {bubbles:true}));
                const countPdf = document.querySelectorAll(".dl-row").length;
                search.value = ""; search.dispatchEvent(new Event("input", {bubbles:true}));
                document.querySelector('.dl-filter[data-filter="active"]').click();
                const countActive = document.querySelectorAll(".dl-row").length;
                document.querySelector('.dl-filter[data-filter="all"]').click();
                document.getElementById("dl-delete-dialog").close();
                const badge = !!document.querySelector(".dl-preview-badge");
                const before = document.querySelectorAll(".dl-row").length;
                document.getElementById("dl-clear-completed").click();
                const after = document.querySelectorAll(".dl-row").length;
                const mode = document.getElementById("dl-mode-toggle");
                mode.click();
                const compact = document.getElementById("dl-surface").classList.contains("is-compact");
                return {countAll, countPdf, countActive, badge, before, after, compact};
            """)
            check("Downloads search and filters work", dl["countAll"] == 5 and dl["countPdf"] == 1 and dl["countActive"] == 3, repr(dl))
            check("Downloads marks itself as preview", dl["badge"] is True)
            check("Downloads clear completed removes only completed rows", dl["after"] == dl["before"] - 1, f"{dl['before']}->{dl['after']}")
            check("Downloads compact view toggles", dl["compact"] is True)

            # --- Mobile overflow check ---
            client.cmd("Marionette:SetContext", {"value": "chrome"})
            client.cmd("WebDriver:ExecuteScript", {"script": "window.resizeTo(420, 820); return true;", "args": []})
            time.sleep(0.4)
            client.cmd("Marionette:SetContext", {"value": "content"})
            overflow = []
            for page in ("newtab.html", "settings.html", "onboarding.html", "error.html", "downloads.html"):
                nav(page)
                info = js(r"return {sw: document.documentElement.scrollWidth, iw: window.innerWidth};")
                if info["sw"] > info["iw"] + 1:
                    overflow.append((page, info))
            check("Own pages have no horizontal overflow at 420px", not overflow, repr(overflow))
        except Exception as exc:
            print(f"FAIL  UI test exception: {exc}", file=sys.stderr)
            failures.append("ui-test-exception")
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
        print(f"\nFAILED UI checks: {', '.join(failures)}", file=sys.stderr)
        return 1
    print(f"\nAll {passed} UI interaction checks PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
