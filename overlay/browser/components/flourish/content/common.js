// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
(function () {
  const closeBtn = document.getElementById("fl-close-window");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => window.close());
  }
  const titlebar = document.querySelector(".fl-titlebar");
  if (titlebar) {
    titlebar.addEventListener("dblclick", ev => {
      if (ev.target.closest("button")) return;
      try {
        window.maximize ? window.maximize() : null;
      } catch (_) {}
    });
  }
})();
