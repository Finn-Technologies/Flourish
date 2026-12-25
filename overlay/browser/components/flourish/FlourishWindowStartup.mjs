// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Quiet Glass window startup: loads FlourishState once per window, mirrors state
// to root data attributes, applies layout and hidden chrome, and re-applies on
// state changes.

import { FlourishState } from "chrome://browser/content/flourish/FlourishState.sys.mjs";
import { FlourishLayout, listen as listenLayout } from "chrome://browser/content/flourish/FlourishLayout.sys.mjs";
import { FlourishChrome } from "chrome://browser/content/flourish/FlourishChrome.sys.mjs";
import { FlourishNewTab } from "chrome://browser/content/flourish/FlourishNewTab.sys.mjs";
import { FlourishAboutRouting } from "chrome://browser/content/flourish/FlourishAboutRouting.sys.mjs";
import { FlourishSpaces } from "chrome://browser/content/flourish/FlourishSpaces.sys.mjs";
import { FlourishTimer } from "chrome://browser/content/flourish/FlourishTimer.sys.mjs";
import { FlourishSplitView } from "chrome://browser/content/flourish/FlourishSplitView.sys.mjs";
import { FlourishBundled } from "chrome://browser/content/flourish/FlourishBundled.sys.mjs";

export const HIDDEN_CHROME = [
  { selector: "#fxa-toolbar-menu-button", reason: "Account and Sync button", classification: "Hide" },
  { selector: "#appMenu-popup", reason: "stock Firefox application menu", classification: "Hide" },
  { selector: "#unified-extensions-button", reason: "stock extensions button", classification: "Hide" },
  { selector: "#sidebar-button", reason: "stock sidebar launcher", classification: "Hide" },
  { selector: "#sidebar-panel-header", reason: "stock sidebar panel switcher", classification: "Hide" },
  { selector: "#smartwindow-ask-button", reason: "AI smart-window button", classification: "Hide" },
  { selector: "#ai-window-box", reason: "AI window pane", classification: "Hide" },
  { selector: "#ai-window-splitter", reason: "AI window splitter", classification: "Hide" },
  { selector: "#userContext-icons", reason: "stock container indicator", classification: "Hide" },
];

export function applyHiddenChrome(root) {
  const hidden = [];
  for (const row of HIDDEN_CHROME) {
    for (const node of root.querySelectorAll(row.selector)) {
      node.setAttribute("data-fl-hidden", row.classification.toLowerCase());
      node.hidden = true;
      hidden.push(row.selector);
    }
  }
  return hidden;
}

function applyLook(root, state) {
  try {
    const style = root.style;
    const accent = state.accentColor || "#6746E8";
    const accent2 = state.accentColor2 || "#12B5C9";
    style.setProperty("--fl-accent", accent);
    style.setProperty("--fl-accent-ink", accent);
    style.setProperty("--fl-accent-2", accent2);
    const h = accent.replace("#", "");
    const rgba = (a) => `rgba(${parseInt(h.slice(0,2),16)}, ${parseInt(h.slice(2,4),16)}, ${parseInt(h.slice(4,6),16)}, ${a})`;
    style.setProperty("--fl-accent-wash-hover", rgba(0.1));
    style.setProperty("--fl-accent-wash-selected", rgba(0.16));
    style.setProperty("--fl-blur-panel", `${state.glassBlur ?? 35}px`);
    style.setProperty("--fl-chrome-bg", `color-mix(in srgb, ${accent} ${state.ambientTint ?? 12}%, var(--fl-chrome))`);
    style.setProperty("--fl-chrome-alpha", String((state.chromeOpacity ?? 85) / 100));
    style.setProperty("--fl-gradient-accent", accent);
  } catch (_) {}
}

export function applyStateToWindow(win, state) {
  const root = win.document.documentElement;
  applyLook(root, state);
  if (win.gBrowserInit && win.gBrowserInit.delayedStartupFinished) {
    FlourishLayout.apply(win, state.layout);
  } else {
    root.setAttribute("data-flourish-layout", FlourishLayout.normalizeLayout(state.layout) || "top");
    root.setAttribute("data-fl-layout-pending", "true");
    win.setTimeout(() => {
      root.removeAttribute("data-fl-layout-pending");
      try { FlourishLayout.apply(win, state.layout); } catch (_) {}
    }, 250);
  }
  if (state.theme === "light" || state.theme === "dark") {
    root.setAttribute("data-fl-theme", state.theme);
  } else {
    root.removeAttribute("data-fl-theme");
  }
  let transparency = state.reduceTransparency;
  if (transparency === "auto") {
    transparency = "on";
    try {
      if (win.matchMedia("(prefers-reduced-transparency: reduce)").matches) {
        transparency = "off";
      }
    } catch (_) {}
  }
  root.setAttribute("data-fl-transparency", transparency);
  applyHiddenChrome(root);
  root.setAttribute("data-fl-ready", "true");
}

export const FlourishWindowStartup = {
  _cleanup: null,
  async init() {
    if (document.documentElement.getAttribute("data-fl-ready") === "true") {
      return;
    }
    try {
      if (typeof MozXULElement !== "undefined" && MozXULElement.insertFTLIfNeeded) {
        MozXULElement.insertFTLIfNeeded("browser/flourish.ftl");
      }
    } catch (_) {}
    let state;
    const installRouting = () => {
      try {
        FlourishAboutRouting.init();
        FlourishAboutRouting.installNavigationHook(window);
      } catch (err) {
        Cu.reportError(`FlourishAboutRouting init failed: ${err}`);
      }
    };
    if (window.gBrowser) {
      installRouting();
    } else {
      window.addEventListener("load", installRouting, { once: true });
    }
    try {
      state = await FlourishState.init();
    } catch (err) {
      Cu.reportError(`FlourishWindowStartup state failed: ${err}`);
      state = FlourishState.get();
    }
    applyStateToWindow(window, state);
    FlourishNewTab.applyNewTab(state);
    FlourishChrome.initWindowChrome(window);
    window.setTimeout(() => {
      try { FlourishChrome.initWindowChrome(window); } catch (_) {}
    }, 350);
    try {
      FlourishSpaces.ensureIdentities().then(() => FlourishSpaces.hookWindow(window));
      FlourishTimer.initWindow(window);
      FlourishSplitView.initWindow(window);
      FlourishBundled.initBundled(window).catch(err => Cu.reportError(`FlourishBundled: ${err}`));
    } catch (err) {
      Cu.reportError(`Flourish feature init: ${err}`);
    }
    const unsubscribe = FlourishState.subscribe("change", event => {
      applyStateToWindow(window, event.state);
      FlourishNewTab.applyNewTab(event.state);
    });
    const unlisten = listenLayout(window, layout => {
      FlourishLayout.apply(window, layout);
      document.documentElement.setAttribute("data-flourish-layout", layout);
    });
    const cleanup = () => {
      unsubscribe();
      unlisten();
      window.removeEventListener("unload", cleanup);
    };
    this._cleanup = cleanup;
    window.addEventListener("unload", cleanup);
  },
};

const start = () => {
  FlourishWindowStartup.init();
};
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start, { once: true });
} else {
  start();
}
