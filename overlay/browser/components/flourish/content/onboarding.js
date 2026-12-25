// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
(function () {
  const { FlourishState } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishState.sys.mjs");
  const { FlourishLayout } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishLayout.sys.mjs");
  const { FlourishUi } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishUi.sys.mjs");

  const root = document.getElementById("fl-onboarding");
  let step = 1;
  let selectedSource = null;
  let selectedLayout = "top";
  let engines = [];
  let selectedEngine = "";
  let toggles = { cleanNewTab: true, spaces: true, ublock: true, reader: false };

  function h(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const child of [].concat(children)) {
      if (child === null || child === undefined) continue;
      el.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return el;
  }

  function mark() {
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", "24"); s.setAttribute("height", "24");
    s.setAttribute("fill", "none"); s.setAttribute("stroke", "currentColor"); s.setAttribute("stroke-width", "1.5");
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("d", "M5 4h14v3H5zM5 17h14v3H5zM8 7h8v10H8z");
    s.append(p);
    return s;
  }

  function dots() {
    const d = h("div", { class: "fl-dots", role: "img", "aria-label": `Step ${step} of 3` });
    for (let i = 1; i <= 3; i++) {
      d.append(h("span", { class: "fl-dot" + (i === step ? " current" : i < step ? " done" : ""), "aria-hidden": "true" }));
    }
    return d;
  }

  function header(title, body) {
    return [
      h("h1", { class: "fl-onboarding-title", text: title }),
      h("p", { class: "fl-onboarding-body", text: body }),
    ];
  }

  function sources() {
    const list = [
      ["Chrome", "Bookmarks, history, extensions", false],
      ["Edge", "Bookmarks, history, extensions", false],
      ["Firefox", "Bookmarks, history, extensions, open tabs", true],
      ["Zen", "Bookmarks, history, extensions, open tabs", true],
      ["Brave", "Bookmarks, history, extensions", false],
      ["Arc", "Bookmarks, history, extensions", false],
      ["Dia", "Bookmarks, history", false],
      ["Bookmarks file", "HTML, JSON, or jsonlz4 bookmarks files", true],
    ];
    return list;
  }

  function screen1() {
    const wrap = h("div", {});
    const cards = h("div", { class: "fl-onboarding-cards" });
    for (const [name, summary, enabled] of sources()) {
      const card = h("button", {
        class: "fl-source-card",
        type: "button",
        role: "radio",
        "aria-checked": selectedSource === name ? "true" : "false",
        "aria-disabled": enabled ? "false" : "true",
      }, [h("span", { class: "fl-source-name", text: name }), h("span", { class: "fl-source-summary", text: summary })]);
      card.addEventListener("click", () => {
        if (!enabled) { FlourishUi.showToast(window, { message: `No ${name} profile was found on this computer.` }); return; }
        selectedSource = name;
        render();
      });
      cards.append(card);
    }
    wrap.append(...header("Bring your bookmarks and passwords.", "Choose a browser to copy from. Pick only what you want to bring; you can import later in Settings."), cards);
    if (selectedSource) {
      wrap.append(h("div", { class: "fl-section-label", text: "What to bring" }));
      const card = h("div", { class: "fl-card" }, [
        h("label", { class: "fl-row" }, [h("input", { type: "checkbox", checked: true, disabled: true }), h("span", { class: "fl-row-label", text: "Bookmarks" })]),
        h("label", { class: "fl-row" }, [h("input", { type: "checkbox", checked: true }), h("span", { class: "fl-row-label", text: "History" })]),
        h("label", { class: "fl-row" }, [h("input", { type: "checkbox", checked: true }), h("span", { class: "fl-row-label", text: "Passwords" }), h("span", { class: "fl-row-helper", text: "Saved passwords are copied once into the system keyring." })]),
        h("label", { class: "fl-row" }, [h("input", { type: "checkbox", checked: true }), h("span", { class: "fl-row-label", text: "Extensions" }), h("span", { class: "fl-row-helper", text: "Installed extensions that exist on the store are matched by name and installed after setup." })]),
        h("label", { class: "fl-row" }, [h("input", { type: "checkbox", checked: true }), h("span", { class: "fl-row-label", text: "Open tabs" }), h("span", { class: "fl-row-helper", text: "Opened in this window after setup." })]),
      ]);
      wrap.append(card);
    }
    return wrap;
  }

  function preview() {
    const win = h("div", { class: "fl-preview-window", "aria-hidden": "true" });
    if (selectedLayout === "side") {
      const side = h("div", { class: "fl-preview-side" });
      for (let i = 0; i < 3; i++) side.append(h("div", { class: "fl-preview-tab" }));
      const main = h("div", { class: "fl-preview-chrome" }, [
        h("div", { class: "fl-preview-toolbar" }, [
          h("div", { class: "fl-preview-address" }),
        ]),
        h("div", { class: "fl-preview-page" }),
      ]);
      win.append(side, main);
    } else {
      const tabs = h("div", { class: "fl-preview-tabs" }, [
        h("div", { class: "fl-preview-tab muted" }),
        h("div", { class: "fl-preview-tab muted" }),
        h("div", { class: "fl-preview-tab" }),
      ]);
      win.append(h("div", { class: "fl-preview-chrome" }, [
        tabs,
        h("div", { class: "fl-preview-toolbar" }, [h("div", { class: "fl-preview-address" })]),
        h("div", { class: "fl-preview-page" }),
      ]));
    }
    return win;
  }

  function screen2() {
    const wrap = h("div", {});
    // live layout change applies immediately
    wrap.append(...header("Choose where tabs live.", "Pick a starting layout. It changes the preview and the browser right away. You can change it later in Settings."));
    wrap.append(preview());
    const options = h("div", { class: "fl-onboarding-cards" });
    for (const [id, title, desc] of [["top", "Tabs on top", "A horizontal strip above the toolbar."], ["side", "Tabs on the side", "A vertical strip along the left side."]]) {
      const card = h("button", { class: "fl-source-card", type: "button", role: "radio", "aria-checked": selectedLayout === id ? "true" : "false" }, [
        h("span", { class: "fl-source-name", text: title }),
        h("span", { class: "fl-source-summary", text: desc }),
      ]);
      card.addEventListener("click", async () => {
        selectedLayout = id;
        try { await FlourishLayout.set(id); } catch (_) {}
        render();
      });
      options.append(card);
    }
    wrap.append(options);
    const select = h("select", { class: "fl-select", "aria-label": "Search engine" });
    for (const name of engines) {
      const o = h("option", { value: name, text: name });
      if (name === selectedEngine) o.selected = true;
      select.append(o);
    }
    select.addEventListener("change", async () => {
      selectedEngine = select.value;
      try {
        const eng = Services.search.getEngineByName(selectedEngine);
        if (eng) await Services.search.setDefault(eng, Ci.nsISearchService.CHANGE_DEFAULT_ENGINE.USER_INTERACTION);
        await FlourishState.update(d => { d.searchEngineName = selectedEngine; });
      } catch (_) {}
    });
    wrap.append(h("div", { class: "fl-card", style: "margin-top:16px" }, [
      h("div", { class: "fl-row two-line" }, [
        h("div", { class: "fl-row-main" }, [
          h("div", { class: "fl-row-label", text: "Search engine" }),
          h("div", { class: "fl-row-helper", text: "Used for searches from the address field." }),
        ]),
        h("div", { class: "fl-trailing" }, [select]),
      ]),
    ]));
    return wrap;
  }

  function screen3() {
    const wrap = h("div", {});
    wrap.append(...header("Start with what helps.", "These are already available in Flourish. Leave on what sounds useful; you can change any of it later in Settings."));
    const rows = [
      ["cleanNewTab", "Clean new tab", "A start page with one field and the sites you pin. No suggestions."],
      ["spaces", "Spaces", "Keep work and private browsing in separate Spaces, each with its own sign-ins."],
      ["ublock", "uBlock Origin", "Block ads and trackers. You can turn it off for any site."],
      ["reader", "Reader button", "Show a Reader button in the address field when a page has an article view."],
    ];
    const cardEl = h("div", { class: "fl-card" });
    for (const [key, label, helper] of rows) {
      const toggle = h("button", { class: "fl-toggle", role: "switch", "aria-checked": toggles[key] ? "true" : "false", "aria-label": label });
      toggle.addEventListener("click", () => { toggles[key] = !toggles[key]; render(); });
      cardEl.append(h("div", { class: "fl-row two-line" }, [
        h("div", { class: "fl-row-main" }, [h("div", { class: "fl-row-label", text: label }), h("div", { class: "fl-row-helper", text: helper })]),
        h("div", { class: "fl-trailing" }, [toggle]),
      ]));
    }
    wrap.append(cardEl);
    wrap.append(h("p", { class: "fl-onboarding-body", style: "margin-top:12px", text: "Flourish is experimental. It does not send usage data anywhere, and it does not ask to become your default browser." }));
    return wrap;
  }

  function footer() {
    const skip = h("button", { class: "fl-button fl-ghost", type: "button", text: "Skip setup" });
    skip.addEventListener("click", finish(true));
    const head = h("div", { class: "fl-onboarding-head" }, [
      h("div", { class: "fl-onboarding-wordmark" }, [mark(), h("span", { text: "Flourish" })]),
      skip,
    ]);
    const back = h("button", { class: "fl-button fl-ghost", type: "button", text: "Back" });
    back.addEventListener("click", () => { if (step > 1) { step--; render(); } });
    const forward = h("button", { class: "fl-button " + (step === 3 ? "fl-primary" : "fl-secondary"), type: "button", text: step === 3 ? "Start browsing" : "Continue" });
    forward.addEventListener("click", async () => {
      if (step === 1 && !selectedSource) return;
      if (step < 3) { step++; render(); return; }
      await finish(false);
    });
    const foot = h("div", { class: "fl-onboarding-foot" }, [
      dots(),
      step > 1 ? back : null,
      forward,
    ]);
    return { head, foot };
  }

  function finish(skipped) {
    return async () => {
      try {
        await FlourishState.update(d => {
          d.onboardingCompletedAt = skipped ? 0 : Date.now();
          d.onboardingSkipped = skipped;
          d.onboardingVersion = 2;
          d.layout = selectedLayout;
          d.newtab.clean = toggles.cleanNewTab;
          d.spacesEnabled = toggles.spaces;
        });
        await FlourishLayout.set(selectedLayout);
      } catch (_) {}
      if (!skipped && toggles.ublock) {
        FlourishUi.showToast(window, { message: "uBlock Origin can be installed from the Extension Store." });
      }
      window.close();
    };
  }

  function render() {
    root.textContent = "";
    root.classList.toggle("disabled", false);
    const { head, foot } = footer();
    root.append(head);
    const content = h("div", { class: "fl-onboarding-content" });
    if (step === 1) content.append(screen1());
    else if (step === 2) content.append(screen2());
    else content.append(screen3());
    root.append(content, foot);
  }

  window.addEventListener("DOMContentLoaded", async () => {
    await FlourishState.init();
    const s = FlourishState.get();
    selectedLayout = s.migratedLayout === "sidebar" ? "side" : s.layout === "side" ? "side" : "top";
    selectedEngine = s.searchEngineName || "";
    toggles.cleanNewTab = s.newtab?.clean !== false;
    toggles.spaces = s.spacesEnabled !== false;
    if (typeof Services !== "undefined" && Services.search) {
      try {
        engines = (await Services.search.getVisibleEngines()).slice(0, 10).map(e => e.name);
      } catch (_) {}
    }
    if (!selectedEngine && engines.length) selectedEngine = engines[0];
    render();
  });
})();
