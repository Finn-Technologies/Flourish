# Flourish Architecture Alignment (Noraneko / Floorp-Runtime Proposal)

This document aligns the repository with the 3-layer browser architecture proposal (Firefox/Gecko runtime, minimal integration layer, custom FinnOS Browser UI) and states honestly what runs **today** versus what requires a **native rebuild or new upstream integration surface**.

## 1. Three-Layer Separation

| Layer | License | Current Implementation | Next Step for Full "Own Browser" |
| :--- | :--- | :--- | :--- |
| **A. Firefox / Gecko Runtime** | MPL-2.0 | Pinned `162.0.2` via `upstream/runtime.lock.json` (Linux `x86_64` + `aarch64` SHA-256 sums), native `mozconfig.x86_64` / `mozconfig.aarch64`, 2 minimal source patches in `patches/`. | Stand up reproducible CI builds for `x86_64` & `aarch64` with `cbindgen`, `nasm`, `nss/nspr/pulseaudio` devel. |
| **B. Modular Integration Layer** | MIT | `bridge/policies.json`, `bridge/user.js` (Wayland, XDG Portals, Split View, zero-AI Link Preview), **Layer B autoconfig bridge** (`bridge/autoconfig.js` + `bridge/flourish.cfg`, running in Firefox's autoconfig sandbox), pure-Rust `flourish-launcher` (`src/main.rs`, `src/system.rs`, `src/native_host.rs` — profile sync, D-Bus/portal probe, Native Messaging host). | Move the autoconfig-script bridge into a full privileged `chrome/modules` ES-module bundle once a native build pipeline is available, so bridge code gets normal module tooling, tests, and a toolbar-button/picker API without the autoconfig sandbox limits (`Cu`/`Ci`/`Services`/`ChromeUtils` only). |
| **C. Custom FinnOS Browser UI** | MIT | Token-synced `ui/tokens.css`, dual-mode `ui/userChrome.css`, de-branded `ui/userContent.css`, own **New Tab**, **Settings**, **Downloads**, **Onboarding**, and **Error** pages (`ui/*.html/.css/.js`) with `ui/ipc.js` + `ui/bridge.html` for live chrome updates. | Graduate `ui/*.html` + chrome widgets to TypeScript + SolidJS/Preact inside the Layer B loader once the native build pipeline runs — keeping the exact same FinnOS design tokens. Native FinnUI widgets remain blocked on a FinnUI web-renderer backend or a Gecko embedding API. |

## 2. What CSS Alone Cannot Do — and What Layer B Now Covers

CSS overrides restyle tabs, sidebar, URL bar, and split-view panes, and hide Firefox clutter. Layer B (`bridge/flourish.cfg`) now adds the privileged chrome hooks over unmodified `162.0.2`:

- **Own routing:** `Ctrl+T` / New Tab open `chrome/newtab.html`; the Settings entry points open `chrome/settings.html`, so Firefox's stock `about:preferences` redesign pane is not shown in normal use.
- **Live Settings:** `ui/settings.html` sends state via `ui/ipc.js` → hidden `chrome/bridge.html?d=…` → `gBrowser.addProgressListener`, and the bridge applies theme variables, layout attributes, layout prefs (`sidebar.revamp`, `sidebar.verticalTabs`), motion, and the real default search engine (`SearchService`).
- **Layout switching from onboarding:** the Classic/Sidebar cards send `{op:"layout"}` through the same IPC channel; the chrome layout changes without dropping tabs.
- **Persistence:** layer B persists state into `finnos.ui.state`, launch prefs, and `~/.config/finn/flourish-state.json` so same-profile restarts restore all visual settings. `flourish-launcher --sync-profile` carries layout/prefs/search engine plus the full state snapshot into a fresh profile (`chrome/profile-defaults.json` + `.js`), and the bridge hydrates that snapshot on first run (theme, accent, radius, gaps, density, toolbar, engine), then mirrors runtime state to `chrome/profile-state.js`.

Still requiring source patches or a native rebuild:

- Replace Shadow-DOM Firefox icons/illustrations (`moz-page-nav`, `net-error-card`) or Fluent brand strings without `patches/0002-flourish-branding.patch` built into the runtime. The artifact build (`docs/BUILD_PATHS.md`) does compile it and was verified live on host and VM; a stock runtime from `scripts/fetch-runtime.sh` does not contain it.
- Swap Gecko's HTML chrome for native FinnUI widgets (no web/XUL renderer in `finn-ui`; see `docs/FINNUI_GECKO_GATE.md`).
- Extend Firefox's own chrome internals beyond what `Cu`/`Ci`/`Services`/`ChromeUtils` expose in the autoconfig sandbox (no `IOUtils`/`PathUtils`/`URL` there).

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

- **MIT:** `src/`, `ui/`, `scripts/`, `bridge/user.js`, `bridge/policies.json`, `bridge/autoconfig.js`, `bridge/flourish.cfg`, `docs/`, `packaging/`, FinnOS tokens & Hugeicons SVGs.
- **MPL-2.0:** Firefox/Gecko runtime and modified upstream files in `patches/`.
- **No GPL-3.0 code copied** from Helium, Elaris, or Ardia distributed binaries.
- **FinnUI boundary:** `finn-ui` (Rust/GTK 3) remains native-only; Gecko chrome cannot embed GTK widgets directly. See `docs/FINNUI_GECKO_GATE.md`.
