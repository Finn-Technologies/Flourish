# Phase 0 — Bestehendes Projekt-Inventar (Flourish / FinnOS Browser)

> **Datum:** 2026-12-24  
> **Modus:** Haupt-Agent (keine Subagents)  
> **Basis:** `finn os/` Commit `1b534d37~1` (direkt vor der Umstellung auf Elaris) sowie aktueller Stand von `finn os/` und `Floursih/`  
> **Änderungen am Produktcode:** Keine (rein dokumentarische Bestandsaufnahme)

---

## 1. Repository-Struktur & aktueller Zustand

| Pfad | Zustand | Bedeutung |
| :--- | :--- | :--- |
| `Floursih/flourish/` | **Leer** (0 Einträge) | Reserviertes Arbeitsverzeichnis für den neuen Browser-Checkout. |
| `Floursih/firefoxport/` | 2 Markdown-Dateien | Enthält `FINNOS_BROWSER_ARCHITECTURE_CONCEPT (1).md` und `FINNOS_BROWSER_AGENT_CONTROLLER_PROMPT (1).md`. |
| `finn os/` (aktuell) | Commit `2be9c33a` (HEAD `main`) | `Flourish` wurde am 22.12.2026 in Commit `1b534d37` (*„Integrate Elaris, pin renamed apps, and improve window frames and UTM graphics“*) vollständig entfernt und in `assets/apps.registry` durch **Elaris** (Ladybird-basierter Webbrowser, `/usr/local/bin/elaris`) ersetzt. |
| `finn os/` (Git-Historie `1b534d37~1`) | Vollständig vorhanden | Enthält beide historischen Flourish-Implementierungen (Qt6/QML/WebEngineQuick + Rust/GTK3/WebKitGTK), Icon, Preview-Screenshot und Test. |

> **Wichtige Feststellung:** Für eine spätere Migration (Phase 2/3) stehen **alle** früheren Flourish-Dateien zerstörungsfrei in der Git-Historie von `finn os/` unter `1b534d37~1` bereit. In `finn os/tests/__pycache__/test_flourish.cpython-314.pyc` liegt noch ein altes Python-Cache-Artefakt.

---

## 2. Inventar der früheren Flourish-Implementierungen (`1b534d37~1`)

Es existierten **zwei parallele** Implementierungen im Repo:

### 2.1 Qt6 / QML / WebEngineQuick-Version (`apps/flourish/`)

- **Build-System:** CMake (`CMakeLists.txt`, Ninja via `Makefile`), benötigt `Qt6` (`Core`, `Gui`, `Network`, `Qml`, `Quick`, `QuickControls2`, `Svg`, `Widgets`, `WebEngineQuick`), `FinnSDK::FinnUIQml` und `finnprinting`.
- **Dateien:**
  - `apps/flourish/main.cpp` (64 Zeilen): CLI-Flags (`--version`, `--screenshot`, `--screenshot-delay`, `--width`, `--height`, `--form-factor`, `--open`, initiale URL), setzt `QTWEBENGINE_CHROMIUM_FLAGS` (u. a. Software-Rendering-Fallback bei `QT_QUICK_BACKEND=software`).
  - `apps/flourish/flourish_controller.hpp` (109 Zeilen) / `.cpp` (549 Zeilen):
    - **Downloads-Manager:** `downloads`, `activeDownloadCount`, `openDownload`, `showDownloadInFiles`, `cancelDownload`, `pauseDownload`, `resumeDownload`, `clearCompletedDownloads`.
    - **Chrome-Extensions:** via Qt 6.10+ `QWebEngineExtensionManager` (`refreshExtensions`, `installExtensionFromStore`, `installExtensionFromFile`, `loadUnpackedExtension`, `setExtensionEnabled`, `uninstallExtension`).
  - `apps/flourish/ui/FlourishApp.qml` (1.342 Zeilen):
    - Seitenleiste (`sidebarVisible: width >= 720`), `essentials` (angepinnte/wichtige Links), vertikale Tab-Liste (`tabsModel` / `tabListView`).
    - Adressleiste (`urlPill` / `urlInput`) mit `normalizeUrl`.
    - Split-View (`splitView` / `splitWebView`).
    - Suchleiste (`showFindBar` / `findInput`), Command-Bar (`showCommandBar` / `cmdInput`).
    - Downloads-Popover (`showDownloads` / `dlList`) & Extensions-Popover (`showExtensions` / `extList`).
    - Web-Kontextmenü (Cut/Copy/Paste/Select All) und Druckdialog (`PrintSheet`).
  - `apps/flourish/flourish.desktop` (11 Zeilen): `Name=Flourish`, `Exec=finn-flourish %u`, `Icon=flourish`, `Categories=Network;WebBrowser;`, MIME-Typen `text/html;text/xhtml+xml;x-scheme-handler/http;x-scheme-handler/https;`, `X-Finn-Id=flourish`.

### 2.2 Rust / GTK 3 / WebKitGTK-Version (`rust/apps/flourish/` + `rust/desktop/src/flourish.rs`)

- **Build-System:** Cargo (`edition = "2021"`, `license = "MIT"`, `publish = false`).
- **Abhängigkeiten:** `gtk = "0.18"`, `finn-ui = { path = "../../ui" }`, `finn-session-client = { path = "../../session" }`, optionales Feature `browser = ["dep:webkit2gtk"]` (`webkit2gtk = "2.0.1"`).
- **Dateien:**
  - `src/main.rs` (19 Zeilen)
  - `src/ui.rs` (668 Zeilen): `GlassWindow` + `WindowControlsPill`, horizontale Tab-Leiste (Helium-inspiriert, Drag-Reorder, `Ctrl+T`, `Ctrl+W`, `Ctrl+Tab`, `Ctrl+1..9`), Adressleiste (`Ctrl+L`, `Escape`), Back/Forward (`Alt+Left`/`Alt+Right`), Reload (`Ctrl+R`/`F5`), Stop (`Escape`), 4 geteilte Pin-Slots (`~/.config/finn/flourish-pins.tsv`).
  - `src/tabs.rs` (368 Zeilen): Tab-Zustand, pro Tab eigener Adress-Entwurf, Fehler und Verlauf.
  - `src/url.rs` (282 Zeilen): `normalize_url` (HTTP/HTTPS/`about:blank`, lehnt eingebettete Credentials und fremde Schemata ab), `is_secure`, `display_host`, `load_pins`/`save_pins`.
  - `src/icons.rs` (80 Zeilen): Toolbar-Icons.
  - `src/tabs.css` (109 Zeilen): Design-Tokens/Styles über `$ink`, `$raised`, `$accent`, `$paper`. Radien: Tab `10px`, Tool-Button `9px`, Close `8px`, Adressfeld `18px`, Fensterkopf `12px 12px 0 0`. Schrift: `13px` (aktiver Tab `600`), Marke `26px`/`600`.
  - `rust/desktop/src/flourish.rs` (161 Zeilen): Desktop-Einbindung.

### 2.3 Visuelle Referenzen & Assets

- `assets/icons/apps/flourish.svg` (60 Zeilen): Squircle-App-Icon mit 6-farbiger Blüte (Orange, Grün, Cyan, Violett, Pink, Rot) auf weißem Kern.
- `docs/rust-preview/flourish.jpg`: Screenshot der früheren vertikalen Sidebar-Vorschau (links: Logo „Flourish“, `< > ↻`, Adress-Pill, 4 Pin-Slots, blauer `+ New Tab`-Button, aktiver Tab; rechts: weißer Inhaltsbereich in `GlassWindow` mit `WindowControlsPill`).
- Design-Tokens in `finn os/ui/_tokens.fui` (Single Source of Truth laut `finn os/AGENTS.md`).

### 2.4 Tests

- `tests/test_flourish.py` (38 Zeilen): Prüft URL-Initialisierung im QML-Code sowie optionalen Offscreen-Render via `finn-flourish --screenshot` + `ffmpeg`.
- Rust-Unit-Tests in `url.rs` und `ui.rs` (inkl. `--ignored`-Tests mit `xvfb-run -a dbus-run-session`).

---

## 3. Linux-, Wayland- und Packaging-Analyse (`finn os/`)

- **Compositor / Display:** `finn-comp` (Qt 6 `QWaylandQuickCompositor`, Wayland-only, `xorg-xwayland` für Legacy-Apps).
- **XDG Desktop Portals (`assets/finnos-portals.conf`):**
  - `default=gtk`
  - `FileChooser=gtk`, `AppChooser=gtk`, `OpenURI=gtk`, `Print=gtk`
  - **Positiver Befund:** `finn os/base/pacman.conf` ignoriert `gtk2`, `gtk4` und `gtkmm3`, lässt **`gtk3` aber bewusst installiert**, genau wegen `xdg-desktop-portal-gtk`! Damit sind die GTK3-Laufzeitvoraussetzungen von Firefox auf FinnOS bereits vorhanden.
- **Audio:** PipeWire (`pipewire`, `pipewire-pulse`, `pipewire-alsa`).
- **Drucken:** CUPS (`libcups`, `cups`, `cups-filters`).
- **Standardbrowser / MIME:** Aktuell auf `elaris.desktop` in `assets/mimeapps.list` und `assets/apps.registry` registriert. `src/session/main.cpp` nutzt `gio open -- <target>` (geprüft durch `tests/test_elaris.py`).
- **Architektur-Targets:** `base/packages.x86_64` (Release-Target) und `base/packages.aarch64` (ARM-Dev-Target, ohne Wine/32-bit GL).

---

## 4. Migrationskarte (Alt → Zielarchitektur Firefox/Gecko)

| Bestehende Komponente | Quelle (`1b534d37~1`) | Ziel in Firefox/Gecko-Architektur | Migrationsstrategie |
| :--- | :--- | :--- | :--- |
| Tab-Modell (horizontal & vertikal) | `tabs.rs` + `FlourishApp.qml` (`tabsModel`) | Firefox `gBrowser` (ein gemeinsames Tab-Modell) | Bestehende Firefox-Tab-APIs nutzen; horizontale & vertikale Darstellung als Views darauf. |
| Adressleiste & URL-Normalisierung | `url.rs` + `urlInput` | Firefox `UrlbarInput` / `BrowserUIUtils` | Firefox-Adressleiste/Suche beibehalten und optisch an `fl-field`-Design angleichen. |
| Pinned Links (4 Slots) | `flourish-pins.tsv` + `essentials` | Firefox Pinned Tabs / Places oder dünne FinnOS-Persistence | Import/Mapping von `flourish-pins.tsv` optional in Phase 4. |
| Navigation (Back/Forward/Reload/Stop) | `ui.rs` + `FlourishApp.qml` | Firefox `BrowserCommands` | Direkt verbinden, nicht neu implementieren. |
| Downloads | `FlourishController` (`QWebEngineDownloadRequest`) | Firefox `Downloads` / `DownloadsViewUI` | Bestehenden Firefox-Download-Manager nutzen und skinnen. |
| Extensions | `QWebEngineExtensionManager` (Chromium) | Firefox WebExtensions (`AddonManager`, `about:addons`) | **Achtung:** Chromium-`.crx` wird durch Firefox-WebExtensions (`.xpi`) ersetzt. |
| Split View / Command Bar | `FlourishApp.qml` | **Phase 8** (optional, nach Migration) | Bewusst zurückstellen laut Architekturkonzept. |
| Drucken | `finnprinting` / `PrintSheet` | Firefox Print UI + `org.freedesktop.impl.portal.Print` | Über Portal/CUPS-Integration abdecken. |
| Design-Tokens & Styling | `tabs.css` + `ui/_tokens.fui` | Firefox Browser-Chrome CSS Custom Properties | Tokens (`$ink`, `$raised`, `$accent`, `$paper`, Radien) 1:1 abbilden. |
| App-Icon & Branding | `assets/icons/apps/flourish.svg` | FinnOS-Branding (ohne Mozilla-Trademarks) | Icon beibehalten; bei Firefox-Release-Build Branding tauschen. |

---

## 5. Risikoregister (Phase 0)

| Risiko | Schwere | Beschreibung & Gegenmaßnahme |
| :--- | :--- | :--- |
| **R1: Zweispurige Historie & Elaris-Ersatz** | Hoch | Flourish existiert im aktuellen `finn os/` HEAD nicht mehr (durch Elaris/Ladybird ersetzt). Klären, ob der Firefox-Port als `Flourish` zurückkehrt oder parallel zu `Elaris` entwickelt wird. |
| **R2: Design-Basis uneindeutig (horizontal vs. vertikal)** | Mittel | Der Rust-Stand hatte zuletzt horizontale Tabs (`tabs.css`), der Screenshot `flourish.jpg` und QML hatten vertikale Sidebar. Zielarchitektur: **ein** Tab-Modell mit beiden Darstellungen. |
| **R3: Chrome-Extensions vs. Firefox-WebExtensions** | Mittel | `FlourishController` nutzte Chrome Web Store / `.crx`. Firefox nutzt WebExtensions / AMO / `.xpi`. Nutzererwartung in Doku klarstellen. |
| **R4: Lizenzmischung MIT vs. MPL-2.0** | Hoch | FinnOS + bisheriges Flourish sind MIT. Firefox/Gecko/Noraneko sind MPL-2.0 (Dateiebene). Strikt trennen; bei Floorp-Dateien prüfen, dass keine `Floorp Shared Source License`-Dateien kopiert werden. |
| **R5: `pacman.conf` / GTK3-Abhängigkeit** | Niedrig | `gtk3` wird aktuell bereits zugelassen (für `xdg-desktop-portal-gtk`). Sicherstellen, dass `gtk3` auch künftig nicht auf `IgnorePkg` landet. |
| **R6: Lokaler Festplattenplatz** | Hoch | Aktuell ~77 GB frei (92 % belegt). Ein kompletter nativer Gecko-Build braucht 40–60+ GB. Artifact-/UI-Builds sparen Platz und Zeit. |
