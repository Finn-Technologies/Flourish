// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Quiet Glass chrome glue: toolbar buttons, application menu, sidebar header
// for the vertical strip, and the single-instance utility window opener.

import { FlourishState } from "chrome://browser/content/flourish/FlourishState.sys.mjs";
import { FlourishUi } from "chrome://browser/content/flourish/FlourishUi.sys.mjs";
import { FlourishSpaces } from "chrome://browser/content/flourish/FlourishSpaces.sys.mjs";
import { FlourishTimer } from "chrome://browser/content/flourish/FlourishTimer.sys.mjs";

const HTML_NS = "http://www.w3.org/1999/xhtml";
const XUL_NS = "http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul";

export const WINDOW_URLS = {
  settings: "chrome://browser/content/flourish/settings.xhtml",
  downloads: "chrome://browser/content/flourish/downloads.xhtml",
  extensions: "chrome://browser/content/flourish/extensions.xhtml",
  store: "chrome://browser/content/flourish/store.xhtml",
  onboarding: "chrome://browser/content/flourish/onboarding.xhtml",
  vault: "chrome://browser/content/flourish/" + "vault.xhtml",
  import: "chrome://browser/content/flourish/import.xhtml",
  about: "chrome://browser/content/flourish/about.xhtml",
};

export const ICONS = {
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"/></svg>',
  extensions: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h3a2 2 0 0 1 2 2v1h2a2 2 0 0 1 2 2v3h1a2 2 0 0 1 0 4h-1v3a2 2 0 0 1-2 2h-3v-1a2 2 0 0 0-4 0v1H6a2 2 0 0 1-2-2v-3h1a2 2 0 0 0 0-4H4V9a2 2 0 0 1 2-2h3V6a2 2 0 0 0 0-2Z"/></svg>',
  store: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16l-1 10H5L4 9Zm4 0V7a4 4 0 0 1 8 0v2"/></svg>',
  settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9A7 7 0 0 0 15 5.3L14.7 3h-5.4L9 5.3a7 7 0 0 0-1.6 1.5L5 5.9 3 9.3l2 1.5a7 7 0 0 0 0 2.4L3 14.7l2 3.4 2.4-.9A7 7 0 0 0 9 18.7l.3 2.3h5.4l.3-2.3a7 7 0 0 0 1.6-1.5l2.4.9 2-3.4-2-1.5c.07-.4.1-.8.1-1.2Z"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/></svg>',
  spaces: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="2.5"/><circle cx="16" cy="8" r="2.5"/><circle cx="8" cy="16" r="2.5"/><circle cx="16" cy="16" r="2.5"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.2-4.2"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  bookmarks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M7 4h10v16l-5-3-5 3V4Z"/></svg>',
  window: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16"/></svg>',
  tab: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 8a2 2 0 0 1 2-2h5l2 2h5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/></svg>',
};

function makeIcon(doc, name) {
  const span = doc.createElementNS(HTML_NS, "span");
  span.className = "fl-icon";
  span.innerHTML = ICONS[name] || ICONS.tab;
  return span;
}

export function openWindow(win, kind, params = "") {
  const url = WINDOW_URLS[kind];
  if (!url) {
    throw new Error(`Unknown Flourish window: ${kind}`);
  }
  const windowName = `flourish-${kind}${params ? `-${params}` : ""}`;
  const features = "chrome,dialog=no,resizable=yes,centerscreen";
  const existing = Services.wm.getMostRecentWindow(windowName);
  if (existing && !existing.closed) {
    try {
      existing.focus();
    } catch (_) {}
    return existing;
  }
  return Services.ww.openWindow(
    win,
    url,
    windowName,
    features,
    null
  );
}

export function openAboutConfigGate(win) {
  return FlourishUi.openDialog(win, {
    title: "Open advanced preferences?",
    body: "Advanced preferences can stop Flourish from working correctly. Change them only if you know what a preference does.",
    buttons: [
      { id: "cancel", label: "Cancel" },
      { id: "open", label: "Open advanced preferences", primary: true },
    ],
  }).then(async result => {
    if (result.action !== "open") {
      return false;
    }
    try {
      Services.prefs.setBoolPref("browser.aboutConfig.showWarning", false);
    } catch (_) {}
    const tab = win.gBrowser.addTab("about:config", {
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
    });
    win.gBrowser.selectedTab = tab;
    return true;
  });
}

export function buildAppMenuItems(win) {
  const state = FlourishState.get();
  const shortcuts = state.shortcuts || {};
  const layout = state.layout;
  const open = (kind, params) => () => openWindow(win, kind, params);
  const items = [
     { type: "item", id: "new-tab", l10nId: "fl-menu-new-tab", label: "New tab", icon: ICONS.plus, shortcut: shortcuts.newTab || "Ctrl+T", onActivate: () => win.BrowserCommands ? win.BrowserCommands.openTab() : win.gBrowser.addTab("about:blank") },
     { type: "item", id: "new-window", l10nId: "fl-menu-new-window", label: "New window", icon: ICONS.window, shortcut: shortcuts.newWindow || "Ctrl+N", onActivate: () => OpenBrowserWindow() },
     { type: "item", id: "new-private-window", l10nId: "fl-menu-new-private-window", label: "New private window", icon: ICONS.window, shortcut: shortcuts.newPrivateWindow || "Ctrl+Shift+P", onActivate: () => OpenBrowserWindow({ private: true }) },
    { type: "separator" },
     { type: "item", id: "bookmarks", l10nId: "fl-menu-bookmarks", label: "Bookmarks", icon: ICONS.bookmarks, onActivate: () => { try { win.PlacesCommandHook?.showPlacesOrganizer("BookmarksToolbar"); } catch (_) {} } },
     { type: "item", id: "history", l10nId: "fl-menu-history", label: "History", icon: ICONS.history, onActivate: () => { try { win.gBrowser.addTab("about:history", { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }); } catch (_) { try { win.gBrowser.addTab("about:history"); } catch (_) {} } } },
     { type: "item", id: "downloads", l10nId: "fl-menu-downloads", label: "Downloads", icon: ICONS.download, shortcut: shortcuts.openDownloads || "Ctrl+J", onActivate: open("downloads") },
     { type: "item", id: "extensions", l10nId: "fl-menu-extensions", label: "Extensions", icon: ICONS.extensions, onActivate: open("extensions") },
     { type: "item", id: "store", l10nId: "fl-menu-store", label: "Extension Store", icon: ICONS.store, onActivate: open("store") },
  ];
  if ((layout === "top" || layout === "compact") && Array.isArray(state.folders) && state.folders.length) {
    items.push({ type: "label", label: "Folders" });
    state.folders.forEach((folder, i) => {
      items.push({
        type: "item",
        id: `folder-${folder.id}`,
        label: folder.name,
        icon: ICONS.folder,
        shortcut: String(folder.members ? folder.members.length : 0),
        onActivate: () => {
          for (const m of folder.members || []) {
            win.gBrowser.addTab(m.url, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
          }
        },
      });
    });
  }
  items.push(
    { type: "separator" },
     { type: "item", id: "settings", l10nId: "fl-menu-settings", label: "Settings", icon: ICONS.settings, onActivate: open("settings") },
     { type: "item", id: "about", l10nId: "fl-menu-about", label: "About Flourish", icon: ICONS.info, onActivate: () => FlourishUi.openDialog(win, {
      title: "Flourish Browser",
      body: "Experimental build. Uses the Gecko engine, version " + Services.appinfo.version + ".",
      buttons: [{ id: "close", label: "Close", primary: true }],
    }) }
  );
  return items;
}

export async function openAppMenu(win, anchor) {
  const items = buildAppMenuItems(win);
  try {
    const l10n = win.document.l10n;
    if (l10n) {
      const idItems = items.filter(i => i && i.l10nId);
      if (idItems.length) {
        const values = await l10n.formatValues(idItems.map(i => ({ id: i.l10nId })));
        idItems.forEach((item, idx) => {
          if (values[idx]) item.label = values[idx];
        });
      }
    }
  } catch (_) {}
  return FlourishUi.openMenu(win, anchor, items, { id: "fl-app-menu" });
}

function createToolbarButton(doc, id, icon, label, onClick) {
  const btn = doc.createElementNS(XUL_NS, "toolbarbutton");
  btn.id = id;
  btn.className = "toolbarbutton-1 chromeclass-toolbar-additional fl-toolbar-button";
  btn.setAttribute("label", label);
  btn.setAttribute("tooltiptext", label);
  btn.setAttribute("tabindex", "0");
  btn.setAttribute("data-fl-icon", icon);
  const inner = doc.createElementNS(XUL_NS, "image");
  inner.className = "toolbarbutton-icon fl-toolbar-icon";
  inner.setAttribute("src", `chrome://browser/content/flourish/icons/${icon}.svg`);
  btn.appendChild(inner);
  btn.addEventListener("command", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    onClick(btn);
  });
  btn.addEventListener("click", ev => {
    if (btn.dataset.flClicked === "1") {
      return;
    }
    btn.dataset.flClicked = "1";
    setTimeout(() => delete btn.dataset.flClicked, 0);
  });
  return btn;
}

export function injectToolbar(win) {
  const doc = win.document;
  const navBar = doc.getElementById("nav-bar");
  if (!navBar || doc.getElementById("fl-menu-button")) {
    return;
  }
  const stockMenu = doc.getElementById("PanelUI-menu-button");
  if (stockMenu) {
    stockMenu.setAttribute("hidden", "true");
  }
  const stockExt = doc.getElementById("unified-extensions-button");
  if (stockExt) {
    stockExt.setAttribute("hidden", "true");
  }
  const container = doc.getElementById("nav-bar-customization-target") || navBar;
  const makeButton = (id, icon, label, onClick) => {
    const btn = createToolbarButton(doc, id, icon, label, onClick);
    container.appendChild(btn);
    return btn;
  };
  makeButton("fl-downloads-button", "download", "Downloads", () => openWindow(win, "downloads"));
  makeButton("fl-extensions-button", "extensions", "Extensions", () => openWindow(win, "extensions"));
  makeButton("fl-menu-button", "menu", "Menu", anchor => { openAppMenu(win, anchor).catch(() => {}); });
}

export function injectSidebarExtras(win) {
  const doc = win.document;
  if (doc.getElementById("fl-sidebar-header")) {
    return;
  }
  const sidebarMain = doc.getElementById("sidebar-main") || doc.querySelector("sidebar-main");
  if (!sidebarMain) {
    return;
  }
  const header = doc.createElementNS(HTML_NS, "div");
  header.id = "fl-sidebar-header";
  header.className = "fl-sidebar-header";
  const space = FlourishSpaces.getCurrentSpace(win);
  const spaceBtn = doc.createElementNS(HTML_NS, "button");
  spaceBtn.className = "fl-sidebar-row fl-space-switcher";
  const dot = doc.createElementNS(HTML_NS, "span");
  dot.className = `fl-space-dot fl-space-${space.color || "none"}`;
  const spaceLabel = doc.createElementNS(HTML_NS, "span");
  spaceLabel.className = "fl-sidebar-row-label";
  spaceLabel.textContent = space.name || "Personal";
  spaceBtn.append(dot, spaceLabel);
  spaceBtn.addEventListener("click", () => {
    FlourishUi.openMenu(win, spaceBtn, [{ type: "header", label: "Spaces" }, { type: "item", label: space.name, checked: true }], { id: "fl-spaces-menu" });
  });
  header.appendChild(spaceBtn);
  const tabsRow = doc.createElementNS(HTML_NS, "button");
  tabsRow.className = "fl-sidebar-row fl-tabs-search-row";
  const tabsIcon = doc.createElementNS(HTML_NS, "span");
  tabsIcon.className = "fl-sidebar-icon fl-mask-icon";
  tabsIcon.style.setProperty("--fl-icon-url", 'url("chrome://browser/content/flourish/icons/search.svg")');
  tabsIcon.style.backgroundColor = "currentColor";
  const tabsLabel = doc.createElementNS(HTML_NS, "span");
  tabsLabel.className = "fl-sidebar-row-label";
  tabsLabel.textContent = "Tabs";
  tabsRow.append(tabsIcon, tabsLabel);
  header.appendChild(tabsRow);
  let searchWrap = null;
  tabsRow.addEventListener("click", () => {
    if (searchWrap) {
      searchWrap.remove();
      searchWrap = null;
      for (const tab of win.gBrowser.tabs) tab.style.removeProperty("display");
      return;
    }
    searchWrap = doc.createElementNS(HTML_NS, "input");
    searchWrap.className = "fl-input fl-tab-search";
    searchWrap.placeholder = "Search tabs";
    searchWrap.style.width = "100%";
    searchWrap.addEventListener("input", () => {
      const q = searchWrap.value.trim().toLowerCase();
      for (const tab of win.gBrowser.tabs) {
        const text = `${tab.label || ""} ${tab.linkedBrowser?.currentURI?.spec || ""}`.toLowerCase();
        tab.style.display = !q || text.includes(q) ? "" : "none";
      }
    });
    header.insertBefore(searchWrap, tabsRow.nextSibling);
    searchWrap.focus();
  });
  sidebarMain.insertBefore(header, sidebarMain.firstChild);
}

function updateSidebarSpaceLabel(win) {
  const header = win.document.getElementById("fl-sidebar-header");
  if (!header) return;
  const space = FlourishSpaces.getCurrentSpace(win);
  const label = header.querySelector(".fl-space-switcher .fl-sidebar-row-label");
  const dot = header.querySelector(".fl-space-switcher .fl-space-dot");
  if (label) label.textContent = space.name;
  if (dot) dot.className = "fl-space-dot fl-space-" + (space.color || "none");
}

export function installTabContextMenu(win) {
  if (win.__flourishTabMenuInstalled) return;
  win.__flourishTabMenuInstalled = true;
  win.document.addEventListener("contextmenu", ev => {
    const tabEl = ev.target && ev.target.closest ? ev.target.closest("tab, .tabbrowser-tab") : null;
    if (!tabEl) return;
    const tab = [...win.gBrowser.tabs].find(t => t === tabEl || t.contains(tabEl));
    if (!tab) return;
    ev.preventDefault();
    ev.stopPropagation();
    const gb = win.gBrowser;
    const items = [
      { type: "item", id: "new-right", label: "New tab to the right", onActivate: () => gb.addTab("about:blank", { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() }) },
      { type: "item", id: "reload", label: "Reload", onActivate: () => { gb.selectedTab = tab; try { gb.reloadTab(tab); } catch (_) { tab.linkedBrowser.reload(); } } },
      { type: "item", id: "duplicate", label: "Duplicate", onActivate: () => { try { gb.duplicateTab(tab); } catch (_) {} } },
      { type: "item", id: "pin", label: tab.pinned ? "Unpin tab" : "Pin tab", onActivate: () => { gb.selectedTab = tab; try { gb.pinTab(tab); } catch (_) {} } },
      { type: "item", id: "timer", label: "Auto-close timer...", icon: ICONS.timer, onActivate: () => FlourishTimer.promptTimer(win, tab) },
      { type: "item", id: "folder", label: "Add tab to folder...", icon: ICONS.folder, onActivate: async () => {
        const res = await FlourishUi.openDialog(win, { title: "Add tab to folder", body: "Name a folder for this tab.", input: { placeholder: "Folder name", value: "" }, enterConfirms: true, buttons: [{ id: "cancel", label: "Cancel" }, { id: "add", label: "Add", primary: true }] });
        if (res.action !== "add" || !res.value || !res.value.trim()) return;
        const name = res.value.trim().slice(0, 24);
        const url = tab.linkedBrowser.currentURI.spec;
        const title = tab.label || url;
        await FlourishState.update(d => {
          d.folders = Array.isArray(d.folders) ? d.folders : [];
          let folder = d.folders.find(f => f.name === name);
          if (!folder) {
            if (d.folders.length >= 20) return;
            folder = { id: "folder-" + Date.now(), name, members: [] };
            d.folders.push(folder);
          }
          if (!folder.members.some(m => m.url === url) && folder.members.length < 12) {
            folder.members.push({ url, title, memberIndex: folder.members.length });
          }
        });
        try { SessionStore.setCustomTabValue(tab, "flourish-folder", name); } catch (_) {}
        FlourishUi.showToast(win, { message: `Added to folder ${name}.` });
      } },
      { type: "item", id: "move-window", label: "Move to new window", onActivate: () => { gb.selectedTab = tab; try { gb.replaceTabWithWindow(tab); } catch (_) {} } },
      { type: "separator" },
      { type: "item", id: "close", label: "Close tab", onActivate: () => gb.removeTab(tab) },
      { type: "item", id: "close-other", label: "Close other tabs", onActivate: () => { for (const t of [...gb.tabs]) if (t !== tab) gb.removeTab(t); } },
      { type: "item", id: "close-right", label: "Close tabs to the right", onActivate: () => { let seen = false; for (const t of [...gb.tabs]) { if (t === tab) { seen = true; continue; } if (seen) gb.removeTab(t); } } },
    ];
    FlourishUi.openMenu(win, tabEl, items, { id: "fl-tab-menu" });
  }, true);
}

export function injectSidebarDock(win) {
  const doc = win.document;
  const isSide = (win.document.documentElement.getAttribute("data-flourish-layout") || FlourishState.get().layout) === "side";
  const old = doc.getElementById("fl-sidebar-dock");
  if (!isSide) {
    if (old) old.remove();
    return;
  }
  if (old) return;
  const dock = doc.createElementNS(HTML_NS, "div");
  dock.id = "fl-sidebar-dock";
  dock.className = "fl-sidebar-dock";
  const make = (icon, label, fn) => {
    const b = doc.createElementNS(HTML_NS, "button");
    b.className = "fl-sidebar-dock-button";
    b.title = label;
    b.setAttribute("aria-label", label);
    const img = doc.createElementNS(HTML_NS, "img");
    img.src = `chrome://browser/content/flourish/icons/${icon}.svg`;
    img.width = 16; img.height = 16; img.alt = "";
    b.append(img);
    b.addEventListener("click", fn);
    return b;
  };
  const ublockAddon = doc.getElementById("fl-ublock-button");
  dock.append(
    make("download", "Downloads", () => openWindow(win, "downloads")),
    make("extensions", "Extensions", () => openWindow(win, "extensions")),
    make("ublock", "uBlock Origin", () => {
      const ev = new Event("command");
      const btn = doc.getElementById("fl-ublock-button");
      if (btn) btn.dispatchEvent(ev);
    }),
    make("menu", "Menu", btn => openAppMenu(win, btn).catch(() => {}))
  );
  doc.documentElement.appendChild(dock);
  for (const id of ["fl-downloads-button", "fl-extensions-button", "fl-ublock-button", "fl-menu-button"]) {
    const b = doc.getElementById(id);
    if (b) b.style.display = "none";
  }
}

export function initWindowChrome(win) {
  try {
    injectToolbar(win);
  } catch (err) {
    Cu.reportError(`Flourish toolbar: ${err}`);
  }
  try {
    injectSidebarExtras(win);
  } catch (err) {
    Cu.reportError(`Flourish sidebar: ${err}`);
  }
  try {
    installTabContextMenu(win);
  } catch (err) {
    Cu.reportError(`Flourish tab menu: ${err}`);
  }
  try { injectSidebarDock(win); } catch (_) {}
}

export const FlourishChrome = {
  WINDOW_URLS,
  ICONS,
  openWindow,
  openAppMenu,
  openAboutConfigGate,
  buildAppMenuItems,
  initWindowChrome,
};
