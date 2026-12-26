/* Flourish (FinnOS Browser) - Shared Live Theme & Custom Color Engine (MIT)
 * Applies saved Flourish Settings (custom accent, tint, scheme, radius,
 * density, and motion preference) across every internal Flourish page. */
(() => {
  "use strict";

  const STORE_KEY = "flourish.settings.v2";

  const DEFAULTS = {
    scheme: "system",          // "system" | "light" | "dark"
    accent: "#0066DB",
    tint: "#0066DB",
    tintStrength: 0,           // 0..18 subtle ambient frame tint
    radius: 10,                // 4..18 px
    frameGap: 8,               // 0..16 px (framed content sheet)
    density: "comfortable",    // "compact" | "comfortable" | "spacious"
    fontScale: 100,            // 90..115 %
    smoothMotion: true,
    glass: true,               // translucent frosted chrome + glass popovers
    showClock: true,
    showFavorites: true,
    showSearch: true,          // search/address field on the New Tab page
    newTabMode: "standard",    // "standard" | "clean" (blurred background only)
  };

  function hexToRgb(hex) {
    const clean = (hex || "").replace(/^#/, "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 0, g: 102, b: 219 };
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }

  function luminance({ r, g, b }) {
    const c = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function mix(rgb, target, amount) {
    const t = Math.max(0, Math.min(1, amount));
    return {
      r: Math.round(rgb.r + (target - rgb.r) * t),
      g: Math.round(rgb.g + (target - rgb.g) * t),
      b: Math.round(rgb.b + (target - rgb.b) * t),
    };
  }

  function rgbHex({ r, g, b }) {
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  }

  function isDarkActive(scheme) {
    if (scheme === "dark") return true;
    if (scheme === "light") return false;
    return !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
    } catch (_) {}
    return { ...DEFAULTS };
  }

  function applyTheme(input) {
    const cfg = { ...DEFAULTS, ...(input || loadSettings()) };
    const root = document.documentElement;
    const dark = isDarkActive(cfg.scheme);
    const accentRgb = hexToRgb(cfg.accent);
    const tintRgb = hexToRgb(cfg.tint || cfg.accent);
    const accentLum = luminance(accentRgb);

    root.dataset.theme = cfg.scheme || "system";
    // Resolved light/dark for stylesheets: data-theme keeps the user's choice
    // ("system" included), this one always names the theme actually in effect.
    root.dataset.flResolved = dark ? "dark" : "light";
    root.dataset.density = cfg.density || "comfortable";
    root.dataset.motion = cfg.smoothMotion === false ? "reduced" : "normal";
    root.dataset.glass = cfg.glass === false ? "off" : "on";
    // New Tab layout flags sit on <html> before first paint so the clean
    // background-only page never flashes its search field or favorites.
    root.dataset.ntMode = cfg.newTabMode === "clean" ? "clean" : "standard";
    root.dataset.ntSearch = cfg.showSearch === false ? "off" : "on";

    // Core surface palette respecting explicit light/dark override
    if (cfg.scheme === "light") {
      root.style.setProperty("--finn-paper", "#FBFBFD");
      root.style.setProperty("--finn-raised", "#FFFFFF");
      root.style.setProperty("--finn-surface-canvas", "#F2F4F8");
      root.style.setProperty("--finn-surface-input", "#F4F6FA");
      root.style.setProperty("--finn-surface-hover", "rgba(15, 20, 26, 0.055)");
      root.style.setProperty("--finn-surface-pressed", "rgba(15, 20, 26, 0.095)");
      root.style.setProperty("--finn-ink", "#0F141A");
      root.style.setProperty("--finn-dim", "#4B5260");
      root.style.setProperty("--finn-mute", "#646D7A");
      root.style.setProperty("--finn-hair", "rgba(0, 0, 0, 0.09)");
      root.style.setProperty("--finn-hair-soft", "rgba(0, 0, 0, 0.055)");
      root.style.setProperty("--finn-track", "rgba(0, 0, 0, 0.35)");
      root.style.colorScheme = "light";
    } else if (cfg.scheme === "dark") {
      root.style.setProperty("--finn-paper", "#0B0D12");
      root.style.setProperty("--finn-raised", "#171B24");
      root.style.setProperty("--finn-surface-canvas", "#0E1117");
      root.style.setProperty("--finn-surface-input", "#1C212D");
      root.style.setProperty("--finn-surface-hover", "rgba(255, 255, 255, 0.08)");
      root.style.setProperty("--finn-surface-pressed", "rgba(255, 255, 255, 0.14)");
      root.style.setProperty("--finn-ink", "#F5F7FA");
      root.style.setProperty("--finn-dim", "#B4BCCB");
      root.style.setProperty("--finn-mute", "#949DAE");
      root.style.setProperty("--finn-hair", "rgba(255, 255, 255, 0.14)");
      root.style.setProperty("--finn-hair-soft", "rgba(255, 255, 255, 0.08)");
      root.style.setProperty("--finn-track", "rgba(255, 255, 255, 0.22)");
      root.style.colorScheme = "dark";
    } else {
      root.style.removeProperty("--finn-paper");
      root.style.removeProperty("--finn-raised");
      root.style.removeProperty("--finn-surface-canvas");
      root.style.removeProperty("--finn-surface-input");
      root.style.removeProperty("--finn-surface-hover");
      root.style.removeProperty("--finn-surface-pressed");
      root.style.removeProperty("--finn-ink");
      root.style.removeProperty("--finn-dim");
      root.style.removeProperty("--finn-mute");
      root.style.removeProperty("--finn-hair");
      root.style.removeProperty("--finn-hair-soft");
      root.style.removeProperty("--finn-track");
      root.style.removeProperty("color-scheme");
    }

    // Custom accent + WCAG-safe contrast ink on accent fill & light tinted tile
    const onAccent = accentLum > 0.42 ? "#0F141A" : "#FFFFFF";
    const tileBg = dark
      ? `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.22)`
      : `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.13)`;
    const accentText = dark
      ? rgbHex(mix(accentRgb, 255, 0.48))
      : rgbHex(mix(accentRgb, 0, accentLum > 0.25 ? 0.36 : 0.18));

    root.style.setProperty("--finn-accent", cfg.accent);
    root.style.setProperty("--finn-on", accentText);
    root.style.setProperty("--finn-tile-on", tileBg);
    root.style.setProperty("--fl-on-accent", onAccent);
    root.style.setProperty("--nt-accent-ink", accentText);
    root.style.setProperty("--dl-accent-ink", accentText);

    // Optional subtle surface tint (very restrained)
    const strength = Math.max(0, Math.min(18, Number(cfg.tintStrength) || 0)) / 100;
    if (strength > 0) {
      const basePaper = dark ? { r: 11, g: 13, b: 18 } : { r: 251, g: 251, b: 253 };
      const baseCanvas = dark ? { r: 14, g: 17, b: 23 } : { r: 242, g: 244, b: 248 };
      const mixRgb = (b, t, a) => rgbHex({
        r: Math.round(b.r + (t.r - b.r) * a),
        g: Math.round(b.g + (t.g - b.g) * a),
        b: Math.round(b.b + (t.b - b.b) * a),
      });
      root.style.setProperty("--finn-paper", mixRgb(basePaper, tintRgb, strength * 0.55));
      root.style.setProperty("--finn-surface-canvas", mixRgb(baseCanvas, tintRgb, strength));
    }

    // Geometry tokens
    const r = Math.max(4, Math.min(18, Number(cfg.radius) || 10));
    root.style.setProperty("--fl-ui-radius", `${r}px`);
    root.style.setProperty("--fl-frame-gap", `${Math.max(0, Math.min(16, Number(cfg.frameGap) || 8))}px`);
    root.style.fontSize = `${Math.max(90, Math.min(115, Number(cfg.fontScale) || 100))}%`;
    try { window.dispatchEvent(new CustomEvent("flourish-theme-change")); } catch (_) {}
  }

  window.FlourishTheme = { STORE_KEY, DEFAULTS, loadSettings, applyTheme };
  applyTheme(loadSettings());

  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      const cur = loadSettings();
      if (cur.scheme === "system") applyTheme(cur);
    });
  }
})();
