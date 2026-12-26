# Phase 1 — Machbarkeitsprüfung: Firefox / Noraneko / Floorp 12 / Zen

> **Datum:** 2026-12-24  
> **Modus:** Haupt-Agent (keine Subagents)  
> **Status:** Abgeschlossen als Analyse & Toolchain-Prüfung (kein nativer Gecko-Kompilations-Spike wegen fehlender Abhängigkeiten/Speicherplatz)  
> **Ergebnis:** **GO (mit klarem Architekturpfad)** — für Phase 2 wird **direkter Firefox-Basis-Build / Noraneko-inspirierter Minimal-Adapter** empfohlen, **nicht** ein Voll-Fork von Floorp 12 oder Zen.

---

## 1. Repository- & Architekturvergleich (Stand Dezember 2026)

| Projekt | Aktueller Stand | Build-System / Tooling | Lizenz | Linux x86_64 | Linux AArch64 | Eignung für FinnOS |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Mozilla Firefox** (`mozilla-firefox/firefox`) | **162.0.1** (Stable) | `./mach` (Python, Clang/GCC, Rust, `cbindgen`, `nasm`, NSS/NSPR) | **MPL-2.0** (+ 3rd-Party) | Ja (offizielle Tarballs & Source) | Ja (offizielle ARM64-Tarballs, glibc ≥ 2.28) | **Basis-Runtime.** Reif, sicherheitsgepflegt, natives Wayland, Portals, MPRIS, D-Bus. |
| **Floorp Runtime** (`Floorp-Projects/Floorp-Runtime`) | Daily Builds (z. B. `daily-1246`, 19.12.2026) | Firefox-Source-Build + Patch-Workflow | **MPL-2.0** (für Noraneko-Runtime) + Firefox-Lizenzen | Ja (`floorp-linux-x86_64-moz-artifact.tar.xz`) | Ja (`floorp-linux-aarch64-moz-artifact.tar.xz`, ~79 MB) | **Beste Referenz für Runtime-Pflege.** Zeigt saubere Trennung von Runtime-Update-Pipeline und UI-Build. |
| **Noraneko** (`Floorp-Projects/noraneko-dev`) | Aktives Testbed für Floorp 12 | **Deno** (`feles-build`), TypeScript, Asset-Injection (`before-mach` / `after-mach`) | **MPL-2.0** | Über Runtime-Artefakt | Über Runtime-Artefakt | **Architektur-Referenz** für modulare JS/TS-Chrome-Schicht; nicht blind als Produkt-Drop-in übernehmen. |
| **Floorp 12** (`Floorp-Projects/Floorp`) | **12.21.6** (auf Firefox **162.0.1**, 17.12.2026) | `deno install --allow-scripts`, `deno task feles-build` | **MPL-2.0** (Teile historisch/extern als *Floorp Shared Source License* erwähnt → pro Datei prüfen!) | Ja (Tarball, Flatpak, PPA) | Ja (Tarball) | **Nicht als Voll-Fork.** Zu viele unnötige Features (Workspaces, PWA/SSB-Stack etc.) und erhöhter Lizenzprüfaufwand. |
| **Zen Browser** (`zen-browser/desktop`) | Auf Firefox **161.0.1** | `@zen-browser/surfer` (Node, Python, Rust, `src/`-Overlay auf `engine/`) | **MPL-2.0** | Ja (Tarball, AppImage, `.mar`) | Ja (AppImage, `.mar`) | **UX-/Packaging-Referenz.** Nicht als Codebasis forken (starke Abweichung von klassischer Browser-Chrome). |

---

## 2. Lokale Build- & System-Prüfung (dieser Rechner)

- **System:** Linux `7.3.9-200.fc44.x86_64` (Fedora 44), Intel Core i3-12100F (8 Threads), **46 GiB RAM** (25 GiB frei), **77 GiB freier Speicher** auf `/home` (92 % belegt).

| Tool / Bibliothek | Status | Hinweis |
| :--- | :--- | :--- |
| `git` 2.56.1, `python3` 3.14.11, `make` 4.4.1, `m4` 1.4.21 | Vorhanden | OK |
| `node` v22.23.4, `npm` 10.9.9, `pnpm` 12.4.2 | Vorhanden | Gut für UI-/Overlay-Tooling (z. B. Surfer-Konzept) |
| `rustc` 1.100.1, `cargo` 1.100.1 | Vorhanden | OK für Firefox-Rust-Teile & FinnOS-Services |
| `clang`/`clang++` 22.1.8, `gcc`/`g++` 16.2.1, `cmake` 4.3.0, `ninja` 1.13.2 | Vorhanden | OK |
| `gtk+-3.0` 3.24.52, `wayland-client` 1.26.0, `dbus-1` 1.16.6, `libpipewire-0.3` 1.6.12 | Vorhanden | Firefox-Laufzeitdeps für Wayland/Portal/Audio da |
| **`deno`** | **Fehlt** | Wird nur für `Floorp`/`noraneko-dev` (`feles-build`) benötigt |
| **`bun`** | **Fehlt** | Optional |
| **`cbindgen`**, **`nasm`** | **Fehlt** | Für vollständigen nativen Gecko-Build nötig |
| **`nss`**, **`nspr`**, **`libpulse`** (devel) | **Fehlt** | Für vollständigen nativen Gecko-Build nötig |

> **Wichtige Einordnung:** Ein reiner **Artifact-/UI-Build** auf Basis einer fertigen Linux-x86_64- oder AArch64-Runtime benötigt *weder* `cbindgen`/`nasm`/`nss`/`nspr` *noch* 40–60 GB Build-Speicher. Auf diesem Rechner ist ein nativer Voll-Build wegen **77 GB freiem Speicher** knapp; für Phase 2 sollte entweder zuerst mit **Artifact-/Prebuilt-Runtime** gearbeitet oder ein separater Build-Host / CI-Runner für native Gecko-Builds genutzt werden.

---

## 3. Wayland-, XDG-Portal- & Architektur-Machbarkeit

- **Wayland:** Firefox 162 unterstützt Wayland nativ über sein GTK3-Platform-Backend (`MOZ_ENABLE_WAYLAND=1`). `finn os/` liefert `gtk3` bewusst aus (`pacman.conf`), um `xdg-desktop-portal-gtk` zu betreiben.
- **Portals & Desktop-Integration:**
  - `FileChooser`, `AppChooser`, `OpenURI` und `Print` sind in `finn os/assets/finnos-portals.conf` bereits auf `gtk` konfiguriert.
  - D-Bus (`dbus-1`), PipeWire (`libpipewire-0.3`) und CUPS sind im Base-Image vorhanden.
- **x86_64 & AArch64:**
  - Sowohl Mozilla Firefox 162.0.1 als auch `Floorp-Projects/Floorp-Runtime` liefern offizielle Linux-Builds für **beide** Architekturen (`x86_64` und `aarch64`).
  - Für AArch64 gilt auf Linux mindestens `glibc 2.28` und `libstdc++ 6.0`.

---

## 4. Portierbarkeit des bestehenden FinnOS-UI (ohne Redesign)

**Ja, machbar ohne Redesign.**
- Das bestehende Design (aus `tabs.css`, `ui/_tokens.fui`, `flourish.jpg` und `FlourishApp.qml`) nutzt einfache, web-native Primitiven: Flexbox/Grid-ähnliche Leisten, gerundete Tabs (`10px`), Pill-Adressleiste (`18px`), Tool-Buttons (`9px`), 4 Pin-Slots und helle/dunkle Tokens (`$ink`, `$raised`, `$accent`, `$paper`).
- Firefox-Browser-Chrome basiert auf HTML, CSS, JavaScript/TypeScript und XUL-Elementen. Die FinnOS-Tokens und Tab-/Toolbar-Regeln können direkt als **CSS-Custom-Properties + minimale JS/TS-Chrome-Schicht** umgesetzt werden.
- **Ein gemeinsames Tab-Modell:** Firefox' `gBrowser` liefert bereits native Unterstützung für horizontale **und** vertikale Tabs (bzw. umschaltbare Präsentations-Modi auf demselben `tabs`-Modell).
- **Keine separate Rust-Shell nötig:** Ein Einbetten von Gecko in eine externe Rust-Shell wird gemäß Architekturkonzept ausgeschlossen (keine stabile Desktop-Embedding-API). Rust bleibt auf optionale FinnOS-Systemdienste über D-Bus/Portals beschränkt.

---

## 5. Lizenzbewertung

- **FinnOS (OS & eigene Bibliotheken):** **MIT** (unverändert).
- **Firefox / Gecko / Noraneko-Runtime:** **MPL-2.0** (Dateiebenen-Copyleft) + Drittanbieterlizenzen.
- **Pflichten:**
  1. Änderungen an MPL-2.0-Dateien müssen weiterhin unter MPL-2.0 bereitgestellt und dokumentiert werden.
  2. Keine Dateien unter *Floorp Shared Source License* oder unklarer Lizenz übernehmen — vor jeder Übernahme Dateikopf prüfen.
  3. Vor einer öffentlichen Veröffentlichung: Mozilla/Firefox-Trademarks durch FinnOS/Flourish-Branding ersetzen und ein SBOM / Lizenzinventar erstellen.

---

## 6. Empfehlung & Go / No-Go für Phase 2

### Entscheidung: **GO (mit gezielter Architekturwahl)**

**Empfohlener Integrationspfad für Phase 2:**
1. **Minimaler Firefox-derived Runtime- & Patch-Layer** nach dem Vorbild von `Floorp-Runtime` (eigene Patches klein, getrennt und leicht rebasierbar halten; keine kompletten Floorp-/Zen-Features importieren).
2. **Schneller UI-Entwicklungs-Loop:** In Phase 2 zuerst mit **Artifact-/Prebuilt-Runtime** (Linux x86_64) starten, damit UI- und Chrome-Änderungen in Sekunden getestet werden können. Parallelen nativen Build-Pfad (`x86_64` + `aarch64`) über `mozconfig` + CI dokumentieren/vorbereiten.
3. **Klare Namens-/Repo-Entscheidung vor Phase 3:** Mit dem Team klären, ob der Firefox-Port als `Flourish` neben oder anstelle von `Elaris` (Ladybird) in `finn os/assets/apps.registry` geführt wird.

### Was in Phase 1 bewusst *nicht* durchgeführt wurde (offene Verifikation)
- Es wurde **kein** nativer Gecko-Build und **kein** laufender Runtime-Spike gestartet, da `Floursih/flourish/` noch leer ist, auf dem Host `deno`, `cbindgen`, `nasm`, `nss`/`nspr`/`libpulse` fehlen und nur 77 GB freier Speicherplatz vorliegen. Der erste ausführbare Spike gehört direkt an den Anfang von **Phase 2**.

### Voraussetzungen für Phase 2
1. Entscheidung zum Repository-Layout in `Floursih/flourish/` (`upstream/`, `patches/`, `ui/`, `packaging/`).
2. Entscheidung: `Flourish` vs. `Elaris` in `finn os/`.
3. Installation von `deno` (falls Noraneko-Tooling genutzt wird) oder Wahl von Node/TS (bereits vorhanden). Für spätere native Builds: `cbindgen`, `nasm`, `nss-devel`, `nspr-devel`, `pulseaudio-libs-devel` und ≥ 40 GB freier Speicher (oder CI-Runner).
