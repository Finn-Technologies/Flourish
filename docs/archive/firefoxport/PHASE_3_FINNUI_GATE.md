# Phase 3 — Architektur-Gate: FinnUI ↔ Firefox-Chrome

> **Datum:** 2026-12-24  
> **Bezug:** `FINNOS_BROWSER_UX_AND_FEATURE_CONCEPT.md` §3 („Important engineering gate: FinnUI ↔ Firefox chrome“)  
> **Regel:** Keine stillen HTML/CSS-Lookalikes als „FinnUI-konform“ ausgeben; bei fehlendem Integrationspfad anhalten und den Trade-off explizit entscheiden lassen.

---

## 1. Faktischer Befund im Repo (`finn os/`, nur gelesen)

| Komponente | Tatsächliche Technik | Web-/Firefox-Chrome-Export? |
| :--- | :--- | :--- |
| `finn os/ui/_tokens.fui` | Design-Token-Quelle (Farben, Spacing, Radien, Typografie `Fixel Display`, Motion) | **Nein** — `tools/tokens.py` erzeugt aktuell nur `src/ui/generated_tokens.hpp` (C++). |
| `finn os/src/ui/` (`libfinnui`, `libfinnui_qml`) | Natives **C++20 / Qt 6 QML** (`FinnUI 1.0`) | **Nein** — kein HTML/XUL/CSS-Export. |
| `finn os/rust/ui/` (`finn-ui`) | Natives **Rust / GTK 3** (`gtk = "0.18"`, `components.rs`, `glass.rs`, `spring.rs`, `style.css`, `apps.css`) | **Nein** — kein Web-/Firefox-Chrome-Renderer. |
| **Firefox 162.0.2** | Privilegiertes **HTML/XUL/CSS/JS** (`browser.xhtml`, `userChrome.css`, WebExtensions) | Desktop-Gecko ist **kein** einbettbares Drop-in-WebView für GTK 3 oder Qt 6. |

### Nebenbefund: Token-Abweichung zu Phase 2
Die bisherigen Werte in `Floursih/flourish/ui/tokens.css` kamen aus dem historischen `tabs.css`. In der aktuellen Single Source of Truth `finn os/ui/_tokens.fui` gelten u. a.:
- Accent: **`#0066DB`** (statt `#0a84ff`, kontrastgeprüft ≥ 4,5:1 mit weißem Text)
- Palette: `bone` `#FBFBFD` / `#0B0D12`, `tile` `#FFFFFF` / `#171B24`, `ink` `#0F141A` / `#F5F7FA`
- Font: **`Fixel Display`** (Fallback `DejaVu Sans, sans-serif`)
- Radien: `r_xs 4px`, `r_sm 6px`, `r_md 8px`, `r_lg 12px`, `r_nav 5px`, `r_pill 999px`

---

## 2. Entscheidungsoptionen für Phase 3

1. **Option A (Empfohlen für echte Firefox-Migration): Token-Sync + Firefox-Chrome (`userChrome.css` / später Artifact-Chrome)**
   - Ein kleiner Generator in `Floursih/flourish/scripts/` liest `finn os/ui/_tokens.fui` (schreibgeschützt) und erzeugt `ui/tokens.css` automatisch (kein manuelles Driften).
   - Die Browser-Chrome nutzt Firefox' dokumentierte Standard-Oberfläche (**Classic** horizontal + **Sidebar** vertikal auf demselben `gBrowser`-Tab-Modell, reduziertes Layout, `prefers-reduced-motion`, Tastaturfokus) im **FinnOS-Token-Design**, inkl. kompaktem Downloads-Zugang auf Basis von Firefox' echtem Download-Subsystem.
   - **Ehrlicher Trade-off:** Das sind keine nativen GTK-/QML-Widgets von `FinnUI`, sondern Firefox-Chrome mit synchronisierten FinnOS-Tokens. Dafür bleibt alles wartbar, sicher, Wayland-nativ und ohne instabile Gecko-Embedding-Hacks.

2. **Option B: Eigener Gecko-Embed / Native-FinnUI-Shell**
   - Eine native Rust/GTK- oder Qt6-FinnUI-Shell rund um eine eingebettete Gecko-Fläche.
   - **Ehrlicher Trade-off:** Desktop-Gecko bietet kein unterstütztes Drop-in-WebView. Eingabe, Fokus, Drag-and-Drop, Popups, Barrierefreiheit, GPU-Surfaces und Sicherheitsdialoge müssten aufwendig nachgebaut und gewartet werden (deutlich höheres Risiko, bricht das Ziel „reife Gecko-Dienste wiederverwenden“).

3. **Option C: Erst ein `FinnUI`-Web-Renderer / Token-Export als eigenes Vorprojekt**
   - Vor Phase 3 wird ein echter Web-Export für `FinnUI` entworfen, erst danach geht der Browser-UI-Port weiter.
   - **Ehrlicher Trade-off:** Maximale Komponententreue, aber hoher Vorlauf und außerhalb des aktuellen Scopes von `Floursih/flourish/`.
