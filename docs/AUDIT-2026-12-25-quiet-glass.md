# Flourish Quiet Glass — Audit (PLAN.md + DESIGN.md)

- Audit-Datum: 2026-12-25
- Geprüfter Baum: Floursih/flourish, Branch feat/flourish-quiet-glass (HEAD 819a715), plus uncommittete Änderungen
- Methode: PLAN.md Abschnitt 12 chronologisch (12.1 bis 12.30), DESIGN.md Abschnitte 1-9, Code-/Test-/Screenshot-Abgleich. Keine Umsetzung, keine Codeänderung durch diesen Audit (nur dieser Bericht wurde neu geschrieben).
- Live ausgeführt: sync-tokens --check, test-tokens.py, test-overlay.py, cargo test --offline (15), check.sh, test-bridge.py (48), test-ui.py (23), test-profile-sync.py (14), test-branding.py (7), test-native-host.py (9), FlourishState-xpcshell (35). Alle grün — siehe Caveats in Abschnitt 5.

## 1. Gesamturteil

Der Plan ist zu etwa einem Viertel umgesetzt. Phase 0 (12.1-12.5) und 12.6 sind belegt fertig. 12.7 ist zur Hälfte fertig (committed: Wiring; uncommitted im Baum: FlourishUi/Layout/Hidden-Chrome-Tabelle und CSS-Ausbau für 12.9). Ab 12.8 ist im Plan nichts abgehakt — und im Code fehlt für 12.10-12.30 fast alles bis auf die alten HTML-Prototypen unter ui/.

| Phase | Tasks | Abgehakt | Befund |
| :--- | :--- | :--- | :--- |
| Phase 0 | 12.1-12.5 | 28/28 | Fertig, Change-Notes 12.1-12.5 vorhanden |
| Phase 1 | 12.6-12.9 | 12.6 fertig (5/5), 12.7 teilweise (3/6), 12.8/12.9 offen | State fertig; Layout/UI/CSS nur uncommitteter Arbeitsstand |
| Phase 2 | 12.10-12.17 | 0 | Keine nativen Fenster/Module |
| Phase 3 | 12.18-12.19 | 0 | Branding nur teilweise (Patch 0002), DRM gar nicht verdrahtet |
| Phase 4 | 12.20-12.28 | 0 | Downloads/Extensions/Store/Vault/Import/Onboarding/Settings/Sync/Control fehlen als native Flächen |
| Phase 5 | 12.29 | 0 | Cutover nicht gemacht; Prototypen + Bridge sind noch der einzige funktionierende Pfad |
| Phase 6 | 12.30 | 0 | Packaging/Lizenz-Gates nur als Erstversion (12.5) |

Checkbox-Bilanz in PLAN.md: 36 erledigt, 115 offen.

## 2. Chronologischer Abgleich (12.1 bis 12.30)

### Phase 0

- 12.1 Baseline: Fertig. docs/change-notes/12.1-baseline.md belegt Base-Kopf (Plan-Pin 7c65296 unter eed494d fortgeschrieben, Abweichung begründet), alle fünf Live-Suiten grün, fehlende Host-Tools (libsecret-1 fehlt, kein Xvfb, kein Test-Build) sind gegen blockierte Tasks vermerkt.
- 12.2 Pref-/Policy-Audit: Fertig. docs/pref-audit.md mit Tabellen A/B/C + Hook-Liste; drei nicht existierende Pref-Namen wurden in PLAN.md korrigiert. Aber: Die dort festgelegte single ordered default-pref list für Patch 0003 und die Lock-Liste für distribution/policies.json sind noch nicht umgesetzt (Bug P1-1/P1-2).
- 12.3 Tokens: Fertig. design/tokens.json (102 Tokens) zu sync-tokens.py zu tokens.css + ui/tokens; Lint + Negativtest belegt. DESIGN Abschnitte 2/3/4/5 sind hier am vollständigsten erfüllt. Kleinigkeit: Der uncommittete Token tabstrip-height-compact (32px) steht in tokens.json + generierten CSS, ist in DESIGN 4.2 aber nur als Fließtext genannt — sollte in DESIGN 4.2 als Token nachgezogen werden.
- 12.4 Split-View-Capability: Fertig mit ehrlichem Vorbehalt. Signaturen/Hooks/Geometrie in docs/split-view-162.md belegt; Live-Probe 2/3/4 Panes ist not run (kein Test-Build). Plan-konform dokumentiert, blockiert aber 12.16.
- 12.5 Overlay/Build-Scaffolding: Fertig. apply-overlay.sh, test-overlay.py, Patch 0003, Fonts (Fixel WOFF2 selbst konvertiert, OFL mitgeliefert), Launcher-Lookup flourish vor firefox. Makel: Voller mach build (artifact install) lief offline nicht — mach build faster + kopiertes obj-artifact-Binary wurde benutzt und offengelegt. Screenshot 12.5-artifact-launch.png existiert.

### Phase 1

- 12.6 FlourishState v2: Fertig. FlourishState.sys.mjs (505 Zeilen) mit Queue, atomarem Write, Validierung/Clamping, Unknown-Key-Erhalt, Migration, Corrupt-/Newer-Backup; xpcshell-Test (35 Checks) in diesem Audit erneut grün gelaufen. Browser-Start-Bedingung wurde erst in 12.7 eingelöst (Note sagt das korrekt). 1 Typ-Bug siehe P2-1.
- 12.7 Chrome-Wiring + Primitives: Teilweise — hier driftet der Baum am stärksten vom Plan ab:
  - Committed: Browser lädt tokens/chrome/menu/dialog.css + FlourishWindowStartup.mjs als Module; data-flourish-layout/data-fl-theme/data-fl-transparency/data-fl-ready; FTL-Registrierung ohne Stock-Listen-Edit; Re-Apply auf change + Unload-Cleanup.
  - Nur im Working Tree (uncommitted): FlourishUi.sys.mjs (451 Zeilen, untracked), FlourishLayout.sys.mjs (103 Zeilen, untracked), applyHiddenChrome-Tabelle in FlourishWindowStartup.mjs, volle chrome.css (553 Zeilen statt 3 Zeilen committed), menu.css/dialog.css ausgebaut, jar.mn um Layout+Ui erweitert. Ein sauberer Checkout von HEAD baut deshalb ein anderes Produkt als der lokale Baum — die Live-Suiten laufen gegen .runtime/ (gebaut/gepatcht), nicht gegen HEAD allein. Wichtigster Prozess-Befund.
  - Fehlt: test_flourishUi.js / test_flourishWindow.js (in PLAN.md korrekt offen; kein Test-Build auf dem Host).
  - FTL-Parität: flourish.ftl hat 2 Strings (App-Name, Experimental build). FlourishUi nimmt Labels als JS-Parameter entgegen; ohne FTL-IDs ist die Grenze UI copy only from flourish.ftl (PLAN 12.7) nicht einlösbar. Es gibt schlicht noch keine Aufrufer.
- 12.8 Layout-Modi: Nicht abgehakt, im Baum halb vorhanden:
  - FlourishLayout.sys.mjs implementiert set/get/apply/setCollapsed + Observer-Broadcast + Alias-Normalisierung classic zu top, sidebar zu side. Aber: Launcher kennt nur classic|sidebar (src/main.rs lehnt alles andere ab; kein top|side|compact, keine stillen Aliase) — die geforderte Launcher-Änderung fehlt komplett.
  - Stock-Vertical-Tabs-API wurde angenommen (SidebarController.show("viewTabsSidebar") / .hide()), aber nicht gegen 162.0.2 verifiziert und nicht mit Dateiname/Zeile belegt (Plan verlangt das ausdrücklich).
  - Compact-Geometrie 32/28/44/36: CSS-Regeln existieren für Strip (32 via neuem Token), Tab (28), Toolbar (44) — aber die 36px Address-Field-Höhe im Compact-Modus ist nicht als Regel vorhanden (nur generisch min-height 36px für #urlbar), und keine Messung aus einem Live-Fenster liegt vor. Screenshots 12.8-layout-{top,side,compact}.png fehlen.
  - Test test_flourishLayout.js fehlt.
- 12.9 Quiet-Glass-Restyle: Nicht abgehakt, im Baum weit fortgeschritten, aber ungenügend gegen DESIGN 9 abgenommen:
  - chrome.css deckt einen Großteil von DESIGN 7.1-7.5 ab (Tabs, Toolbar, URL-Bar, Dropdown, Panels, Find-Bar, Notifications, Tooltip, Focus, Disabled, Reduced-Transparency/-Motion, Forced-Colors). Fehlt u. a.: explizite Press-Wash-Zustände für Toolbar-Buttons (nur :active auf #nav-bar-Buttons), Zero-Duration für Tab-Selection/Hover als Regel, 200%-Zoom-/Mindestfenster-Nachweis (DESIGN 9), Dark-Screenshot-Paar 12.9-chrome-{light,dark}.png fehlt.
  - Glass-Regel verletzt (DESIGN 1.1/9): --panel-background: var(--fl-glass-panel) global auf panel/menupopup — damit erbt jedes Stock-Popup Glass. DESIGN erlaubt Glass nur für Menüs/Dropdowns/Popovers/Command-Palette/Notifications/Dialog-Frame. Stock-Tooltip ist korrekt solid (--fl-tile).
  - Fokus-Ring: #nav-bar button:focus-visible nutzt outline 2px solid accent-ink; offset 2px — DESIGN verlangt zweiteiligen Ring (2px Ground-Gap + 2px Ring) bzw. auf gefüllten Flächen Weiß-Innen. URL-Bar macht es richtig (box-shadow 0 0 0 2px ground, 0 0 0 4px accent), generische Toolbar-Regel nicht.
  - menu.css/dialog.css (uncommitted) brauchbar, aber: Dialog-Breite Default 420px ist DESIGN 7.11-konform (Confirmation dialog 420px wide), Plan-Task 12.7 schrieb aber 360/400px content widths — PLAN vs. DESIGN widersprechen sich; DESIGN ist Wahrheitsquelle, also ist 420 richtig und Task-Zeile falsch. In PLAN.md korrigieren.
  - Test-Loch im Token-Lint (Bug P1-3): Uncommittete Anpassung in test-tokens.py nimmt jeden box-shadow-Treffer ohne Ziffer aus — damit rutschen künftig auch echte Literal-Schatten durch, solange sie keine Ziffer enthalten.

### Phase 2 (12.10-12.17) — alles offen, Prototypen statt native Flächen

- 12.10 Clean New Tab: Kein FlourishNewTab.sys.mjs, keine Actors, kein about:flourish-newtab, kein Patch 0005. Läuft: alter HTML-Prototyp ui/newtab.html über Layer-B-Bridge (Bridge-Test: Ctrl+T AboutNewTab routed to Flourish newtab.html). Prototyp hat vier Favoriten, Placeholder Search DuckDuckGo or enter an address und Formular — DESIGN verlangt genau ein 36px-Feld Search or enter an address, keine Engine-Nennung, Pins mit Undo, kein History-Read in Private. Auch Prototyp erfüllt Ziel-Spec nicht.
- 12.11 About-Routing/Hidden/Advanced-Gate: Kein FlourishAboutRouting, kein Patch 0004, keine Redirect-/Hidden-Seiten, kein about:config-Gate. Bridge routed about:preferences auf Prototyp-Settings-HTML — funktional vorhanden, aber weder Fenster noch Gate noch Hidden-Copy. Riskanteste Lücke, weil Tür zu allen späteren Fenstern.
- 12.12 App-Menü/Command-Bar/Shortcuts: Kein FlourishAppMenu, kein FlourishCommandProvider (>-Kommandos), kein FlourishShortcuts. Stock-#appMenu-popup ist im uncommitteten Stand nur versteckt, aber es gibt kein Flourish-Menü als Ersatz — Nutzer verliert Zugang zu Bookmarks/History/Add-ons über das Menü (Bug P0-2).
- 12.13 Tab-/Page-Menüs + Peek: Keine Menü-Modelle, kein FlourishPeek. Stock-Kontextmenüs laufen unverändert. Peek komplett neu zu bauen inkl. Sandbox-Flags gegen nsSandboxFlags.h; nichts davon existiert.
- 12.14 Spaces: Nur Datenmodell (in FlourishState) vorhanden. Kein FlourishSpaces, keine ContextualIdentity-Erzeugung, kein Switcher, kein 8%-Sidebar-Tint im Stock-Strip (nur Tokens + Dot-Klasse). State sieht Spaces vor, UI kennt sie nicht.
- 12.15 Live Folders/Add-to-Folder/Tab-Search: Kein Modul. Alte Prototyp-Pins (~/.config/finn/flourish-pins.tsv, Rust) und Bridge-State sind Ist-Stand; von live folders mit SessionStore.setCustomTabValue ist nichts gebaut.
- 12.16 Split-View-Manager: Kein FlourishSplitView, Patch 0006 existiert nicht (Series endet bei 0003). Stock 2-Pane-Split über Bridge bleibt Ist-Stand; 3/4 Panes sind ohne 0006 nach 12.4-Prognose geometrisch kaputt.
- 12.17 Auto-Close-Timer: Kein FlourishTimer, kein Badge, kein Dialog, kein Wake-Lock.

### Phase 3 (12.18-12.19)

- 12.18 Branding komplett: Zur Hälfte über Patch 0002 abgedeckt (Titel Flourish Browser, resource://flourish-brand/-Illustrationen, about:preferences-Pane) — 7 Branding-Live-Checks grün. Aber Patch 0007, sync-branding-assets.py, audit-branding.py, FlourishAbout, Launcher-Hilfe/Desktop-Aktionen layout-top/side, Wordmark-Rename flourish-wordmark.svg fehlen alle. Marken-Asset ui/brand/flourish-mark.svg und zwei Error-Illustrationen nutzen noch #2563EB (altes Blau) statt --fl-accent #0066DB — DESIGN 6 verlangt Umfärbung über Accent-Token. Sichtbar falsches Blau im Logo.
- 12.19 DRM: Kein FlourishDrm, kein test-flourish-drm.py, keine docs/drm-verification.md, kein flourish.drm.supported-Pref in Patch 0003. bridge/policies.json enthält keine GMP-/EME-Politik (keine media.*-Keys). Bridge setzt drmEnabled/media.eme.enabled (alter Pfad), aber nicht die Plan-Settings (Layer-C-Defaults + Lock der vier GMP-Prefs + aarch64-False-Zweig). DRM weder als Lock noch als Toggle verifiziert.

### Phase 4 (12.20-12.28)

- 12.20 Downloads: Nicht als native Fläche; Prototyp ui/downloads.html ist explizit Preview (UI-Test: Downloads marks itself as preview). Plan verlangt Downloads.ALL-Fenster ohne Pause, mit Retention, Undo, Retry (retry). Alles offen.
- 12.21 Extensions + gebündeltes uBlock: Kein FlourishExtensions, kein distribution/-Baum, kein fetch-ublock.py, keine XPI/Manifest/Texte. Einzige uBlock-Referenz ist die allowlistete GPL-Erwähnung im Overlay-Test (gewollt, kein Verstoß — aber kein gebündeltes Produkt). Stock about:addons mit Restyling bleibt Ist-Zustand.
- 12.22 Store: Kein FlourishStore/FlourishStoreApi, kein test-store-api.py, keine Fixtures. AMO-API-Sperre (nur addons.mozilla.org/addons.cdn.mozilla.net, credentials omit, redirect error, 15s) ungebaut.
- 12.23 Vault/Keyring: native/ existiert nicht. Host-Tool libsecret-1 fehlt laut 12.1 (dokumentiert). Sign-on-Abschaltung (signon.rememberSignons=false etc. + Policy-Locks) ist in bridge/policies.json nicht gesetzt — dort steht OfferToSaveLogins: true (Stock-Verhalten), was dem Plan direkt widerspricht (P1-2). Heute könnte Firefox Logins anbieten und in logins.json speichern, während Plan Copy-only-Vault fordert.
- 12.24 Import: Kein Registry-, kein Dialog-Modul. Bridge hat kein Import.
- 12.25 Onboarding: Nicht als native Fläche; Prototyp ui/onboarding.html (ein Screen, Classic/Sidebar-Wahl) über Bridge. Plan verlangt drei Screens mit exakter Copy, sofortigem Anwenden, uBlock-Queue. Nichts gebaut; maybeOpenOnFirstWindow fehlt (State-Felder onboardingCompletedAt etc. vorbereitet).
- 12.26 Settings-Fenster: Kein natives Fenster; Prototyp ui/settings.html mit 11 Panes über Bridge. Prototyp ist gegen DESIGN 7.15 zu alt: Er bietet Custom Accent/Radius/Gap/Density/Font-Scale/Compact an (Bridge-Test: Settings state applies custom accent + radius inline) — Plan verlangt ausdrücklich Entfernen dieser Arbitrary-Geometry-Controls.
- 12.27 Sync: Kein Modul, keine Envelope, keine Merge-Regeln. State-Key sync ist leeres Gerüst.
- 12.28 Local Control: native/control/ fehlt; flourish.control.enabled existiert nirgends. Optional, nicht kritisch.

### Phase 5/6

- 12.29 Cutover: Bridge (Layer B) schreibt und routed weiter; Prototypen sind Produktpfad. Zwei State-Writer nebeneinander: Bridge zu ~/.config/finn/flourish-state.json (und Launcher-Pins/Profile-Sync) und FlourishState zu <profile>/flourish-state.json. Plan verlangt ab Cutover genau einen Writer mit --flourish-legacy-bridge-Fallback; heute ist Gegenteil Normalpfad.
- 12.30 Packaging/Lizenzen: Über 12.5-Erstversion hinaus nichts. package-runtime.sh/verify-package.sh existieren und laufen (Hash, keine Symlinks) — aber: kein flourish-keyring, kein distribution/policies.json am Install-Ort, kein uBlock-Paket, keine vollständigen Icons/Desktop-Actions, NOTICE hat noch nicht Plan-Abschnitte 6/7 (SBOM als TODO im Text), CREDITS (22 Zeilen) listet nicht die in Abschnitt 11 geforderten Einträge. dist/ (135 MB Tarball) liegt untracked und ist nicht in .gitignore.

## 3. DESIGN.md-Abgleich (Abschnitte 1-9)

| DESIGN-Bereich | Stand | Detail |
| :--- | :--- | :--- |
| 1 Material-Layers, State-Modell | Teilweise | Tokens + chrome.css-Zustände decken Rest/Hover/Focus/Disabled weitgehend ab; Glass-Fehlstellen (globales Panel-Glass, Tooltip korrekt solid) und Fokus-Ring-Inkonsistenz verletzen eigene Regeln. |
| 2 Farben/Tokens | Erfüllt | tokens.json entspricht DESIGN-Tabellen; Kontraste im Lint belegt (ink 17.9/18.11, mute 5.07/7.12, accent-ink 5.18/8.29, white/accent 5.35, white/danger-fill 4.83, danger 4.67/4.57). Kein Roh-Hex außerhalb generierter Dateien (außer Brand-SVGs, siehe 6). |
| 2.3 Space-Palette | Tokens erfüllt, Anwendung fehlt | 6 Farben + 8%-Tints als Tokens; nirgends als Sidebar-Tint/Dot gerendert (kein Spaces-UI). |
| 3 Typografie | Teilweise | Fixel 400/500 als WOFF2 gebündelt + @font-face; aber keine Regel setzt font-weight 500 für Primary-Buttons/Wordmark/Keycap durch. Kein synthetisches Bold (gut), 500-Reservierung ungebaut. |
| 4 Spacing/Sizes/Radii | Teilweise | Skala + Fixmaße als Tokens; Compact-Address-36-Regel fehlt; Radius-Regeln vom Lint erzwungen. |
| 5 Motion | Teilweise | Tokens + Reduced-Motion-Nullung; Press-/Hover-Durations in chrome.css nur für #nav-bar-Buttons verdrahtet — Tabs/URL-Bar/Results keine Hover-In/Out-Transitions. Kein Nachweis 200% Zoom / Mindestfenster ohne Clipping. |
| 6 Icons/Marke | Nicht erfüllt | 12 SVGs in ui/icons/ (Plan/DESIGN verlangen ~35+); Marken-SVG + 2 Error-Illustrationen noch #2563EB statt Accent. Keine Wordmark-Datei. |
| 7.1-7.5 Tab/Strip/Toolbar/Address/Dropdown | Teilweise (uncommitted) | CSS vorhanden, aber ohne Browser-Test/Screenshots abgenommen. |
| 7.6 Menu | Teilweise (uncommitted) | FlourishUi.openMenu baut div-Menüs. Deckt Header/Item/Separator/Shortcut/Checked/Disabled/Keyboard/Roving-Focus ab. Fehlt: Nested Submenus — PLAN 12.7 fordert sie, DESIGN 7.6 verbietet sie ausdrücklich (One column only; no nested submenus), ebenso PLAN 7.5. Spec-Widerspruch im Plan selbst. FlourishUi folgt faktisch DESIGN (richtig), PLAN.md Zeile 1197 + 1250 ist falsch und muss korrigiert werden. |
| 7.7 Buttons | Teilweise | Varianten in dialog.css (primary/secondary/ghost/destructive-filled/disabled). Icon-only-Hitbox-Regel nicht durchgängig abgenommen. |
| 7.8 Toggles / 7.9 Rows / 7.10 Cards | Nicht erfüllt | Keine Toggle-/Row-/Card-Komponenten im Overlay (nur Tokens + Prototyp). |
| 7.11 Windows | Nicht erfüllt | Keine Utility-Window-Implementierung; nur Dialog-CSS. |
| 7.12-7.17 Downloads/Extensions/Store/Settings/Onboarding/Peek | Nicht erfüllt | Siehe Phase 2/4. |
| 8 Eigen vs. übernommen | Textlich verankert | Produktseitig noch nicht sichtbar. |
| 9 Acceptance-Checkliste | Nicht erfüllt | Kein Punkt als done nachweisbar — Screenshots fehlen für alle neuen Flächen; Glass/Focus/Motion siehe oben; Onboarding/NewTab-Bedingungen im Prototyp nicht erfüllt. |

## 4. Bugs und Risiken (priorisiert)

### P0 — blockiert / funktional falsch

- P0-1 Zwei konkurrierende State-Writer: Bridge schreibt ~/.config/finn/flourish-state.json, FlourishState schreibt <profile>/flourish-state.json. Alles, was Prototyp (Bridge) ändert, sieht FlourishState nicht — und umgekehrt. Migration ist einmalig. Bis 12.29 muss es einen kanonischen Writer geben.
- P0-2 Versteckter Stock-Menü ohne Ersatz: Uncommitteter Stand blendet #appMenu-popup-Trigger/#unified-extensions-button/#library-button aus (JS + CSS), ohne Flourish-App-Menü (12.12) oder Command-Bar. Nutzer verliert Bookmarks/History/Add-on-Zugang. Erst einblenden, wenn Ersatz-Menü existiert.
- P0-3 Working Tree ungleich HEAD: FlourishLayout/FlourishUi untracked, chrome/dialog/menu.css im Committed-Stand 3-Zeiler-Stubs, Live-Tests laufen gegen gebautes .runtime/-Binary. Wer HEAD klont, bekommt anderes Produkt als getestetes. Zusätzlich dist/ (135 MB) untracked ohne .gitignore-Eintrag; screenshots/quiet-glass/ untracked.
- P0-4 Kein Test-Build: Fast alle Phase-1/2-Done-Conditions verlangen mach test browser/components/flourish. Host hat keinen Test-Build (12.1 dokumentiert). Dadurch sind 12.7-12.9-Tests, 12.4-Probe und 12.16-Geometrie nicht lauffähig — zu Recht offen, blockieren aber jeden Fortschritt. Host-Setup ist kritischste Investition.

### P1 — muss vor Cutover behoben sein

- P1-1 Patch-0003-Defaults fehlen: Die 12.2-ordered default-pref list (u. a. flourish.drm.supported, Sidebar-/Telemetry-/Pocket-Defaults ab Fenster 1) ist nicht in Patch 0003 — Patch lädt nur CSS + Startup-Modul. Bridge-user.js (98 Prefs) ist Ist-Wahrer; ohne Cutover für genau diese Liste bleibt Prod. policy-abhängig.
- P1-2 Falsche Policy im Paket: bridge/policies.json sagt OfferToSaveLogins: true — Plan verlangt false + PasswordManagerEnabled: false (Passwort-Capture aus, Vault-only). Aktive Fehlkonfiguration gegen Privacy-Spezifikation.
- P1-3 Token-Lint geschwächt: Working-Tree-Änderung an test-tokens.py (Schatten ohne Ziffer immer erlaubt) macht Negativtest teilweise wirkungslos — exakt Test, der Roh-Literale in chrome.css verhindern soll.
- P1-4 innerHTML in FlourishUi: icon.innerHTML = item.icon öffnet im Chrome-Prozess HTML-Parser für Icon-Strings. Plan 2 verbietet untrusted HTML in Chrome-Fenstern ausdrücklich (textContent für Store-/Extension-Beschreibungen). Solange Icons nur aus eigenem Set kommen praktisch harmlos — als Muster falsches Vorbild.
- P1-5 Spec-Widersprüche PLAN zu DESIGN: (a) Nested Submenus: PLAN 12.7/12.12 fordern sie, DESIGN 7.6 + PLAN 7.5 verbieten sie. (b) Dialog-Breite 360/400 (PLAN-Task) vs. 420 (DESIGN 7.11). Beide in PLAN.md korrigieren — DESIGN ist Quelle. FlourishUi folgt bei beiden faktisch DESIGN — Code richtig, Plan-Text falsch.

### P2 — Qualitäts-/Korrektheitsmängel im vorhandenen Code

- P2-1 extensionSlugs ist Array, Plan will Objekt: PLAN 8.2: FlourishState.extensionSlugs[addon.id] = slug. Code (FlourishState.sys.mjs:214) validiert als string[] (max 50) — Zuweisung [addon.id]=slug auf Array erzeugt fehlerhafte Einträge, JSON.stringify verliert sie. Typ muss Record<string,string> sein; jetzt (vor 12.21/12.22) korrigieren.
- P2-2 Checkable-Menü bleibt offen: FlourishUi: Klick auf checked-Item schließt Menü nicht (nur checked===undefined schließt). Für Layout-/Space-Wahl vielleicht gewollt, aber als generisches Primitive falsch dokumentiert (kein Kommentar) und bricht DESIGN-Erwartung. Option closeOnActivate oder Kommentar + Test — aktuell weder noch.
- P2-3 Dialog-Enter feuert Primary auch aus Textfeldern: openDialog: Enter triggert Primary, außer in TEXTAREA — in Text-input löst Enter Primary aus statt zu validieren. Für Vault-/Import-Dialoge (12.23/12.24) wird das zum Bug. Dokumentieren oder per Option abschaltbar machen.
- P2-4 moz.build unvollständig vs. Plan 2/9: Plan: Module unter MOZ_SRC_FILES, Actors unter FINAL_TARGET_FILES.actors, BROWSER_CHROME_MANIFESTS + XPCSHELL_TESTS_MANIFESTS. Ist: JAR_MANIFESTS + nur XPCSHELL_TESTS_MANIFESTS, kein MOZ_SRC_FILES, keine Actors, keine Browser-Chrome-Manifests. Module werden heute als jar-Assets über chrome:// geladen (funktioniert), aber Plan-Weg über moz-src:/// nicht eingeschlagen.
- P2-5 FTL-Name driftet: Code registriert browser/flourish.ftl, Datei lebt unter overlay/browser/locales/en-US/browser/flourish.ftl — beabsichtigt (Stock-Jar), aber ohne l10n.toml-Eintrag für Flourish-Komponente bricht das beim nächsten Locale-Umbau leicht. Außerdem nur 2 Strings.
- P2-6 Settings-Prototyp erlaubt verbotene Geometrie: Custom Accent/Radius/Gap/Density/Font-Scale (Bridge-Test belegt es) — widerspricht Quiet Glass explizit (PLAN 12.26: Remove arbitrary theme geometry controls). Solange Prototyp Produktpfad ist, kann Nutzer Design kaputtstellen.
- P2-7 Markenfarbe falsch: #2563EB in Mark + Fehler-Illustrationen (siehe 6). Sichtbar, billig zu beheben.
- P2-8 FlourishLayout.setCollapsed unbelegt: sidebarMain.collapse()/.expand() werden aufgerufen, ohne Existenz dieser Methoden an sidebar-main in 162.0.2 mit Datei+Zeile zu belegen (Plan verlangt genau das für 12.8). Gleiches für SidebarController.show("viewTabsSidebar").

### P3 — Kleinigkeiten / Hygiene

- dist/ nicht in .gitignore (135 MB, droht versehentlich committet zu werden).
- screenshots/quiet-glass/ enthält live-02-top.png/live-03.png ohne Index (DESIGN 9 verlangt Datum+Commit im Dateinamen oder adjazenten Index).
- CI (.github/workflows/ci.yml) läuft auf main + PRs, nicht auf feat/flourish-quiet-glass — grüne Live-Checks hier beweisen Produkt auf Dev-Host, nicht in CI. Kein Token-/Overlay-/Copy-Test in CI.
- scripts/test-copy.py, test-store-api.py, audit-branding.py, sync-branding-assets.py, fetch-ublock.py, test-flourish-drm.py fehlen komplett (Plan 9.3 verlangt sie als nicht-stub Scripts).
- Launcher-Hilfe sagt --layout classic|sidebar — Plan 12.8 verlangt top|side|compact mit stillen Alias. Rust-Unit-Tests decken nur classic/sidebar.
- ui/tokens-light.css/ui/tokens-dark.css werden generiert, aber kein Link-Tag im Prototyp-HTML lädt sie (nur ui/tokens.css) — toter Output.

## 5. Was die grünen Tests nicht abdecken (wichtigste Caveats)

1. Alle fünf Live-Suiten (101 Checks) prüfen den alten Bridge-/Prototyp-Pfad (Layer B + ui/*.html). Sie beweisen, dass Prototyp funktioniert — nicht, dass Quiet Glass (Layer C) funktioniert. Layer-C-Browser-Tests fehlen fast komplett; einziger, test_flourishState.js (35), lief per xpcshell gegen Artifact-Binary grün — Unit-Test, kein Browser-Test.
2. Token-/Overlay-Checks sind statisch (Grep/SPDX/Patch-Anwendbarkeit) — sie beweisen keine einzige klickbare Oberfläche.
3. Kein Screenshot-Abgleich wurde gefahren (kein Display-Artefakt geprüft außer Dateiexistenz). Ob chrome.css im Live-Fenster tatsächlich DESIGN entspricht, ist ungeprüft — einziger Beleg ist live-01-top.png (untracked, ohne Datum/Commit) plus 12.5/12.7-Marionette-Attribute.
4. Split-View-Geometrie, DRM, Compact-Höhen, Sidebar-API sind alle als not run/unbelegt geführt. Plan sagt never guess an API — hier wurde an zwei Stellen geraten (SidebarController.show, collapse/expand).

## 6. Empfehlung (Reihenfolge, ohne Umsetzung in diesem Audit)

1. Working Tree einfrieren und als 12.7/12.8/12.9-Teilstand committen oder verwerfen — mit Change-Notes, dist/ in .gitignore, Screenshots mit Index. Erst dann ist HEAD reproduzierbar.
2. Test-Build-Kapazität auf dem Host herstellen (größter Blocker für alles ab 12.7).
3. PLAN.md-Widersprüche korrigieren (Submenüs streichen, Dialogbreite auf DESIGN 420 zeigen) und Spec-Details nachziehen: extensionSlugs als Record, OfferToSaveLogins/PasswordManagerEnabled korrigieren, Markenfarbe auf #0066DB.
4. Reihenfolge einhalten: Erst Toolbar/App-Menü-Ersatz (12.12) bevor Stock-Trigger versteckt bleiben (P0-2); erst 12.11-Routing, dann Fenster (12.20+); erst 12.8-Launcher + API-Belege, dann Layout als done markieren.
5. Cutover (12.29) nicht vorziehen: Prototyp+Bridge sind heute einziger funktionierender Pfad — sie zu entfernen ohne native Fenster würde Produkt auf Stock-Oberflächen zurückwerfen.

---
Audit ohne Codeänderung. Geprüft wurden PLAN.md (36 erledigt / 115 offen), DESIGN.md Abschnitte 1-9, Overlay/Bridge/UI/Patches, Change-Notes 12.1-12.7 und Ausführung vorhandener Test-Suiten.