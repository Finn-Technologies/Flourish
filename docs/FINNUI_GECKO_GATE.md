# FinnUI ↔ Firefox Chrome Gate & Reference License Audit

Source of truth: `Floursih/firefoxport/FINNOS_BROWSER_UX_AND_FEATURE_CONCEPT.md` (Sections 3 & 7).

## 1. Honest FinnUI ↔ Gecko Architecture Gate

Firefox's desktop browser chrome renders inside Mozilla's privileged web-technology environment (HTML/XUL/CSS/JS).  
`FinnOS-SDK` (`finn-ui`, `gtk = "0.18"`, pinned read-only at `21b16d8bf0c60a93d41f67ba5b075f9431afa180`) is a **native Rust toolkit** and does not expose a web/XUL widget renderer.

Therefore, per Section 3 of the UX concept, this project explicitly records:

- **CSS/HTML styling inside `ui/userChrome.css`, `ui/userContent.css`, `ui/newtab.*`, `ui/error.*`, `ui/onboarding.*`, and `ui/downloads.*` is *not* an embedded native FinnUI widget tree.**
- It faithfully mirrors FinnOS's canonical design tokens (`finn os/ui/_tokens.fui` → `ui/tokens.css`), Fixel Display typography, MIT Hugeicons stroke grid (`24×24`, `1.5px`), reduced-motion (`0ms`), and calm surface hierarchy.
- **No parallel toolkit** (Qt6/QML, GPUI, Tauri, Elaris UI, React/Vue/Svelte) is introduced.
- **Native Rust integration** lives in the clean, decoupled `flourish-launcher` crate (`src/main.rs`, `src/url.rs`, `src/system.rs`, `src/native_host.rs`).
- **Single tab model:** Classic (horizontal) and Sidebar (vertical) are views over the exact same Gecko `gBrowser` instance.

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

- [x] Classic & Sidebar onboarding (`ui/onboarding.html`) with live previews; layout switchable without losing tabs.
- [x] Single `gBrowser` tab model powers both horizontal and vertical presentations (verified in `scripts/test-bridge.py`).
- [x] Keyboard & mouse accessible controls with visible focus rings and `prefers-reduced-motion: reduce` (`0ms`).
- [x] Download Manager UX (`ui/downloads.html`) with pause/resume/cancel/retry/copy-path/remove-from-list and explicit confirmation dialog separating list removal from disk deletion.
- [x] Standalone `file://` preview clearly labeled as simulated; live backend remains Gecko `Downloads.sys.mjs`.
- [x] No automatic opening or execution of downloaded files.
- [x] No Elaris GPL-3.0-only code or Helium GPL-3.0 code copied into MIT FinnOS components.
- [x] No unverified Ardia code copied.
- [ ] **Native FinnUI widget tree inside Gecko chrome:** explicitly not possible without either a FinnUI web-renderer backend or a separate Gecko embedding API (documented trade-off above).
