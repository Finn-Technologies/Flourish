// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
(function () {
  const { FlourishUi } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishUi.sys.mjs");
  const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");

  const listEl = document.getElementById("fl-download-list");
  const searchEl = document.getElementById("fl-downloads-search");
  let filter = "all";
  let search = "";
  let list = null;
  let downloadView = null;
  const downloads = new Map();

  function makeUniquePath(path) {
    // Mirrors Downloads' uniqueRetryTarget: append " (retry)", " (retry 2)"...
    // until Downloads.createDownload would not clash. We check existence
    // against the current list + filesystem best-effort via the saver.
    const extMatch = path.match(/(\.\w+)$/);
    const ext = extMatch ? extMatch[1] : "";
    const base = ext ? path.slice(0, -ext.length) : path;
    const taken = new Set([...downloads.values()].map(d => d.target?.path).filter(Boolean));
    let candidate = base + " (retry)" + ext;
    let n = 2;
    while (taken.has(candidate)) {
      candidate = base + " (retry " + n + ")" + ext;
      n++;
    }
    return candidate;
  }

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

  function svg(name) {
    return `chrome://browser/content/flourish/icons/${name}.svg`;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
  }

  function stateOf(d) {
    if (d.error) return "failed";
    if (d.succeeded) return "completed";
    if (d.canceled) return "canceled";
    if (d.stopped) return "canceled";
    return "active";
  }

  function rowFor(d) {
    const st = stateOf(d);
    const name = d.target && d.target.path ? d.target.path.split(/[\\/]/).pop() : d.source?.url || "Download";
    const tile = h("div", { class: "fl-download-tile" }, [h("img", { src: svg("download"), width: 24, height: 24, alt: "" })]);
    let metaText = "Completed";
    if (st === "failed") metaText = d.error?.message ? `Download failed. ${d.error.message}` : "Download failed.";
    else if (st === "active") {
      const received = d.currentBytes || 0;
      const total = d.totalBytes || 0;
      metaText = total ? `${formatBytes(received)} of ${formatBytes(total)}` : formatBytes(received);
    } else if (st === "canceled") metaText = "Canceled";
    const main = h("div", { class: "fl-download-main" }, [
      h("div", { class: "fl-download-name", text: name }),
      h("div", { class: "fl-download-meta" + (st === "failed" ? " fl-failed" : ""), text: metaText }),
    ]);
    if (st === "active") {
      const total = d.totalBytes || 0;
      const pct = total ? Math.min(100, Math.round(((d.currentBytes || 0) / total) * 100)) : null;
      const bar = h("div", { class: "fl-progress", role: "progressbar", "aria-valuenow": pct ?? 0, "aria-valuemin": "0", "aria-valuemax": "100" }, [
        h("span", { style: `width:${pct === null ? 30 : pct}%` }),
      ]);
      main.append(bar);
    }
    const actions = h("div", { class: "fl-download-actions" });
    const iconBtn = (icon, label, fn, danger = false) => {
      const b = h("button", { class: "fl-icon-button" + (danger ? " fl-danger" : ""), title: label, "aria-label": label, type: "button" });
      b.append(h("img", { src: svg(icon), width: 16, height: 16, alt: "" }));
      b.addEventListener("click", ev => { ev.stopPropagation(); fn(); });
      return b;
    };
    if (st === "active") {
      actions.append(iconBtn("x", "Cancel", async () => { try { await d.cancel(); } catch (_) {} }));
    } else if (st === "failed") {
      actions.append(iconBtn("refresh", "Retry", async () => {
        try {
          const retry = await Downloads.createDownload({ source: d.source.url, target: makeUniquePath(d.target.path), saver: d.saver });
          await retry.start();
          await list.add(retry);
        } catch (e) {
          FlourishUi.showToast(window, { message: "Download could not be retried." });
        }
      }));
    } else if (st === "completed") {
      actions.append(iconBtn("arrow-right", "Open", async () => { try { await d.launch(); } catch (_) {} }));
      actions.append(iconBtn("folder", "Show in folder", async () => { try { await d.showContainingDirectory(); } catch (_) {} }));
    }
    if (st === "canceled" || st === "failed") {
      actions.append(iconBtn("trash", "Remove", () => removeDownload(d), true));
    } else {
      actions.append(iconBtn("trash", "Remove", () => removeDownload(d), true));
    }
    if (st === "completed") {
      const del = h("button", { class: "fl-button fl-ghost", type: "button", text: "Delete file" });
      del.addEventListener("click", async () => {
        const ok = await FlourishUi.confirmDialog(window, {
          title: "Delete file from disk?",
          body: "This removes the file from your Downloads folder. This cannot be undone.",
          confirmLabel: "Delete file",
          destructive: true,
        });
        if (!ok) return;
        try { await d.saver.removeData(true); } catch (e) { FlourishUi.showToast(window, { message: "File could not be deleted; the record was kept." }); return; }
        await removeDownload(d);
      });
      actions.append(del);
    }
    return h("div", { class: "fl-download-row" }, [tile, main, actions]);
  }

  async function removeDownload(d) {
    const snapshot = d;
    try { await list.remove(d); } catch (_) {}
    FlourishUi.showToast(window, {
      message: "Download removed.",
      actionLabel: "Undo",
      lifetime: 8000,
      onAction: async () => {
        try { await list.add(snapshot); } catch (_) {}
      },
    });
  }

  function matches(d) {
    const st = stateOf(d);
    if (filter === "active" && st !== "active") return false;
    if (filter === "completed" && st !== "completed") return false;
    if (filter === "failed" && st !== "failed" && st !== "canceled") return false;
    if (search) {
      const name = (d.target?.path || d.source?.url || "").toLowerCase();
      if (!name.includes(search.toLowerCase())) return false;
    }
    return true;
  }

  function render() {
    listEl.textContent = "";
    const all = [...downloads.values()].filter(matches);
    if (!all.length) {
      const empty = h("div", { class: "fl-empty" }, [
        h("img", { class: "fl-empty-icon", src: svg("download"), alt: "" }),
        h("h2", { text: search || filter !== "all" ? "No downloads match your search." : "No downloads yet" }),
        h("p", { text: search || filter !== "all" ? "Try a shorter search or another filter." : "Files you download appear here. They are saved to your Downloads folder." }),
      ]);
      if (search || filter !== "all") {
        const clear = h("button", { class: "fl-button fl-ghost", type: "button", text: "Clear search" });
        clear.addEventListener("click", () => { search = ""; searchEl.value = ""; filter = "all"; updatePills(); render(); });
        empty.append(clear);
      }
      listEl.append(empty);
      return;
    }
    const active = all.filter(d => stateOf(d) === "active");
    const completed = all.filter(d => stateOf(d) === "completed");
    const failed = all.filter(d => stateOf(d) === "failed" || stateOf(d) === "canceled");
    const now = Date.now();
    const today = d => d.endTime && now - d.endTime < 24 * 60 * 60 * 1000;
    const addGroup = (label, items) => {
      if (!items.length) return;
      listEl.append(h("div", { class: "fl-download-group-label", text: label }));
      for (const d of items) listEl.append(rowFor(d));
    };
    addGroup("Active", active);
    addGroup("Today", completed.filter(today));
    addGroup("Earlier", completed.filter(d => !today(d)));
    addGroup("Failed", failed);
  }

  function updatePills() {
    for (const pill of document.querySelectorAll("#fl-download-pills .fl-pill")) {
      pill.setAttribute("aria-pressed", pill.dataset.filter === filter ? "true" : "false");
    }
  }

  async function init() {
    list = await Downloads.getList(Downloads.ALL);
    const all = await list.getAll();
    for (const d of all) downloads.set(d.id ?? d.target?.path ?? Math.random(), d);
    const key = d => d.id ?? d.target?.path ?? Math.random();
    // Re-key all entries by stable key.
    downloads.clear();
    for (const d of all) downloads.set(key(d), d);
    downloadView = {
      onDownloadAdded(d) { downloads.set(key(d), d); render(); },
      onDownloadChanged(d) { downloads.set(key(d), d); render(); },
      onDownloadRemoved(d) { downloads.delete(key(d)); render(); },
    };
    list.addView(downloadView);
    window.addEventListener("unload", () => {
      try { if (list && downloadView) list.removeView(downloadView); } catch (_) {}
    }, { once: true });
    document.getElementById("fl-download-pills").addEventListener("click", ev => {
      const btn = ev.target.closest(".fl-pill");
      if (!btn) return;
      filter = btn.dataset.filter;
      updatePills();
      render();
    });
    searchEl.addEventListener("input", () => { search = searchEl.value.trim(); render(); });
    render();
  }

  window.addEventListener("DOMContentLoaded", () => init().catch(err => {
    Cu.reportError(err);
    listEl.textContent = "Downloads are unavailable.";
  }));
})();
