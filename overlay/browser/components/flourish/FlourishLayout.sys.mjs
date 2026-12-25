// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Layout modes: top, side, compact. Persisted through FlourishState.layout,
// broadcast to every browser window, applied through root data attributes and
// the stock vertical-tabs sidebar prefs.

import { FlourishState } from "chrome://browser/content/flourish/FlourishState.sys.mjs";

export const LAYOUTS = ["top", "side", "compact"];
export const LAYOUT_ALIASES = { classic: "top", sidebar: "side" };
export const LAYOUT_OBSERVER_TOPIC = "flourish-layout-changed";

export function normalizeLayout(value) {
  const mapped = LAYOUT_ALIASES[value] || value;
  return LAYOUTS.includes(mapped) ? mapped : null;
}

export function get(win = null) {
  const root = win ? win.document.documentElement : null;
  const attr = root ? root.getAttribute("data-flourish-layout") : null;
  if (attr && LAYOUTS.includes(attr)) {
    return attr;
  }
  const state = FlourishState.get();
  return LAYOUTS.includes(state.layout) ? state.layout : "top";
}

export function apply(win, value) {
  const layout = normalizeLayout(value) || "top";
  const root = win.document.documentElement;
  root.setAttribute("data-flourish-layout", layout);
  try {
    Services.prefs.setBoolPref("sidebar.revamp", layout === "side");
    Services.prefs.setBoolPref("sidebar.verticalTabs", layout === "side");
  } catch (_) {}
  try {
    if (layout === "side" && win.SidebarController) {
      win.SidebarController.show("viewTabsSidebar");
    } else if (layout !== "side" && win.SidebarController) {
      win.SidebarController.hide();
    }
  } catch (_) {}
  return layout;
}

export async function set(value, { persist = true } = {}) {
  const layout = normalizeLayout(value);
  if (!layout) {
    throw new Error(`Invalid layout: ${value}`);
  }
  if (persist) {
    await FlourishState.update(state => {
      state.layout = layout;
    });
  }
  try {
    Services.obs.notifyObservers(null, LAYOUT_OBSERVER_TOPIC, layout);
  } catch (_) {}
  return layout;
}

export function setCollapsed(bool, win) {
  const root = win.document.documentElement;
  if (bool) {
    root.setAttribute("data-fl-sidebar-collapsed", "true");
  } else {
    root.removeAttribute("data-fl-sidebar-collapsed");
  }
  try {
    const sidebarMain = win.document.getElementById("sidebar-main");
    if (sidebarMain) {
      if (bool && sidebarMain.collapse) {
        sidebarMain.collapse();
      } else if (!bool && sidebarMain.expand) {
        sidebarMain.expand();
      }
    }
  } catch (_) {}
}

export const FlourishLayout = {
  LAYOUTS,
  normalizeLayout,
  get,
  apply,
  set,
  setCollapsed,
};

export function listen(win, onLayout) {
  const observer = {
    observe(_subject, topic, data) {
      if (topic === LAYOUT_OBSERVER_TOPIC) {
        onLayout(normalizeLayout(data) || "top");
      }
    },
  };
  Services.obs.addObserver(observer, LAYOUT_OBSERVER_TOPIC);
  const unlisten = () => Services.obs.removeObserver(observer, LAYOUT_OBSERVER_TOPIC);
  win.addEventListener("unload", unlisten, { once: true });
  return unlisten;
}
