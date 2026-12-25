# FinnUI ↔ Firefox Chrome Gate & Reference License Audit

Source of truth: `Floursih/firefoxport/FINNOS_BROWSER_UX_AND_FEATURE_CONCEPT.md` (Sections 3 & 7).

## 1. Honest FinnUI ↔ Gecko Architecture Gate

Firefox's desktop browser chrome renders inside Mozilla's privileged web-technology environment (HTML/XUL/CSS/JS).  
`FinnOS-SDK` (`finn-ui`, `gtk = "0.18"`, pinned read-only at `21b16d8bf0c60a93d41f67ba5b075f9431afa180`) is a **native Rust toolkit** and does not expose a web/XUL widget renderer.

Therefore, per Section 3 of the UX concept, this project explicitly records:

- **CSS/HTML styling inside `ui/userChrome.css`, `ui/userContent.css`, `ui/newtab.*`, `ui/settings.*`, `ui/error.*`, `ui/onboarding.*`, and `ui/downloads.*` is *not* an embedded native FinnUI widget tree.**
- It faithfully mirrors FinnOS's canonical design tokens (`finn os/ui/_tokens.fui` → `ui/tokens.css`), Fixel Display typography, MIT Hugeicons stroke grid (`24×24`, `1.5px`), reduced-motion (`0ms`), and calm surface hierarchy. Custom colors entered in Settings are a user preference layered on top of those tokens.
- **No parallel toolkit** (Qt6/QML, GPUI, Tauri, Elaris UI, React/Vue/Svelte) is introduced.
- **Native Rust integration** lives in the clean, decoupled `flourish-launcher` crate (`src/main.rs`, `src/url.rs`, `src/system.rs`, `src/native_host.rs`).
- **Single tab model:** Classic (horizontal) and Sidebar (vertical) are views over the exact same Gecko `gBrowser` instance.
- **Two-layer bridge, no private Gecko patches for UI behaviour:** Layer A is `bridge/user.js` + `ui/userChrome.css` + `ui/userContent.css` + own internal pages. Layer B (`bridge/autoconfig.js` → `bridge/flourish.cfg`) runs in the Firefox autoconfig sandbox: it routes New Tab / Settings to the own pages, applies persisted state to chrome and windows, switches layout prefs and the real default search engine (`SearchService`), and watches `chrome/bridge.html?d=…` navigations through a `gBrowser` progress listener. Internal pages talk to it with `window.FlourishIPC.send()` (`ui/ipc.js`); there is no direct content-to-chrome privilege shortcut.
- **Runtime state mirror & fresh-profile hydration:** the bridge persists the complete visual/behaviour state to `~/.config/finn/flourish-state.json` alongside `finnos.ui.state` and launch prefs, and writes the hydrated runtime state to the profile-local `chrome/profile-state.js`; Settings overlays the runtime-owned fields (layout, engine, sidebar side, hover, split view, link preview, preview trigger, long-press) on load so a fresh page never shows defaults or resets the layout when only the search engine changes. A profile synced by `flourish-launcher --sync-profile` carries the snapshot in `chrome/profile-defaults.json` + `.js`; on first run the bridge hydrates `cleanState` from it (theme, accent, radius, gaps, density, toolbar, engine) before mirroring, so a fresh profile already has the previous look with zero manual setup (`scripts/test-profile-sync.py`, 14 checks on host and VM). The content→chrome channel stays one-way.
- **Short message for extending FinnUI (English):** *Flourish currently mirrors FinnOS tokens in Gecko's HTML/CSS chrome because FinnUI is a native Rust toolkit with no web/XUL renderer. To replace that chrome with real FinnUI widgets later, please expose either a web-renderer backend for FinnUI or a supported browser-chrome embedding surface; until then Flourish stays on Firefox chrome plus the native Rust launcher.*

## 2. Reference Browser Code & License Audit

| Project | Declared License | Reuse Policy in Flourish | Actual Code Copied |
| :--- | :--- | :--- | :--- |
| **Mozilla Firefox / Gecko** | MPL-2.0 (+ third-party) | Base runtime; minimal isolated source patches in `patches/` | Unmodified runtime binary + 2 MPL-2.0 patch files |
| **Zen Browser** | MPL-2.0 | Product/UX reference only (vertical tabs, compact mode) | None |
| **Helium** | GPL-3.0 | Product/UX reference only (calm defaults, privacy) | None |
| **Elaris / Elaris UI** | GPL-3.0-only | Design-principle reference only (surface hierarchy, reduced motion, WCAG) | None |
| **Ardia** | Apache-2.0 (own files) / GPL-3.0 (distributed app) | UX reference only (layout onboarding, downloads popover) | None |
| **Hugeicons Free** | MIT | Single icon family (`ui/icons/`, `ui/icons/LICENSE-hugeicons.md`) | MIT SVG icons |
| **Finn-Technologies/Flourish** | MIT | URL normalization & 4-slot pin persistence (`src/url.rs`) | MIT Rust logic |

## 3. Acceptance Criteria Status (UX Concept Section 9)

- [x] Classic & Sidebar onboarding (`ui/onboarding.html`) with live previews; selecting a card switches the real chrome layout over `ui/ipc.js` without losing tabs.
- [x] Single `gBrowser` tab model powers both horizontal and vertical presentations (verified in `scripts/test-bridge.py`).
- [x] Keyboard & mouse accessible controls with visible focus rings and `prefers-reduced-motion: reduce` (`0ms`); smooth-motion toggle and reduced-motion overrides cover the custom animations.
- [x] Own Settings UI (`ui/settings.html`) instead of stock Firefox preferences: 11 searchable panes, custom colors, Zen-style frame gap / radius / tint / density / font scale / compact mode, toolbar buttons, tab behavior, permissions, and export. Changes apply live to chrome through the Layer B bridge; font scale drives URL bar and tab-label sizing as well as internal pages.
- [x] Search engine choice lives only in Settings → Search (DuckDuckGo, Google, Bing, Wikipedia — the engines shipped in Firefox 162.0.2), applied to the real Gecko default engine and reflected in URL bar and New Tab, including fresh synced profiles.
- [x] Zen-style Split View uses native `gBrowser.addTabSplitView` with styled panes, splitter, paired tab wrapper, toolbar button, and Separate / Reverse / Close menu.
- [x] Live Link Preview is the native Gecko panel with AI key points blocked, restyled to Flourish surfaces.
- [x] Calm New Tab (`ui/newtab.html`) has no engine picker, a contour-line canvas background, and stops animation under reduced motion.
- [x] Phase 5 launcher: profile sync, system probe, user-level desktop/native-host installer, and a framed-stdio Native Messaging host that also recognises Firefox's caller-id + `--parent-window=` invocation.
- [x] Download Manager UX (`ui/downloads.html`) with pause/resume/cancel/retry/copy-path/remove-from-list and explicit confirmation dialog separating list removal from disk deletion.
- [x] Standalone `file://` preview clearly labeled as simulated; live backend remains Gecko `Downloads.sys.mjs`.
- [x] No automatic opening or execution of downloaded files.
- [x] No Elaris GPL-3.0-only code or Helium GPL-3.0 code copied into MIT FinnOS components.
- [x] No unverified Ardia code copied.
- [ ] **Native FinnUI widget tree inside Gecko chrome:** explicitly not possible without either a FinnUI web-renderer backend or a separate Gecko embedding API (documented trade-off above).
