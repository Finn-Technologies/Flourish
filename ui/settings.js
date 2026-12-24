/* Flourish (FinnOS Browser) — Full Settings Logic + Live Theme + user.js Export (MIT) */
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
    // Search
    engine: "ddg",
    searchSuggestions: false,
    suggestHistory: true,
    suggestBookmarks: true,
    suggestOpenTabs: true,
    trimUrls: true,
    // Appearance & Zen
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

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULTS,
          ...parsed,
          toolbarButtons: { ...DEFAULTS.toolbarButtons, ...(parsed.toolbarButtons || {}) },
        };
      }
    } catch (_) {}
    return { ...DEFAULTS, toolbarButtons: { ...DEFAULTS.toolbarButtons } };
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

  function emitLivePref(pref, value) {
    try {
      document.dispatchEvent(new CustomEvent("flourish:set-pref", {
        bubbles: true,
        detail: { pref, value },
      }));
    } catch (_) {}
  }

  function syncLivePrefsToGecko() {
    const dohMap = { default: 2, increased: 3, off: 5 };
    const autoplayMap = { "block-audio": 1, "block-all": 5, allow: 0 };
    const proxyMap = { system: 5, direct: 0, auto: 4, manual: 1 };
    const entries = [
      ["sidebar.verticalTabs", state.layout === "sidebar"],
      ["sidebar.position_start", state.sidebarSide !== "right"],
      ["sidebar.expandOnHover", !!state.expandOnHover],
      ["browser.startup.page", state.startup === "restore" ? 3 : state.startup === "blank" ? 0 : 1],
      ["browser.tabs.splitView.enabled", !!state.splitView],
      ["browser.ml.linkPreview.enabled", !!state.linkPreview],
      ["browser.ml.linkPreview.longPress", state.previewTrigger !== "shift"],
      ["browser.ml.linkPreview.longPressMs", Number(state.longPressMs) || 650],
      ["browser.ml.linkPreview.shift", state.previewTrigger !== "longpress"],
      ["browser.tabs.loadInBackground", !state.switchToNewTab],
      ["browser.tabs.warnOnClose", !!state.warnCloseTabs],
      ["browser.ctrlTab.sortByRecentlyUsed", !!state.ctrlTabMru],
      ["privacy.userContext.enabled", !!state.containers],
      ["browser.tabs.unloadOnLowMemory", !!state.tabUnload],
      ["browser.urlbar.trimURLs", !!state.trimUrls],
      ["browser.search.suggest.enabled", !!state.searchSuggestions],
      ["browser.urlbar.suggest.history", !!state.suggestHistory],
      ["browser.urlbar.suggest.bookmark", !!state.suggestBookmarks],
      ["browser.urlbar.suggest.openpage", !!state.suggestOpenTabs],
      ["general.smoothScroll", !!state.smoothScroll],
      ["media.videocontrols.picture-in-picture.video-toggle.enabled", !!state.pipEnabled],
      ["media.autoplay.default", autoplayMap[state.autoplay] ?? 1],
      ["media.eme.enabled", !!state.drmEnabled],
      ["layout.spellcheckDefault", state.spellcheck ? 1 : 0],
      ["layers.acceleration.disabled", !state.hwAccel],
      ["network.proxy.type", proxyMap[state.proxyMode] ?? 5],
      ["network.trr.mode", dohMap[state.dohMode] ?? 2],
      ["browser.contentblocking.category", String(state.etpMode || "strict")],
      ["privacy.globalprivacycontrol.enabled", !!state.gpc],
      ["dom.security.https_only_mode", state.httpsOnly === "all"],
      ["dom.security.https_only_mode_pbm", state.httpsOnly !== "off"],
      ["privacy.sanitize.sanitizeOnShutdown", !!state.clearCookiesOnExit],
      ["dom.disable_open_during_load", !!state.blockPopups],
      ["permissions.default.desktop-notification", state.blockNotifications ? 2 : 0],
      ["signon.rememberSignons", !!state.savePasswords],
      ["signon.autofillForms", !!state.autofillLogins],
      ["signon.generation.enabled", !!state.generatePasswords],
      ["browser.download.useDownloadDir", !state.askSave],
      ["browser.translations.enable", !!state.translate],
      ["accessibility.browsewithcaret", !!state.caretBrowsing],
      ["layout.css.always_underline_links", !!state.underlineLinks],
    ];
    for (const [pref, value] of entries) {
      emitLivePref(pref, value);
    }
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
      sw.classList.toggle("is-active", sw.dataset.color.toUpperCase() === (state.accent || "").toUpperCase());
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
    const cmdEl = document.getElementById("st-layout-cmd");
    if (cmdEl) cmdEl.textContent = `flourish-launcher --set-layout ${state.layout}`;
  }

  document.querySelectorAll(".st-switch[data-key]").forEach((sw) => {
    sw.addEventListener("click", () => {
      const key = sw.dataset.key;
      state[key] = !state[key];
      sw.setAttribute("aria-checked", state[key] ? "true" : "false");
      persist("Saved");
    });
  });

  document.querySelectorAll("select[data-key], input.st-input[data-key]").forEach((el) => {
    el.addEventListener("change", () => {
      state[el.dataset.key] = el.value;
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

  document.getElementById("st-copy-layout")?.addEventListener("click", async () => {
    const text = `flourish-launcher --set-layout ${state.layout}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast("Command copied");
    } catch (_) {
      showToast(text);
    }
  });

  // Real Gecko user.js exporter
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

  hydrateControls();
  if (window.FlourishTheme) window.FlourishTheme.applyTheme(state);
})();
