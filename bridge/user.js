// Flourish (FinnOS Browser) — Phase 3.2 Custom Dual-Mode defaults (MIT).
// Uses only documented Firefox preferences; zero source patches required.

// Load FinnOS CSS tokens and browser-chrome overrides from profile/chrome/.
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);

// Single tab model: Classic (horizontal) default, Sidebar (vertical) toggleable.
user_pref("sidebar.revamp", true);
user_pref("sidebar.verticalTabs", false);
user_pref("sidebar.visibility", "always-show");
user_pref("sidebar.verticalTabs.dragToPinPromo.dismissed", true);
user_pref("finnos.layout.default", "classic");

// Calm, Arc/Ardia-inspired toolbar & New Tab defaults (zero news/sponsored/AI clutter).
user_pref("browser.tabs.inTitlebar", 1);
user_pref("browser.toolbars.bookmarks.visibility", "never");
user_pref("browser.bookmarks.addedImportButton", false);
user_pref("browser.aboutwelcome.enabled", false);
user_pref("browser.startup.homepage_override.mstone", "ignore");
user_pref("browser.newtabpage.enabled", true);
user_pref("browser.newtabpage.activity-stream.feeds.system.topstories", false);
user_pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);
user_pref("browser.newtabpage.activity-stream.showSponsored", false);
user_pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);
user_pref("browser.newtabpage.activity-stream.showSearch", true);
user_pref("browser.newtabpage.activity-stream.feeds.topsites", true);
user_pref("browser.ml.chat.enabled", false);
user_pref("sidebar.main.tools", "history,bookmarks,passwords");
user_pref("browser.urlbar.trimURLs", true);

// Linux / Wayland / XDG Desktop Portal integration (matches finn os/assets/finnos-portals.conf).
user_pref("widget.use-xdg-desktop-portal.file-picker", 1);
user_pref("widget.use-xdg-desktop-portal.mime-handler", 1);
user_pref("widget.use-xdg-desktop-portal.open-uri", 1);

// Keep browser security defaults intact; only disable unrelated telemetry noise.
user_pref("datareporting.healthreport.uploadEnabled", false);
user_pref("toolkit.telemetry.enabled", false);
user_pref("browser.aboutConfig.showWarning", false);

// Explicit marker pref verified by automated checks.
user_pref("finnos.bridge.version", "0.9.0");
