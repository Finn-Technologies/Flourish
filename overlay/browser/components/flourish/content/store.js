// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
(function () {
  const { FlourishUi } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishUi.sys.mjs");
  const { openWindow } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishChrome.sys.mjs");
  const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");

  const BASE = "https://addons.mozilla.org/api/v5/addons/";
  const ALLOWED_HOSTS = new Set(["addons.mozilla.org", "addons.cdn.mozilla.net"]);
  const bodyEl = document.getElementById("fl-store-body");
  const errorEl = document.getElementById("fl-store-error");
  const searchEl = document.getElementById("fl-store-search");
  let query = "";
  let category = "";
  let page = 1;
  let results = [];
  let installed = new Map();

  function h(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.trim().startsWith("on")) el.addEventListener(k.trim().slice(2), v);
      else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const child of [].concat(children)) {
      if (child === null || child === undefined) continue;
      el.append(child.nodeType ? child : document.createTextNode(String(child)));
    }
    return el;
  }

  function assertHost(url) {
    const u = new URL(url);
    if (!ALLOWED_HOSTS.has(u.hostname)) throw new Error("Host not allowed");
    return u.href;
  }

  async function apiGet(path, params) {
    const url = new URL(BASE + path);
    for (const [k, v] of Object.entries(params)) {
      if (v !== "" && v !== null && v !== undefined) url.searchParams.set(k, v);
    }
    assertHost(url.href);
    const resp = await fetch(url.href, { credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", signal: AbortSignal.timeout(15000) });
    if (!resp.ok) throw new Error(`Store request failed (${resp.status})`);
    return resp.json();
  }

  function localized(value) {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value;
    if (typeof value === "object") return value["en-US"] || Object.values(value).find(v => typeof v === "string") || "";
    return String(value);
  }

  function normaliseSummary(r) {
    return {
      slug: r.slug,
      name: localized(r.name),
      author: r.authors && r.authors.length ? localized(r.authors[0].name) : "",
      summary: localized(r.summary) || "",
      icon: r.icons && (r.icons["64"] || r.icons["48"] || r.icons["32"]) || "",
      rating: r.ratings && Number.isFinite(r.ratings.average) ? r.ratings.average : null,
      count: r.ratings && Number.isFinite(r.ratings.count) ? r.ratings.count : 0,
      version: r.current_version ? r.current_version.version : "",
      url: r.url || "",
    };
  }

  function ratingText(item) {
    if (item.rating === null) return "";
    return `${item.rating.toFixed(1)} (${item.count.toLocaleString("en-US")})`;
  }

  async function loadInstalled() {
    installed = new Map();
    try {
      for (const a of await AddonManager.getAllAddons()) installed.set(a.id, a);
    } catch (_) {}
  }

  function setError(msg) {
    errorEl.textContent = "";
    if (msg) errorEl.append(h("div", { class: "fl-store-error" }, [h("span", { text: msg })]));
  }

  function makeCard(item) {
    const btn = h("button", { class: "fl-button", type: "button", text: "Install" });
    btn.classList.add("fl-primary");
    btn.addEventListener("click", async () => {
      btn.textContent = "Installing...";
      btn.disabled = true;
      setError("");
      try {
        const detail = await apiGet(`addon/${encodeURIComponent(item.slug)}/`);
        const file = detail.current_version && detail.current_version.file;
        if (!file || !file.url) throw new Error("No install file");
        assertHost(file.url);
        const inst = await AddonManager.getInstallForURL(file.url, { hash: file.hash, name: item.name, icons: { 48: item.icon }, version: detail.current_version.version });
        await inst.install();
        try {
          const { FlourishState } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishState.sys.mjs");
          await FlourishState.update(draft => {
            draft.extensionSlugs = draft.extensionSlugs && !Array.isArray(draft.extensionSlugs) ? draft.extensionSlugs : {};
            const id = inst.addon && inst.addon.id;
            if (id && item.slug) draft.extensionSlugs[id] = item.slug;
          });
        } catch (_) {}
        await loadInstalled();
        btn.textContent = "Installed";
        btn.classList.remove("fl-primary");
        btn.classList.add("fl-secondary");
        btn.disabled = true;
      } catch (e) {
        btn.disabled = false;
        btn.textContent = "Retry";
        setError("Installation failed.");
      }
    });
    let iconUrl = "";
    try { iconUrl = item.icon ? assertHost(item.icon) : ""; } catch (_) { iconUrl = ""; }
    const icon = iconUrl
      ? h("div", { class: "fl-store-icon" }, [h("img", { src: iconUrl, alt: "" })])
      : h("div", { class: "fl-store-icon", text: item.name.slice(0, 1).toUpperCase() });
    const title = h("button", { class: "fl-store-name", type: "button", text: item.name });
    title.addEventListener("click", () => openDetail(item));
    return h("article", { class: "fl-store-card" }, [
      h("div", { class: "fl-store-head" }, [
        icon,
        h("div", { style: "min-width:0;flex:1" }, [
          title,
          h("div", { class: "fl-store-author", text: item.author || item.slug }),
        ]),
      ]),
      h("div", { class: "fl-store-desc", text: item.summary }),
      h("div", { class: "fl-store-foot" }, [
        h("span", { class: "fl-store-meta", text: ratingText(item) }),
        btn,
      ]),
    ]);
  }

  function renderGrid({ append = false } = {}) {
    if (!append) bodyEl.textContent = "";
    let grid = bodyEl.querySelector(".fl-store-grid");
    if (!grid) {
      grid = h("div", { class: "fl-store-grid" });
      bodyEl.append(grid);
    }
    for (const item of results.slice(append ? Math.max(0, results.length - 24) : 0)) {
      grid.append(makeCard(item));
    }
    // Load more button
    let more = document.getElementById("fl-store-more");
    if (!results.length) {
      bodyEl.append(h("div", { class: "fl-empty" }, [
        h("h2", { text: "No extensions match your search" }),
        h("p", { text: "Try a shorter search or another category." }),
      ]));
      return;
    }
    if (!more) {
      more = h("div", { style: "display:flex;justify-content:center;margin-top:16px" }, [
        h("button", { class: "fl-button fl-secondary", id: "fl-store-more", type: "button", text: "Load more" }),
      ]);
      bodyEl.append(more);
      more.querySelector("button").addEventListener("click", () => { page++; search(false, true); });
    }
  }

  async function search(reset = true, append = false) {
    if (reset) { page = 1; results = []; }
    setError("");
    if (!append) {
      bodyEl.textContent = "";
      bodyEl.append(h("p", { class: "fl-status", text: "Loading extensions..." }));
    }
    try {
      const params = { q: query, app: "firefox", type: "extension", page_size: 24, page };
      if (category) params.category = category;
      const data = await apiGet("search/", params);
      const batch = (data.results || []).map(normaliseSummary);
      results = append ? [...results, ...batch] : batch;
      bodyEl.querySelector(".fl-status")?.remove();
      renderGrid({ append });
    } catch (e) {
      bodyEl.textContent = "";
      setError("");
      bodyEl.append(h("div", { class: "fl-empty" }, [
        h("h2", { text: "The extension store is unavailable" }),
        h("p", { text: "Check your connection and try again. Installed extensions still work." }),
        (() => {
          const b = h("button", { class: "fl-button fl-primary", type: "button", text: "Try again" });
          b.addEventListener("click", () => search(true));
          return b;
        })(),
      ]));
    }
  }

  async function openDetail(item) {
    bodyEl.textContent = "";
    setError("");
    bodyEl.append(h("p", { class: "fl-status", text: "Loading extension..." }));
    try {
      const detail = await apiGet(`addon/${encodeURIComponent(item.slug)}/`);
      const norm = normaliseSummary(detail);
      const item2 = { ...norm, description: localized(detail.description) || norm.summary };
      bodyEl.textContent = "";
      const back = h("button", { class: "fl-button fl-ghost", type: "button", text: "← Back to results" });
      back.addEventListener("click", () => search(true));
      const desc = h("div", { class: "fl-store-desc", style: "margin-top:12px" });
      desc.textContent = String(item2.description || "").replace(/<[^>]+>/g, " ").slice(0, 1200);
      bodyEl.append(h("div", { class: "fl-store-detail" }, [
        back,
        h("div", { class: "fl-store-head", style: "margin-top:12px" }, [
          item2.icon ? h("div", { class: "fl-store-icon" }, [h("img", { src: item2.icon, alt: "" })]) : h("div", { class: "fl-store-icon", text: item2.name.slice(0, 1) }),
          h("div", {}, [
            h("div", { class: "fl-page-title", style: "font-size:26px;line-height:32px", text: item2.name }),
            h("div", { class: "fl-store-author", text: `${item2.author} · ${item2.version}` }),
          ]),
        ]),
        desc,
        h("div", { class: "fl-section-label", text: "Permissions" }),
        h("div", { class: "fl-card" }, [
          h("div", { class: "fl-row" }, [h("div", { class: "fl-row-label", text: "Read and change data on the sites you allow" })]),
          h("div", { class: "fl-row" }, [h("div", { class: "fl-row-label", text: "Store data locally in your browser" })]),
        ]),
      ]));
    } catch (e) {
      bodyEl.textContent = "";
      setError("The extension details could not be loaded.");
    }
  }

  window.addEventListener("DOMContentLoaded", async () => {
    await loadInstalled();
    document.getElementById("fl-store-installed").addEventListener("click", () => openWindow(window, "extensions"));
    document.getElementById("fl-store-pills").addEventListener("click", ev => {
      const btn = ev.target.closest(".fl-pill");
      if (!btn) return;
      category = btn.dataset.cat || "";
      for (const p of document.querySelectorAll("#fl-store-pills .fl-pill")) p.setAttribute("aria-pressed", p === btn ? "true" : "false");
      search(true);
    });
    searchEl.addEventListener("keydown", ev => {
      if (ev.key === "Enter") {
        query = searchEl.value.trim();
        search(true);
      }
    });
    search(true);
  });
})();
