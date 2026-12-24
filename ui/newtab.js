/* Flourish (FinnOS Browser) — Calm New Tab Script (MIT)
 * Local-only: no telemetry, no external requests, no sponsored tiles. */
(() => {
  "use strict";

  const DEFAULT_FAVORITES = [
    { label: "DuckDuckGo", url: "https://duckduckgo.com/" },
    { label: "Wikipedia", url: "https://www.wikipedia.org/" },
    { label: "GitHub", url: "https://github.com/" },
    { label: "FinnOS", url: "https://finn-os.org/" },
  ];

  function resolveInput(raw) {
    const q = (raw || "").trim();
    if (!q) return null;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(q)) return q;
    const looksLikeHost =
      !q.includes(" ") && (q.includes(".") || q === "localhost" || q.startsWith("localhost:"));
    if (looksLikeHost) return `https://${q}`;
    return `https://duckduckgo.com/?q=${encodeURIComponent(q)}`;
  }

  function initialLetter(label, url) {
    const src = (label || "").trim() || (url || "").replace(/^https?:\/\/(www\.)?/, "");
    return (src[0] || "F").toUpperCase();
  }

  function renderFavorites(items) {
    const grid = document.getElementById("nt-grid");
    if (!grid) return;
    grid.textContent = "";
    const list = (items && items.length ? items : DEFAULT_FAVORITES).slice(0, 4);
    for (const item of list) {
      if (!item || !item.url || !/^https?:\/\//i.test(item.url)) continue;
      const a = document.createElement("a");
      a.className = "nt-tile";
      a.href = item.url;
      a.title = item.url;

      const badge = document.createElement("span");
      badge.className = "nt-tile-badge";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = initialLetter(item.label, item.url);

      const label = document.createElement("span");
      label.className = "nt-tile-label";
      label.textContent = item.label || item.url;

      a.append(badge, label);
      grid.append(a);
    }
  }

  const form = document.getElementById("nt-search-form");
  const input = document.getElementById("nt-search-input");
  if (form && input) {
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const target = resolveInput(input.value);
      if (target) window.location.assign(target);
    });
  }

  renderFavorites(DEFAULT_FAVORITES);

  // If flourish-launcher exported user pins to chrome/newtab-pins.json, show them.
  fetch("newtab-pins.json")
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (Array.isArray(data) && data.length > 0) {
        renderFavorites(data);
      }
    })
    .catch(() => {
      // Keep calm defaults when no pin export is present.
    });
})();
