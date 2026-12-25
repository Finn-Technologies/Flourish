# Zen-inspired Quiet Glass UI pass and flourish:// routing

- New default palette: violet accent `#6746E8` with teal `#12B5C9` partner; tokens updated in `design/tokens.json` and regenerated (`sync-tokens --check` green).
- Adaptive look: new state fields `accentColor`, `accentColor2`, `gradientAccent`, `chromeOpacity`, `glassBlur`, `ambientTint` (validated in `FlourishState`). `look.js` / `FlourishUi.applyThemeAttrs` / `FlourishWindowStartup` apply CSS variables for accent gradient, ambient chrome tint, glass blur and chrome transparency in every window.
- Settings > Appearance redesigned: canvas colour wheel (click to choose hue/saturation), colour input, 8 presets, gradient partner colour, gradient toggle, and sliders for glass blur, chrome transparency and ambient tint. Settings search fixed (index no longer cleared at init; helper text included) and restyled as `.fl-search-result` rows with pane pills.
- Chrome/sidebar styling: corrected tab strip height (40px top/32px compact, no gap to toolbar), hid the Marionette robot/remote-control icon, hid the Firefox "Drag important tabs here…" promo in chrome CSS, removed left accent bars from sidebar/list selections, rounded Zen-style selected tabs with accent gradient edges, gradient ambient chrome and translucent glass surfaces.
- Onboarding: smooth step rise-in animation, gradient-bordered cards/preview, hover lift, accent dots.
- uBlock Origin: bundled XPI auto-installs from `distribution/flourish` on first window; dedicated toolbar shield button (`#fl-ublock-button`) opens the uBlock dashboard.
- `flourish://` internal URLs: `flourish://settings[#pane]`, `downloads`, `extensions`, `store`, `onboarding`, `passwords`/`vault`, `import`, `about`, `newtab` route through `FlourishAboutRouting` and a registered `flourish:` protocol handler (redirect actor).
- Verified live: `flourish://settings#appearance` opened Settings/rechts with Appearance pane; uBlock button present; tabstrip 40 / toolbar 48 / urlbar 36; hidden robot icon; 13/13 `test-flourish-chrome.py` checks pass; `check.sh` PASS; `test-tokens.py` PASS.
- Screenshots: `zen-01-light.png`, `zen-02-settings-appearance.png`, `zen-03-dark.png`, `zen-04-sidebar.png`, `zen-05-settings-search.png`, `zen-06-onboarding-layout.png`.

Still open: test-build suites, command bar/shortcut map UI, Peek/page menus, 3–4 pane split geometry, keyring vault, full import adapters, cutover and release gates.
