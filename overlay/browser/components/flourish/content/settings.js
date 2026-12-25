// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

(function () {
  const { FlourishState } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishState.sys.mjs"
  );
  const { FlourishLayout } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishLayout.sys.mjs"
  );
  const { FlourishUi } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishUi.sys.mjs"
  );
  const { openWindow } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishChrome.sys.mjs"
  );
  const { FlourishAboutRouting } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishAboutRouting.sys.mjs"
  );
  const { FlourishSync } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishSync.sys.mjs"
  );
  const { FlourishDrm } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishDrm.sys.mjs"
  );

  const SVG = {
    general: 'settings',
    appearance: 'window',
    tabs: 'tab',
    spaces: 'spaces',
    downloads: 'download',
    privacy: 'lock',
    passwords: 'lock',
    extensions: 'extensions',
    shortcuts: 'window',
    sync: 'folder',
    advanced: 'settings',
  };

  function h(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "onclick") el.addEventListener("click", v);
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
      else if (k === "onchange") el.addEventListener("change", v);
      else if (k === "oninput") el.addEventListener("input", v);
      else if (k === "text") el.textContent = v;
      else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const child of [].concat(children)) {
      if (child === null || child === undefined) continue;
      el.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return el;
  }

  const state = () => FlourishState.get();
  const save = async mutator => {
    await FlourishState.update(mutator);
    renderNav();
  };

  const WEIGHTED_SHORTCUTS = [
    ["newTab", "New tab", "Ctrl+T"],
    ["newWindow", "New window", "Ctrl+N"],
    ["newPrivateWindow", "New private window", "Ctrl+Shift+P"],
    ["closeTab", "Close tab", "Ctrl+W"],
    ["reopenClosedTab", "Reopen closed tab", "Ctrl+Shift+T"],
    ["nextTab", "Next tab", "Ctrl+Tab"],
    ["previousTab", "Previous tab", "Ctrl+Shift+Tab"],
    ["focusAddress", "Focus address field", "Ctrl+L"],
    ["findInPage", "Find in page", "Ctrl+F"],
    ["openDownloads", "Open downloads", "Ctrl+J"],
    ["openHistory", "Open history", "Ctrl+H"],
    ["openBookmarks", "Open bookmarks", "Ctrl+Shift+O"],
    ["reload", "Reload page", "F5"],
    ["back", "Back", "Alt+Left"],
    ["forward", "Forward", "Alt+Right"],
  ];

  const PANES = [
    { id: "general", label: "General", group: "Browser", icon: SVG.general },
    { id: "appearance", label: "Appearance", group: "Browser", icon: SVG.appearance },
    { id: "tabs", label: "Tabs & Layout", group: "Browser", icon: SVG.tabs },
    { id: "spaces", label: "Spaces", group: "Browser", icon: SVG.spaces },
    { id: "downloads", label: "Downloads", group: "Browser", icon: SVG.downloads },
    { id: "privacy", label: "Privacy & Data", group: "Data", icon: SVG.privacy },
    { id: "passwords", label: "Passwords", group: "Data", icon: SVG.passwords },
    { id: "extensions", label: "Extensions", group: "Data", icon: SVG.extensions },
    { id: "shortcuts", label: "Shortcuts", group: "System", icon: SVG.shortcuts },
    { id: "sync", label: "Sync", group: "System", icon: SVG.sync },
    { id: "advanced", label: "Advanced", group: "System", icon: SVG.advanced },
  ];

  let currentPane = "general";
  let editingShortcut = null;
  let shortcutDraft = null;
  let clearDataOpen = false;
  let searchQuery = "";

  async function openFilePicker(mode) {
    const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window, mode === "folder" ? "Choose folder" : "Choose file", mode === "folder" ? Ci.nsIFilePicker.modeGetFolder : Ci.nsIFilePicker.modeOpen);
    return new Promise(resolve => {
      fp.open(rv => resolve({ ok: rv === Ci.nsIFilePicker.returnOK, file: fp.file ? fp.file.path : "" }));
    });
  }

  function applyTheme(root, theme) {
    if (theme === "light" || theme === "dark") {
      root.setAttribute("data-fl-theme", theme);
      root.setAttribute("data-flourish-theme", theme);
    } else {
      root.removeAttribute("data-fl-theme");
      root.removeAttribute("data-flourish-theme");
    }
    applyLook();
  }

  function applyLook() {
    const s = state();
    const style = document.documentElement.style;
    const accent = s.accentColor || "#6746E8";
    const accent2 = s.accentColor2 || "#12B5C9";
    const hexRgba = a => `rgba(${parseInt(accent.slice(1,3),16)}, ${parseInt(accent.slice(3,5),16)}, ${parseInt(accent.slice(5,7),16)}, ${a})`;
    style.setProperty("--fl-accent", accent);
    style.setProperty("--fl-accent-ink", accent);
    style.setProperty("--fl-accent-2", accent2);
    style.setProperty("--fl-accent-wash-hover", hexRgba(0.1));
    style.setProperty("--fl-accent-wash-selected", hexRgba(0.16));
    style.setProperty("--fl-blur-panel", `${s.glassBlur ?? 35}px`);
    style.setProperty("--fl-chrome-bg", `color-mix(in srgb, ${accent} ${s.ambientTint ?? 12}%, var(--fl-chrome))`);
    style.setProperty("--fl-chrome-alpha", String((s.chromeOpacity ?? 85) / 100));
    style.setProperty("--fl-gradient-accent", s.gradientAccent === false ? "none" : `linear-gradient(120deg, ${accent}, ${accent2})`);
  }

  function hslToHex(h, sat, light) {
    const a = sat * Math.min(light, 1 - light);
    const f = n => {
      const k = (n + h / 30) % 12;
      const c = light - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(c * 255).toString(16).padStart(2, "0");
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }

  function buildColorWheel(onPick, color) {
    const wrap = h("div", { class: "fl-color-wheel-wrap" });
    const size = 164;
    const canvas = h("canvas", { class: "fl-color-wheel", width: size, height: size, "aria-label": "Accent colour wheel", role: "img" });
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(size, size);
    const R = size / 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - R, dy = y - R, dist = Math.hypot(dx, dy);
        const i = (y * size + x) * 4;
        if (dist > R - 1) { img.data[i + 3] = 0; continue; }
        let hue = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (hue < 0) hue += 360;
        const radial = Math.min(1, dist / (R - 1));
        const sat = radial > 0.78 ? 1 : radial / 0.78;
        const light = 0.55 + Math.max(0, radial - 0.78) * 0.45;
        const hex = hslToHex(hue, sat, Math.min(0.95, light));
        img.data[i] = parseInt(hex.slice(1, 3), 16);
        img.data[i + 1] = parseInt(hex.slice(3, 5), 16);
        img.data[i + 2] = parseInt(hex.slice(5, 7), 16);
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // soft inner vignette ring for depth
    const grad = ctx.createRadialGradient(R, R, R * 0.12, R, R, R);
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(0.72, "rgba(0,0,0,0)");
    grad.addColorStop(0.86, "rgba(255,255,255,0.16)");
    grad.addColorStop(1, "rgba(0,0,0,0.20)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(R, R, R, 0, Math.PI * 2); ctx.fill();
    // centre preview of the current accent
    ctx.beginPath(); ctx.arc(R, R, 26, 0, Math.PI * 2);
    ctx.fillStyle = color || "#6746E8"; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.stroke();
    canvas.addEventListener("click", ev => {
      const rect = canvas.getBoundingClientRect();
      const x = ev.clientX - rect.left - R, y = ev.clientY - rect.top - R;
      const dist = Math.min(R - 1, Math.hypot(x, y));
      let hue = (Math.atan2(y, x) * 180) / Math.PI;
      if (hue < 0) hue += 360;
      const radial = Math.min(1, dist / (R - 1));
      const sat = radial > 0.78 ? 1 : radial / 0.78;
      const light = Math.min(0.72, 0.5 + Math.max(0, radial - 0.78) * 0.4);
      onPick(hslToHex(hue, sat, light));
    });
    wrap.append(canvas);
    const swatches = h("div", { class: "fl-color-swatches" });
    const colorInput = h("input", { type: "color", value: color || "#6746E8", "aria-label": "Accent colour" });
    colorInput.addEventListener("input", () => onPick(colorInput.value));
    swatches.append(h("div", { class: "fl-color-field" }, [h("label", { text: "Accent colour" }), colorInput]));
    swatches.append(h("div", { class: "fl-color-presets" }, [
      "#6746E8", "#12B5C9", "#E85D9A", "#F97316", "#10B981", "#3B82F6", "#A855F7", "#EAB308"
    ].map(c => h("button", { class: "fl-color-preset", type: "button", "aria-label": c, style: `background:${c}`, onclick: () => onPick(c) }))));
    wrap.append(swatches);
    return wrap;
  }

  function sliderRow(label, value, min, max, unit, onChange) {
    const input = h("input", { type: "range", min, max, value, "aria-label": label });
    const out = h("span", { class: "fl-slider-value", text: `${value}${unit}` });
    input.addEventListener("input", () => { out.textContent = `${input.value}${unit}`; onChange(Number(input.value)); });
    return h("div", { class: "fl-slider-row", "data-search": label.toLowerCase() }, [
      h("div", { class: "fl-row-label", style: "width:160px", text: label }), input, out,
    ]);
  }

  function toggleRow(label, helper, checked, onToggle, disabled = false) {
    const btn = h("button", {
      class: "fl-toggle",
      role: "switch",
      "aria-checked": checked ? "true" : "false",
      "aria-label": label,
      disabled,
    });
    btn.addEventListener("click", async () => {
      const next = btn.getAttribute("aria-checked") !== "true";
      btn.setAttribute("aria-checked", String(next));
      await onToggle(next);
    });
    const row = h("div", { class: "fl-row two-line", "data-search": `${label} ${helper || ""}`.toLowerCase() }, [
      h("div", { class: "fl-row-main" }, [
        h("div", { class: "fl-row-label", text: label }),
        helper ? h("div", { class: "fl-row-helper", text: helper }) : null,
      ]),
      h("div", { class: "fl-trailing" }, [btn]),
    ]);
    row.labelText = label;
    return row;
  }

  function selectRow(label, helper, options, value, onChange) {
    const select = h("select", { class: "fl-select", "aria-label": label });
    for (const opt of options) {
      const o = h("option", { value: opt.value, text: opt.label });
      if (opt.value === value) o.selected = true;
      select.append(o);
    }
    select.addEventListener("change", () => onChange(select.value));
    return h("div", { class: "fl-row two-line", "data-search": `${label} ${helper || ""}`.toLowerCase() }, [
      h("div", { class: "fl-row-main" }, [
        h("div", { class: "fl-row-label", text: label }),
        helper ? h("div", { class: "fl-row-helper", text: helper }) : null,
      ]),
      h("div", { class: "fl-trailing" }, [select]),
    ]);
  }

  function buttonRow(label, helper, buttonLabel, onClick, variant = "fl-secondary") {
    const btn = h("button", { class: "fl-button " + variant, type: "button", text: buttonLabel, onclick: onClick });
    return h("div", { class: "fl-row two-line", "data-search": `${label} ${helper || ""}`.toLowerCase() }, [
      h("div", { class: "fl-row-main" }, [
        h("div", { class: "fl-row-label", text: label }),
        helper ? h("div", { class: "fl-row-helper", text: helper }) : null,
      ]),
      h("div", { class: "fl-trailing" }, [btn]),
    ]);
  }

  function card(...rows) {
    return h("div", { class: "fl-card" }, rows);
  }

  function paneHeading(title, sub) {
    return h("header", { class: "fl-page-header" }, [
      h("h1", { class: "fl-page-title", text: title }),
      sub ? h("p", { class: "fl-page-sub", text: sub }) : null,
    ]);
  }

  function getShortcuts() {
    const map = {};
    for (const [id, , def] of WEIGHTED_SHORTCUTS) {
      map[id] = state().shortcuts && state().shortcuts[id] !== undefined ? state().shortcuts[id] : def;
    }
    return map;
  }

  async function renderPane(pane) {
    const root = document.getElementById("fl-pane");
    root.textContent = "";
    root.append(paneHeading(PANES.find(p => p.id === currentPane)?.label || "Settings"));
    const s = state();

    if (currentPane === "general") {
      let engines = [];
      try {
        engines = await Services.search.getVisibleEngines();
      } catch (_) {}
      const engineOptions = engines.slice(0, 10).map(e => ({ value: e.name, label: e.name }));
      if (!engineOptions.some(o => o.value === s.searchEngineName)) {
        const current = engines.find(e => e.name === s.searchEngineName) || engines[0];
        if (current) engineOptions.unshift({ value: current.name, label: current.name });
      }
      root.append(
        h("div", { class: "fl-section-label", text: "Startup" }),
        card(
          toggleRow("Open previous windows and tabs", null, Services.prefs.getIntPref("browser.startup.page", 1) === 3, v => {
            Services.prefs.setIntPref("browser.startup.page", v ? 3 : 1);
          })
        ),
        h("div", { class: "fl-section-label", text: "Homepage" }),
        card(
          selectRow("Homepage", "What appears when you open a new window.", [
            { value: "newtab", label: "Open the start page" },
            { value: "custom", label: "Open a custom page" },
          ], s.homepage.mode, v => save(d => { d.homepage.mode = v; })),
          h("div", { class: "fl-row" }, [
            h("div", { class: "fl-row-main" }, [h("div", { class: "fl-row-label", text: "Custom page" })]),
            h("div", { class: "fl-trailing" }, [
              h("input", { class: "fl-input", type: "url", placeholder: "https://", value: s.homepage.url, onchange: ev => save(d => { d.homepage.url = ev.target.value; }) }),
            ]),
          ])
        ),
        h("div", { class: "fl-section-label", text: "Start page" }),
        card(
          toggleRow("Clean new tab", "A start page with one field and the sites you pin. No suggestions.", s.newtab.clean, v => save(d => { d.newtab.clean = v; }))
        ),
        h("div", { class: "fl-section-label", text: "Import" }),
        card(
          buttonRow("Import browser data...", "Bring bookmarks, history, and other data from another browser.", "Import...", () => openWindow(window, "import"))
        ),
        h("div", { class: "fl-section-label", text: "Search" }),
        card(
          selectRow("Search engine", "Used for searches from the address field.", engineOptions, s.searchEngineName || (engineOptions[0] && engineOptions[0].value) || "", async v => {
            save(d => { d.searchEngineName = v; });
            try {
              const eng = Services.search.getEngineByName(v);
              if (eng) await Services.search.setDefault(eng, Services.search.CHANGE_REASON.USER);
            } catch (_) {}
          }),
          toggleRow("Show search suggestions in the address field", null, s.suggestions, v => save(d => { d.suggestions = v; }))
        ),
        h("div", { class: "fl-section-label", text: "Language" }),
        card(
          toggleRow("Offer to translate pages", null, Services.prefs.getBoolPref("browser.translations.automaticallyPopup", false), v => {
            Services.prefs.setBoolPref("browser.translations.automaticallyPopup", v);
          })
        )
      );
    } else if (currentPane === "appearance") {
      const accent = s.accentColor || "#6746E8";
      const accent2 = s.accentColor2 || "#12B5C9";
      const updateAccent = async color => { await save(d => { d.accentColor = color; }); applyLook(); renderPane(); };
      const updateAccent2 = async color => { await save(d => { d.accentColor2 = color; }); applyLook(); renderPane(); };
      root.append(
        h("div", { class: "fl-section-label", text: "Theme" }),
        card(
          selectRow("Theme", "System follows your desktop appearance.", [
            { value: "system", label: "System" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ], s.theme, async v => { await save(d => { d.theme = v; }); applyTheme(document.documentElement, v); }),
          toggleRow("Always show the bookmarks bar", null, Services.prefs.getCharPref("browser.toolbars.bookmarks.visibility", "never") === "always", v => {
            Services.prefs.setCharPref("browser.toolbars.bookmarks.visibility", v ? "always" : "never");
          })
        ),
        h("div", { class: "fl-section-label", text: "Colour" }),
        card(
          buildColorWheel(updateAccent, accent),
          h("div", { class: "fl-row", "data-search": "gradient partner colour" }, [
            h("div", { class: "fl-row-main" }, [
              h("div", { class: "fl-row-label", text: "Gradient partner colour" }),
              h("div", { class: "fl-row-helper", text: "Used with the accent for gradients, selections, and glass edges." }),
            ]),
            h("div", { class: "fl-trailing" }, [
              (() => { const inp = h("input", { type: "color", value: accent2, "aria-label": "Secondary accent colour", style: "width:44px;height:28px;border:1px solid var(--fl-hairline);border-radius:6px;background:var(--fl-input);padding:2px" }); inp.addEventListener("input", () => updateAccent2(inp.value)); return inp; })(),
            ]),
          ]),
          toggleRow("Gradient accent", "Blend the two accent colours on primary buttons, tabs, and selections.", s.gradientAccent !== false, async v => { await save(d => { d.gradientAccent = v; }); applyLook(); })
        ),
        h("div", { class: "fl-section-label", text: "Glass and surface" }),
        card(
          toggleRow("Reduce transparency", "Use solid surfaces instead of translucent panels.", s.reduceTransparency === "on" || s.reduceTransparency === "auto", v => save(d => { d.reduceTransparency = v ? "on" : "off"; applyLook(); })),
          sliderRow("Glass blur", s.glassBlur ?? 35, 0, 60, "px", v => { save(d => { d.glassBlur = v; }); applyLook(); }),
          sliderRow("Chrome transparency", s.chromeOpacity ?? 85, 40, 100, "%", v => { save(d => { d.chromeOpacity = v; }); applyLook(); }),
          sliderRow("Ambient tint", s.ambientTint ?? 12, 0, 60, "%", v => { save(d => { d.ambientTint = v; }); applyLook(); })
        )
      );
    } else if (currentPane === "tabs") {
      root.append(
        h("div", { class: "fl-section-label", text: "Tab placement" }),
        card(
          selectRow("Tabs", "Where the tab strip lives. Changes apply to every open window.", [
            { value: "top", label: "Top" },
            { value: "side", label: "Side" },
            { value: "compact", label: "Compact" },
          ], s.layout, async v => {
            await FlourishLayout.set(v);
            applyTheme(document.documentElement, state().theme);
          }),
          toggleRow("Collapse the tab strip to icons", "Available in the side layout.", false, async v => {
            for (const win of Services.wm.getEnumerator("navigator:browser")) {
              if (win.document && win.document.documentElement) {
                FlourishLayout.setCollapsed(v, win);
              }
            }
          }),
          toggleRow("Show close button on inactive tabs", null, true, () => {}),
          toggleRow("Open new tabs in a background tab", null, Services.prefs.getBoolPref("browser.tabs.loadInBackground", false), v => Services.prefs.setBoolPref("browser.tabs.loadInBackground", v))
        ),
        h("div", { class: "fl-section-label", text: "Split view" }),
        card(
          toggleRow("Remember pane sizes", null, s.splitView.rememberSizes, v => save(d => { d.splitView.rememberSizes = v; })),
          toggleRow("Open links in the active pane", null, s.splitView.openLinksInActivePane, v => save(d => { d.splitView.openLinksInActivePane = v; }))
        )
      );
    } else if (currentPane === "spaces") {
      const list = card();
      const spaces = s.spaces;
      spaces.forEach((sp, idx) => {
        const row = h("div", { class: "fl-row" }, [
          h("span", { class: `fl-space-dot fl-space-${sp.color || "none"}` }),
          h("div", { class: "fl-row-main" }, [h("div", { class: "fl-row-label", text: sp.name }), h("div", { class: "fl-row-helper", text: idx === 0 ? "Default" : "Space" })]),
          h("div", { class: "fl-trailing" }, [
            h("button", { class: "fl-button fl-destructive", type: "button", text: "Delete", onclick: async () => {
              const ok = await FlourishUi.confirmDialog(window, { title: `Delete ${sp.name}?`, body: "Tabs in this Space are closed. The Space is removed from this device.", confirmLabel: "Delete Space", destructive: true });
              if (ok) await save(d => { d.spaces = d.spaces.filter(x => x.id !== sp.id); });
              renderPane();
            } }),
          ]),
        ]);
        list.append(row);
      });
      if (!spaces.length) list.append(h("div", { class: "fl-empty" }, [h("p", { text: "No Spaces yet." })]));
      root.append(
        h("div", { class: "fl-section-label", text: "Spaces" }),
        list,
        h("div", { style: "margin-top:12px;display:flex;gap:8px" }, [
          h("button", { class: "fl-button fl-secondary", type: "button", text: "New Space", onclick: async () => {
            const res = await FlourishUi.openDialog(window, { title: "New Space", body: "Name this Space.", input: { placeholder: "Work", value: "" }, enterConfirms: true, buttons: [{ id: "cancel", label: "Cancel" }, { id: "create", label: "Create Space", primary: true }] });
            if (res.action === "create" && res.value && res.value.trim()) {
              await save(d => {
                if (d.spaces.length >= 8) return;
                d.spaces.push({ id: `space-${Date.now()}`, name: res.value.trim().slice(0, 24), color: "none", userContextId: null });
              });
              renderPane();
            }
          } }),
        ])
      );
    } else if (currentPane === "downloads") {
      root.append(
        h("div", { class: "fl-section-label", text: "Saving" }),
        card(
          h("div", { class: "fl-row two-line" }, [
            h("div", { class: "fl-row-main" }, [h("div", { class: "fl-row-label", text: "Save files to" }), h("div", { class: "fl-row-helper", id: "fl-download-dir", text: Services.prefs.getCharPref("browser.download.dir", "") || "Default Downloads folder" })]),
            h("div", { class: "fl-trailing" }, [
              h("button", { class: "fl-button fl-secondary", type: "button", text: "Choose folder...", onclick: async () => {
                const res = await openFilePicker("folder");
                if (res.ok && res.file) {
                  Services.prefs.setCharPref("browser.download.dir", res.file);
                  Services.prefs.setIntPref("browser.download.folderList", 2);
                  document.getElementById("fl-download-dir").textContent = res.file;
                }
              } }),
            ]),
          ]),
          toggleRow("Ask where to save each file", null, Services.prefs.getBoolPref("browser.download.useDownloadDir", true) === false, v => {
            Services.prefs.setBoolPref("browser.download.useDownloadDir", !v);
          }),
          toggleRow("Show downloads window when a download starts", null, s.downloads.showWindowOnStart, v => save(d => { d.downloads.showWindowOnStart = v; })),
          selectRow("Remove completed downloads from the list after", null, [
            { value: "0", label: "Never" },
            { value: "7", label: "7 days" },
            { value: "30", label: "30 days" },
          ], String(s.downloads.retentionDays), v => save(d => { d.downloads.retentionDays = Number(v); }))
        )
      );
    } else if (currentPane === "privacy") {
      const rootBody = h("div", { class: "fl-settings-pane", id: "fl-privacy-root" });
      const renderPrivacyMain = () => {
        rootBody.textContent = "";
        rootBody.append(
          h("div", { class: "fl-section-label", text: "Privacy" }),
          card(
            selectRow("Block cross-site tracking", "Standard blocks known trackers.", [
              { value: "standard", label: "Standard" },
              { value: "strict", label: "Strict" },
              { value: "custom", label: "Custom" },
            ], Services.prefs.getCharPref("browser.contentblocking.category", "standard"), v => Services.prefs.setCharPref("browser.contentblocking.category", v)),
            toggleRow("Delete cookies and site data when Flourish closes", null, Services.prefs.getBoolPref("privacy.clearOnShutdown_v2.cookiesAndStorage", false), v => Services.prefs.setBoolPref("privacy.clearOnShutdown_v2.cookiesAndStorage", v))
          ),
          h("div", { class: "fl-section-label", text: "DRM" }),
          card(
            toggleRow("Play DRM content", "Uses Google Widevine, downloaded by Flourish the first time a site needs it.", Services.prefs.getBoolPref("media.eme.enabled", true), v => { Services.prefs.setBoolPref("media.eme.enabled", v); save(d => { d.drmEnabled = v; }); }),
            toggleRow("Clear browsing data...", null, false, () => {})
          ),
          h("div", { class: "fl-section-label", text: "Browsing data" }),
          card(buttonRow("Clear browsing data...", "Remove history, cookies, and cached files.", "Clear browsing data...", () => {
            root.textContent = "";
            root.append(renderClearData());
          }))
        );
      };
      root.textContent = "";
      root.append(rootBody);
      renderPrivacyMain();
    } else if (currentPane === "passwords") {
      root.append(
        h("div", { class: "fl-section-label", text: "Passwords" }),
        card(
          toggleRow("Save passwords", "Passwords are stored in the system keyring. Flourish never fills them into pages for you.", s.passwords.enabled, v => save(d => { d.passwords.enabled = v; })),
          toggleRow("Clear the clipboard after copying a password", null, s.passwords.clearClipboard, v => save(d => { d.passwords.clearClipboard = v; })),
          buttonRow("Password vault", "Manage saved logins in the system keyring.", "Manage passwords...", () => {
            try {
              const url = "chrome://browser/content/flourish/" + "vault.xhtml";
              Services.ww.openWindow(window, url, "flourish-vault", "chrome,dialog=no,resizable=yes,centersize=640,480", null);
            } catch (e) {
              FlourishUi.showToast(window, { message: "The password helper is not available on this device." });
            }
          })
        )
      );
    } else if (currentPane === "extensions") {
      const ublock = "uBlock Origin";
      let installed = [];
      try {
        const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
        installed = await AddonManager.getAllAddons();
      } catch (_) {}
      const cardEl = card(
        h("div", { class: "fl-row two-line" }, [
          h("div", { class: "fl-row-main" }, [h("div", { class: "fl-row-label", text: "Installed extensions" }), h("div", { class: "fl-row-helper", text: `${installed.length} extension${installed.length === 1 ? "" : "s"} installed` })]),
          h("div", { class: "fl-trailing" }, [h("button", { class: "fl-button fl-secondary", type: "button", text: "Open extensions", onclick: () => openWindow(window, "extensions") })]),
        ]),
        buttonRow("Install uBlock Origin", "Blocks ads and trackers. You can turn it off for any site.", "Install uBlock Origin", () => {
          FlourishUi.showToast(window, { message: "uBlock Origin is not bundled in this build. Use the Extension Store." });
        }),
        buttonRow("Extension Store", "Discover signed extensions from addons.mozilla.org.", "Open store", () => openWindow(window, "store"))
      );
      root.append(h("div", { class: "fl-section-label", text: "Extensions" }), cardEl);
    } else if (currentPane === "shortcuts") {
      const shortcuts = getShortcuts();
      const cardEl = card();
      for (const [id, label, def] of WEIGHTED_SHORTCUTS) {
        const isEditing = editingShortcut === id;
        const val = isEditing ? shortcutDraft ?? "" : shortcuts[id] || "Not set";
        const row = h("div", { class: "fl-row", "data-search": `${label} shortcut`.toLowerCase() }, [
          h("div", { class: "fl-row-main" }, [h("div", { class: "fl-row-label", text: label })]),
          h("div", { class: "fl-trailing" }, [
            isEditing
              ? h("input", { class: "fl-input", style: "width:190px", value: val, placeholder: "Press a shortcut...", readonly: true, onkeydown: ev => captureShortcut(ev, id) })
              : h("span", { class: "fl-status", text: val || "Not set", style: "min-width:96px;text-align:right" }),
            isEditing
              ? h("button", { class: "fl-button fl-primary", type: "button", text: "Save", onclick: () => saveShortcut(id) })
              : h("button", { class: "fl-button fl-secondary", type: "button", text: "Edit", onclick: () => { editingShortcut = id; shortcutDraft = shortcuts[id] || ""; renderPane(); } }),
            isEditing ? h("button", { class: "fl-button fl-ghost", type: "button", text: "Cancel", onclick: () => { editingShortcut = null; shortcutDraft = null; renderPane(); } }) : null,
          ]),
        ]);
        cardEl.append(row);
      }
      root.append(
        h("div", { class: "fl-section-label", text: "Keyboard shortcuts" }),
        cardEl,
        h("p", { class: "fl-status", style: "margin-top:12px", text: "Window close and full screen keep their system shortcuts." }),
        h("div", { style: "margin-top:12px" }, [
          h("button", { class: "fl-button fl-destructive", type: "button", text: "Reset all shortcuts", onclick: async () => {
            const ok = await FlourishUi.confirmDialog(window, { title: "Reset all shortcuts?", body: "Every shortcut returns to its default.", confirmLabel: "Reset shortcuts", destructive: true });
            if (ok) { await save(d => { d.shortcuts = {}; }); renderPane(); }
          } }),
        ])
      );
    } else if (currentPane === "sync") {
      root.append(
        h("div", { class: "fl-section-label", text: "Sync to a folder" }),
        card(
          h("div", { class: "fl-row two-line" }, [
            h("div", { class: "fl-row-main" }, [h("div", { class: "fl-row-label", text: "Sync folder" }), h("div", { class: "fl-row-helper", id: "fl-sync-folder", text: s.sync.folder || "No folder chosen" })]),
            h("div", { class: "fl-trailing" }, [h("button", { class: "fl-button fl-secondary", type: "button", text: "Choose folder...", onclick: async () => {
              const res = await openFilePicker("folder");
              if (res.ok && res.file) {
                await save(d => { d.sync.folder = res.file; d.sync.connected = true; });
                document.getElementById("fl-sync-folder").textContent = res.file;
              }
            } })]),
          ]),
          toggleRow("Sync bookmarks, history, Spaces, and settings", "Files are written to the chosen folder on this device.", s.sync.connected, v => save(d => { d.sync.connected = v; })),
          buttonRow("Sync now", s.sync.lastSync ? `Last sync: ${new Date(s.sync.lastSync).toLocaleString()}` : "No sync yet.", "Sync now", async () => {
            if (!state().sync.folder) {
              FlourishUi.showToast(window, { message: "Choose a sync folder first." });
              return;
            }
            try {
              await FlourishSync.syncNow(state().sync.folder, { passphrase: state().sync.passphrase || "" });
              await save(d => { d.sync.lastSync = Date.now(); });
              FlourishUi.showToast(window, { message: "Settings synced." });
            } catch (err) {
              FlourishUi.showToast(window, { message: "Sync failed: " + (err && err.message ? err.message : "unknown error") });
            }
            renderPane();
          })
        ),
        h("p", { class: "fl-status", style: "margin-top:12px", text: "Removing a bookmark or folder here does not remove it from the other device. Passwords never leave this device." })
      );
    } else if (currentPane === "advanced") {
      root.append(
        h("div", { class: "fl-section-label", text: "Advanced" }),
        card(
          buttonRow("Advanced preferences...", "Opens the full preferences editor. Changes can break Flourish.", "Advanced preferences...", async () => {
            const win = Services.wm.getMostRecentWindow("navigator:browser");
            if (win) await FlourishAboutRouting.openAboutConfig(win);
          }),
          buttonRow("Show welcome again", "Opens the welcome window again. Nothing is reset until you finish or skip it.", "Show welcome again", () => openWindow(window, "onboarding")),
          buttonRow("Export settings...", "Writes flourish-settings.json with your settings. No sites, folders, pins, passwords, keys, or history.", "Export settings...", async () => {
            const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
            fp.init(window, "Export settings", Ci.nsIFilePicker.modeSave);
            fp.defaultString = "flourish-settings.json";
            fp.open(async rv => {
              if (rv === Ci.nsIFilePicker.returnOK && fp.file) {
                const cur = state();
                const exported = { version: 2, layout: cur.layout, theme: cur.theme, reduceTransparency: cur.reduceTransparency, newtab: cur.newtab, homepage: cur.homepage, suggestions: cur.suggestions, splitView: cur.splitView, downloads: cur.downloads, drmEnabled: cur.drmEnabled, shortcuts: cur.shortcuts };
                await IOUtils.writeUTF8(fp.file.path, JSON.stringify(exported, null, 2) + "\n");
                FlourishUi.showToast(window, { message: "Settings exported." });
              }
            });
          }),
          buttonRow("Reset Flourish settings...", "Returns every setting to its default. Bookmarks, history, and passwords are untouched.", "Reset Flourish settings...", async () => {
            const ok = await FlourishUi.confirmDialog(window, { title: "Reset Flourish settings?", body: "Every Flourish setting returns to its default. Bookmarks, history, and passwords are not touched.", confirmLabel: "Reset settings", destructive: true });
            if (ok) {
              await FlourishState.update(d => { Object.assign(d, FlourishState.validateState({})); });
              applyTheme(document.documentElement, state().theme);
              FlourishUi.showToast(window, { message: "Settings reset." });
              renderPane();
            }
          })
        )
      );
    }

    // Search index of rendered rows.
    indexPane(root);
  }

  function renderClearData() {
    const wrap = h("div", { class: "fl-settings-pane" }, [
      h("button", { class: "fl-button fl-ghost", type: "button", text: "Back to Privacy & Data", onclick: () => { clearDataOpen = false; renderPane(); } }),
    ]);
    wrap.append(paneHeading("Clear browsing data", "Choose what to remove from this profile."));
    const checks = { history: true, cookies: true, cache: true };
    const cardEl = card();
    for (const [key, label] of [["history", "Browsing history"], ["cookies", "Cookies and site data"], ["cache", "Cached files"]]) {
      const cb = h("input", { type: "checkbox" });
      cb.checked = true;
      cb.addEventListener("change", () => { checks[key] = cb.checked; });
      cardEl.append(h("label", { class: "fl-row fl-clickable" }, [cb, h("div", { class: "fl-row-label", text: label })]));
    }
    wrap.append(cardEl);
    const actions = h("div", { style: "margin-top:12px;display:flex;gap:8px;justify-content:flex-end" }, [
      h("button", { class: "fl-button fl-ghost", type: "button", text: "Cancel", onclick: () => renderPane() }),
      h("button", { class: "fl-button fl-primary", type: "button", text: "Clear", onclick: async () => {
        try {
          const { Sanitizer } = ChromeUtils.importESModule("resource:///modules/Sanitizer.sys.mjs");
          const items = [];
          if (checks.history) items.push("history");
          if (checks.cookies) items.push("cookies");
          if (checks.cache) items.push("cache");
          await Sanitizer.sanitize(items, {});
        } catch (_) {}
        FlourishUi.showToast(window, { message: "Browsing data cleared." });
        renderPane();
      } }),
    ]);
    wrap.append(actions);
    return wrap;
  }

  function captureShortcut(ev, id) {
    ev.preventDefault();
    if (ev.key === "Escape") {
      editingShortcut = null;
      shortcutDraft = null;
      renderPane();
      return;
    }
    if (ev.key === "Backspace" || ev.key === "Delete") {
      shortcutDraft = "";
      renderPane();
      return;
    }
    const mods = [];
    if (ev.ctrlKey) mods.push("Ctrl");
    if (ev.altKey) mods.push("Alt");
    if (ev.shiftKey) mods.push("Shift");
    if (ev.metaKey) mods.push("Meta");
    const key = ev.key.length === 1 ? ev.key.toUpperCase() : ev.key;
    if (["Control", "Shift", "Alt", "Meta"].includes(ev.key)) return;
    const isFn = /^F([1-9]|1[0-2])$/.test(key);
    if (!isFn && !ev.ctrlKey && !ev.altKey && !ev.metaKey) {
      FlourishUi.showToast(window, { message: "Use Ctrl, Alt, or Command with this key." });
      return;
    }
    shortcutDraft = [...mods, key].join("+");
    renderPane();
  }

  function saveShortcut(id) {
    const val = shortcutDraft;
    if (val) {
      let conflict = null;
      for (const [oid, label] of WEIGHTED_SHORTCUTS) {
        if (oid !== id && (getShortcuts()[oid] || "") === val) conflict = label;
      }
      if (conflict) {
        FlourishUi.showToast(window, { message: `Already used by ${conflict}. Choose another shortcut.` });
        return;
      }
    }
    const draft = val;
    editingShortcut = null;
    shortcutDraft = null;
    save(d => {
      d.shortcuts = { ...(d.shortcuts || {}) };
      if (draft) d.shortcuts[id] = draft;
      else delete d.shortcuts[id];
    }).then(() => renderPane());
  }

  const searchIndex = [];

  function indexPane(root) {
    // Rebuilt on every pane render; drop rows of headless/other stale panes
    // is handled by renderPane owning the index — clear duplicates for this pane.
    for (let i = searchIndex.length - 1; i >= 0; i--) {
      if (searchIndex[i].pane === currentPane) searchIndex.splice(i, 1);
    }
    for (const row of root.querySelectorAll(".fl-row[data-search]")) {
      const label = row.querySelector(".fl-row-label")?.textContent || "";
      if (!label) continue;
      const haystack = (row.getAttribute("data-search") || label).toLowerCase();
      searchIndex.push({ pane: currentPane, label, text: haystack, element: row });
    }
  }

  function computeSearch(q) {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const byPane = new Map();
    for (const pane of PANES) {
      const rows = searchIndex.filter(e => e.pane === pane.id && terms.every(t => e.text.includes(t)));
      if (rows.length) byPane.set(pane.id, rows);
    }
    return byPane;
  }

  async function renderSearch(q) {
    const root = document.getElementById("fl-pane");
    root.textContent = "";
    root.append(paneHeading("Search settings", `Results for “${q}”`));
    const results = computeSearch(q);
    if (!results.size) {
      root.append(h("div", { class: "fl-empty" }, [
        h("p", { text: `No settings match ${q}.` }),
        h("button", { class: "fl-button fl-ghost", type: "button", text: "Clear search", onclick: () => { document.getElementById("fl-settings-search").value = ""; renderNav(); renderPane(); } }),
      ]));
      return;
    }
    for (const [paneId, rows] of results) {
      root.append(h("div", { class: "fl-section-label", text: PANES.find(p => p.id === paneId).label }));
      const cardEl = card();
      for (const row of rows) {
        cardEl.append(h("button", { class: "fl-search-result", type: "button", onclick: async () => {
          document.getElementById("fl-settings-search").value = "";
          currentPane = paneId;
          await renderNav();
          await renderPane();
          const target = [...document.querySelectorAll("#fl-pane .fl-row")].find(r => (r.querySelector(".fl-row-label")?.textContent || "") === row.label);
          if (target) {
            target.scrollIntoView({ block: "center" });
            target.classList.add("fl-selected");
            setTimeout(() => target.classList.remove("fl-selected"), 1200);
          }
        } }, [
          h("div", { class: "fl-row-main" }, [
            h("div", { class: "fl-row-label", text: row.label }),
            h("div", { class: "fl-row-helper", text: PANES.find(p => p.id === paneId).label }),
          ]),
        ]));
      }
      root.append(cardEl);
    }
  }

  async function renderNav() {
    const nav = document.getElementById("fl-nav");
    nav.textContent = "";
    let lastGroup = "";
    const groups = {};
    for (const pane of PANES) {
      if (!groups[pane.group]) groups[pane.group] = [];
      groups[pane.group].push(pane);
    }
    for (const [group, panes] of Object.entries(groups)) {
      const g = h("div", { class: "fl-nav-group" });
      g.append(h("div", { class: "fl-nav-group-label", text: group }));
      for (const pane of panes) {
        const btn = h("button", { class: "fl-nav-row", type: "button", "data-pane": pane.id }, [
          (() => { const ic = document.createElement("span"); ic.className = "fl-nav-icon fl-mask-icon"; ic.style.setProperty("--fl-icon-url", `url("chrome://browser/content/flourish/icons/${pane.icon}.svg")`); return ic; })(),
          h("span", { text: pane.label }),
        ]);
        if (pane.id === currentPane) btn.setAttribute("aria-current", "page");
        btn.addEventListener("click", async () => {
          currentPane = pane.id;
          clearDataOpen = false;
          await renderNav();
          await renderPane();
        });
        g.append(btn);
      }
      nav.append(g);
    }
  }

  async function init() {
    await FlourishState.init();
    const params = new URLSearchParams(window.location.search);
    const wantedPane = params.get("pane");
    if (wantedPane && PANES.some(p => p.id === wantedPane)) currentPane = wantedPane;
    applyTheme(document.documentElement, state().theme);
    document.getElementById("fl-about-button").addEventListener("click", () => openWindow(window, "about"));
    const search = document.getElementById("fl-settings-search");
    search.addEventListener("input", () => {
      const q = search.value.trim();
      if (q.length >= 2) renderSearch(q);
      else renderPane();
    });
    search.addEventListener("keydown", ev => {
      if (ev.key === "Escape") { search.value = ""; renderPane(); }
    });
    await renderNav();
    for (const pane of PANES) {
      const saved = currentPane;
      currentPane = pane.id;
      await renderPane();
      currentPane = saved;
    }
    if (!wantedPane || !PANES.some(p => p.id === wantedPane)) currentPane = "general";
    await renderNav();
    await renderPane();
  }

  window.addEventListener("DOMContentLoaded", init, { once: true });
  if (document.readyState !== "loading") init();
})();
