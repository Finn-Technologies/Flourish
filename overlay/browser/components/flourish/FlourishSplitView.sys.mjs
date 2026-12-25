// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Split view manager (2 pane base built on stock addTabSplitView).
export function initWindow(win) {
  if (!win || !win.gBrowser) return;
  const update = () => {
    const btn = win.document.getElementById("fl-split-button");
    if (!btn) return;
    const hasSplit = (win.gBrowser.splitViews || []).length > 0 || win.gBrowser.tabs.length >= 2;
    btn.hidden = !hasSplit;
    btn.setAttribute("aria-pressed", (win.gBrowser.splitViews || []).length > 0 ? "true" : "false");
  };
  const onCommand = () => {
    const gb = win.gBrowser;
    try {
      const split = gb.activeSplitView;
      if (split) {
        split.unsplitTabs();
      } else {
        const current = gb.selectedTab;
        const other = [...gb.tabs].find(t => t !== current);
        if (other) {
          gb.addTabSplitView([current, other], { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        } else {
          const newTab = gb.addTab("about:blank", { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
          gb.addTabSplitView([current, newTab], { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        }
      }
    } catch (err) {
      Cu.reportError("FlourishSplitView: " + err);
    }
    update();
  };
  const btn = win.document.getElementById("fl-split-button");
  if (btn) btn.addEventListener("command", onCommand);
  gbEvents(win, update);
  update();
}
function gbEvents(win, update) {
  try {
    win.gBrowser.tabContainer.addEventListener("TabOpen", update);
    win.gBrowser.tabContainer.addEventListener("TabClose", update);
    win.gBrowser.tabContainer.addEventListener("TabSelect", update);
  } catch (_) {}
}
export const FlourishSplitView = { initWindow };
