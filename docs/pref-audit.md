# Preference, default and policy audit (task 12.2)

Source tree audited: `upstream/firefox-source` (Firefox 162.0.2). All line numbers refer to that tree.
Legend: **Default** = added to Layer C defaults in patch `0003`; **Lock** = `distribution/policies.json` lock; **Hide** = CSS/DOM hide only; **Drop** = not carried into Layer C (2.0 owns state in `FlourishState`).

## Table A: preferences and hooks in the current bridge layers

| Source | Preference / hook | Destination in Quiet Glass |
| :--- | :--- | :--- |
| `bridge/user.js` | `toolkit.legacyUserProfileCustomizations.stylesheets` | Drop at cutover; Layer C is compiled in via overlay and patch `0003` |
| `bridge/user.js` | `sidebar.revamp`, `sidebar.verticalTabs`, `sidebar.visibility`, `sidebar.verticalTabs.dragToPinPromo.dismissed` | Layer C through `FlourishLayout` (`side` uses the stock vertical-tab sidebar; `sidebar.visibility` stays `always-show`) |
| `bridge/user.js` | `finnos.layout.default` | Drop (migrated to `FlourishState.layout`; `classic` → `top`, `sidebar` → `side`) |
| `bridge/user.js` | `browser.tabs.splitView.enabled` | Default true |
| `bridge/user.js` | `browser.ml.linkPreview.*`, `browser.ai.control.linkPreviewKeyPoints`, `browser.ai.control.default` | Default: link preview off (Peek replaces it), AI control blocked |
| `bridge/user.js` | `browser.tabs.inTitlebar`, `browser.toolbars.bookmarks.visibility`, `browser.bookmarks.addedImportButton` | Default (inTitlebar 1, bookmarks visibility `never`, addedImportButton false) |
| `bridge/user.js` | `browser.aboutwelcome.enabled`, `browser.startup.homepage_override.mstone`, `browser.tabs.firefox-view`, `browser.tabs.firefox-view-next` | Default: aboutwelcome false, mstone `ignore`; `browser.tabs.firefox-view-next` not found in 162 (dropped), Firefox View hidden in 6.2 list |
| `bridge/user.js` | `browser.newtabpage.enabled`, `browser.newtabpage.activity-stream.*` (10 keys) | Default: ActivityStream feeds/sponsored off; `browser.newtabpage.enabled` off while `about:flourish-newtab` owns the new tab (patch `0005`) |
| `bridge/user.js` | `browser.urlbar.trimURLs`, `browser.urlbar.suggest.quicksuggest.*`, `browser.urlbar.quicksuggest.enabled` | Default |
| `bridge/user.js` | `browser.ml.enable`, `browser.ml.chat.enabled`, `browser.ml.chat.page`, `browser.ml.chat.shortcuts` | Default false |
| `bridge/user.js` | `extensions.pocket.enabled` | **Removed from the plan text**: not found in 162. Pocket is not built in (`browser/extensions/` has no pocket); policy `DisablePocket` remains |
| `bridge/user.js` | `identity.fxaccounts.enabled`, `identity.fxaccounts.toolbar.enabled` | Default false; account button hidden |
| `bridge/user.js` | `browser.shopping.experience2023.enabled`, `browser.shopping.experience2023.optedIn` | **Removed from the plan text**: no such prefs in 162; no shopping entry is reachable already |
| `bridge/user.js` | `browser.discovery.enabled`, `browser.messaging-system.whatsNewPanel.enabled` | discovery default false; `whatsNewPanel` not found in 162 (dropped) |
| `bridge/user.js` | `browser.uitour.enabled`, `browser.promo.focus.enabled`, `browser.vpn_promo.enabled` | uitour/vpn_promo default false; `browser.promo.focus.enabled` not found in 162 (dropped) |
| `bridge/user.js` | `browser.preferences.moreFromMozilla`, `browser.preferences.experimental.hidden` | Default |
| `bridge/user.js` | `sidebar.main.tools` | Default; stock sidebar tools hidden in `side` |
| `bridge/user.js` | `toolkit.cosmeticAnimations.enabled`, `general.smoothScroll`, `browser.tabs.animate` | smoothScroll default true; `browser.tabs.animate` and `toolkit.cosmeticAnimations.enabled` not in 162 defaults (dropped; motion is token-driven) |
| `bridge/user.js` | `widget.use-xdg-desktop-portal.file-picker`, `...mime-handler`, `...open-uri` | Default 1 |
| `bridge/user.js` | `datareporting.healthreport.uploadEnabled`, `toolkit.telemetry.enabled`, `toolkit.telemetry.unified`, `.archive.enabled`, `.bhrPing.enabled`, `.newProfilePing.enabled`, `.updatePing.enabled` | Default false + policy `DisableTelemetry` |
| `bridge/user.js` | `app.normandy.enabled`, `app.shield.optoutstudies.enabled` | Default false + policy `DisableFirefoxStudies` |
| `bridge/user.js` | `browser.aboutConfig.showWarning` | Gate handled in chrome (`FlourishAboutRouting`); Layer C sets `false` only after approval; not in `user.js` at cutover |
| `bridge/user.js` | `termsofuse.bypassNotification` | Drop; policy `SkipTermsOfUse` |
| `bridge/user.js` | `finnos.bridge.version` | Drop at cutover |
| `bridge/flourish.cfg` | `PREF_ALLOWLIST` (sidebar.\*, `browser.startup.*`, `browser.tabs.splitView.enabled`, `browser.ml.linkPreview.*`, `browser.tabs.loadInBackground`, `browser.link.open_newwindow`, `browser.tabs.warnOnClose`, `browser.ctrlTab.sortByRecentlyUsed`, `privacy.userContext.enabled`, `browser.tabs.unloadOnLowMemory`, `browser.urlbar.trimURLs`, `browser.search.suggest.enabled`, `browser.urlbar.suggest.{history,bookmark,openpage}`, `general.smoothScroll`, `media.autoplay.default`, `media.videocontrols.picture-in-picture.video-toggle.enabled`, `media.eme.enabled`) | Drop: Layer B stops writing state at cutover (12.29); `FlourishState` owns the user-facing ones and mirrors the Gecko prefs named in each task |
| `bridge/flourish.cfg` | `privacy.globalprivacycontrol.enabled`, `privacy.sanitize.sanitizeOnShutdown`, `network.proxy.type`, `network.trr.mode`, `dom.security.https_only_mode[_pbm]`, `permissions.default.desktop-notification`, `browser.safebrowsing.{malware,phishing}.enabled`, `browser.contentblocking.category`, `dom.disable_open_during_load`, `accessibility.browsewithcaret`, `layout.spellcheckDefault`, `browser.zoom.siteSpecific`, `browser.translations.enable`, `intl.accept_languages`, `general.smoothScroll`, `sidebar.position_start`, `sidebar.expandOnHover`, `layers.acceleration.disabled`, `layout.css.always_underline_links` | Stock Firefox prefs driven by Settings or the profile; not owned by Layer C. `browser.zoom.siteSpecific` and other user prefs stay stock |
| `bridge/flourish.cfg` | `finnos.engine.default`, `finnos.layout.default`, `finnos.siteSearch.*`, `finnos.bridge.ping` | Drop at cutover; site search data remains as shipped keyword bookmarks |
| `bridge/flourish.cfg` | DOM injection, `openPreferences()` override, `flourish-state.json` writer, `flourish.html` hidden-iframe bridge | Drop at cutover; Layer C owns state and routing (12.29) |
| `bridge/policies.json` | Every policy key in the file | Carried into `<install-dir>/distribution/policies.json`; locked list below |
| `bridge/bridge.manifest.json` | Interface declarations | Documentation only; updated in 12.29 |
| `ui/userChrome.css`, `ui/userContent.css` | Hide selectors and `--fl-*` aliases | Replaced by `overlay/.../content/chrome.css` and `content.css` in 12.9 and 12.29 |
| `ui/theme.js`, `ui/ipc.js`, `ui/bridge.html` | Prototype state and iframe messaging | Removed from the product path in 12.29 |

## Table B: preferences named by PLAN sections 5 to 10

| Preference | Value in this plan | Defined/read in 162.0.2 | Kind |
| :--- | :--- | :--- | :--- |
| `toolkit.telemetry.enabled` | false | `toolkit/components/telemetry/app/TelemetryControllerBase.sys.mjs:15` | Default + Lock (`DisableTelemetry`) |
| `datareporting.healthreport.uploadEnabled` | false | `browser/app/profile/firefox.js` (datareporting block) | Default + Lock |
| `app.normandy.enabled`, `app.shield.optoutstudies.enabled` | false | `browser/app/profile/firefox.js:3179`, `:1825` | Default + Lock (`DisableFirefoxStudies`) |
| `browser.discovery.enabled` | false | `browser/app/profile/firefox.js:3219` | Default |
| `browser.aboutwelcome.enabled` | false | `browser/app/profile/firefox.js:2287` | Default |
| `browser.uitour.enabled` | false | `browser/app/profile/firefox.js:249` | Default |
| `browser.startup.homepage_override.mstone` | `ignore` | read by `browser/components/migration/FirefoxProfileMigrator.sys.mjs:224` | Default |
| `browser.preferences.moreFromMozilla`, `browser.preferences.experimental.hidden` | false / true | `browser/app/profile/firefox.js:1554`, `:1552` | Default |
| `browser.vpn_promo.enabled` | false | `browser/app/profile/firefox.js:2866` | Default |
| `browser.ml.enable` | false | read by `browser/components/aiwindow/ui/modules/AutoTabGroupingSuggestions.sys.mjs:181` | Default |
| `browser.ml.chat.enabled` | false | `browser/app/profile/firefox.js:2410` | Default |
| `browser.ai.control.default` | `blocked` | `browser/components/aiwindow/ui/modules/AIWindow.sys.mjs:23` | Default |
| `browser.ai.control.linkPreviewKeyPoints` | `blocked` | `browser/components/preferences/OnDeviceModelManager.mjs:171` | Default |
| `browser.ml.linkPreview.enabled` | false | `browser/app/profile/firefox.js:2434` | Default |
| `browser.ml.linkPreview.longPress` | false (Peek is explicit) | `browser/app/profile/firefox.js:2436` | Default |
| `identity.fxaccounts.enabled`, `identity.fxaccounts.toolbar.enabled` | false | `browser/app/profile/firefox.js:2606`, `:3266` | Default + Lock (`DisableFirefoxAccounts`) |
| `browser.tabs.firefox-view` | false (hidden) | `browser/app/profile/firefox.js:1245` | Default + Hide |
| `browser.newtabpage.enabled` | false while clean new tab is on | `browser/app/profile/firefox.js:1856` | Default (patch 0005 mirrors `newtab.clean`) |
| `browser.newtabpage.activity-stream.showSponsored`, `showSponsoredTopSites`, `feeds.section.topstories`, `feeds.section.highlights` | false | `browser/app/profile/firefox.js:1843`, `:1844`, `:1847`, `:1849` | Default + Lock (`FirefoxHome`/`FirefoxSuggest`) |
| `browser.newtabpage.activity-stream.asrouter.userprefs.cfr.addons`, `.features` | false | `browser/app/profile/firefox.js:1840`, `:1841` | Default + Lock (`UserMessaging`) |
| `browser.urlbar.quicksuggest.enabled` | false | `browser/app/profile/firefox.js:615` | Default + Lock (`FirefoxSuggest`) |
| `browser.urlbar.suggest.quicksuggest.sponsored` / `.nonsponsored` | false | `browser/app/profile/firefox.js:610`, `:604` | Default |
| `browser.urlbar.trending.featureGate`, `browser.urlbar.suggest.trending`, `browser.urlbar.suggest.weather` | false | `browser/app/profile/firefox.js:543`, `:580`, `:576` | Default |
| `browser.urlbar.suggest.searches`, `browser.search.suggest.enabled` | false by default | `browser/app/profile/firefox.js:510`, read in `browser/components/preferences/config/search.mjs:33` | Default (user toggle in Settings) |
| `browser.urlbar.maxRichResults`, `browser.urlbar.trimURLs` | 10 / true | `browser/app/profile/firefox.js:498`, `:709` | Default |
| `browser.tabs.splitView.enabled` | true | `browser/app/profile/firefox.js:2987` | Default |
| `browser.tabs.inTitlebar` | 1 | `browser/components/customizableui/CustomizableUI.sys.mjs:36` | Default |
| `browser.toolbars.bookmarks.visibility` | `never` | `browser/app/profile/firefox.js:3237` | Default |
| `browser.bookmarks.addedImportButton` | false | read in `browser/components/places/PlacesBrowserStartup.sys.mjs:334` | Default |
| `sidebar.revamp`, `sidebar.verticalTabs`, `sidebar.visibility` | true / per layout / `always-show` | `browser/app/profile/firefox.js:279`, `:2365`, `:2372` | Default |
| `privacy.userContext.enabled`, `privacy.userContext.ui.enabled` | true / false | `browser/app/profile/firefox.js:1946`, `:2915` | Default (Spaces uses identities, UI hidden) |
| `signon.rememberSignons`, `signon.autofillForms`, `signon.generation.enabled` | false | `browser/app/profile/firefox.js:1953`, `:1950`, `:1951` | Default + Lock (`OfferToSaveLogins` false, `PasswordManagerEnabled` false) |
| `extensions.formautofill.creditCards.enabled`, `extensions.formautofill.addresses.enabled`, `extensions.formautofill.heuristics.enabled` | false | `browser/components/enterprisepolicies/Policies.sys.mjs:443`, `:434`; `toolkit/components/formautofill/Constants.ios.mjs:28` | Default |
| `dom.forms.autocomplete.formautofill` | false | `modules/libpref/init/StaticPrefList.yaml` | Default |
| `browser.formfill.enable` | false | `browser/app/profile/firefox.js:1837` | Default |
| `extensions.update.autoUpdateDefault`, `extensions.update.enabled` | false / false | `browser/app/profile/firefox.js:55`, `:236` | Default + Lock (`ExtensionUpdate=false` or `Preferences` lock; see Table C) |
| `xpinstall.signatures.required` | true | `browser/app/profile/firefox.js:77` | Default (never changed) |
| `media.eme.enabled` | true (user-toggleable) | `browser/app/profile/firefox.js:1907` | Default |
| `media.gmp-widevinecdm.visible`, `media.gmp-widevinecdm.enabled`, `media.gmp-provider.enabled` | true | `browser/app/profile/firefox.js:2672`, `:2673`, `:2739` | Default + Lock |
| `media.gmp-manager.updateEnabled` | true | read by `toolkit/modules/GMPInstallManager.sys.mjs:291` (name in `toolkit/modules/GMPUtils.sys.mjs:188`) | Default + Lock |
| `browser.download.dir`, `browser.download.useDownloadDir`, `browser.download.alwaysOpenPanel`, `browser.download.folderList` | per Settings | `browser/app/profile/firefox.js:950`, `:951`, `:976`; `browser/components/preferences/config/downloads.mjs:65` | Default only where Settings has no row |
| `browser.aboutConfig.showWarning` | false after gate approval | `browser/app/profile/firefox.js:3229` | Default set at gate (12.11) |
| `browser.shell.checkDefaultBrowser` | false | `browser/app/profile/firefox.js:290` | Default + Lock (`DontCheckDefaultBrowser`) |
| `app.update.url.manual`, `app.update.url.details` | blanked in patch `0007` | `browser/app/profile/firefox.js:165`, `:166` | Remove |
| `browser.translations.automaticallyPopup` | false | `browser/components/preferences/config/languages.mjs:22` | Default |
| `browser.contentblocking.category` | `standard` | `browser/app/profile/firefox.js:1831` | Stock Settings select |
| `browser.startup.page`, `browser.startup.homepage` | 1 / `about:flourish-newtab` | `browser/app/profile/firefox.js:340`, `:338` | Default + Settings |
| `browser.tabs.loadInBackground`, `browser.tabs.loadDivertedInBackground`, `browser.link.open_newwindow`, `browser.tabs.warnOnClose`, `browser.ctrlTab.sortByRecentlyUsed`, `browser.tabs.unloadOnLowMemory` | per Settings | `browser/app/profile/firefox.js:1867`, `:1171`, `:1124`, `:1167`, `:1309`, `:1256` | Default |
| `media.autoplay.default` | per Settings | `browser/app/profile/firefox.js:1906` | Default |
| `privacy.clearOnShutdown.cookies`, `privacy.clearOnShutdown.offlineApps` | per Settings | `browser/app/profile/firefox.js:1354`, `:1357` | Default |
| `general.smoothScroll`, `widget.use-xdg-desktop-portal.file-picker` | true / 1 | `browser/app/profile/firefox.js:1902`, `browser/components/ProfileDataUpgrader.sys.mjs:415` | Default |
| `termsofuse.bypassNotification` | dropped | `browser/app/profile/firefox.js:2008` | Lock (`SkipTermsOfUse`) |
| `flourish.drm.supported`, `flourish.newtab.clean`, `flourish.spaces.enabled`, `flourish.splitView.*` | Flourish-owned mirror prefs | defined by Layer C defaults (patch `0003`) | Default |
| `browser.shopping.experience2023.enabled` | **not in 162** | not found in the 162 source; removed from PLAN.md | n/a |
| `extensions.pocket.enabled` | **not in 162** | not found; Pocket is not shipped in 162; removed from PLAN.md, `DisablePocket` policy remains | n/a |
| `browser.messaging-system.whatsNewPanel.enabled` | **not in 162** | not found; removed from PLAN.md (covered by `browser.aboutwelcome.enabled` and the `mstone` override) | n/a |
| `browser.tabs.firefox-view-next` | **not in 162** | not found; bridge-only pref, dropped | n/a |

Line references to `browser/app/profile/firefox.js` are the first definition line found by `grep -n` in the pinned tree.

## Table C: policy keys (162.0.2 `policies-schema.json`)

| Policy key | Supported | Behaviour / use in Flourish |
| :--- | :--- | :--- |
| `DisableTelemetry` | yes (boolean) | locks telemetry off |
| `DisableFirefoxStudies` | yes | locks studies/Normandy off |
| `DisableFeedbackCommands` | yes | removes feedback entries |
| `DisableFirefoxAccounts` | yes | disables accounts/Sync UI; `DisableAccounts` also exists as an alias |
| `DisablePocket` | yes | Pocket off (no Pocket code shipped in the 162 browser anyway) |
| `DisableDefaultBrowserAgent` | yes | no default-browser agent |
| `DontCheckDefaultBrowser` | yes | no default-browser prompt |
| `NoDefaultBookmarks` | yes | no stock bookmark imports |
| `OverrideFirstRunPage`, `OverridePostUpdatePage` | yes (string) | empty strings: no stock first-run/update pages |
| `OfferToSaveLogins` | yes (boolean) | false: no Firefox save-login prompt |
| `PasswordManagerEnabled` | yes (boolean) | false: no Firefox password manager UI |
| `ExtensionUpdate` | yes (boolean) | false disables add-on updates; the schema exists and is read by `Policies.sys.mjs`. `Preferences` lock is used as well for `extensions.update.autoUpdateDefault=false` and `extensions.update.enabled=false` so GMP updates stay independent |
| `UserMessaging` | yes (object) | `ExtensionRecommendations`, `FeatureRecommendations`, `UrlbarInterventions`, `MoreFromMozilla`, `FirefoxLabs` false; `SkipOnboarding` true |
| `Preferences` | yes (object) | locks the pref set listed in the ordered lock list below |
| `SkipTermsOfUse` | yes (boolean) | suppress terms-of-use modal |
| `FirefoxHome`, `FirefoxSuggest` | yes (object) | sponsored/highlights/search-handoff off |
| `DisableProfileImport` | yes (boolean) | false (Flourish has its own import dialog) |

`browser.policies.alternatePath` is not set by Flourish. On Linux `JSONPoliciesProvider._getLocalConfigurationFile()` reads `/etc/policies/policies.json` before `<install-dir>/distribution/policies.json`; the test machine has no `/etc/policies/policies.json`.

## Ordered default-pref list for patch 0003 (`browser/app/profile/firefox.js`)

1. `finnos.bridge.version` → drop (Layer C owns state)
2. Telemetry/studies block: `toolkit.telemetry.enabled=false`, `toolkit.telemetry.unified=false`, `toolkit.telemetry.archive.enabled=false`, `toolkit.telemetry.bhrPing.enabled=false`, `toolkit.telemetry.newProfilePing.enabled=false`, `toolkit.telemetry.updatePing.enabled=false`, `datareporting.healthreport.uploadEnabled=false`, `app.normandy.enabled=false`, `app.shield.optoutstudies.enabled=false`, `browser.discovery.enabled=false`
3. Promo/tour block: `browser.aboutwelcome.enabled=false`, `browser.uitour.enabled=false`, `browser.startup.homepage_override.mstone="ignore"`, `browser.vpn_promo.enabled=false`, `browser.preferences.moreFromMozilla=false`, `browser.preferences.experimental.hidden=true`, `termsofuse.bypassNotification=true`
4. AI/Pocket/shopping block: `browser.ml.enable=false`, `browser.ml.chat.enabled=false`, `browser.ml.linkPreview.enabled=false`, `browser.ai.control.default="blocked"`, `browser.ai.control.linkPreviewKeyPoints="blocked"`
5. ActivityStream block: `browser.newtabpage.activity-stream.showSponsored=false`, `.showSponsoredTopSites=false`, `.feeds.section.topstories=false`, `.feeds.section.highlights=false`, `.asrouter.userprefs.cfr.addons=false`, `.asrouter.userprefs.cfr.features=false`
6. URL-bar block: `browser.urlbar.quicksuggest.enabled=false`, `browser.urlbar.suggest.quicksuggest.sponsored=false`, `browser.urlbar.suggest.quicksuggest.nonsponsored=false`, `browser.urlbar.trending.featureGate=false`, `browser.urlbar.suggest.trending=false`, `browser.urlbar.suggest.weather=false`, `browser.urlbar.suggest.searches=false`, `browser.search.suggest.enabled=false`
7. Chrome layout block: `sidebar.revamp=true`, `sidebar.verticalTabs=false`, `sidebar.visibility="always-show"`, `browser.tabs.inTitlebar=1`, `browser.toolbars.bookmarks.visibility="never"`, `browser.bookmarks.addedImportButton=false`, `browser.tabs.splitView.enabled=true`, `browser.tabs.firefox-view=false`
8. Accounts/privacy block: `identity.fxaccounts.enabled=false`, `identity.fxaccounts.toolbar.enabled=false`, `privacy.userContext.enabled=true`, `privacy.userContext.ui.enabled=false`, `browser.translations.automaticallyPopup=false`, `browser.shell.checkDefaultBrowser=false`
9. Sign-on block: `signon.rememberSignons=false`, `signon.autofillForms=false`, `signon.generation.enabled=false`, `extensions.formautofill.creditCards.enabled=false`, `extensions.formautofill.addresses.enabled=false`, `extensions.formautofill.heuristics.enabled=false`, `dom.forms.autocomplete.formautofill=false`, `browser.formfill.enable=false`
10. Extensions block: `extensions.update.autoUpdateDefault=false`, `extensions.update.enabled=false`, `xpinstall.signatures.required=true`
11. DRM block: `media.eme.enabled=true`, `media.gmp-widevinecdm.visible=true`, `media.gmp-widevinecdm.enabled=true`, `media.gmp-manager.updateEnabled=true`, `media.gmp-provider.enabled=true`
12. Startup/newtab block: `browser.startup.page=1`, `browser.startup.homepage="about:flourish-newtab"`, `browser.newtabpage.enabled=false`, `flourish.newtab.clean=true`
13. Layer C mirror defaults: `flourish.drm.supported=true`, `flourish.spaces.enabled=true`, `flourish.splitView.rememberSizes=true`, `flourish.splitView.openLinksInActivePane=false`, `flourish.control.enabled=false`, `flourish.newtab.clean=true`

## Ordered lock list for `<install-dir>/distribution/policies.json`

`DisableTelemetry=true`, `DisableFirefoxStudies=true`, `DisableFeedbackCommands=true`, `DisableFirefoxAccounts=true`, `DisablePocket=true`, `DisableDefaultBrowserAgent=true`, `DontCheckDefaultBrowser=true`, `NoDefaultBookmarks=true`, `OverrideFirstRunPage=""`, `OverridePostUpdatePage=""`, `SkipTermsOfUse=true`, `OfferToSaveLogins=false`, `PasswordManagerEnabled=false`, `ExtensionUpdate=false`, `UserMessaging={ExtensionRecommendations:false,FeatureRecommendations:false,UrlbarInterventions:false,MoreFromMozilla:false,FirefoxLabs:false,SkipOnboarding:true}`, `FirefoxHome={Search:true,TopSites:true,SponsoredTopSites:false,Highlights:false,Pocket:false,SponsoredPocket:false,SponsoredStories:false,Snippets:false}`, `FirefoxSuggest={WebSuggestions:false,SponsoredSuggestions:false,ImproveSuggest:false}`, `Preferences` with the pref locks: `browser.ml.enable=false`, `browser.ml.chat.enabled=false`, `browser.newtabpage.activity-stream.showSponsored=false`, `browser.newtabpage.activity-stream.showSponsoredTopSites=false`, `browser.newtabpage.activity-stream.feeds.section.topstories=false`, `browser.newtabpage.activity-stream.feeds.section.highlights=false`, `browser.urlbar.quicksuggest.enabled=false`, `browser.urlbar.suggest.quicksuggest.sponsored=false`, `browser.urlbar.suggest.quicksuggest.nonsponsored=false`, `identity.fxaccounts.enabled=false`, `privacy.userContext.ui.enabled=false`, `media.gmp-widevinecdm.visible=true`, `media.gmp-widevinecdm.enabled=true`, `media.gmp-manager.updateEnabled=true`, `media.gmp-provider.enabled=true`, `extensions.update.autoUpdateDefault=false`, `extensions.update.enabled=false`, `xpinstall.signatures.required=true`, `signon.rememberSignons=false`, `signon.autofillForms=false`, `signon.generation.enabled=false`, `browser.shell.checkDefaultBrowser=false`, `browser.formfill.enable=false`, `extensions.formautofill.addresses.enabled=false`, `extensions.formautofill.creditCards.enabled=false`.

## URL-opening call sites for patch 0004 (12.11)

| Site | File and line | Use |
| :--- | :--- | :--- |
| `gBrowser.fixupAndLoadURIString(uri, options)` | definition `browser/components/tabbrowser/content/tabbrowser.js` (`fixupAndLoadURIString` method); callers `browser/modules/BrowserDOMWindow.sys.mjs:437`, `browser/modules/URILoadingHelper.sys.mjs:320`, `browser/base/content/browser.js` address-bar handlers | primary hook for typed URLs, `addTab("about:...")`, and `window.open` |
| `openLinkIn(url, where, params)` | `browser/base/content/browser.js:3670`, `:3753` | links and UI entries that open a new tab/window |
| `loadURI(uri, params)` | `browser/base/content/browser.js:4147` (`extProtocolSvc.loadURI`), plus `browser/components/tabbrowser/content/tabbrowser.js` `loadURI` wrapper | direct loads; also the redirect safety-net hook |
| address-bar caller | `browser/base/content/browser.js` `handleCommand` → `gURLBar.handleCommand` → `fixupAndLoadURIString` | typed `about:` URLs |
| `mozilla::dom::ContentParent` navigation | not hooked: routing decision is made in the parent before the load | keep stock |

## Development bridge parity

`bridge/user.js` is brought to parity by adding the default block above (values that are safe as `user_pref`) without removing existing bridge keys; the bridge keeps functioning until 12.29. Existing `flourish.cfg` state writing is unchanged in this task.

## Change-note corrections applied to PLAN.md

- `browser.shopping.experience2023.enabled`: not in 162; removed from section 6.2.
- `extensions.pocket.enabled`: not in 162; removed from section 6.2 (Pocket is not shipped in 162; `DisablePocket` remains).
- `browser.messaging-system.whatsNewPanel.enabled`: not in 162; removed from section 6.2.
- `dom.forms.autocomplete.formautofill`: confirmed in `StaticPrefList.yaml` (definition is static, not in `firefox.js`).
- `media.gmp-manager.updateEnabled`: defined in `toolkit/modules/GMPUtils.sys.mjs:188`, not in `firefox.js`.
