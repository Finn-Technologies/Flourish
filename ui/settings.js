/* Flourish (FinnOS Browser) - Full Settings Logic + Live Theme + user.js Export (MIT) */
(() => {
  "use strict";

  const STORE_KEY = window.FlourishTheme ? window.FlourishTheme.STORE_KEY : "flourish.settings.v2";
  const DEFAULTS = {
    // General
    startup: "newtab",
    checkDefault: false,
    pageZoom: "100",
    smoothScroll: true,
    pipEnabled: true,
    autoplay: "block-audio",
    spellcheck: true,
    drmEnabled: true,
    hwAccel: true,
    proxyMode: "system",
    dohMode: "default",
    // Home
    homepage: "",
    showClock: true,
    showFavorites: true,
    showSearch: true,
    newTabMode: "standard",
    // Search
    engine: "ddg",
    searchSuggestions: false,
    suggestHistory: true,
    suggestBookmarks: true,
    suggestOpenTabs: true,
    trimUrls: true,
    // Appearance & window
    layout: "classic",
    scheme: "system",
    accent: "#0066DB",
    tint: "#0066DB",
    tintStrength: 0,
    compactMode: "off",
    sidebarSide: "left",
    expandOnHover: false,
    frameGap: 8,
    radius: 10,
    density: "comfortable",
    fontScale: 100,
    smoothMotion: true,
    glass: true,
    toolbarButtons: { back: true, reload: true, sidebar: true, split: true, downloads: true, extensions: false, bookmark: false },
    // Tabs & Split View
    splitView: true,
    splitGap: 6,
    linkPreview: true,
    previewTrigger: "both",
    longPressMs: 650,
    linksInTabs: true,
    switchToNewTab: false,
    warnCloseTabs: true,
    ctrlTabMru: false,
    containers: true,
    tabUnload: true,
    // Privacy
    etpMode: "strict",
    gpc: true,
    httpsOnly: "all",
    clearCookiesOnExit: false,
    safeBrowsing: true,
    blockPopups: true,
    blockNotifications: true,
    // Passwords
    savePasswords: true,
    autofillLogins: true,
    autofillAddresses: false,
    generatePasswords: true,
    // Downloads
    askSave: false,
    // Language & Accessibility
    language: "en-US",
    translate: true,
    underlineLinks: false,
    caretBrowsing: false,
    highContrastFocus: false,
  };

  // Chrome can change these without going through Settings (onboarding layout
  // cards, first-run hydration from launch prefs), so the bridge's mirrored
  // runtime state wins over a stale localStorage copy.
  const RUNTIME_KEYS = ["layout", "engine", "sidebarSide", "expandOnHover", "splitView", "linkPreview", "previewTrigger", "longPressMs"];

  function runtimeState() {
    const live = window.FlourishChromeState;
    return live && typeof live === "object" ? live : null;
  }

  function overlayRuntime(base, live) {
    if (!live) return base;
    const next = { ...base };
    for (const key of RUNTIME_KEYS) {
      if (key in live) next[key] = live[key];
    }
    return next;
  }

  function load() {
    const live = runtimeState();
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return overlayRuntime({
          ...DEFAULTS,
          ...parsed,
          toolbarButtons: { ...DEFAULTS.toolbarButtons, ...(parsed.toolbarButtons || {}) },
        }, live);
      }
    } catch (_) {}
    const seeded = {
      ...DEFAULTS,
      ...(live || {}),
      toolbarButtons: { ...DEFAULTS.toolbarButtons, ...((live && live.toolbarButtons) || {}) },
    };
    if (live) {
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(seeded));
      } catch (_) {}
    }
    return seeded;
  }

  let state = load();
  let toastTimer = null;

  function showToast(text) {
    const el = document.getElementById("st-toast");
    if (!el) return;
    el.textContent = text;
    el.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("is-show"), 1800);
  }

  function syncLivePrefsToGecko() {
    // The privileged chrome bridge applies the complete state to Gecko prefs,
    // toolbar/theme attributes, zoom and persisted launch prefs in one message.
    if (window.FlourishIPC) window.FlourishIPC.send({ op: "state", state });
  }

  function persist(msg) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
      localStorage.setItem("flourish.newtab.engine.v1", state.engine);
    } catch (_) {}
    if (window.FlourishTheme) window.FlourishTheme.applyTheme(state);
    syncLivePrefsToGecko();
    if (msg) showToast(msg);
  }

  // Sliding nav indicator
  const navItems = Array.from(document.querySelectorAll(".st-nav-item"));
  const panes = Array.from(document.querySelectorAll(".st-pane"));
  const indicator = document.getElementById("st-nav-indicator");

  function moveIndicator(activeBtn) {
    if (!indicator || !activeBtn) return;
    indicator.style.transform = `translateY(${activeBtn.offsetTop}px)`;
    indicator.style.opacity = activeBtn.hidden ? "0" : "1";
  }

  function activatePane(id) {
    navItems.forEach((btn) => {
      const on = btn.dataset.pane === id;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      if (on) moveIndicator(btn);
    });
    panes.forEach((p) => p.classList.toggle("is-active", p.id === `pane-${id}`));
  }

  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      activatePane(btn.dataset.pane);
      history.replaceState(null, "", `#${btn.dataset.pane}`);
    });
  });

  const initialHash = (location.hash || "").replace(/^#/, "");
  if (initialHash && document.getElementById(`pane-${initialHash}`)) {
    activatePane(initialHash);
  } else {
    moveIndicator(navItems[0]);
  }
  window.addEventListener("resize", () => moveIndicator(navItems.find((b) => b.classList.contains("is-active"))));

  // Search filter across all 11 categories
  const searchEl = document.getElementById("st-search");
  searchEl?.addEventListener("input", () => {
    const q = searchEl.value.trim().toLowerCase();
    let firstVisible = null;
    navItems.forEach((btn) => {
      const pane = document.getElementById(`pane-${btn.dataset.pane}`);
      const hay = `${btn.textContent} ${(pane && pane.dataset.keywords) || ""}`.toLowerCase();
      const match = !q || hay.includes(q);
      btn.hidden = !match;
      if (match && !firstVisible) firstVisible = btn;
    });
    if (firstVisible) {
      const cur = navItems.find((b) => b.classList.contains("is-active") && !b.hidden);
      activatePane((cur || firstVisible).dataset.pane);
    }
  });

  // Bind switches, selects, inputs, and ranges declaratively
  function hydrateControls() {
    document.querySelectorAll(".st-switch[data-key]").forEach((sw) => {
      sw.setAttribute("aria-checked", state[sw.dataset.key] ? "true" : "false");
    });
    document.querySelectorAll("select[data-key], input.st-input[data-key]").forEach((el) => {
      el.value = state[el.dataset.key] ?? "";
    });
    document.querySelectorAll('input[type="range"][data-key]').forEach((el) => {
      const key = el.dataset.key;
      el.value = state[key];
      const out = document.querySelector(`[data-val-for="${key}"]`);
      const suffix = key === "longPressMs" ? "ms" : key === "fontScale" || key === "tintStrength" ? "%" : "px";
      if (out) out.textContent = `${state[key]}${suffix}`;
    });
    const tintVal = document.getElementById("st-tint-val");
    if (tintVal) tintVal.textContent = `${state.tintStrength}%`;

    // Scheme segmented buttons
    document.querySelectorAll(".st-seg-btn[data-scheme]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.scheme === state.scheme);
    });

    // Accent swatches & pickers
    document.querySelectorAll(".st-swatch[data-color]").forEach((sw) => {
      const active = sw.dataset.color.toUpperCase() === (state.accent || "").toUpperCase();
      sw.classList.toggle("is-active", active);
      sw.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const accentPicker = document.getElementById("st-accent-picker");
    if (accentPicker) accentPicker.value = state.accent;
    const tintPicker = document.getElementById("st-tint-picker");
    if (tintPicker) tintPicker.value = state.tint;

    // Toolbar chips
    document.querySelectorAll(".st-chip[data-tb]").forEach((chip) => {
      chip.classList.toggle("is-active", !!state.toolbarButtons[chip.dataset.tb]);
    });

    // Layout picker
    document.querySelectorAll(".st-layout-option[data-layout]").forEach((btn) => {
      const on = btn.dataset.layout === state.layout;
      btn.classList.toggle("is-selected", on);
      btn.setAttribute("aria-checked", on ? "true" : "false");
    });
  }

  document.querySelectorAll(".st-switch[data-key]").forEach((sw) => {
    sw.addEventListener("click", () => {
      const key = sw.dataset.key;
      state[key] = !state[key];
      sw.setAttribute("aria-checked", state[key] ? "true" : "false");
      persist("Saved");
    });
  });

  function normalizeHomepage(raw) {
    const value = String(raw || "").trim();
    if (!value) return "";
    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
    try {
      const url = new URL(candidate);
      if (url.protocol === "https:" || url.protocol === "http:") return url.spec;
    } catch (_) {}
    return null;
  }

  document.querySelectorAll("select[data-key], input.st-input[data-key]").forEach((el) => {
    el.addEventListener("change", () => {
      const key = el.dataset.key;
      if (key === "homepage") {
        const next = normalizeHomepage(el.value);
        if (next === null) {
          el.value = state.homepage || "";
          showToast("Enter a valid http(s) address");
          return;
        }
        state.homepage = next;
        el.value = next;
        persist(next ? "Homepage saved" : "Homepage cleared");
        return;
      }
      state[key] = el.value;
      persist("Saved");
    });
  });

  document.querySelectorAll('input[type="range"][data-key]').forEach((el) => {
    el.addEventListener("input", () => {
      const key = el.dataset.key;
      state[key] = Number(el.value);
      const out = document.querySelector(`[data-val-for="${key}"]`);
      const suffix = key === "longPressMs" ? "ms" : key === "fontScale" || key === "tintStrength" ? "%" : "px";
      if (out) out.textContent = `${state[key]}${suffix}`;
      if (key === "tintStrength") {
        const tv = document.getElementById("st-tint-val");
        if (tv) tv.textContent = `${state[key]}%`;
      }
      persist();
    });
  });

  document.querySelectorAll(".st-seg-btn[data-scheme]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.scheme = btn.dataset.scheme;
      hydrateControls();
      persist(`Theme: ${state.scheme}`);
    });
  });

  document.querySelectorAll(".st-swatch[data-color]").forEach((sw) => {
    sw.addEventListener("click", () => {
      state.accent = sw.dataset.color;
      hydrateControls();
      persist("Accent updated");
    });
  });

  document.getElementById("st-accent-picker")?.addEventListener("input", (e) => {
    state.accent = e.target.value;
    hydrateControls();
    persist();
  });

  document.getElementById("st-tint-picker")?.addEventListener("input", (e) => {
    state.tint = e.target.value;
    if (!state.tintStrength) state.tintStrength = 8;
    hydrateControls();
    persist();
  });

  document.querySelectorAll(".st-chip[data-tb]").forEach((chip) => {
    chip.addEventListener("click", () => {
      const id = chip.dataset.tb;
      state.toolbarButtons[id] = !state.toolbarButtons[id];
      chip.classList.toggle("is-active", !!state.toolbarButtons[id]);
      persist("Toolbar updated");
    });
  });

  document.querySelectorAll(".st-layout-option[data-layout]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.layout = btn.dataset.layout;
      hydrateControls();
      persist(`Selected ${state.layout} layout`);
    });
  });

  // Real user.js exporter
  function buildUserJs() {
    const dohMap = { default: 2, increased: 3, off: 5 };
    const autoplayMap = { "block-audio": 1, "block-all": 5, allow: 0 };
    const proxyMap = { system: 5, direct: 0, auto: 4, manual: 1 };
    const lines = [
      "// Generated by Flourish Settings (ui/settings.html)",
      `user_pref("sidebar.verticalTabs", ${state.layout === "sidebar"});`,
      `user_pref("sidebar.position_start", ${state.sidebarSide !== "right"});`,
      `user_pref("sidebar.expandOnHover", ${!!state.expandOnHover});`,
      `user_pref("browser.startup.page", ${state.startup === "restore" ? 3 : state.startup === "blank" ? 0 : 1});`,
      ...(state.homepage ? [`user_pref("browser.startup.homepage", "${String(state.homepage).replace(/["\\]/g, "\\$&")}");`] : []),
      `user_pref("browser.link.open_newwindow", ${state.linksInTabs ? 3 : 2});`,
      `user_pref("browser.safebrowsing.malware.enabled", ${!!state.safeBrowsing});`,
      `user_pref("browser.safebrowsing.phishing.enabled", ${!!state.safeBrowsing});`,
      `user_pref("extensions.formautofill.addresses.enabled", ${!!state.autofillAddresses});`,
      `user_pref("intl.accept_languages", "${state.language || "en-US"}");`,
      `user_pref("browser.zoom.siteSpecific", false);`,
      `user_pref("browser.tabs.splitView.enabled", ${!!state.splitView});`,
      `user_pref("browser.ml.linkPreview.enabled", ${!!state.linkPreview});`,
      `user_pref("browser.ml.linkPreview.longPress", ${state.previewTrigger !== "shift"});`,
      `user_pref("browser.ml.linkPreview.longPressMs", ${Number(state.longPressMs) || 650});`,
      `user_pref("browser.ml.linkPreview.shift", ${state.previewTrigger !== "longpress"});`,
      `user_pref("browser.ai.control.linkPreviewKeyPoints", "blocked");`,
      `user_pref("browser.tabs.loadInBackground", ${!state.switchToNewTab});`,
      `user_pref("browser.tabs.warnOnClose", ${!!state.warnCloseTabs});`,
      `user_pref("browser.ctrlTab.sortByRecentlyUsed", ${!!state.ctrlTabMru});`,
      `user_pref("privacy.userContext.enabled", ${!!state.containers});`,
      `user_pref("browser.tabs.unloadOnLowMemory", ${!!state.tabUnload});`,
      `user_pref("browser.urlbar.trimURLs", ${!!state.trimUrls});`,
      `user_pref("browser.search.suggest.enabled", ${!!state.searchSuggestions});`,
      `user_pref("browser.urlbar.suggest.history", ${!!state.suggestHistory});`,
      `user_pref("browser.urlbar.suggest.bookmark", ${!!state.suggestBookmarks});`,
      `user_pref("browser.urlbar.suggest.openpage", ${!!state.suggestOpenTabs});`,
      `user_pref("general.smoothScroll", ${!!state.smoothScroll});`,
      `user_pref("media.videocontrols.picture-in-picture.video-toggle.enabled", ${!!state.pipEnabled});`,
      `user_pref("media.autoplay.default", ${autoplayMap[state.autoplay] ?? 1});`,
      `user_pref("media.eme.enabled", ${!!state.drmEnabled});`,
      `user_pref("layout.spellcheckDefault", ${state.spellcheck ? 1 : 0});`,
      `user_pref("layers.acceleration.disabled", ${!state.hwAccel});`,
      `user_pref("network.proxy.type", ${proxyMap[state.proxyMode] ?? 5});`,
      `user_pref("network.trr.mode", ${dohMap[state.dohMode] ?? 2});`,
      `user_pref("browser.contentblocking.category", "${state.etpMode}");`,
      `user_pref("privacy.globalprivacycontrol.enabled", ${!!state.gpc});`,
      `user_pref("dom.security.https_only_mode", ${state.httpsOnly === "all"});`,
      `user_pref("dom.security.https_only_mode_pbm", ${state.httpsOnly !== "off"});`,
      `user_pref("privacy.sanitize.sanitizeOnShutdown", ${!!state.clearCookiesOnExit});`,
      `user_pref("dom.disable_open_during_load", ${!!state.blockPopups});`,
      `user_pref("permissions.default.desktop-notification", ${state.blockNotifications ? 2 : 0});`,
      `user_pref("signon.rememberSignons", ${!!state.savePasswords});`,
      `user_pref("signon.autofillForms", ${!!state.autofillLogins});`,
      `user_pref("signon.generation.enabled", ${!!state.generatePasswords});`,
      `user_pref("browser.download.useDownloadDir", ${!state.askSave});`,
      `user_pref("browser.translations.enable", ${!!state.translate});`,
      `user_pref("accessibility.browsewithcaret", ${!!state.caretBrowsing});`,
      `user_pref("layout.css.always_underline_links", ${!!state.underlineLinks});`,
      "",
    ];
    return lines.join("\n");
  }

  function downloadFile(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const exportUserJs = () => {
    downloadFile("flourish-user.js", buildUserJs(), "text/javascript");
    showToast("Exported flourish-user.js");
  };
  document.getElementById("st-export-prefs")?.addEventListener("click", exportUserJs);
  document.getElementById("st-export-userjs-inline")?.addEventListener("click", exportUserJs);

  document.getElementById("st-export-json")?.addEventListener("click", () => {
    downloadFile("flourish-settings.json", JSON.stringify(state, null, 2), "application/json");
    showToast("Exported settings backup");
  });

  document.getElementById("st-import-json")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      state = { ...DEFAULTS, ...parsed, toolbarButtons: { ...DEFAULTS.toolbarButtons, ...(parsed.toolbarButtons || {}) } };
      hydrateControls();
      persist("Settings imported");
    } catch (_) {
      showToast("Invalid settings file");
    }
    e.target.value = "";
  });

  document.getElementById("st-reset")?.addEventListener("click", () => {
    state = { ...DEFAULTS, toolbarButtons: { ...DEFAULTS.toolbarButtons } };
    hydrateControls();
    persist("Reset to defaults");
  });

  // Route internal about:* links through the privileged chrome bridge; file://
  // content pages are not allowed to open about:* URIs on their own.
  document.addEventListener("click", (ev) => {
    const link = ev.target && ev.target.closest ? ev.target.closest('a[href^="about:"]') : null;
    if (!link) return;
    ev.preventDefault();
    if (window.FlourishIPC) window.FlourishIPC.send({ op: "open", url: link.getAttribute("href") });
  });

  // Interactive Split View divider demo
  const stage = document.getElementById("st-split-stage");
  const leftPane = document.getElementById("st-split-left");
  const handle = document.getElementById("st-split-handle");
  if (stage && leftPane && handle) {
    let pct = 50;
    const applySplit = (next) => {
      pct = Math.max(25, Math.min(75, next));
      leftPane.style.flex = `0 0 ${pct}%`;
    };
    let dragging = false;
    handle.addEventListener("pointerdown", (e) => { dragging = true; handle.setPointerCapture(e.pointerId); });
    handle.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const rect = stage.getBoundingClientRect();
      applySplit(((e.clientX - rect.left) / rect.width) * 100);
    });
    const end = () => { dragging = false; };
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", end);
    handle.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") { e.preventDefault(); applySplit(pct - 5); }
      if (e.key === "ArrowRight") { e.preventDefault(); applySplit(pct + 5); }
    });
  }

  // Interactive Link Preview demo
  const sampleLink = document.getElementById("st-sample-link");
  const previewCard = document.getElementById("st-preview-card");
  if (sampleLink && previewCard) {
    sampleLink.addEventListener("click", () => previewCard.classList.toggle("is-open"));
    sampleLink.addEventListener("mouseenter", () => previewCard.classList.add("is-open"));
  }

  // Give selects, inputs, and ranges an accessible name from their visible row label.
  function labelControls() {
    document.querySelectorAll(".st-row").forEach((row) => {
      const label = row.querySelector(".st-row-label");
      if (!label) return;
      const name = label.textContent.trim();
      row.querySelectorAll("select, input.st-input, input[type='range'], input[type='color']").forEach((control) => {
        if (!control.getAttribute("aria-label") && !control.labels?.length) {
          control.setAttribute("aria-label", name);
        }
      });
    });
    document.querySelectorAll(".st-swatch").forEach((sw) => {
      sw.setAttribute("aria-pressed", sw.classList.contains("is-active") ? "true" : "false");
    });
  }

  // Arrow-key navigation inside the settings category list.
  const navList = document.getElementById("st-nav-list");
  navList?.addEventListener("keydown", (ev) => {
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(ev.key)) return;
    const visible = navItems.filter((b) => !b.hidden);
    const idx = visible.indexOf(document.activeElement);
    if (idx < 0) return;
    ev.preventDefault();
    let nextIdx = idx;
    if (ev.key === "ArrowUp") nextIdx = (idx - 1 + visible.length) % visible.length;
    if (ev.key === "ArrowDown") nextIdx = (idx + 1) % visible.length;
    if (ev.key === "Home") nextIdx = 0;
    if (ev.key === "End") nextIdx = visible.length - 1;
    const next = visible[nextIdx];
    next.focus();
    activatePane(next.dataset.pane);
    history.replaceState(null, "", `#${next.dataset.pane}`);
  });

  // Arrow-key navigation in the layout radio group.
  document.querySelectorAll('.st-layout-picker [role="radio"]').forEach((btn, index, group) => {
    btn.addEventListener("keydown", (ev) => {
      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(ev.key)) return;
      ev.preventDefault();
      const step = ev.key === "ArrowRight" || ev.key === "ArrowDown" ? 1 : -1;
      const next = group[(index + step + group.length) % group.length];
      next.focus();
      next.click();
    });
  });

  hydrateControls();
  labelControls();
  if (window.FlourishTheme) window.FlourishTheme.applyTheme(state);
})();
