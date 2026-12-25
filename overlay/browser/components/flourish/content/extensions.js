// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors
(function () {
  const { FlourishUi } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishUi.sys.mjs");
  const { openWindow } = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishChrome.sys.mjs");
  const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");

  const listEl = document.getElementById("fl-ext-list");
  const detailEl = document.getElementById("fl-ext-detail");
  const errorEl = document.getElementById("fl-ext-error");
  const searchEl = document.getElementById("fl-ext-search");
  let addons = [];
  let selectedId = null;
  let search = "";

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

  function iconFor(addon) {
    const url = addon.iconURL || "";
    if (url) return h("img", { src: url, alt: "", width: 24, height: 24 });
    return h("img", { src: "chrome://browser/content/flourish/icons/extensions.svg", width: 16, height: 16, alt: "" });
  }

  function filtered() {
    const q = search.toLowerCase();
    return addons.filter(a => !q || a.name.toLowerCase().includes(q) || (a.description || "").toLowerCase().includes(q));
  }

  function renderList() {
    listEl.textContent = "";
    const items = filtered();
    if (!items.length) {
      listEl.append(h("div", { class: "fl-empty" }, [
        h("h2", { text: search ? "No extensions match your search." : "No extensions installed" }),
        h("p", { text: search ? "Try a shorter search." : "Add one from the store or install a signed .xpi file." }),
      ]));
      if (search) {
        const b = h("button", { class: "fl-button fl-ghost", type: "button", text: "Clear search" });
        b.addEventListener("click", () => { search = ""; searchEl.value = ""; renderList(); });
        listEl.querySelector(".fl-empty").append(b);
      }
      return;
    }
    for (const addon of items) {
      const toggle = h("button", { class: "fl-toggle", role: "switch", "aria-checked": addon.isActive ? "true" : "false", "aria-label": addon.name + " enabled" });
      toggle.addEventListener("click", async ev => {
        ev.stopPropagation();
        try {
          if (addon.isActive) await addon.disable();
          else await addon.enable();
        } catch (e) {
          FlourishUi.showToast(window, { message: "Could not change this extension." });
        }
        await reload();
      });
      const row = h("div", { class: "fl-ext-row" + (addon.id === selectedId ? " fl-selected" : ""), role: "listitem", tabindex: "0" }, [
        h("div", { class: "fl-ext-tile" }, [iconFor(addon)]),
        h("div", { class: "fl-ext-main" }, [
          h("div", { class: "fl-ext-name", text: addon.name }),
          h("div", { class: "fl-ext-summary", text: addon.description || addon.version }),
        ]),
        toggle,
      ]);
      row.addEventListener("click", () => { selectedId = addon.id; renderList(); renderDetail(); });
      row.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); selectedId = addon.id; renderList(); renderDetail(); } });
      listEl.append(row);
    }
  }

  const PRIVATE_BROWSING_PERM = "internal:privateBrowsingAllowed";
  let extensionPermissions = null;
  function getExtensionPermissions() {
    if (!extensionPermissions) {
      extensionPermissions = ChromeUtils.importESModule("resource://gre/modules/ExtensionPermissions.sys.mjs").ExtensionPermissions;
    }
    return extensionPermissions;
  }

  async function privateAllowed(addon) {
    try {
      const p = await getExtensionPermissions().get(addon.id);
      return !!p && p.permissions.includes(PRIVATE_BROWSING_PERM);
    } catch (_) { return false; }
  }

  async function renderDetail() {
    detailEl.textContent = "";
    const addon = addons.find(a => a.id === selectedId) || addons[0];
    if (!addon) {
      detailEl.append(h("div", { class: "fl-empty" }, [
        h("h2", { text: "No extension selected" }),
        h("p", { text: "Choose an extension on the left to see its details." }),
      ]));
      return;
    }
    selectedId = addon.id;
    const allowed = await privateAllowed(addon);
    const perms = [];
    const up = addon.userPermissions || {};
    for (const p of up.permissions || []) perms.push(p);
    for (const o of up.origins || []) perms.push(o === "<all_urls>" ? "Read and change data on all sites" : o);
    const permCard = h("div", { class: "fl-card", style: "margin-top:12px" }, []);
    for (const p of perms.slice(0, 20)) {
      permCard.append(h("div", { class: "fl-row" }, [
        h("span", { class: "fl-row-icon" }, [h("img", { src: "chrome://browser/content/flourish/icons/lock.svg", width: 16, height: 16, alt: "" })]),
        h("div", { class: "fl-row-main" }, [h("div", { class: "fl-row-label", text: String(p) })]),
      ]));
    }
    if (!perms.length) permCard.append(h("div", { class: "fl-row" }, [h("div", { class: "fl-row-label", text: "No extra permissions requested." })]));

    const privToggle = h("button", { class: "fl-toggle", role: "switch", "aria-checked": allowed ? "true" : "false", "aria-label": "Run in Private Windows" });
    privToggle.addEventListener("click", async () => {
      try {
        const EP = getExtensionPermissions();
        const emitter = addon.policy && addon.policy.extension ? addon.policy.extension : null;
        if (allowed) {
          await EP.remove(addon.id, { permissions: [PRIVATE_BROWSING_PERM], origins: [] }, emitter);
        } else {
          await EP.add(addon.id, { permissions: [PRIVATE_BROWSING_PERM], origins: [] }, emitter);
        }
        if (addon.isActive) await addon.reload();
      } catch (e) {
        FlourishUi.showToast(window, { message: "Could not change private window access." });
      }
      renderDetail();
    });

    const removeBtn = h("button", { class: "fl-button fl-destructive", type: "button", text: "Remove" });
    removeBtn.addEventListener("click", async () => {
      const ok = await FlourishUi.confirmDialog(window, {
        title: `Remove ${addon.name}?`,
        body: "Its data will be deleted from this profile. You can install it again later.",
        confirmLabel: "Remove",
        destructive: true,
      });
      if (!ok) return;
      try { await addon.uninstall(); } catch (e) { FlourishUi.showToast(window, { message: "Could not remove this extension." }); }
      await reload();
    });
    const copyId = h("button", { class: "fl-button fl-ghost", type: "button", text: "Copy ID" });
    copyId.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(addon.id);
        FlourishUi.showToast(window, { message: "Extension ID copied." });
      } catch (_) {
        try {
          const helper = Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper);
          helper.copyString(addon.id);
          FlourishUi.showToast(window, { message: "Extension ID copied." });
        } catch (_) {}
      }
    });
    const actions = h("div", { class: "fl-ext-actions" }, [removeBtn, copyId]);
    detailEl.append(
      h("div", { class: "fl-ext-detail-head" }, [
        h("div", { class: "fl-ext-tile" }, [iconFor(addon)]),
        h("div", {}, [
          h("div", { class: "fl-ext-detail-title", text: addon.name }),
          h("div", { class: "fl-ext-summary", text: `${addon.version}${addon.creator ? " · " + addon.creator.name : ""}` }),
        ]),
      ]),
      h("p", { class: "fl-ext-detail-desc", text: addon.description || "" }),
      h("div", { class: "fl-section-label", text: "Permissions" }),
      permCard,
      h("div", { class: "fl-card", style: "margin-top:12px" }, [
        h("div", { class: "fl-row two-line" }, [
          h("div", { class: "fl-row-main" }, [
            h("div", { class: "fl-row-label", text: "Run in Private Windows" }),
            h("div", { class: "fl-row-helper", text: "Off by default." }),
          ]),
          h("div", { class: "fl-trailing" }, [privToggle]),
        ]),
      ]),
      actions
    );
  }

  async function reload() {
    addons = (await AddonManager.getAllAddons())
      .filter(a => a.type === "extension" && a.id !== "webcompat@mozilla.org")
      .sort((a, b) => a.name.localeCompare(b.name));
    if (!selectedId && addons.length) selectedId = addons[0].id;
    renderList();
    await renderDetail();
  }

  async function installFromFile() {
    const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window, "Install add-on from file", Ci.nsIFilePicker.modeOpen);
    fp.appendFilter("Extensions", "*.xpi");
    fp.open(async rv => {
      if (rv !== Ci.nsIFilePicker.returnOK || !fp.file) return;
      try {
        const install = await AddonManager.getInstallForFile(fp.file, "application/x-xpinstall", null, false);
        await install.install();
        errorEl.textContent = "";
        await reload();
      } catch (e) {
        errorEl.textContent = "";
        errorEl.append(h("div", { class: "fl-store-error" }, [h("span", { text: "That file could not be installed. Only signed extensions from addons.mozilla.org are accepted." })]));
      }
    });
  }

  window.addEventListener("DOMContentLoaded", async () => {
    document.getElementById("fl-ext-search").addEventListener("input", ev => { search = ev.target.value.trim(); renderList(); });
    document.getElementById("fl-ext-install-file").addEventListener("click", installFromFile);
    try {
      await reload();
    } catch (e) {
      Cu.reportError(e);
      listEl.textContent = "Extensions are unavailable.";
    }
  });
})();
