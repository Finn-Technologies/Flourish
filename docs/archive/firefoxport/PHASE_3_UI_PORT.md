# Phase 3 — UI-Umbau (`Flourish` Calm Frame `0.4.0`)

> **Datum:** 2026-12-24  
> **Architekturentscheidung:** Option A (**Token-Sync + Firefox-Chrome**), dokumentiert in [`PHASE_3_FINNUI_GATE.md`](PHASE_3_FINNUI_GATE.md)  
> **Laufzeit:** Mozilla Firefox **162.0.2** (`x86_64`), **0 Source-Patches**

---

## 1. Ehrlicher Audit: Phasen 0, 1, 2 und 3

| Phase | Status | Einordnung |
| :--- | :--- | :--- |
| **Phase 0 (Inventory)** | Vollständig | `PHASE_0_INVENTORY.md` (110 Zeilen): Qt6/QML- & Rust/GTK3-Bestandsaufnahme aus `finn os/` `1b534d37~1`, Tokens, Migrationskarte, Risikoregister. |
| **Phase 1 (Feasibility)** | Vollständig | `PHASE_1_FEASIBILITY.md` (90 Zeilen): GO-Entscheidung, Repo-/Architektur-/Lizenzvergleich. Nativer Gecko-Kompilations-Spike mangels `cbindgen`/`nasm`/`nss`/`nspr`/`libpulse` bewusst verschoben. |
| **Phase 2 (Foundation)** | Vollständig | `PHASE_2_FOUNDATION.md` (67 Zeilen): `runtime.lock.json` (`x86_64` + `aarch64` + `sourceArchive`), `policies.json`, `user.js`, `check.sh`, `test-bridge.py`, `build-artifact.sh`, CI-Matrix — auf Host + Live-VM `/data` verifiziert. |
| **Phase 3 (UI-Umbau)** | **Jetzt als echtes Design-System umgesetzt (`0.4.0`)** | Zuvor war es nur ein Minimal-Skin (`0.3.0`). Jetzt: vollständiges **Calm-Frame-Designsystem** mit Arc/Zen-Floating-Sheet, Ardia/Helium-Clarity, **Classic** (horizontal) & **Sidebar** (vertikal), Dark/Light-Parity, `capture-ui.py` und 2 Screenshot-Runden mit echten Websites in der VM. |

---

## 2. Designsprache: „Calm Frame, Vivid Content“

Inspiriert von [ardia.dev](https://ardia.dev/), [zen-browser.app](https://zen-browser.app/) und Helium — gebaut strikt auf `finn os/ui/_tokens.fui` (`#0066DB`, `Fixel Display`, `bone`/`tile`/`ink`/`surface-canvas`/`surface-input`, `r_md 8px`):

- **Floating Content Sheet:** Unified Outer Canvas (`#F2F4F8` Light / `#0E1117` Dark) rahmt `#tabbrowser-tabbox` mit `10px`-Rundung, `1px`-Hairline und feinem Schatten (Fullscreen geht automatisch randlos Edge-to-Edge).
- **Classic (horizontal):** Schwebende aktive Tab-Pill (`#FFFFFF` / `#171B24`), ruhige inaktive Tabs mit dezenten vertikalen Hairline-Trennstrichen, Close-Button blendet sauber erst auf Hover/Aktiv ein, Squircle-Pill-Omnibox (`10px`) mit `#0066DB`-Fokusring.
- **Sidebar (vertikal):** Nahtlos integrierte Rail ohne doppelte Trennlinie; aktive Icons sauber zentriert (in eingeklappter Rail **kein** überlappendes `×` mehr); erweiterte Zeilen mit `34px`-Höhe und klarer Hierarchie; **kein** KI-Chatbot-Tool in der Sidebar (`browser.ml.chat.enabled = false`, `sidebar.main.tools = "history,bookmarks,passwords"`).
- **Saubere Defaults:** Leere Lesezeichen-Leiste ausgeblendet (`browser.toolbars.bookmarks.visibility = "never"`), Welcome-/Promo-Banner unterdrückt, `about:newtab`/`about:home`/`about:downloads` in `userContent.css` gestylt, vollständiger `prefers-reduced-motion`-Support.

---

## 3. Visuelle Iteration in der Live-FinnOS-VM (5 echte Websites)

Getestete Seiten: `https://ardia.dev/`, `https://zen-browser.app/`, `https://github.com/`, `https://www.wikipedia.org/`, `https://news.ycombinator.com/`.

### Gefundene und behobene Bugs (Runde 1 → Runde 2)
1. **Schließkreuz überlappte Favicon in eingeklappter Sidebar** (`screenshots/r1/sidebar_*.png`) → **Behoben** (`display: none` in `#sidebar-main:not([expanded])`).
2. **Aktive Sidebar-Icon-Tile war links leicht angeschnitten** → **Behoben** (`width: 34px; margin-inline: auto;` zentriert).
3. **Leere Lesezeichen-Leiste auf `about:newtab`** (`screenshots/r1/classic_light_00_newtab.png`) → **Behoben** (`browser.toolbars.bookmarks.visibility = "never"`).
4. **KI-Chatbot-/Sparkles-Icon in der Sidebar** (widersprach UX-Konzept §4.3) → **Behoben** (`browser.ml.chat.enabled = false`, `sidebar.main.tools = "history,bookmarks,passwords"`).
5. **Vertikale Trennstriche zwischen inaktiven Tabs in Classic fehlten** → **Ergänzt** (dezente Hairlines, automatisch ausgeblendet neben dem aktiven/gehoverten Tab).

### Offene ehrliche Punkte (für Phase 4)
- **Rot gestreifte Omnibox in Screenshots:** Nur ein Automatisierungs-Indikator von Firefox' `-marionette`-Flag. Beim normalen Start (`./scripts/run-dev.sh`) ist die Omnibox ruhig `#FFFFFF` / `#171B24`.
- **`about:newtab` im frischen Headless-Profil:** Renderte im Capture-Profil weiß/leer — als eigenes Thema für Phase 4 vorgemerkt (eigene FinnOS-New-Tab-Seite mit Suche & Favoriten).
- **Erweiterte Sidebar im Capture-Skript:** Programmgesteuertes Expandieren vor Custom-Element-Init hielt die Rail im Screenshot eingeklappt (im normalen Browser-Klick öffnet sie sich regulär).
- **Erststart-Layoutwahl (Classic vs. Sidebar) & Downloads-/Places-Feinschliff:** Phase 4.

---

## 4. Verifikation

- **Host `scripts/check.sh`:** **PASS** (inkl. `sync-tokens.py --check`, `py_compile`, `policies.json`).
- **Host `scripts/run-dev.sh --dump-bridge-check`:** **20/20 PASS** (`0.4.0`, `#0066DB`, `8.0px`, `Downloads.sys.mjs`, `classic` ↔ `sidebar`, `gBrowser`-Persistenz).
- **Live-VM Screenshots:** Gespeichert in `Floursih/firefoxport/screenshots/r1/` (vorher) und `Floursih/firefoxport/screenshots/r2/` (nachher, Light & Dark).
- **Bereinigung:** `/data/flourish-iter` in der VM (`2,3G` frei) sowie temporäre Host-Share-Ordner entfernt.
