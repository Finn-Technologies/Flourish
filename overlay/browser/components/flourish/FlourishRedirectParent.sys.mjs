// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
export class FlourishRedirectParent extends JSWindowActorParent {
  async receiveMessage(message) {
    if (message.name !== "FlourishRedirect:Route") {
      return false;
    }
    try {
      const href = String(message.data && message.data.href || "");
      const u = new URL(href);
      const about = u.searchParams.get("about") || "";
      const win = Services.wm.getMostRecentWindow("navigator:browser");
      if (win) {
        const mod = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishAboutRouting.sys.mjs");
        mod.FlourishAboutRouting.intercept("about:" + about, { window: win, browser: null, navigate: null });
      }
    } catch (err) {
      Cu.reportError("FlourishRedirectParent: " + err);
    }
    return true;
  }
}
