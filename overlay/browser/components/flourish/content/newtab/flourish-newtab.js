// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
(function () {
  const { FlourishState } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishState.sys.mjs"
  );
  const { FlourishUi } = ChromeUtils.importESModule(
    "chrome://browser/content/flourish/FlourishUi.sys.mjs"
  );
  const field = document.getElementById("fl-newtab-field");
  const tilesEl = document.getElementById("fl-newtab-tiles");
  const isPrivate = (() => {
    try {
      const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
        "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
      );
      return PrivateBrowsingUtils.isWindowPrivate(window);
    } catch (_) {
      return false;
    }
  })();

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

  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ""); } catch (_) { return url; }
  }

  function renderTiles() {
    tilesEl.textContent = "";
    const pins = isPrivate ? [] : FlourishState.get().pins || [];
    for (const pin of pins) {
      const tile = h("div", { class: "fl-newtab-tile" }, [
        h("button", { class: "fl-tile-btn", type: "button", title: pin.url, text: (pin.label || hostOf(pin.url)).slice(0, 1).toUpperCase(), onclick: () => { window.location.href = pin.url; } }),
        h("div", { class: "fl-tile-label", text: pin.label || hostOf(pin.url) }),
        h("button", { class: "fl-tile-remove", type: "button", "aria-label": "Remove pin", text: "×", onclick: async ev => {
          ev.stopPropagation();
          const removed = pin;
          await FlourishState.update(d => { d.pins = (d.pins || []).filter(p => p.url !== removed.url || p.label !== removed.label); });
          renderTiles();
          FlourishUi.showToast(window, {
            message: "Pin removed.",
            actionLabel: "Undo",
            lifetime: 8000,
            onAction: async () => { await FlourishState.update(d => { d.pins = [...(d.pins || []), removed].slice(0, 10); }); renderTiles(); },
          });
        } }),
      ]);
      tilesEl.append(tile);
    }
    if (!isPrivate) {
      const add = h("button", { class: "fl-newtab-add", type: "button" }, [
        h("span", { class: "fl-tile-btn", text: "+" }),
        h("span", { class: "fl-tile-label", text: "Add site" }),
      ]);
      add.addEventListener("click", async () => {
        const res = await FlourishUi.openDialog(window, {
          title: "Add a site",
          body: "Pin a site to your start page.",
          input: { placeholder: "https://example.org", value: "" }, enterConfirms: true,
          buttons: [{ id: "cancel", label: "Cancel" }, { id: "add", label: "Add site", primary: true }],
        });
        if (res.action !== "add" || !res.value) return;
        let url = res.value.trim();
        if (!/^https?:\/\//i.test(url)) url = "https://" + url;
        try { new URL(url); } catch (_) { return; }
        if ((FlourishState.get().pins || []).length >= 10) {
          FlourishUi.showToast(window, { message: "You can pin up to 10 sites." });
          return;
        }
        await FlourishState.update(d => { d.pins = [...(d.pins || []), { label: hostOf(url), url }]; });
        renderTiles();
      });
      tilesEl.append(add);
    }
    if (!tilesEl.children.length) {
      tilesEl.append(h("p", { class: "fl-tile-label", text: "Your pinned sites will appear here." }));
    }
  }

  async function submit() {
    const text = field.value.trim();
    if (!text) return;
    let url = text;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[\w-]+(\.[\w-]+)+(\/|$)/.test(text)) {
      try {
        const engine = Services.search.defaultEngine;
        const submission = engine.getSubmission(text, null, "searchbar");
        url = submission.uri.spec;
      } catch (_) {
        return;
      }
    } else if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) {
      url = "https://" + text;
    }
    // Only http(s) (and about:home) may be navigated to from the field;
    // never javascript:/chrome:/data: or any other scheme.
    let scheme = "";
    try { scheme = new URL(url).protocol; } catch (_) { return; }
    if (scheme !== "https:" && scheme !== "http:" && url !== "about:home") return;
    window.location.href = url;
  }

  field.addEventListener("keydown", ev => {
    if (ev.key === "Enter") {
      ev.preventDefault();
      submit();
    }
  });

  async function init() {
    await FlourishState.init();
    renderTiles();
    field.focus();
  }
  window.addEventListener("DOMContentLoaded", init, { once: true });
  if (document.readyState !== "loading") init();
})();
