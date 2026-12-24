# Flourish Feature Matrix (Concept → Implementation)

Source of truth: `Floursih/firefoxport/FINNOS_BROWSER_UX_AND_FEATURE_CONCEPT.md`.

## 1. Included Core Features

| Feature | Engine / Mechanism |
| :--- | :--- |
| Back / Forward / Reload / Stop | Native Gecko toolbar + MIT Hugeicons (`ui/icons/`, `ui/userChrome.css`) |
| Omnibox (URL + Search) | Native Gecko `#urlbar`, styled with FinnOS tokens (`8px` radius, focus ring) |
| Classic (horizontal) & Sidebar (vertical) tabs | Single shared Gecko `gBrowser` model, persisted in `~/.config/finn/flourish-layout` (`src/main.rs`) |
| Pinned tabs / favorites | Native pinned tabs + `flourish-pins.tsv` CLI (`--pin`, `--unpin`, `--list-pins`) |
| Reorder / duplicate / close / reopen / session restore | Native Gecko tab & session services |
| Bookmarks & History | Native Gecko sidebar tools (`sidebar.main.tools = "history,bookmarks,passwords"`) |
| Download Manager | Native Gecko `Downloads.sys.mjs` + styled `about:downloads` (`ui/userContent.css`) |
| Find in Page (`Ctrl+F`), Private Window, Permissions, Extensions, Passwords, Tracking Protection | Native Gecko services (XDG Desktop Portal enabled in `bridge/user.js`) |
| Calm New Tab 2.0 page | Animated calm HTML page (`ui/newtab.html`, `newtab.css`, `newtab.js`) with ambient orb backdrop (`prefers-reduced-motion: reduce` → `0ms`), live clock/greeting, search engine switcher (DuckDuckGo, Startpage, Wikipedia, GitHub), interactive favorites + `flourish-pins.tsv` → `chrome/newtab-pins.json`, shortcut dock (`src/main.rs`) |
| Unified Error Pages (10 states) | `ui/error.html`, `error.css`, `error.js` + 7 MIT SVGs in `ui/brand/error-*.svg` covering `offline`, `dns`, `refused`, `timeout`, `reset`, `tls`, `blocked`, `http5xx`, `http404`, `crash` |
| Onboarding (Classic vs. Sidebar) | `ui/onboarding.html`, `onboarding.css`, `onboarding.js` with accurate miniature previews of both layouts over the shared `gBrowser` model |
| Download Manager UI + native backend | `ui/downloads.html`, `downloads.css`, `downloads.js` (popover + full page preview, explicit delete confirmation separated from list removal; live backend remains `Downloads.sys.mjs`) |
| Phase 5 system integration | `src/system.rs` (`--system-check [--json]`), `src/native_host.rs` (`--native-host` 4-byte LE JSON framing), `packaging/org.finnos.Flourish.desktop`, `packaging/native-messaging/org.finnos.flourish.json`, `scripts/install-desktop.sh` (`docs/PHASE_5_SYSTEM_INTEGRATION.md`, `docs/FINNUI_GECKO_GATE.md`) |
| Automated Phase 4 & 5 verification | `scripts/test-bridge.py` (Marionette checks: navigation, tab duplicate/remove, `PlacesUtils` bookmarks & history, `Downloads.sys.mjs`, `AddonManager.sys.mjs`, synced UI pages, Wayland/portals) + `cargo test --offline` |

## 2. Removed / Disabled Out-of-Scope Firefox Features

| Feature / Clutter | Removed Via |
| :--- | :--- |
| **Built-in AI / Chatbot / Link Preview / SmartWindow** | `bridge/user.js` (`browser.ml.enable`, `browser.ml.chat.*`, `browser.ml.linkPreview.enabled = false`) + `ui/userChrome.css` (`#smartwindow-*`, `#ai-window-*`) |
| **Pocket & Sponsored Stories / Top Sites / Discover** | `bridge/policies.json` (`DisablePocket`, `FirefoxHome.Pocket/Sponsored* = false`) + `bridge/user.js` (`extensions.pocket.enabled`, `activity-stream.* = false`) + `ui/userChrome.css` (`#save-to-pocket-button`) + `ui/userContent.css` |
| **Firefox Accounts / Mozilla Account & Sync** | `bridge/policies.json` (`DisableFirefoxAccounts = true`) + `bridge/user.js` (`identity.fxaccounts.* = false`) + `ui/userChrome.css` (`#fxa-toolbar-menu-button`, `#appMenu-fxa-*`, `#sync-button`) + `ui/userContent.css` (`#category-sync`, `#fxaGroup`) |
| **Shopping / Review Checker** | `bridge/user.js` (`browser.shopping.experience2023.enabled = false`) |
| **Telemetry, Studies, Normandy, Experiments, Feedback** | `bridge/policies.json` (`DisableTelemetry`, `DisableFirefoxStudies`, `DisableFeedbackCommands`) + `bridge/user.js` (`toolkit.telemetry.*`, `datareporting.*`, `app.normandy.*`, `app.shield.* = false`) |
| **Firefox View** | `bridge/user.js` (`browser.tabs.firefox-view* = false`) + `ui/userChrome.css` (`#firefox-view-button`) |
| **More from Mozilla / What's New / VPN / Relay Promos / CFR** | `bridge/policies.json` (`UserMessaging.* = false`) + `bridge/user.js` (`browser.preferences.moreFromMozilla`, `browser.vpn_promo.enabled`, `browser.uitour.enabled`, `browser.messaging-system.whatsNewPanel.enabled = false`) + `ui/userChrome.css` + `ui/userContent.css` |
| **Firefox Labs / Experimental Settings** | `bridge/policies.json` (`UserMessaging.FirefoxLabs = false`) + `bridge/user.js` (`browser.preferences.experimental.hidden = true`) + `ui/userContent.css` (`#category-experimental`) |
| **Default Bookmarks & Onboarding Tours** | `bridge/policies.json` (`NoDefaultBookmarks = true`, `OverrideFirstRunPage = ""`, `UserMessaging.SkipOnboarding = true`) + `bridge/user.js` (`browser.aboutwelcome.enabled = false`, `sidebar.verticalTabs.dragToPinPromo.dismissed = true`) |
| **Firefox Mascot & Brand Strings** | `ui/brand/*.svg` + `ui/userContent.css` (`about:newtab`/`about:home`/`about:neterror`/`about:certerror`) + `patches/0002-flourish-branding.patch` (`brand.ftl`, `net-error-illustrations.mjs`) |
