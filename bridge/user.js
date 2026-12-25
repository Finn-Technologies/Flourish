// Flourish (FinnOS Browser) — De-branded Dual-Mode defaults (MIT).
// Maps product decisions from FINNOS_BROWSER_UX_AND_FEATURE_CONCEPT.md
// and the modular Gecko runtime architecture onto documented Firefox prefs.

// Load FinnOS CSS tokens, chrome/content overrides, and brand assets.
user_pref("toolkit.legacyUserProfileCustomizations.stylesheets", true);

// Single tab model: Classic (horizontal) default, Sidebar (vertical) toggleable.
user_pref("sidebar.revamp", false);
user_pref("sidebar.verticalTabs", false);
user_pref("sidebar.visibility", "always-show");
user_pref("sidebar.verticalTabs.dragToPinPromo.dismissed", true);
user_pref("finnos.layout.default", "classic");

// Zen-inspired productivity: native Split View & zero-AI Link Preview.
user_pref("browser.tabs.splitView.enabled", true);
user_pref("browser.ml.linkPreview.enabled", true);
user_pref("browser.ml.linkPreview.longPress", true);
user_pref("browser.ml.linkPreview.longPressMs", 650);
user_pref("browser.ml.linkPreview.shift", true);
user_pref("browser.ml.linkPreview.shiftAlt", false);
user_pref("browser.ml.linkPreview.optin", false);
user_pref("browser.ml.linkPreview.collapsed", true);
user_pref("browser.ai.control.linkPreviewKeyPoints", "blocked");
user_pref("browser.ai.control.default", "blocked");

// Calm toolbar & New Tab defaults (only search + favorites).
user_pref("browser.tabs.inTitlebar", 1);
user_pref("browser.toolbars.bookmarks.visibility", "never");
user_pref("browser.bookmarks.addedImportButton", false);
user_pref("browser.aboutwelcome.enabled", false);
user_pref("browser.startup.homepage_override.mstone", "ignore");
user_pref("browser.tabs.firefox-view", false);
user_pref("browser.tabs.firefox-view-next", false);
user_pref("browser.newtabpage.enabled", true);
user_pref("browser.newtabpage.activity-stream.feeds.system.topstories", false);
user_pref("browser.newtabpage.activity-stream.feeds.section.topstories", false);
user_pref("browser.newtabpage.activity-stream.feeds.section.highlights", false);
user_pref("browser.newtabpage.activity-stream.feeds.discoverystreamfeed", false);
user_pref("browser.newtabpage.activity-stream.showSponsored", false);
user_pref("browser.newtabpage.activity-stream.showSponsoredTopSites", false);
user_pref("browser.newtabpage.activity-stream.showSponsoredCheckboxes", false);
user_pref("browser.newtabpage.activity-stream.showSearch", true);
user_pref("browser.newtabpage.activity-stream.feeds.topsites", true);
user_pref("browser.newtabpage.activity-stream.asrouter.userprefs.cfr.addons", false);
user_pref("browser.newtabpage.activity-stream.asrouter.userprefs.cfr.features", false);
user_pref("browser.urlbar.trimURLs", true);
user_pref("browser.urlbar.suggest.quicksuggest.nonsponsored", false);
user_pref("browser.urlbar.suggest.quicksuggest.sponsored", false);
user_pref("browser.urlbar.quicksuggest.enabled", false);

// Strip out-of-scope Firefox AI / chatbot / Pocket / Accounts / Shopping / Labs / Promos.
user_pref("browser.ml.enable", false);
user_pref("browser.ml.chat.enabled", false);
user_pref("browser.ml.chat.page", false);
user_pref("browser.ml.chat.shortcuts", false);
user_pref("extensions.pocket.enabled", false);
user_pref("identity.fxaccounts.enabled", false);
user_pref("identity.fxaccounts.toolbar.enabled", false);
user_pref("browser.shopping.experience2023.enabled", false);
user_pref("browser.shopping.experience2023.optedIn", 2);
user_pref("browser.discovery.enabled", false);
user_pref("browser.messaging-system.whatsNewPanel.enabled", false);
user_pref("browser.uitour.enabled", false);
user_pref("browser.promo.focus.enabled", false);
user_pref("browser.vpn_promo.enabled", false);
user_pref("browser.preferences.moreFromMozilla", false);
user_pref("browser.preferences.experimental.hidden", true);
user_pref("sidebar.main.tools", "history,bookmarks,passwords");

// Smooth, crisp browser chrome motion (respects OS reduced-motion automatically).
user_pref("toolkit.cosmeticAnimations.enabled", true);
user_pref("general.smoothScroll", true);
user_pref("browser.tabs.animate", true);

// Linux / Wayland / XDG Desktop Portal integration (matches finn os/assets/finnos-portals.conf).
user_pref("widget.use-xdg-desktop-portal.file-picker", 1);
user_pref("widget.use-xdg-desktop-portal.mime-handler", 1);
user_pref("widget.use-xdg-desktop-portal.open-uri", 1);

// Disable telemetry, studies, experiments, and background pings.
user_pref("datareporting.healthreport.uploadEnabled", false);
user_pref("toolkit.telemetry.enabled", false);
user_pref("toolkit.telemetry.unified", false);
user_pref("toolkit.telemetry.archive.enabled", false);
user_pref("toolkit.telemetry.bhrPing.enabled", false);
user_pref("toolkit.telemetry.newProfilePing.enabled", false);
user_pref("toolkit.telemetry.updatePing.enabled", false);
user_pref("app.normandy.enabled", false);
user_pref("app.shield.optoutstudies.enabled", false);
user_pref("browser.aboutConfig.showWarning", false);

// Suppress the upstream Firefox Terms of Use bootstrap modal.
user_pref("termsofuse.bypassNotification", true);

// Explicit marker pref verified by automated checks.
user_pref("finnos.bridge.version", "0.9.2");

// Quiet Glass Layer C default parity (task 12.2); bridge behavior unchanged until cutover.
user_pref("browser.shell.checkDefaultBrowser", false);
user_pref("browser.translations.automaticallyPopup", false);
user_pref("privacy.userContext.enabled", true);
user_pref("privacy.userContext.ui.enabled", false);
user_pref("browser.search.suggest.enabled", false);
user_pref("browser.urlbar.suggest.searches", false);
user_pref("browser.urlbar.trending.featureGate", false);
user_pref("browser.urlbar.suggest.trending", false);
user_pref("browser.urlbar.suggest.weather", false);
user_pref("signon.rememberSignons", false);
user_pref("signon.autofillForms", false);
user_pref("signon.generation.enabled", false);
user_pref("extensions.formautofill.addresses.enabled", false);
user_pref("extensions.formautofill.creditCards.enabled", false);
user_pref("extensions.formautofill.heuristics.enabled", false);
user_pref("browser.formfill.enable", false);
user_pref("extensions.update.autoUpdateDefault", false);
user_pref("extensions.update.enabled", false);
user_pref("xpinstall.signatures.required", true);
user_pref("media.eme.enabled", true);
user_pref("media.gmp-widevinecdm.visible", true);
user_pref("media.gmp-widevinecdm.enabled", true);
user_pref("media.gmp-manager.updateEnabled", true);
user_pref("media.gmp-provider.enabled", true);
