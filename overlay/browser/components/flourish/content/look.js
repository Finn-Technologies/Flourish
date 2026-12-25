// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
// Applies Quiet Glass colour, gradient and glass overrides from state to a document.
(function () {
  function hexToRgba(hex, alpha) {
    const h = hex.replace("#", "");
    return `rgba(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)}, ${alpha})`;
  }
  window.FlourishLook = {
    apply(state) {
      const root = document.documentElement;
      const style = root.style;
      const accent = state.accentColor || "#6746E8";
      const accent2 = state.accentColor2 || "#12B5C9";
      style.setProperty("--fl-accent", accent);
      style.setProperty("--fl-accent-ink", accent);
      style.setProperty("--fl-accent-2", accent2);
      style.setProperty("--fl-accent-wash-hover", hexToRgba(accent, 0.1));
      style.setProperty("--fl-accent-wash-selected", hexToRgba(accent, 0.16));
      style.setProperty("--fl-blur-panel", `${state.glassBlur ?? 35}px`);
      style.setProperty("--fl-chrome-bg", `color-mix(in srgb, ${accent} ${state.ambientTint ?? 12}%, var(--fl-chrome))`);
      style.setProperty("--fl-chrome-alpha", String((state.chromeOpacity ?? 85) / 100));
      style.setProperty("--fl-gradient-accent", state.gradientAccent === false ? "none" : `linear-gradient(120deg, ${accent}, ${accent2})`);
      if (state.theme === "light" || state.theme === "dark") {
        root.setAttribute("data-fl-theme", state.theme);
        root.setAttribute("data-flourish-theme", state.theme);
      } else {
        root.removeAttribute("data-fl-theme");
        root.removeAttribute("data-flourish-theme");
      }
      root.setAttribute("data-fl-glass", state.reduceTransparency === "off" ? "off" : "on");
    },
  };
  window.addEventListener("DOMContentLoaded", async () => {
    try {
      const { FlourishState } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishState.sys.mjs");
      await FlourishState.init();
      window.FlourishLook.apply(FlourishState.get());
      FlourishState.subscribe("change", e => window.FlourishLook.apply(e.state));
    } catch (_) {}
  }, { once: true });
})();
