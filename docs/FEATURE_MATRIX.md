# Flourish Feature Matrix (Concept → Implementation)

Source of truth: `Floursih/firefoxport/FINNOS_BROWSER_UX_AND_FEATURE_CONCEPT.md`.
Current UI/bridge version: **0.9.2** (Layer A + Layer B on unmodified Firefox `162.0.2`).

## 1. Included Core Features

| Feature | Engine / Mechanism |
| :--- | :--- |
| Back / Forward / Reload / Stop | Native Gecko toolbar + MIT Hugeicons (`ui/icons/`, `ui/userChrome.css`) |
| Omnibox (URL + Search) | Native Gecko `#urlbar`, styled with FinnOS tokens. The search engine is chosen only in Settings and applied to the real Gecko default engine via `SearchService` (`bridge/flourish.cfg`), so URL bar and New Tab always match |
| Own Settings UI (not stock Firefox) | `ui/settings.html`, `settings.css`, `settings.js`: 11 searchable panes (General, Home, Search, Appearance, Tabs, Privacy, Passwords, Downloads, Language, Data, System), custom accent/tint colors, Zen-style frame gap, radius, density, font scale, compact mode, toolbar buttons, tab behavior, site permissions, `flourish-user.js` export. Changes reach the browser chrome live over the content→chrome bridge (`ui/ipc.js` → `FlourishIPC.send` → Layer B `gBrowser` progress listener) |
| Search engine selection | Settings → Search: DuckDuckGo, Google, Bing, Wikipedia (the shipped Gecko engines). Not present on New Tab. Applied live through `SearchService.sys.mjs`, persisted as `finnos.engine.default`, and seeded into fresh profiles (`chrome/profile-defaults.js`) |
| Classic (horizontal) & Sidebar (vertical) tabs | Single shared Gecko `gBrowser` model, persisted in `~/.config/finn/flourish-layout` (`src/main.rs`). Classic keeps pinned tabs compact, shows a clear active tab and an always-discoverable close action. Layout changes also switch `sidebar.revamp` / `sidebar.verticalTabs` live |
| Split View (Zen-style) | Native Firefox 162 `gBrowser.addTabSplitView` / `browser.tabs.splitView.enabled`; styled panes, active-pane accent outline, drag handle, tab-strip pair, toolbar split button and Separate / Reverse / Close menu (`ui/userChrome.css`) |
| Live Link Preview | Native Gecko link preview panel enabled (`browser.ml.linkPreview.*`, long-press 650 ms / Shift), key-point AI blocked (`browser.ai.control.linkPreviewKeyPoints = "blocked"`), restyled to Flourish surfaces (`#link-preview-panel`) |
| Pinned tabs / favorites | Native pinned tabs + `flourish-pins.tsv` CLI (`--pin`, `--unpin`, `--list-pins`) |
| Reorder / duplicate / close / reopen / session restore | Native Gecko tab & session services |
| Bookmarks & History | Native Gecko sidebar tools (`sidebar.main.tools = "history,bookmarks,passwords"`) |
| Download Manager | Native Gecko `Downloads.sys.mjs` + styled `about:downloads` (`ui/userContent.css`); Flourish download popover and full-page preview (`ui/downloads.html`, `downloads.js`) with explicit delete confirmation separated from list removal |
| Find in Page (`Ctrl+F`), Private Window, Permissions, Extensions, Passwords, Tracking Protection | Native Gecko services (XDG Desktop Portal enabled in `bridge/user.js`). Private windows inherit the active layout and bridge tokens |
| Calm New Tab 3.0 | Simple own page (`ui/newtab.html`, `newtab.css`, `newtab.js`): flowing contour-line canvas in the active accent color with pointer parallax, live clock/greeting, one search field whose engine comes from Settings, interactive favorites with an empty state + `flourish-pins.tsv` → `chrome/newtab-pins.json`. No search-engine picker on the page. `prefers-reduced-motion: reduce` and the Settings motion switch stop the animation |
| Unified Error Pages (10 states) | `ui/error.html`, `error.css`, `error.js` + 7 MIT SVGs in `ui/brand/error-*.svg` covering `offline`, `dns`, `refused`, `timeout`, `reset`, `tls`, `blocked`, `http5xx`, `http404`, `crash` |
| Onboarding (Classic vs. Sidebar) | `ui/onboarding.html`, `onboarding.css`, `onboarding.js` with accurate miniature previews; selecting a card sends `{op:"layout"}` through `ui/ipc.js`, switches the real chrome layout, then continues to New Tab |
| Phase 5 system integration | `src/system.rs` (`--system-check [--json]`), `src/native_host.rs` (4-byte LE framed JSON host; Firefox invocation with extension id / `--parent-window=` or `--native-host`), `packaging/org.finnos.Flourish.desktop`, `packaging/native-messaging/org.finnos.flourish.json`, `scripts/install-desktop.sh` (`docs/PHASE_5_SYSTEM_INTEGRATION.md`, `docs/FINNUI_GECKO_GATE.md`) |
| Automated Phase 4 & 5 verification | `scripts/test-bridge.py` (48 Marionette checks: bridge version/Layer B, layout switching, classic pinned-tab geometry, settings bridge, search engine switch, navigation, bookmarks/history, downloads, add-ons, synced UI pages, Wayland/portals) + `scripts/test-ui.py` (23 interactive checks on own pages) + `scripts/check.sh` + `cargo test --offline` (14 launcher unit tests) |

## 2. Removed / Disabled Out-of-Scope Firefox Features

| Feature / Clutter | Removed Via |
| :--- | :--- |
| **Built-in AI / Chatbot / SmartWindow / AI Link-Preview Key Points** | `bridge/user.js` (`browser.ml.enable`, `browser.ml.chat.*`, `browser.ai.control.linkPreviewKeyPoints = "blocked"`) + `ui/userChrome.css` (`#smartwindow-*`, `#ai-window-*`). Link preview itself stays enabled as a non-AI native panel |
| **Pocket & Sponsored Stories / Top Sites / Discover** | `bridge/policies.json` (`DisablePocket`, `FirefoxHome.Pocket/Sponsored* = false`) + `bridge/user.js` (`extensions.pocket.enabled`, `activity-stream.* = false`) + `ui/userChrome.css` (`#save-to-pocket-button`) + `ui/userContent.css` |
| **Firefox Accounts / Mozilla Account & Sync** | `bridge/policies.json` (`DisableFirefoxAccounts = true`) + `bridge/user.js` (`identity.fxaccounts.* = false`) + `ui/userChrome.css` (`#fxa-toolbar-menu-button`, `#appMenu-fxa-*`, `#sync-button`) + `ui/userContent.css` (`#category-sync`, `#fxaGroup`) |
| **Shopping / Review Checker** | `bridge/user.js` (`browser.shopping.experience2023.enabled = false`) |
| **Telemetry, Studies, Normandy, Experiments, Feedback** | `bridge/policies.json` (`DisableTelemetry`, `DisableFirefoxStudies`, `DisableFeedbackCommands`) + `bridge/user.js` (`toolkit.telemetry.*`, `datareporting.*`, `app.normandy.*`, `app.shield.* = false`) |
| **Terms of Use Bootstrap Modal** | `bridge/policies.json` (`SkipTermsOfUse = true`) + `bridge/user.js` (`termsofuse.bypassNotification = true`) |
| **Firefox View** | `bridge/user.js` (`browser.tabs.firefox-view* = false`) + `ui/userChrome.css` (`#firefox-view-button`) |
| **More from Mozilla / What's New / VPN / Relay Promos / CFR** | `bridge/policies.json` (`UserMessaging.* = false`) + `bridge/user.js` (`browser.preferences.moreFromMozilla`, `browser.vpn_promo.enabled`, `browser.uitour.enabled`, `browser.messaging-system.whatsNewPanel.enabled = false`) + `ui/userChrome.css` + `ui/userContent.css` |
| **Firefox Labs / Experimental Settings** | `bridge/policies.json` (`UserMessaging.FirefoxLabs = false`) + `bridge/user.js` (`browser.preferences.experimental.hidden = true`) + `ui/userContent.css` (`#category-experimental`) |
| **Default Bookmarks & Onboarding Tours** | `bridge/policies.json` (`NoDefaultBookmarks = true`, `OverrideFirstRunPage = ""`, `UserMessaging.SkipOnboarding = true`) + `bridge/user.js` (`browser.aboutwelcome.enabled = false`, `sidebar.verticalTabs.dragToPinPromo.dismissed = true`) |
| **Engine Mascot & Brand Strings** | `ui/brand/*.svg` + `ui/userContent.css` (own pages, `about:addons`, `about:logins`, `about:protections`, `about:privatebrowsing`, preferences shell) + `patches/0002-flourish-branding.patch` (`brand.ftl`, `net-error-illustrations.mjs`, settings header) |
