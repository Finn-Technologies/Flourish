// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
(function () {
  document.getElementById("fl-about-version").textContent =
    "Uses the Gecko engine, version " + Services.appinfo.version + ".";
  document.getElementById("fl-about-close").addEventListener("click", () => window.close());
  document.getElementById("fl-about-licences").addEventListener("click", () => {
    const w = Services.wm.getMostRecentWindow("navigator:browser");
    if (w && w.gBrowser) {
      w.gBrowser.addTab("about:licenses", {
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      });
    }
    window.close();
  });
})();
