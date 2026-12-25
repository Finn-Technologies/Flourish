// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Quiet Glass window startup: loads FlourishState once per window, mirrors state
// to root data attributes, and re-applies on state changes.

import { FlourishState } from "chrome://browser/content/flourish/FlourishState.sys.mjs";

function resolveTransparency(value) {
  if (value === "on" || value === "off") {
    return value;
  }
  try {
    if (window.matchMedia("(prefers-reduced-transparency: reduce)").matches) {
      return "off";
    }
  } catch (_) {}
  return "on";
}

export function applyStateToWindow(win, state) {
  const root = win.document.documentElement;
  root.setAttribute("data-flourish-layout", state.layout);
  if (state.theme === "light" || state.theme === "dark") {
    root.setAttribute("data-fl-theme", state.theme);
  } else {
    root.removeAttribute("data-fl-theme");
  }
  root.setAttribute("data-fl-transparency", resolveTransparency(state.reduceTransparency));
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
    try {
      state = await FlourishState.init();
    } catch (err) {
      Cu.reportError(`FlourishWindowStartup state failed: ${err}`);
      state = FlourishState.get();
    }
    applyStateToWindow(window, state);
    const unsubscribe = FlourishState.subscribe("change", event => {
      applyStateToWindow(window, event.state);
    });
    const cleanup = () => {
      unsubscribe();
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
