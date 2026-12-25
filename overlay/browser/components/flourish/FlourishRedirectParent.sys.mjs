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
      let about = u.searchParams.get("about") || "";
      if (u.searchParams.get("flourish")) {
        about = u.searchParams.get("flourish");
      }
      const win = Services.wm.getMostRecentWindow("navigator:browser");
      if (win) {
        const mod = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishAboutRouting.sys.mjs");
        const target = about.startsWith("flourish:") ? about : "about:" + about;
        mod.FlourishAboutRouting.intercept(target, { window: win, browser: null, navigate: null });
      }
    } catch (err) {
      Cu.reportError("FlourishRedirectParent: " + err);
    }
    return true;
  }
}
