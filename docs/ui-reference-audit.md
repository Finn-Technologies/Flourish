# UI Reference & Integration Boundary Audit — Flourish (`0.9.x`)

## 1. Real FinnUI ↔ Firefox/Gecko Integration Boundary (Loop 1 Verified)

| Layer | Technology & Version | Owner / License | Process / Window |
| :--- | :--- | :--- | :--- |
| **Pinned FinnOS-SDK `finn-ui`** | `finn-ui` `0.0.4-dev`, `gtk = "0.18"` (`gtk+-3.0 3.24.52` on host) at commit `FinnOS-SDK 21b16d8bf0c60a93d41f67ba5b075f9431afa180` (`finn os/components.lock`) | FinnOS | Inspectable read-only reference; **not embedded inside Firefox's Gecko window** |
| **Rust Launcher Core** | `flourish-launcher` (`Cargo.toml`, pure-std zero-dep MIT crate in `src/main.rs`, `src/url.rs`) | FinnOS (MIT) | Spawns/configures Firefox profile, syncs tokens & `flourish-pins.tsv`, passes `--layout classic\|sidebar` |
| **Browser Engine & Chrome** | Mozilla Firefox / Gecko **`162.0.2`** (ESR ref `153.9.0esr`), unmodified binary in `.runtime/x86_64/firefox/` | Mozilla (MPL-2.0) | Separate top-level Wayland/X11 window rendered by Gecko (`browser.xhtml`) |
| **Chrome Styling & Tokens** | `ui/tokens.css` (generated from `finn os/ui/_tokens.fui`), `ui/userChrome.css`, `ui/userContent.css`, `bridge/user.js` | FinnOS (MIT) | Loaded directly by Firefox into `browser.xhtml` and internal `about:*` pages |

### Explicit Honesty Statement
- **No fake native embedding:** `userChrome.css` styles Firefox's native XUL/HTML chrome using canonical FinnOS tokens (`--finn-*`) and Hugeicons-grid MIT SVGs. It is **not** an embedded Rust/GTK `finn-ui` (`GlassWindow`, `GlassSidebar`, `GlassCard`) widget tree inside Gecko.
- **Why `FinnOS-SDK 21b16d8` matters:** That pinned commit carries the message `"Replace Flourish integration with Elaris"`. Per project scope, `finn os/` stays read-only and **Flourish** evolves in `Floursih/flourish/` as a separate Firefox/Gecko-backed browser using FinnOS's canonical design tokens and icon language.
- **No mixed toolkits:** No Qt6/QML FinnUI, GPUI, Tauri, React, Vue, or Svelte is introduced.
- **Shadow DOM limit (Firefox 162):** The 4 bottom utility icons inside `sidebar-main` render inside Firefox's Shadow DOM. Plain `userChrome.css` cannot style their rounded dock container without an MPL-2.0 Gecko patch.

## 2. Reference Product Audit

| Reference | License / Role | What We Adopt (Conceptual Only) | What We Reject |
| :--- | :--- | :--- | :--- |
| **Arc / Dia** | Visual reference | Calm vertical sidebar rhythm, compact pinned favorites grid at top, clean section label (`TODAY`), floating rounded web content sheet | Heavy browser-side promo cards, complex Spaces/Boosts bloat, non-native custom modal stacks |
| **Zen Browser** | MPL-2.0 (ref only) | Generous gutter around rounded content sheet, quiet collapsed/expanded sidebar ergonomics, crisp dark/light surface contrast | Copying MPL-2.0 source files into MIT directories, extra sidebar toolbars that compete with Gecko defaults |
| **Helium** | Visual reference | Minimal horizontal Classic tab bar, restrained nav bar icons (`← → ↻`), zero marketing/AI clutter | Removing standard Firefox accessibility/security affordances (`#identity-box` lock state remains intact) |
| **Ardia** | Product reference | Dual-layout model (Classic horizontal ↔ Sidebar vertical) over **one shared `gBrowser` tab model**, persisted layout preference | Separate forked tab lists per layout, fake unimplemented menu entries |
| **Elaris** | FinnOS sibling browser | Canonical `finn os/ui/_tokens.fui` palette, Fixel Display typography, reduced-motion contract (`0ms` transitions) | Modifying `finn os/` or mixing Elaris's runtime into `flourish/` |
| **Firefox Acorn** | Engine baseline | Native keyboard navigation, focus rings (`:focus-visible`), high-contrast text hierarchy, XDG Desktop Portal integration, safe URL/security indicators | Default AI/account/extension/promo clutter (`#smartwindow-*`, `#fxa-toolbar-menu-button`, `#unified-extensions-button`, etc.) |

## 3. Core UX Principles Locked for `0.9.x`
1. **One tab model:** Switching Classic ↔ Sidebar preserves all open tabs, pinned state, and history via Gecko's `gBrowser`.
2. **Uniform geometry:** `8px` (`--finn-r-md`) radius across all inner controls (tabs, pinned tiles, URL bar, toolbar buttons, `New Tab`), `12px` radius on the floating content sheet.
3. **Zero fake affordances:** Every visible control maps to a working Firefox command (`#sidebar-button`, `#back-button`, `#forward-button`, `#reload-button`, `#urlbar`, `#PanelUI-menu-button`, `#tabs-newtab-button`).
4. **Honest surface depth:** Soft ambient shadows tuned per Light/Dark mode instead of harsh borders or left accent stripes on active tabs.
5. **Respect reduced motion:** All hover/press/surface transitions drop to `0ms` when `prefers-reduced-motion: reduce` is active (via `ui/tokens.css`).
