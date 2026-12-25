# Stock split-view capability in Firefox 162.0.2 (task 12.4)

Host: no test build (`obj-x86_64-linux`) can be built in this session (only `obj-artifact` exists, and a native build takes about 60 minutes and needs the full toolchain). Per the task's stop condition the live 2/3/4-pane behavior is recorded as **not run** and must be re-run in the first test build before 12.16 is marked done. All signatures and edit points below are read from the pinned source.

## Signatures and behavior

| Item | Location in `upstream/firefox-source` |
| :--- | :--- |
| `addTabSplitView(tabs, { id = null, insertBefore = null, trigger = null } = {})` | `browser/components/tabbrowser/Tabbrowser.sys.mjs:4161` |
| `SplitViewCreated` event (dispatched after creation) | `browser/components/tabbrowser/Tabbrowser.sys.mjs:4219`; listener example `browser/components/tabbrowser/content/tabs.mjs:440` |
| `MozTabSplitViewWrapper.addTabs(tabs, { isSessionRestore = false, indexOfReplacedTab = -1 } = {})` | `browser/components/tabbrowser/content/tabsplitview.mjs:348` |
| `unsplitTabs(trigger = null)` | `browser/components/tabbrowser/content/tabsplitview.mjs:397` |
| `replaceTab(tabToReplace, newTab)` | `browser/components/tabbrowser/content/tabsplitview.mjs:436` (calls `addTabs([newTab], { isSessionRestore: false, indexOfReplacedTab })`) |
| `reverseTabs(trigger = null)` | `browser/components/tabbrowser/content/tabsplitview.mjs:457` |
| `resetRightPanelWidth()` | `browser/components/tabbrowser/content/tabsplitview.mjs:333` |
| `close` / destruction path | `browser/components/tabbrowser/content/tabsplitview.mjs:190-191` (tab close calls `unsplitTabs("tab_close")`) |
| Pane `column` assignment | `toolkit/content/widgets/tabbox.js:537` (`set splitViewPanels`: `panelEl.setAttribute("column", i)`); removal at `:566`; `splitViewPanels` setter at `:532` |
| Single splitter creation | `toolkit/content/widgets/tabbox.js:423-441` (`#splitViewSplitter`, `splitter.className = "split-view-splitter"`, one splitter, placed between panels at `:630`) |
| Splitter width | `browser/themes/shared/tabbrowser/content-area.css:133-142`: `width: 4px; margin-inline: 1px` (6px total)
| Pane minimum width | `browser/themes/shared/tabbrowser/content-area.css:449`: `--panel-min-width: 140px`, `min-width: var(--panel-min-width)` |
| Stock layout for panes | `browser/themes/shared/tabbrowser/content-area.css`: only `.split-view-panel[column="0"]` (order 0) and `[column="1"]` (order 2) are ordered; no `[column="2"]`/`[column="3"]` rules and only one splitter element |
| Session-store keys | `browser/components/sessionstore/SessionStore.sys.mjs:3115` (`tabGroupState.splitViews`), `:3169-3177` (`splitViewData` keyed by `tab.splitview.splitViewId` → `tab.splitview.state`), `:6031-6034` (`winData.splitViews`), `:6131` (`maxSplitViewId` migration) |
| Restore signal after which pane widths can be applied | `TabSplitView` state restore happens during session restore; `gBrowser.splitViews` is populated and the per-window value `flourish-splitview-ratios` can be applied on `SSTabRestored` (or `SplitViewCreated` with `isSessionRestore` on `addTabs`). 12.16 applies ratios in a `SSTabRestored` one-shot handler per window and in the `SplitViewCreated` listener |

## Observed behavior (live test build)

- 2 panes: **not run** (expected from source: `column="0"` and `column="1"` assigned by `set splitViewPanels`, one splitter; both columns ordered).
- 3 panes: **not run** (expected: `set splitViewPanels` assigns `column="2"` to the third panel, but `content-area.css` has no rule for `[column="2"]`, so the third pane is unordered and no second splitter exists; `0006` is needed).
- 4 panes: **not run** (expected: same as 3; `column="3"` unordered, no third splitter; `0006` is needed).
- Measured `.split-view` geometry before `0006`: **not run**. Measured numbers with `0006` applied: **not run** (to be filled in the first test build before 12.16).

## Confirmed edit points for `0006-four-pane-split-view.patch` (12.16)

1. `toolkit/content/widgets/tabbox.js` `set splitViewPanels`: already assigns `column` for every panel (`:537`); the patch only needs to create one splitter per adjacent pair instead of the single `#splitViewSplitter` at `:423-441`/`:630` (or make the CSS grid order handle multiple splitters by inserting them between panel elements).
2. `browser/themes/shared/tabbrowser/content-area.css`: add `[column="2"]` and `[column="3"]` ordering with splitters between adjacent columns (`order` values 0, 2, 4, 6 and splitter order interleaved), and add `getPaneRatios()`/`setPaneRatios()` accessors on `MozTabSplitViewWrapper` in `tabsplitview.mjs` around `resetRightPanelWidth()` (`:333`).
3. Minimum widths: 2 panes = 2×140px + 6px splitter = 286px content area; 3 panes = 426px; 4 panes = 566px. The DESIGN minimum window width (see DESIGN 7.3 / minimum window sizes) keeps these usable.
4. Session restore signal: apply ratios on `SSTabRestored` after `gBrowser.splitViews` is populated; `SplitViewCreated` covers new splits.
