/* Flourish (FinnOS Browser) — Download Manager UI Preview (MIT)
 * Real downloads are backed exclusively by Firefox Downloads.sys.mjs. */
(() => {
  "use strict";

  const items = [
    {
      id: "d1",
      name: "finnos-sdk-docs-2026.pdf",
      domain: "finn-os.org",
      size: "18.4 MB",
      received: "11.8 MB",
      progress: 64,
      speed: "4.2 MB/s · 2s left",
      state: "downloading",
      path: "~/Downloads/finnos-sdk-docs-2026.pdf",
    },
    {
      id: "d2",
      name: "archive-sample.tar.xz",
      domain: "example.org",
      size: "92.0 MB",
      received: "31.2 MB",
      progress: 34,
      speed: "Paused",
      state: "paused",
      path: "~/Downloads/archive-sample.tar.xz",
    },
    {
      id: "d3",
      name: "browser-check-script.sh",
      domain: "unverified.example",
      size: "14 KB",
      received: "14 KB",
      progress: 100,
      speed: "Awaiting security decision",
      state: "security-pending",
      path: "~/Downloads/browser-check-script.sh",
    },
    {
      id: "d4",
      name: "fixel-display-ofl.zip",
      domain: "github.com",
      size: "2.1 MB",
      received: "2.1 MB",
      progress: 100,
      speed: "Completed",
      state: "completed",
      path: "~/Downloads/fixel-display-ofl.zip",
    },
    {
      id: "d5",
      name: "nightly-snapshot.iso",
      domain: "mirror.example.org",
      size: "612 MB",
      received: "120 MB",
      progress: 20,
      speed: "Network interrupted",
      state: "failed",
      path: "~/Downloads/nightly-snapshot.iso",
    },
  ];

  let activeFilter = "all";
  let query = "";
  let pendingDeleteId = null;

  const activeGroup = document.getElementById("dl-active-group");
  const recentGroup = document.getElementById("dl-recent-group");
  const activeList = document.getElementById("dl-active-list");
  const recentList = document.getElementById("dl-recent-list");
  const emptyEl = document.getElementById("dl-empty");
  const dialog = document.getElementById("dl-delete-dialog");
  const deleteMsg = document.getElementById("dl-delete-msg");

  function isActiveState(state) {
    return state === "downloading" || state === "paused" || state === "security-pending";
  }

  function makeBtn(label, onClick, extraClass = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `dl-btn is-sm${extraClass ? " " + extraClass : ""}`;
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function renderRow(item) {
    const row = document.createElement("article");
    row.className = "dl-row";

    const top = document.createElement("div");
    top.className = "dl-row-top";

    const meta = document.createElement("div");
    meta.className = "dl-file-meta";
    const name = document.createElement("span");
    name.className = "dl-filename";
    name.textContent = item.name;
    const detail = document.createElement("span");
    detail.className = "dl-detail";
    detail.textContent = `${item.domain} · ${item.received} / ${item.size} · ${item.speed}`;
    meta.append(name, detail);

    const pill = document.createElement("span");
    pill.className = "dl-pill";
    pill.dataset.state = item.state;
    pill.textContent = item.state.replace("-", " ");
    top.append(meta, pill);
    row.append(top);

    if (item.state === "downloading" || item.state === "paused") {
      const barWrap = document.createElement("div");
      barWrap.className = "dl-progress";
      const bar = document.createElement("div");
      bar.className = "dl-progress-bar";
      bar.style.width = `${item.progress}%`;
      barWrap.append(bar);
      row.append(barWrap);
    }

    const actions = document.createElement("div");
    actions.className = "dl-row-actions";
    if (item.state === "downloading") {
      actions.append(
        makeBtn("Pause", () => { item.state = "paused"; item.speed = "Paused"; render(); }),
        makeBtn("Cancel", () => { item.state = "cancelled"; item.speed = "Cancelled"; render(); })
      );
    } else if (item.state === "paused") {
      actions.append(
        makeBtn("Resume", () => { item.state = "downloading"; item.speed = "3.4 MB/s"; render(); }),
        makeBtn("Cancel", () => { item.state = "cancelled"; item.speed = "Cancelled"; render(); })
      );
    } else if (item.state === "security-pending") {
      actions.append(
        makeBtn("Keep (reviewed)", () => { item.state = "completed"; item.speed = "Completed"; render(); }),
        makeBtn("Remove from list", () => removeFromList(item.id))
      );
    } else if (item.state === "completed") {
      actions.append(
        makeBtn("Copy path", async () => {
          try { await navigator.clipboard.writeText(item.path); } catch (_) {}
        }),
        makeBtn("Remove from list", () => removeFromList(item.id)),
        makeBtn("Delete file…", () => askDeleteFile(item), "is-danger")
      );
    } else {
      actions.append(
        makeBtn("Retry", () => { item.state = "downloading"; item.progress = 15; item.speed = "Retrying…"; render(); }),
        makeBtn("Remove from list", () => removeFromList(item.id))
      );
    }
    row.append(actions);
    return row;
  }

  function removeFromList(id) {
    const idx = items.findIndex((i) => i.id === id);
    if (idx >= 0) items.splice(idx, 1);
    render();
  }

  function askDeleteFile(item) {
    pendingDeleteId = item.id;
    if (deleteMsg) {
      deleteMsg.textContent = `Permanently delete "${item.name}" from disk? This cannot be undone. Use "Remove from list" to keep the file.`;
    }
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
  }

  function matches(item) {
    const q = query.trim().toLowerCase();
    if (q && !item.name.toLowerCase().includes(q) && !item.domain.toLowerCase().includes(q)) return false;
    if (activeFilter === "active") return isActiveState(item.state);
    if (activeFilter === "completed") return item.state === "completed";
    if (activeFilter === "failed") return item.state === "failed" || item.state === "cancelled";
    return true;
  }

  function render() {
    const filtered = items.filter(matches);
    const active = filtered.filter((i) => isActiveState(i.state));
    const recent = filtered.filter((i) => !isActiveState(i.state));

    if (activeList) {
      activeList.textContent = "";
      active.forEach((i) => activeList.append(renderRow(i)));
    }
    if (recentList) {
      recentList.textContent = "";
      recent.forEach((i) => recentList.append(renderRow(i)));
    }
    if (activeGroup) activeGroup.hidden = active.length === 0;
    if (recentGroup) recentGroup.hidden = recent.length === 0;
    if (emptyEl) emptyEl.hidden = filtered.length > 0;
  }

  document.getElementById("dl-search")?.addEventListener("input", (ev) => {
    query = ev.target.value || "";
    render();
  });

  document.querySelectorAll(".dl-filter").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.dataset.filter || "all";
      document.querySelectorAll(".dl-filter").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
      });
      render();
    });
  });

  document.getElementById("dl-clear-completed")?.addEventListener("click", () => {
    for (let i = items.length - 1; i >= 0; i -= 1) {
      if (items[i].state === "completed") items.splice(i, 1);
    }
    render();
  });

  const surface = document.getElementById("dl-surface");
  const modeBtn = document.getElementById("dl-mode-toggle");
  modeBtn?.addEventListener("click", () => {
    const compact = surface?.classList.toggle("is-compact");
    if (modeBtn) modeBtn.textContent = compact ? "Full page view" : "Compact popover view";
  });

  document.getElementById("dl-delete-cancel")?.addEventListener("click", () => {
    pendingDeleteId = null;
    dialog?.close();
  });
  document.getElementById("dl-delete-confirm")?.addEventListener("click", () => {
    if (pendingDeleteId) removeFromList(pendingDeleteId);
    pendingDeleteId = null;
    dialog?.close();
  });

  render();
})();
