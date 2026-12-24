# Flourish Architecture Alignment (Noraneko / Floorp-Runtime Proposal)

This document aligns the repository with the 3-layer browser architecture proposal (Firefox/Gecko runtime, minimal integration layer, custom FinnOS Browser UI) and states honestly what runs **today** versus what requires a **privileged JS loader or native rebuild**.

## 1. Three-Layer Separation

| Layer | License | Current Implementation | Next Step for Full "Own Browser" |
| :--- | :--- | :--- | :--- |
| **A. Firefox / Gecko Runtime** | MPL-2.0 | Pinned `162.0.2` via `upstream/runtime.lock.json` (Linux `x86_64` + `aarch64` SHA-256 sums), native `mozconfig.x86_64` / `mozconfig.aarch64`, 2 minimal source patches in `patches/`. | Stand up reproducible CI builds for `x86_64` & `aarch64` with `cbindgen`, `nasm`, `nss/nspr/pulseaudio` devel. |
| **B. Modular Integration Layer** | MPL-2.0 / MIT | `bridge/policies.json`, `bridge/user.js` (Wayland, XDG Portals, Split View, zero-AI Link Preview), pure-Rust `flourish-launcher` (`src/main.rs`, `src/system.rs`, `src/native_host.rs` — D-Bus/portal probe + Native Messaging host). | Adopt a minimal Noraneko-style privileged JS entrypoint (`chrome/modules` or Vite-built TS/Solid bundle loaded via small `autoconfig`/patch hook) so toolbar commands, Split View picker, compact mode, and custom `about:*` routing work directly inside Gecko chrome. |
| **C. Custom FinnOS Browser UI** | MIT | Token-synced `ui/tokens.css`, dual-mode `ui/userChrome.css`, de-branded `ui/userContent.css`, standalone **New Tab**, **Settings**, **Downloads**, **Onboarding**, and **Error** pages (`ui/*.html/.css/.js`). | Graduate `ui/*.html` + chrome widgets to TypeScript + SolidJS/Preact inside the Layer B loader once the native build pipeline runs — keeping the exact same FinnOS design tokens. |

## 2. Why Today's `userChrome.css` Alone Cannot Be 100% "Not Firefox"

CSS overrides can restyle tabs, sidebar, URL bar, and split-view panes, and hide Firefox clutter. They **cannot**:

- Override Firefox 162's locked `browser.settings-redesign.enabled = true` default pane (`paneSync`) inside `preferences.js`.
- Replace Shadow-DOM Firefox icons/illustrations (`moz-page-nav`, `net-error-card`) without `patches/0002-flourish-branding.patch` compiled into `omni.ja` / the runtime.
- Inject new DOM toolbar buttons or a custom drag-and-drop Zen-style Split View splitter action without a privileged JS layer (Layer B).
- Directly persist HTML `ui/settings.html` choices back into `prefs.js` without the Native Messaging host (`flourish-launcher --native-host`) or privileged chrome JS.

## 3. Native Split View & Zero-AI Link Preview (Verified in Firefox 162.0.2)

Instead of reimplementing fragile overlays, Flourish configures Gecko's built-in engines:

- **Split View:** `browser.tabs.splitView.enabled = true` (`tabsplitview.mjs`, `MozTabSplitViewWrapper`). Right-click any tab → *Add Split View* or drag tabs into split view; styled in `ui/userChrome.css` with Zen-like framed gaps and calm focus states.
- **Link Preview (Zero AI):** `browser.ml.linkPreview.enabled = true`, `browser.ml.linkPreview.longPress = true` (`650ms`), `browser.ml.linkPreview.shift = true`, while **AI key points are explicitly blocked** (`browser.ai.control.linkPreviewKeyPoints = "blocked"`, `browser.ai.control.default = "blocked"`, `browser.ml.linkPreview.optin = false`, `browser.ml.linkPreview.collapsed = true`).

## 4. Automated Upstream Update Strategy (Floorp Runtime Pattern)

See `.github/workflows/upstream-update.yml` (manual or weekly schedule):

1. Query Mozilla's latest Firefox release JSON (`product-details.mozilla.org`).
2. Compare against `upstream/runtime.lock.json`.
3. Download SHA-256 sums for `source`, `linux-x86_64`, and `linux-aarch64`.
4. Open a draft PR / report when a newer release exists, ready for patch rebase, `scripts/check.sh`, and Marionette verification (`scripts/test-bridge.py`).
5. Never auto-merge without human review.

## 5. Licensing Boundaries

- **MIT:** `src/`, `ui/`, `scripts/`, `bridge/user.js`, `bridge/policies.json`, `docs/`, `packaging/`, FinnOS tokens & Hugeicons SVGs.
- **MPL-2.0:** Firefox/Gecko runtime and modified upstream files in `patches/`.
- **No GPL-3.0 code copied** from Helium, Elaris, or Ardia distributed binaries.
- **FinnUI boundary:** `finn-ui` (Rust/GTK 3) remains native-only; Gecko chrome cannot embed GTK widgets directly. See `docs/FINNUI_GECKO_GATE.md`.
