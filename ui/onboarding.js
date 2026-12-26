/* Flourish (FinnOS Browser) - Quiet Glass Onboarding Script (MIT) */
(() => {
  "use strict";

  const STORE_KEY = (window.FlourishTheme && window.FlourishTheme.STORE_KEY) || "flourish.settings.v2";
  const LAYOUT_KEY = "flourish.layout.choice";

  // Everything the onboarding can change. Unknown keys from an existing
  // settings file are preserved because they stay on the state object.
  const DEFAULTS = {
    layout: "classic",
    accent: "#0066DB",
    tint: "#0066DB",
    tintStrength: 0,
    scheme: "system",
    glass: true,
    radius: 10,
    frameGap: 8,
    density: "comfortable",
    engine: "ddg",
    smoothMotion: true,
    showClock: true,
    showFavorites: true,
    showSearch: true,
    newTabMode: "standard",
  };

  const ENGINES = { ddg: "DuckDuckGo", google: "Google", bing: "Bing", wiki: "Wikipedia" };
  const DENSITY_LABEL = { compact: "Compact", comfortable: "Comfortable", spacious: "Spacious" };
  const SCHEME_LABEL = { light: "Light", dark: "Dark", system: "System" };
  const STEPS = ["layout", "color", "mood", "shape", "touches", "done"];
  const HEX_RE = /^#[0-9a-fA-F]{6}$/;

  const PALETTES = [
    ["#EADFD6", "#E7B7C8", "#B25A73", "#E0684B", "#F2773F", "#F2C230", "#4FC86B", "#2FA7C9", "#3B6FD9", "#3A3F4E"],
    ["#F6D66B", "#F0A04B", "#E2643F", "#C9495F", "#D4568C", "#3F7FE0", "#2AA6C4", "#39B98A", "#2F6B5E", "#5A6478"],
    ["#F3EFE6", "#CFD6E6", "#9DB1D8", "#7A93C9", "#6D7FB8", "#7EA6A0", "#C99AAE", "#D7A3C2", "#E3B7A8", "#B88A6E"],
  ];

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // ---- Restore settings ---------------------------------------------------
  let savedRaw = {};
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) savedRaw = JSON.parse(raw) || {};
  } catch (_) {}

  const state = Object.assign({}, DEFAULTS, savedRaw);

  // The chrome's mirrored state wins for layout, then the legacy key.
  const live = window.FlourishChromeState;
  if (live && (live.layout === "classic" || live.layout === "sidebar")) {
    state.layout = live.layout;
  } else if (!("layout" in savedRaw)) {
    try {
      const legacy = localStorage.getItem(LAYOUT_KEY);
      if (legacy === "classic" || legacy === "sidebar") state.layout = legacy;
    } catch (_) {}
  }

  if (!HEX_RE.test(String(state.accent || ""))) state.accent = DEFAULTS.accent;
  if (!HEX_RE.test(String(state.tint || ""))) state.tint = state.accent;
  if (!(state.scheme in SCHEME_LABEL)) state.scheme = "system";
  if (!(state.density in DENSITY_LABEL)) state.density = "comfortable";
  if (!(state.engine in ENGINES)) state.engine = "ddg";
  state.radius = clamp(Math.round(Number(state.radius) || DEFAULTS.radius), 4, 18);
  state.frameGap = clamp(Math.round(Number(state.frameGap) || 0), 0, 16);
  state.tintStrength = clamp(Math.round(Number(state.tintStrength) || 0), 0, 18);
  state.glass = state.glass !== false;
  state.smoothMotion = state.smoothMotion !== false;
  state.showClock = state.showClock !== false;
  state.showFavorites = state.showFavorites !== false;

  // ---- Elements -----------------------------------------------------------
  const steps = $$(".ob-step");
  const panels = $$(".ob-panel");
  const side = $("#ob-side");
  const backBtn = $("#ob-back");
  const nextBtn = $("#ob-next");
  const nextLabel = $("#ob-next-label");
  const skipLink = $("#ob-skip");
  const LAST = steps.length - 1;

  const cards = $$(".ob-card");
  const statusEl = $("#ob-status");

  let step = 0;
  let toastless = null;

  // ---- Persistence + live theme ------------------------------------------
  function persistLocal() {
    state.tint = state.accent;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      localStorage.setItem(LAYOUT_KEY, state.layout);
      localStorage.setItem("flourish.newtab.engine.v1", state.engine);
    } catch (_) {}
  }

  function applyLive() {
    state.tint = state.accent;
    if (window.FlourishTheme) window.FlourishTheme.applyTheme(state);
    persistLocal();
    refreshPreview();
  }

  function saveAndSync() {
    applyLive();
    if (window.FlourishIPC) window.FlourishIPC.send({ op: "state", state });
  }

  // ---- Layout selection (kept API-compatible with the old onboarding) -----
  function reflectLayout() {
    const sideLayout = state.layout === "sidebar";
    const mockClassic = $("#ob-mock-classic");
    const mockSidebar = $("#ob-mock-sidebar");
    if (mockClassic) mockClassic.hidden = sideLayout;
    if (mockSidebar) mockSidebar.hidden = !sideLayout;
    const cap = $("#ob-layout-cap");
    if (cap) cap.textContent = sideLayout ? "Sidebar · vertical tabs" : "Classic · tabs on top";
  }

  function applySelection(layout, announce = false, persist = true) {
    state.layout = layout === "sidebar" ? "sidebar" : "classic";
    for (const card of cards) {
      const match = card.dataset.layout === state.layout;
      card.classList.toggle("is-selected", match);
      card.setAttribute("aria-checked", match ? "true" : "false");
      card.tabIndex = match ? 0 : -1;
    }
    const label = state.layout === "sidebar" ? "Sidebar" : "Classic";
    if (statusEl) statusEl.textContent = label + " selected";
    if (persist) {
      // Keep both the legacy layout key and the main settings file in step, so
      // a layout click survives closing the window before the last step.
      try {
        localStorage.setItem(LAYOUT_KEY, state.layout);
        const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {};
        raw.layout = state.layout;
        localStorage.setItem(STORE_KEY, JSON.stringify(raw));
      } catch (_) {}
    }
    reflectLayout();
    updateSummary();
    if (announce && window.FlourishIPC) {
      window.FlourishIPC.send({ op: "layout", layout: state.layout });
    }
  }

  for (const [index, card] of cards.entries()) {
    card.addEventListener("click", () => applySelection(card.dataset.layout, true));
    card.addEventListener("keydown", (ev) => {
      const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
      if (!keys.includes(ev.key)) return;
      ev.preventDefault();
      const forward = ev.key === "ArrowRight" || ev.key === "ArrowDown";
      const next = cards[(index + (forward ? 1 : -1) + cards.length) % cards.length];
      next.focus();
      applySelection(next.dataset.layout, true);
    });
  }

  // ---- Color helpers ------------------------------------------------------
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s /= 100;
    l /= 100;
    const k = (n) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const hex = (v) => Math.round(v * 255).toString(16).padStart(2, "0");
    return ("#" + hex(f(0)) + hex(f(8)) + hex(f(4))).toUpperCase();
  }

  function hexToHsl(input) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(input || "").trim());
    if (!m) return { h: 213, s: 100, l: 43 };
    const n = parseInt(m[1], 16);
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h, s: s * 100, l: l * 100 };
  }

  const accentInput = $("#ob-accent");
  const accentOut = $("#ob-accent-out");
  const chipDot = $("#ob-chip-dot");
  const dotA = $("#ob-dot-a");
  const dotB = $("#ob-dot-b");
  const dotC = $("#ob-dot-c");
  const swatchRow = $("#ob-swatches");
  let palIndex = 0;

  function placeDot(xRatio, yRatio) {
    if (!dotA) return;
    dotA.style.left = (clamp(xRatio, 0.08, 0.92) * 100).toFixed(1) + "%";
    dotA.style.top = (clamp(yRatio, 0.16, 0.9) * 100).toFixed(1) + "%";
  }

  function markSwatch() {
    const cur = state.accent.toLowerCase();
    for (const b of swatchRow ? swatchRow.children : []) {
      const on = (b.dataset.color || "").toLowerCase() === cur;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    }
  }

  function setAccent(hex, opts = {}) {
    const clean = String(hex || "").trim().toUpperCase();
    if (!HEX_RE.test(clean)) return;
    state.accent = clean;
    state.tint = clean;
    if (accentInput) accentInput.value = clean.toLowerCase();
    if (accentOut) accentOut.textContent = clean;
    const hsl = hexToHsl(clean);
    // Coordinates mirror the picker mapping: hue → x, lightness → y.
    if (opts.at) placeDot(opts.at.x, opts.at.y);
    else placeDot(hsl.h / 360, (64 - hsl.l) / 34);
    if (dotB) dotB.style.background = hslToHex(hsl.h + 150, 72, 60);
    if (dotC) dotC.style.background = hslToHex(hsl.h + 52, 88, 58);
    markSwatch();
    updateSummary();
    applyLive();
  }

  function renderSwatches() {
    if (!swatchRow) return;
    swatchRow.textContent = "";
    for (const hex of PALETTES[palIndex]) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ob-swatch";
      b.dataset.color = hex;
      b.style.setProperty("--sw", hex);
      b.title = hex;
      b.setAttribute("aria-label", "Accent " + hex);
      b.addEventListener("click", () => setAccent(hex));
      swatchRow.appendChild(b);
    }
    markSwatch();
  }

  if (accentInput) {
    accentInput.addEventListener("input", () => setAccent(accentInput.value));
  }
  const palPrev = $("#ob-pal-prev");
  const palNext = $("#ob-pal-next");
  if (palPrev) palPrev.addEventListener("click", () => { palIndex = (palIndex - 1 + PALETTES.length) % PALETTES.length; renderSwatches(); });
  if (palNext) palNext.addEventListener("click", () => { palIndex = (palIndex + 1) % PALETTES.length; renderSwatches(); });
  renderSwatches();

  // Click / drag on the dotted stage to pick a color.
  const stage = $("#ob-color-stage");
  let dragging = false;
  function pickFromEvent(ev) {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = clamp((ev.clientX - r.left) / r.width, 0, 1);
    const y = clamp((ev.clientY - r.top) / r.height, 0, 1);
    const hue = Math.round(x * 360) % 360;
    const light = Math.round(64 - y * 34);
    setAccent(hslToHex(hue, 74, light), { at: { x, y } });
  }
  if (stage) {
    stage.addEventListener("pointerdown", (ev) => {
      if (ev.button != null && ev.button !== 0) return;
      dragging = true;
      try { stage.setPointerCapture(ev.pointerId); } catch (_) {}
      pickFromEvent(ev);
    });
    stage.addEventListener("pointermove", (ev) => { if (dragging) pickFromEvent(ev); });
    const endDrag = (ev) => {
      if (!dragging) return;
      dragging = false;
      try { stage.releasePointerCapture(ev.pointerId); } catch (_) {}
    };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
  }

  // ---- Scheme, glass, switches, sliders -----------------------------------
  const modeBtns = $$(".ob-mode");
  const segBtns = $$("#ob-scheme-seg .ob-seg-btn");

  function syncSchemeUI() {
    for (const b of modeBtns) {
      const on = b.dataset.scheme === state.scheme;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    }
    for (const b of segBtns) {
      const on = b.dataset.scheme === state.scheme;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-checked", on ? "true" : "false");
    }
  }

  function setScheme(scheme) {
    if (!(scheme in SCHEME_LABEL)) return;
    state.scheme = scheme;
    syncSchemeUI();
    applyLive();
  }

  for (const b of modeBtns) b.addEventListener("click", () => setScheme(b.dataset.scheme));
  for (const b of segBtns) b.addEventListener("click", () => setScheme(b.dataset.scheme));

  // Segmented radio groups: arrows move focus and pick, Home/End jump to the ends.
  for (const seg of $$(".ob-seg")) {
    const btns = $$(".ob-seg-btn", seg);
    seg.addEventListener("keydown", (ev) => {
      const keys = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"];
      if (!keys.includes(ev.key)) return;
      const cur = btns.indexOf(document.activeElement);
      if (cur < 0) return;
      ev.preventDefault();
      let next;
      if (ev.key === "Home") next = 0;
      else if (ev.key === "End") next = btns.length - 1;
      else {
        const forward = ev.key === "ArrowRight" || ev.key === "ArrowDown";
        next = (cur + (forward ? 1 : -1) + btns.length) % btns.length;
      }
      btns[next].focus();
      btns[next].click();
    });
  }

  function syncSwitches() {
    for (const sw of $$(".ob-switch")) {
      const key = sw.dataset.key;
      if (key in state) sw.setAttribute("aria-checked", state[key] ? "true" : "false");
    }
  }
  for (const sw of $$(".ob-switch")) {
    sw.addEventListener("click", () => {
      const key = sw.dataset.key;
      if (!(key in state)) return;
      state[key] = !state[key];
      syncSwitches();
      applyLive();
    });
  }

  const radiusInput = $("#ob-radius");
  const radiusOut = $("#ob-radius-out");
  const gapInput = $("#ob-gap");
  const gapOut = $("#ob-gap-out");
  const densityBtns = $$("#ob-density-seg .ob-seg-btn");

  function syncShapeUI() {
    if (radiusInput) {
      radiusInput.value = String(state.radius);
      radiusInput.style.setProperty("--fill", (((state.radius - 4) / 14) * 100).toFixed(0) + "%");
    }
    if (radiusOut) radiusOut.textContent = state.radius + " px";
    if (gapInput) {
      gapInput.value = String(state.frameGap);
      gapInput.style.setProperty("--fill", ((state.frameGap / 16) * 100).toFixed(0) + "%");
    }
    if (gapOut) gapOut.textContent = state.frameGap + " px";
    for (const b of densityBtns) {
      const on = b.dataset.density === state.density;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-checked", on ? "true" : "false");
    }
  }

  if (radiusInput) radiusInput.addEventListener("input", () => { state.radius = clamp(Number(radiusInput.value) || 10, 4, 18); syncShapeUI(); applyLive(); });
  if (gapInput) gapInput.addEventListener("input", () => { state.frameGap = clamp(Number(gapInput.value) || 0, 0, 16); syncShapeUI(); applyLive(); });
  for (const b of densityBtns) b.addEventListener("click", () => { state.density = b.dataset.density; syncShapeUI(); applyLive(); });

  const tintInput = $("#ob-tint");
  const wave = $(".ob-wave");
  if (tintInput) tintInput.addEventListener("input", () => {
    state.tintStrength = clamp(Number(tintInput.value) || 0, 0, 18);
    if (wave) wave.style.setProperty("--p", (state.tintStrength / 18).toFixed(3));
    applyLive();
  });

  const engineSelect = $("#ob-engine");
  if (engineSelect) engineSelect.addEventListener("change", () => { state.engine = engineSelect.value in ENGINES ? engineSelect.value : "ddg"; applyLive(); });

  // ---- Preview refresh ----------------------------------------------------
  const mood = $("#ob-mood");
  const moodCap = $("#ob-mood-cap");
  const shape = $("#ob-shape");
  const shapeCap = $("#ob-shape-cap");
  const ntClock = $("#ob-nt-clock");
  const ntGreet = $("#ob-nt-greet");
  const ntFavs = $("#ob-nt-favs");
  const ntEngine = $("#ob-nt-engine");
  const ntCap = $("#ob-newtab-cap");

  function effectiveScheme() {
    if (state.scheme === "dark" || state.scheme === "light") return state.scheme;
    try { return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; } catch (_) { return "light"; }
  }

  function relLum(hex) {
    const v = parseInt(String(hex).slice(1), 16);
    const c = [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((n) => {
      const s = n / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrastOn(a, b) {
    const la = relLum(a);
    const lb = relLum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }

  // Focus rings need 3:1 against the card; when the picked accent is too pale
  // for that, fall back to ink so the ring never disappears.
  function updateRingColor() {
    const dark = effectiveScheme() === "dark";
    const card = dark ? "#171B24" : "#FFFFFF";
    const ink = dark ? "#F5F7FA" : "#0F141A";
    const ring = contrastOn(state.accent, card) >= 3 ? state.accent : ink;
    document.documentElement.style.setProperty("--ob-ring", ring);
  }

  function updateClock() {
    if (!ntClock) return;
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    ntClock.textContent = hh + ":" + mm;
    if (ntGreet) {
      const h = now.getHours();
      ntGreet.textContent = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    }
  }

  function updateSummary() {
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set("ob-sum-layout", state.layout === "sidebar" ? "Sidebar" : "Classic");
    set("ob-sum-color", state.accent.toUpperCase());
    set("ob-sum-mood", SCHEME_LABEL[state.scheme] || "System");
    set("ob-sum-glass", state.glass ? "On" : "Off");
    set("ob-sum-radius", state.radius + " px");
    set("ob-sum-density", DENSITY_LABEL[state.density] || "Comfortable");
    set("ob-sum-engine", ENGINES[state.engine] || ENGINES.ddg);
    const nt = [state.showClock ? "Clock" : null, state.showFavorites ? "Favorites" : null].filter(Boolean);
    set("ob-sum-newtab", nt.length ? nt.join(", ") : "Search only");
  }

  function refreshPreview() {
    updateRingColor();

    // Mood / glass
    const eff = effectiveScheme();
    if (mood) {
      mood.dataset.scheme = eff;
      mood.dataset.glass = state.glass ? "on" : "off";
    }
    if (moodCap) moodCap.textContent = (state.glass ? "Frosted glass" : "Solid surfaces") + " · " + SCHEME_LABEL[state.scheme];

    // Shape
    const pad = state.density === "compact" ? 8 : state.density === "spacious" ? 20 : 14;
    const tilePad = state.density === "compact" ? 10 : state.density === "spacious" ? 22 : 16;
    const lineGap = state.density === "compact" ? 5 : state.density === "spacious" ? 11 : 8;
    if (shape) {
      shape.style.setProperty("--pv-radius", state.radius + "px");
      shape.style.setProperty("--pv-gap", Math.max(2, state.frameGap) + "px");
      shape.style.setProperty("--pv-pad", pad + "px");
      shape.style.setProperty("--pv-pad-tile", tilePad + "px");
      shape.style.setProperty("--pv-linegap", lineGap + "px");
      shape.dataset.density = state.density;
    }
    if (shapeCap) shapeCap.textContent = "Radius " + state.radius + " · " + (DENSITY_LABEL[state.density] || "Comfortable");

    // New tab
    if (ntClock) ntClock.hidden = !state.showClock;
    if (ntGreet) ntGreet.hidden = !state.showClock;
    if (ntFavs) ntFavs.hidden = !state.showFavorites;
    if (ntEngine) ntEngine.textContent = "Search with " + (ENGINES[state.engine] || ENGINES.ddg);
    if (ntCap) {
      const bits = [];
      if (state.showClock) bits.push("Clock");
      if (state.showFavorites) bits.push("Favorites");
      bits.push(ENGINES[state.engine] || ENGINES.ddg);
      ntCap.textContent = bits.join(" · ");
    }

    // Slider wave fill
    if (tintInput) tintInput.value = String(state.tintStrength);
    if (wave) wave.style.setProperty("--p", (state.tintStrength / 18).toFixed(3));

    updateSummary();
  }

  // ---- Step navigation ----------------------------------------------------
  function updateHash() {
    try { history.replaceState(null, "", "#" + STEPS[step]); } catch (_) {}
  }

  function showStep(index, opts = {}) {
    step = clamp(index, 0, LAST);
    steps.forEach((s, i) => { s.hidden = i !== step; });
    panels.forEach((p, i) => { p.hidden = i !== step; });
    if (side) side.dataset.step = STEPS[step];
    if (backBtn) backBtn.disabled = step === 0;
    if (nextLabel) nextLabel.textContent = step === LAST ? "Start browsing" : "Next";
    updateHash();
    if (opts.focus) {
      const heading = steps[step] && steps[step].querySelector(".ob-title");
      if (heading && !steps[step].hidden) {
        try { heading.focus({ preventScroll: true }); } catch (_) {}
      }
    }
  }

  function finish() {
    saveAndSync();
    window.location.href = "newtab.html";
  }

  if (nextBtn) nextBtn.addEventListener("click", () => {
    if (step === LAST) finish(); else showStep(step + 1, { focus: true });
  });
  if (backBtn) backBtn.addEventListener("click", () => showStep(step - 1, { focus: true }));
  if (skipLink) skipLink.addEventListener("click", () => saveAndSync());

  // ---- Init ---------------------------------------------------------------
  applySelection(state.layout, false, false);
  syncSchemeUI();
  syncSwitches();
  syncShapeUI();
  if (engineSelect) engineSelect.value = state.engine;
  updateClock();
  setInterval(updateClock, 20000);
  if (window.matchMedia) {
    try {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (state.scheme === "system") refreshPreview(); });
    } catch (_) {}
  }
  refreshPreview();

  const hashName = (window.location.hash || "").replace(/^#/, "");
  const startAt = STEPS.indexOf(hashName);
  showStep(startAt >= 0 ? startAt : 0);

  // Expose a tiny read-only hook for tests and preview harnesses.
  window.__flourishOnboarding = {
    state,
    go: (i) => showStep(i),
    step: () => step,
  };
})();
