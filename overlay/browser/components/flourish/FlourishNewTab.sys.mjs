// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Sync the AboutNewTab override with FlourishState.newtab.clean.

import { FlourishState } from "chrome://browser/content/flourish/FlourishState.sys.mjs";

const NEWTAB_URL = "chrome://browser/content/flourish/newtab/flourish-newtab.xhtml";

export function applyNewTab(state) {
  try {
    const { AboutNewTab } = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs");
    if (state.newtab && state.newtab.clean) {
      AboutNewTab.newTabURL = NEWTAB_URL;
      Services.prefs.setBoolPref("browser.newtabpage.enabled", false);
    } else {
      AboutNewTab.resetNewTabURL ? AboutNewTab.resetNewTabURL() : (AboutNewTab.newTabURL = "about:blank");
      Services.prefs.setBoolPref("browser.newtabpage.enabled", false);
    }
  } catch (err) {
    Cu.reportError(`FlourishNewTab: ${err}`);
  }
}

export const FlourishNewTab = { NEWTAB_URL, applyNewTab };
