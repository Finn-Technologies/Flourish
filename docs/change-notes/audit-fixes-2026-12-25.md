# Audit fixes and remaining open work (2026-12-25, continued)

## Applied in this pass
- FTL wiring: `overlay/browser/locales/en-US/browser/flourish.ftl` expanded with menu, dialog, warning, hidden-page, new-tab, onboarding, settings, downloads, extensions, store, passwords, import and about strings; every overlay xhtml links `browser/flourish.ftl`; the application menu and the `about:config` gate resolve labels through `document.l10n.formatValues`; hidden page copy uses `data-l10n-id`.
- 12.11 about routing verified multiple times; `about:config` approval is cleared on navigation away so returning re-prompts; warning strip built without unsafe `innerHTML`.
- Spaces: `FlourishSpaces.sys.mjs` (ContextualIdentityService create/remove, colour map, 8 Space cap, per-window current Space, tab `userContextId` injection); Spaces toolbar menu uses the module and updates the sidebar label.
- Tab context menu (`FlourishChrome.installTabContextMenu`) with New tab to the right, Reload, Duplicate, Pin/Unpin, Auto-close timer..., Add tab to folder..., Move to new window, Close tab/other/right; folder members stored in `FlourishState.folders` and app-menu Folders group opens them.
- Auto-close timer: `FlourishTimer.sys.mjs` (per-window Map, chunked setTimeout, badge attribute, dialog with minute validation); tab badge CSS.
- Split view: `FlourishSplitView.sys.mjs` and `#fl-split-button` for 2-pane stock split via `addTabSplitView`/`unsplitTabs` (3–4 pane geometry still requires patch 0006).
- Sidebar Tabs row opens an inline tab filter (title/URL) using hidden attributes.
- Sync: `FlourishSync.sys.mjs` with export/import merge, plain `data.json` or AES-256-GCM/PBKDF2-SHA-256(600k) envelope, atomic manifest/data order; Settings Sync now calls it.
- DRM: `FlourishDrm.sys.mjs` (`isAvailable`, `setEnabled`, helper strings) wired into Settings DRM toggle.
- Bundled uBlock: `scripts/fetch-ublock.py` fetched the signed uBlock Origin 1.78.2 XPI (sha256 `8e2ab7a53250b3543318fe5bf98c5017333296b5d24d6070add67142818d10fe`, 4,650,809 bytes) with manifest and GPL/source texts into `distribution/flourish/`; deploy/package scripts copy `distribution/flourish`.
- Audit P2/P3: brand SVGs recoloured `#0066DB`; test-tokens shadow literal check tightened; menu icon HTML sanitised; dialog Enter only confirms with `enterConfirms` or focused button; bridge manifest sourcePatchesRequired=3; NOTICE sections 6/7 + trademark update; CREDITS entries; screenshot index; `dist/` ignored.
- New live suite `scripts/test-flourish-chrome.py`: 13 checks, passing (ready attrs, toolbar, app menu, preferences#privacy routing, addTab about:downloads safety net, hidden page, gate dialog/confirm/strip/reload/return, tab menu, timer, split view).

## Still open / blocked
- Browser-chrome test build suites (test_flourishUi.js, test_flourishWindow.js, test_flourishLayout.js, test_flourishAboutRouting.js) cannot run without `obj-x86_64-linux` on this host; xpcshell unit test for FlourishState passes directly.
- Command bar provider and shortcut map editor (12.12 remaining), page/link context menu + Peek (12.13), page menu cleanup, 3–4 pane split view and patch 0006, vault/keyring (12.23, libsecret-1 missing), full import adapters (12.24), full onboarding first-run trigger/copy tests, complete Settings copy tests, cutover 12.29, packaging/release gates 12.30.
