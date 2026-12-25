// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
(function () {
  try {
    const { FlourishAboutRouting } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishAboutRouting.sys.mjs");
    const params = new URLSearchParams(window.location.search);
    const about = params.get("about") || "";
    const uri = "about:" + about;
    let win = Services.wm.getMostRecentWindow("navigator:browser");
    if (!win) win = window.opener;
    if (win) {
      FlourishAboutRouting.intercept(uri, { window: win, browser: null });
    }
  } catch (err) {
    Cu.reportError("Flourish redirect: " + err);
  }
  try {
    window.location.replace("about:blank");
  } catch (_) {}
})();
