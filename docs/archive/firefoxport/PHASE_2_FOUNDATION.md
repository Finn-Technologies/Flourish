# Phase 2 — Runtime- und Integrations-Basis (Abschlussbericht)

> **Datum:** 2026-12-24  
> **Modus:** Haupt-Agent (keine Subagents)  
> **Produkt-Entscheidung:** **Flourish** (Firefox-Port) wird als eigenes, weiterentwickeltes Projekt **neben Elaris** geführt (`Elaris` bleibt main in `finn os/`; nichts wird in `finn os/` geändert oder gepusht).  
> **Status:** **Phase 2 vollständig abgeschlossen und auf Host + Live-FinnOS-VM (`/data`) verifiziert.**

---

## 1. Was aufgebaut wurde (`Floursih/flourish/`)

- **Reproduzierbare Runtime-Sperre:** `upstream/runtime.lock.json`
  - Mozilla Firefox **162.0.2** (ESR-Referenz: `153.9.0esr`), offizielle SHA-256-Summen aus Mozillas `SHA256SUMS` für **Linux `x86_64`** und **Linux `aarch64`**.
- **Saubere Trennung (Upstream / Patches / FinnOS-Code):**
  - `LICENSE` (MIT für FinnOS-eigenen Code) & `NOTICE` (klare Trennung zu MPL-2.0 / Mozilla-Trademarks; kein Floorp Shared Source Code).
  - `patches/README.md` & `patches/series` (aktuell 0 Source-Patches nötig; `scripts/apply-patches.sh` stoppt strikt bei Fehlern).
  - `bridge/` — minimaler Integrations-Layer über dokumentierte Standard-Schnittstellen:
    - `bridge.manifest.json` (dokumentiert Schnittstellen & ausgeschlossene Fremd-Features)
    - `policies.json` (Enterprise Policy: Telemetrie/Pocket/Sponsored aus, Sicherheits-Defaults unangetastet)
    - `user.js` (`toolkit.legacyUserProfileCustomizations.stylesheets`, Wayland/XDG-Portal-Flags, `sidebar.verticalTabs` vorbereitet auf einem gemeinsamen `gBrowser`-Modell, Marker `finnos.bridge.version = "0.2.0"`).
  - `ui/` — Token-Basis aus dem Phase-0-Inventar (`tokens.css` + minimaler `userChrome.css`-Hook; **kein Redesign**).
- **Build-Profile (`config/`):**
  - `mozconfig.artifact` (schnelle UI-/Artifact-Builds)
  - `mozconfig.x86_64` (nativer Linux-`x86_64`-Release-Pfad)
  - `mozconfig.aarch64` (ARM64-Pfad mit `glibc >= 2.28`-Hinweis)
- **Skripte (`scripts/`):**
  - `fetch-runtime.sh`, `apply-patches.sh`, `run-dev.sh`, `check.sh`
- **Dokumentation:**
  - `README.md` und `docs/BUILD_PATHS.md` (Fast UI/Artifact vs. Native Builds inkl. konkreter Blocker).

---

## 2. Verifikation & Laufzeit-Evidenz

### Host (Fedora 44 `x86_64`)
1. **`./scripts/fetch-runtime.sh x86_64`:** `firefox-162.0.2-linux-x86_64.tar.xz` (88,76 MB), SHA-256 **OK** (`3d49013a713e8b3d17782bfc691fc1990f8a29b95c6548b6916b9c7a15106a31`), entpackt nach `.runtime/x86_64/firefox/firefox` inkl. `distribution/policies.json`.
2. **`./scripts/check.sh`:** Alle Prüfungen **PASS** (Dateien, JSON, SHA-256 für `x86_64`/`aarch64`, `bash -n`, Patch-Serie, Bridge-Hygiene, Portal-/Wayland-Prefs, Laufzeit-Versionsabgleich `Mozilla Firefox 162.0.2`).
3. **`./scripts/run-dev.sh --smoke-test`:** Headless-Screenshot `.cache/smoke.png` visuell geprüft (blauer Hintergrund `#0a84ff`, Text **„FinnOS Bridge OK“**).
4. **`./scripts/apply-patches.sh` (Funktions-Test gegen Temp-Git-Repo):**
   - Sauberer Patch: **PASS** (`line2-patched` angewandt).
   - Konflikt-Patch: **PASS** (bricht strikt mit Fehlercode ab).

### Live FinnOS-VM (`finnos`, `ID=finnos`, `glibc 2.44`, Partition `/data`)
- **Speicher-Situation geklärt:** `/` (`/dev/vda4`) ist voll (5,8G / 5,9G) und wird nicht angerührt; **`/data` (`/dev/vda5`) hat ~2,3 GB frei** (auch mit entpacktem Firefox + Profil noch 1,9 GB frei) — es wird **keine neue Partition** benötigt. `/home/finn/finnos-build` (`/dev/vdb`) gehört dem parallelen ISO-Build und blieb unangetastet.
- **System-Check:** `bash`, `curl`, `sha256sum`, `tar`, `xz`, `jq`, `python3`, `git` alle vorhanden. `gtk3 3.24.52`, `nss 3.135`, `nspr 4.41`, `dbus 1.16.4`, `pipewire 1.6.12`, `xdg-desktop-portal 1.22.1`, `xdg-desktop-portal-gtk 1.15.3`, `alsa-lib 1.2.16.1` installiert. **`libxt` fehlt**, wird von Firefox `162.0.2` laut `ldd` aber nicht benötigt (**0 fehlende `.so`** in `firefox`, `firefox-bin`, `libxul.so`).
- **XDG-Portal-Abgleich:** `/usr/share/xdg-desktop-portal/finnos-portals.conf` bestätigt exakt unser `bridge/bridge.manifest.json` (`default=gtk`, `FileChooser=gtk`, `AppChooser=gtk`, `OpenURI=gtk`, `Print=gtk`).
- **`scripts/check.sh` direkt von `/data/flourish-test` als User `finn`:** Komplett **PASS** (inkl. `sourceArchiveSha256`, `build-artifact.sh --verify-lock`, `py_compile`, `distribution/policies.json` byte-identisch mit `bridge/policies.json`).
- **`scripts/run-dev.sh --dump-bridge-check` (17/17 Marionette-Checks) direkt von `/data` als User `finn` (`EXIT: 0`):**
  - `distribution/policies.json` byte-identisch mit `bridge/policies.json` **PASS**
  - Content-Kontext: HTML-Navigation & DOM-Ausführung (`FlourishP2`, `bridge-content-ok`) **PASS**
  - `appVersion == "162.0.2"` **PASS**
  - `userChrome.css` geladen (`--finnos-bridge-loaded: "0.2.0"`) **PASS**
  - `tokens.css` geladen (`--finn-radius-tab: 10px`, `--finn-accent: #0a84ff`) **PASS**
  - `policies.json` aktiv (`Services.policies.status == 1`), `DisableTelemetry=true`, `DisableFirefoxStudies=true`, `DontCheckDefaultBrowser=true`, keine veralteten `DisablePocket`/`Pocket`-Keys **PASS**
  - Alle XDG-Portal-/Bridge-Prefs (`file-picker=1`, `open-uri=1`, `mime-handler=1`, `finnos.bridge.version="0.2.0"`) **PASS**
  - Ein gemeinsames `gBrowser`-Tab-Modell (`horizontal <-> vertical`, `init=1`, `v=2`, `h=2`, `sameObj=True`, **URL `data:text/plain,finnos-tab-persist` in beiden Modi erhalten**) **PASS**
- **Profil-Persistenz über zwei Starts auf `/data`:** Beide Prefs (`finnos.test.persist="kept-across-restart"` und `finnos.bridge.version="0.2.0"`) blieben nach Neustart in `prefs.js` erhalten **PASS**.
- **Live-Wayland-Start von `/data` auf `/run/finn/wayland-0` (`GDK_BACKEND=wayland`, `MOZ_ENABLE_WAYLAND=1`, 5s `timeout`):** `exit=124` (blieb sauber bis zum Timeout aktiv), **0 Bytes im Log (keine Fehler)**.
- **Aufräumen:** `/data/flourish-test` in der VM und `/home/oskar/VMs/shared/flourish-p2-test` auf dem Host wieder entfernt.

---

## 3. Verbleibende externe Grenzen (für Phase 2 bewusst zurückgestellt)

- **ARM64 / AArch64 Hardware-Lauf:** Lockfile-SHA-256 (`de62283e...`), `config/mozconfig.aarch64` und der GitHub-Actions-CI-Job (`ubuntu-24.04-arm`) sind fertig; ein echter ARM64-Lauf folgt in Phase 6.
- **Nativer Gecko-Voll-Build (`mach build`):** `sourceArchiveSha256` (`179f6e20...`, ~789 MiB) und `scripts/build-artifact.sh` sind fertig; auf diesem Host fehlen `cbindgen`, `nasm`, `nss-devel`, `nspr-devel`, `pulseaudio-libs-devel`.
- **Desktop-Login / `finn-mcp`-Screenshot:** In der VM lief kein aktiver Desktop-Login (`/run/finn/login-user` fehlte); visuelle Portal-Dialog-Abnahme erfolgt mit aktiver Desktop-Session in Phase 3+.
