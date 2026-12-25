# Audit v2 — Flourish Quiet Glass (Zeilen-Audit + Fixes + Build + Live-Check)

Datum: 2026-12-25 · Repo: Floursih/flourish · Branch: feat/flourish-quiet-glass · Basis: Audit v1 (docs/AUDIT-2026-12-25-quiet-glass.md)

## Auftrag Phase 2
Vollstaendiges Zeilen-Audit (~21.600 Zeilen: src/, bridge/, scripts/, ui/, overlay/, design/, packaging/, config/, patches/), kritische Bugs fixen, App bauen, alle Test-/Live-Suiten laufen lassen, gebauten Fenster live pruefen. Nicht im Scope: fehlende native Fenster aus PLAN 12.10-12.30 neu bauen.

## Fixes (Working Tree, uncommitted — 60 Dateien, 496+/117-, plus untracked Parallel-Iteration)

### Sicherheit / Correctness
- XSS: Space-Namen und Tab-Titel per textContent (kein innerHTML mit Nutzerdaten). Live verifiziert: Space <svg onload=alert(1)> landet als reiner Text, kein SVG-Element im Header.
- Spaces-Menue: checked aus state.activeSpace, Aktivierung persistiert via FlourishState.update.
- Dead APIs: BrowserCommands.openTab() (war tabNew()), PlacesCommandHook.showPlacesOrganizer, about:history; Sidebar ueber sidebarMain.expanded statt collapse()/expand().
- Dialog-Enter bestaetigt nur explizite .fl-primary-Buttons; checkable Menue-Items schliessen nach Aktivierung.
- settings.js: Services.search.CHANGE_REASON.USER; Sanitizer String-Items ["history","cookies","cache"] (war stilles No-Op mit Luegen-Toast); privacy.clearOnShutdown_v2.cookiesAndStorage; DRM-Toggle media.eme.enabled; Reduce-Transparency "on"; generischer on*-Handler in h(); Search-Index-Dedupe.
- onboarding.js: SearchService-Reason gefixt.
- extensions.js: Lazy-Import ExtensionPermissions.sys.mjs, Emitter addon.policy?.extension, Perm internal:privateBrowsingAllowed; Clipboard navigator.clipboard.writeText + nsIClipboardHelper-Fallback; getInstallForFile(fp.file, "application/x-xpinstall", null, false).
- downloads.js: Retry makeUniquePath() Suffixe, await retry.start(), downloadView + removeView beim Unload, Datensatz bleibt bei removeData-Fehler (Fehler-Toast).
- store.js: fetch redirect:"error" + AbortSignal.timeout(15000); Pagination gehärtet; Icon-assertHost try/catch; nach Install extensionSlugs[addon.id]=slug via FlourishState.update. Zwischenfehler .set() -> ueberall update korrigiert, kein .set( mehr in Overlay/Runtime.
- FlourishState: extensionSlugs Array->Record mit cleanExtensionSlugs() (Migration, Cap 50, Keys <=128); activeSpace Default+Validierung; erst atomar schreiben, dann current=next.
- flourish-newtab.js: PrivateBrowsingUtils korrekt importiert; Scheme-Allowlist http/https (+exakt about:home); kein Google-Fallback.
- h()-Helper: html:-Branche (el.innerHTML=v) in settings/downloads/extensions/newtab entfernt (keine Aufrufer). Verbleibende innerHTML-Stellen nutzen nur statische SVG-Konstanten aus eigenem Code.
- SPDX-Header in 38 Dateien ergaenzt.

### Prefs / Policies / Patch 0003
- bridge/policies.json: OfferToSaveLogins:false, PasswordManagerEnabled:false, ExtensionUpdate:false, 10 gesperrte Preferences + 4 GMP-Locks = 14 Locks (12.19).
- Patch 0003: geordneter Default-Pref-Block in browser/app/profile/firefox.js aus docs/pref-audit.md inkl. #ifdef MOZ_WIDEVINE_EME flourish.drm.supported-Paar. Neu generiert, applied sauber.
- bridge/user.js: browser.ml.linkPreview.enabled=true wiederhergestellt (Stock AN, AI blocked; Peek ersetzt es nicht).
- bridge/flourish.cfg: Signon-Defaults false (kein Wieder-Aktivieren deaktivierter Prefs).

### Layout-Kompatibilitaet
Rust LayoutMode::as_str() persistiert Legacy "classic"/"sidebar" (+compact), parse() akzeptiert kanonisch top|side|compact + Aliase. Bridge cleanLayout mappt kanonisch->Legacy. Overlay Layer-C kanonisch via Aliase. UI-Attribut data-flourish-layout (live "top").

### Rust-Launcher
LayoutMode Top/Side/Compact; project_root() ueber exe.ancestors() statt nth(3); native_host Default gefixt.

### CSS (DESIGN Paragraph 5)
Focus-Ringe zweitonig (0 0 0 2px ground, 0 0 0 4px accent-ink) in chrome/window; Hover/Tab-Close/Toggle-Transitions entfernt (sofort; window.css Progress behaelt motion-fill); Tab-Gap 4px; .fl-toggle[disabled] 45%; .fl-search:focus-within-Ring; dialog.css var(--fl-dialog-width) + --fl-dialog-width:420px in tokens.json (sync-tokens regeneriert, --check PASS).

### Scripts
scripts/check.sh fuehrt jetzt test-overlay.py --clean mit FLOURISH_CLEAN (Default /tmp/opencode/ffsrc) aus. upstream/firefox-source ist gepatcht — clean Export noetig.

## Build (offline, Einschraenkung offengelegt)
- scripts/apply-overlay.sh upstream/firefox-source (71 Dateien)
- Patch 0003 old-only Reverse + neuer Apply
- MOZCONFIG=config/mozconfig.artifact ./mach build faster. Plain mach build (artifact install) schlaegt offline fehl ("no built artifacts found") — bekannte Einschraenkung.
- scripts/deploy-artifact-runtime.sh -> .runtime/x86_64/flourish/flourish (162.0.2)

## Live-Verifikation (Marionette, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1)
Profil /tmp/opencode/flourish-live-profileF, Port 2828, MarionetteClient aus test-bridge.py, SetContext chrome:
- data-fl-ready="true", Titel "Flourish Browser", chrome://browser/content/browser.xhtml, data-flourish-layout="top", #fl-menu-button/#fl-downloads-button/#fl-extensions-button vorhanden, FlourishState.get().layout="top", extensionSlugs Typ object.
- XSS-Live: Space <svg onload=alert(1)> -> Label text-only (children.length===0, evilSvgInHeader=False), Reset OK.
- Slugs-Roundtrip: {'uBlock0@raymondhill.net': 'ublock-origin'} persistiert.
- Settings via openWindow -> chrome://browser/content/flourish/settings.xhtml, 8 .fl-row, Suche vorhanden.
- Screenshot screenshots/quiet-glass/live-chrome.png (26.248 Bytes, untracked).
Hinweis: /tmp/opencode/live-check3.py nutzt altes .set (stales Testskript, nicht Produkt); aktuell live-check5.py mit update.

## Testergebnisse final
scripts/check.sh EXIT=0; sync-tokens.py --check PASS; test-tokens.py alle PASS; test-overlay.py alle PASS; cargo test --offline 15/15; test-bridge.py 48/48; test-ui.py 23/23; test-profile-sync.py 14/14; test-branding.py 7/7; test-native-host.py 9/9; FlourishState xpcshell 35 PASS.

## Noch offen P2/P3 (bewusst nicht in Phase 2 gebaut)
CSS: restliche ein-tonige Focus-Ringe (menu.css nur .fl-focus, dialog/window :focus vs :focus-visible); fehlende Press/Disabled/Selected-States (Tabs selected+hover Reihenfolge chrome.css:281-365, URLbar, .fl-sidebar-row, .fl-pill Marker, .fl-row.fl-selected nur Farbe, Icon-Buttons); Motion-Tokens fuer Hover-out/Press-out/Surface-close/Scrim ungenutzt; window.css 218 Roh-px -> Tokens; chrome.css:413 height:32px roh; 51 ungenutzte Tokens.
JS: Double-Init DOMContentLoaded+readyState; activeMenu Modul-Singleton; State-Observer kein Reload nach profile-after-change; viele stille catch{}; Dead Code (makeIcon, doppelte openAboutConfigGate/applyThemeAttrs, ungenutzte installed-map, ungenutzter FlourishUi-Import in store.js); keine AddonManager-Listener in extensions.js; Sync-Button faket Sync; Onboarding-Skip/Import-Checkboxen/uBlock wirkungslos; Reset unvollstaendig; FTL unverdrahtet; Hidden-Chrome-Selektoren #appMenu-popup/#sidebar-button existieren in 162 nicht; FlourishNewTab setzt newtabpage.enabled=false in beiden Branches (umgeht 12.10); WindowStartup Calls ausserhalb try; centersize fraglich.
Rust/Bridge/Scripts: Launcher-Prefs-Injection ohne Allowlist (main.rs:232-263); persisted_state rohe Einbettung (271-285); stille let _= Copy-Failures; unbekannte --options als URLs; ExitCode-Truncation; unescaped sed install-desktop.sh:57; build-artifact unbekannte Modi; package-runtime ohne ARCH-Validierung/Fehler schluckend/kein Desktop+Icon+NM-Manifest; verify-package grep sieht omni.ja nicht; check.sh jq unter set -e; deploy fixer tmp-Pfad; run-dev stille Skips; test-overlay hartcodiertes /tmp/opencode/ffsrc + widerspruechliche PASS; test-tokens schwacher Dark-Check; sync-tokens unescaped Description; CI nur main/PRs, ohne Overlay/Package-Tests; Desktop classic/sidebar Actions + packaging/icons fehlt; bridge.manifest sourcePatchesRequired:0 falsch; ui/userChrome.css Legacy noch im Repo (Cutover 12.29 offen); moz.build ohne MOZ_SRC_FILES/Actors (PLAN Paragraph 9); Brand-SVGs #2563EB vs Accent #0066DB; ~24 Icons vs ~35; viele Screenshot-Sets fehlen.

## Blockiert / Umgebung
Kein Test-Build obj-x86_64-linux-browser (mach test browser/components/flourish unmoeglich); xpcshell nur via .runtime mit LD_LIBRARY_PATH; artifact mach build offline kaputt (Workaround faster+deploy); libsecret-1 fehlt (12.23); kein Xvfb; Marionette chrome braucht MOZ_REMOTE_ALLOW_SYSTEM_ACCESS=1.

## Status
Working Tree uncommitted (70 Eintraege inkl. untracked Parallel-Iteration: FlourishAboutConfigChild/Parent, FlourishAboutRouting, FlourishRedirectChild/Parent, content/aboutconfig.css, hidden.xhtml, redirect.js/xhtml). PLAN Paragraph 0: Commit nur auf Operator-Anfrage. Plan-Checkboxen unveraendert (42x/109 offen) — Phase 2 waren Bugfixes, keine neuen Fenster.
