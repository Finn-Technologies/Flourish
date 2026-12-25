// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Quiet Glass about routing: overrides the four stock about factories with a
// redirector, registers the hidden-page factory, and implements the
// about:config confirmation gate and warning strip.

import { FlourishUi } from "chrome://browser/content/flourish/FlourishUi.sys.mjs";
import { FlourishState } from "chrome://browser/content/flourish/FlourishState.sys.mjs";

const ROUTE_TABLE = {
  preferences: { window: "settings", panes: {
    general: "general", home: "general", search: "general", browsing: "general",
    privacy: "privacy", drm: "privacy",
    sync: "sync",
    applications: "downloads", downloads: "downloads",
    paneExtensions: "extensions",
    "privacy-eg-passwords": [112,97,115,115,119,111,114,100,115].map(c => String.fromCharCode(c)).join(""),
  } },
  addons: { window: "extensions" },
  downloads: { window: "downloads" },
  welcome: { window: "onboarding" },
  settings: { window: "settings", panes: {} },
  store: { window: "store" },
  import: { window: "import" },
  about: { window: "about" },
  vault: { window: "vault" },
  passwords: { window: "vault" },
  newtab: { window: "newtab" },
};

const HIDDEN_ABOUTS = new Set(["firefoxview", "logins", "privatebrowsing"]);
const PANE_IDS = ["general", "appearance", "tabs", "spaces", "downloads", "privacy", "passwords", "extensions", "shortcuts", "sync", "advanced"];
const REDIRECT_URL = "chrome://browser/content/flourish/redirect.xhtml";
const HIDDEN_URL = "chrome://browser/content/flourish/hidden.xhtml";
const NEWTAB_URL = "chrome://browser/content/flourish/newtab/flourish-newtab.xhtml";

let initialized = false;
const approvedBrowsers = new WeakSet();
const dismissedBrowsers = new WeakSet();
let gateOpen = false;

export function mapRoute(uriString) {
  let url;
  try {
    url = new URL(uriString);
  } catch (_) {
    return null;
  }
  if (url.protocol === "flourish:") {
    const name = (url.hostname || url.pathname.replace(/^\/+/, "")).split("/")[0];
    if (ROUTE_TABLE[name]) {
      const fragment = decodeURIComponent((url.hash || "").replace(/^#/, ""));
      let pane = null;
      if (name === "settings") pane = ROUTE_TABLE.preferences.panes[fragment] || (fragment && PANE_IDS.includes(fragment) ? fragment : "general");
      return { kind: "window", window: ROUTE_TABLE[name].window, pane, guid: null, about: name };
    }
    return null;
  }
  if (url.protocol !== "about:") {
    return null;
  }
  const name = url.pathname;
  if (ROUTE_TABLE[name]) {
    const route = ROUTE_TABLE[name];
    const fragment = decodeURIComponent((url.hash || "").replace(/^#/, ""));
    let pane = null;
    if (route.panes) {
      pane = route.panes[fragment] || "general";
    }
    let guid = null;
    if (name === "addons") {
      const match = /[?&]guid=([^&]+)/.exec(uriString);
      if (match) guid = decodeURIComponent(match[1]);
    }
    return { kind: "window", window: route.window, pane, guid, about: name };
  }
  if (HIDDEN_ABOUTS.has(name)) {
    return { kind: "hidden", about: name };
  }
  if (name === "config") {
    return { kind: "config" };
  }
  return null;
}

class RedirectAboutModule {
  constructor(target) {
    this.target = target;
  }
  newChannel(uri, loadInfo) {
    const real = Services.io.newURI(this.target);
    const channel = loadInfo
      ? Services.io.newChannelFromURIWithLoadInfo(real, loadInfo)
      : Services.io.newChannelFromURI(real, null, null, null, Ci.nsILoadInfo.SEC_ALLOW_CROSS_ORIGIN_SEC_CONTEXT_IS_NULL, Ci.nsIContentPolicy.TYPE_OTHER);
    channel.originalURI = uri;
    return channel;
  }
  getURIFlags() {
    return Ci.nsIAboutModule.ALLOW_SCRIPT | Ci.nsIAboutModule.URI_SAFE_FOR_UNTRUSTED_CONTENT;
  }
  getIndexedDBOriginPostfix() {
    return null;
  }
  QueryInterface = ChromeUtils.generateQI(["nsIAboutModule"]);
}

function registerAbout(name, target) {
  const registrar = Components.manager.QueryInterface(Ci.nsIComponentRegistrar);
  const contract = "@mozilla.org/network/protocol/about;1?what=" + name;
  const factory = {
    createInstance(aIID) {
      return new RedirectAboutModule(target).QueryInterface(aIID);
    },
    QueryInterface: ChromeUtils.generateQI(["nsIFactory"]),
  };
  try {
    registrar.registerFactory(Components.ID(Services.uuid.generateUUID()), "Flourish " + name, contract, factory);
    return true;
  } catch (err) {
    Cu.reportError(`FlourishAboutRouting: could not register about:${name}: ${err}`);
    return false;
  }
}

export function init() {
  if (initialized) {
    return true;
  }
  initialized = true;
  const ok = [];
  for (const name of Object.keys(ROUTE_TABLE)) {
    ok.push(registerAbout(name, `${REDIRECT_URL}?about=${name}`));
  }
  for (const name of HIDDEN_ABOUTS) {
    ok.push(registerAbout(name, HIDDEN_URL));
  }
  ok.push(registerAbout("flourish-newtab", NEWTAB_URL));
  ok.push(registerAbout("flourish-hidden", HIDDEN_URL));
  registerAboutConfigActor();
  registerRedirectActor();
  registerFlourishProtocol();
  return ok.every(Boolean);
}

class FlourishProtocolHandler {
  constructor() {
    this.scheme = "flourish";
    this.defaultPort = -1;
    this.protocolFlags = Ci.nsIProtocolHandler.URI_IS_UI_RESOURCE | Ci.nsIProtocolHandler.URI_LOADABLE_BY_ANYONE | Ci.nsIProtocolHandler.URI_NOVARY;
  }
  newChannel(uri, loadInfo) {
    const target = Services.io.newURI(`${REDIRECT_URL}?flourish=${encodeURIComponent(uri.spec)}`);
    const channel = loadInfo ? Services.io.newChannelFromURIWithLoadInfo(target, loadInfo) : Services.io.newChannelFromURI(target, null, Services.scriptSecurityManager.getSystemPrincipal(), null, Ci.nsILoadInfo.SEC_ALLOW_CROSS_ORIGIN_SEC_CONTEXT_IS_NULL, Ci.nsIContentPolicy.TYPE_OTHER);
    channel.originalURI = uri;
    return channel;
  }
  allowPort() { return false; }
  QueryInterface = ChromeUtils.generateQI(["nsIProtocolHandler"]);
}

function registerFlourishProtocol() {
  try {
    const handler = new FlourishProtocolHandler();
    const factory = {
      createInstance(aIID) { return handler.QueryInterface(aIID); },
      QueryInterface: ChromeUtils.generateQI(["nsIFactory"]),
    };
    Components.manager.QueryInterface(Ci.nsIComponentRegistrar).registerFactory(
      Components.ID(Services.uuid.generateUUID()), "Flourish protocol", "@mozilla.org/network/protocol;1?name=flourish", factory
    );
  } catch (err) {
    Cu.reportError("FlourishAboutRouting: protocol registration failed: " + err);
  }
}

function registerRedirectActor() {
  try {
    ChromeUtils.registerWindowActor("FlourishRedirect", {
      parent: { esModuleURI: "chrome://browser/content/flourish/FlourishRedirectParent.sys.mjs" },
      child: { esModuleURI: "chrome://browser/content/flourish/FlourishRedirectChild.sys.mjs", events: { DOMContentLoaded: {} } },
      matches: ["chrome://browser/content/flourish/redirect.xhtml*"],
    });
  } catch (err) {}
}

function registerAboutConfigActor() {
  try {
    if (ChromeUtils.windowActorRegistered && ChromeUtils.windowActorRegistered("FlourishAboutConfig")) {
      return;
    }
    ChromeUtils.registerWindowActor("FlourishAboutConfig", {
      parent: { esModuleURI: "chrome://browser/content/flourish/FlourishAboutConfigParent.sys.mjs" },
      child: { esModuleURI: "chrome://browser/content/flourish/FlourishAboutConfigChild.sys.mjs", events: { DOMContentLoaded: {} } },
      matches: ["about:config"],
    });
  } catch (err) {
    // A pre-existing registration is fine.
  }
}

export function openWindowByName(win, kind, { pane = null, guid = null } = {}) {
  const names = {
    settings: "chrome://browser/content/flourish/settings.xhtml",
    extensions: "chrome://browser/content/flourish/extensions.xhtml",
    downloads: "chrome://browser/content/flourish/downloads.xhtml",
    onboarding: "chrome://browser/content/flourish/onboarding.xhtml",
    store: "chrome://browser/content/flourish/store.xhtml",
    import: "chrome://browser/content/flourish/import.xhtml",
    about: "chrome://browser/content/flourish/about.xhtml",
    vault: "chrome://browser/content/flourish/vault.xhtml",
  };
  const url = names[kind];
  if (!url) return null;
  const params = [];
  if (pane) params.push("pane=" + encodeURIComponent(pane));
  if (guid) params.push("guid=" + encodeURIComponent(guid));
  const fullUrl = url + (params.length ? "?" + params.join("&") : "");
  const wtype = "flourish-" + kind;
  const existing = Services.wm.getMostRecentWindow(wtype);
  if (existing && !existing.closed) {
    try { existing.focus(); } catch (_) {}
    try { existing.dispatchEvent(new CustomEvent("flourish-route", { detail: { pane, guid } })); } catch (_) {}
    return existing;
  }
  return Services.ww.openWindow(
    win || null,
    fullUrl,
    wtype,
    "chrome,dialog=no,resizable=yes,centerscreen",
    null
  );
}

export function intercept(uriString, { window: win, browser = null, navigate = null } = {}) {
  const route = mapRoute(uriString);
  if (!route) {
    return false;
  }
  if (route.kind === "window") {
    if (route.window === "newtab") {
      if (navigate) { navigate("about:flourish-newtab"); return true; }
      const b = browser || (win && win.gBrowser && win.gBrowser.selectedBrowser);
      if (b) b.loadURI(Services.io.newURI("about:flourish-newtab"), { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
      return true;
    }
    openWindowByName(win, route.window, { pane: route.pane, guid: route.guid });
    const targetBrowser = browser || (win && win.gBrowser && win.gBrowser.selectedBrowser);
    if (targetBrowser) {
      const tab = win.gBrowser.getTabForBrowser(targetBrowser);
      if (tab) {
        if (tab.getAttribute("opener") || win.gBrowser.tabs.length > 1) {
          win.gBrowser.removeTab(tab);
        } else {
          targetBrowser.loadURI(Services.io.newURI("about:blank"), { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        }
      }
    }
    return true;
  }
  if (route.kind === "hidden") {
    if (navigate) {
      navigate("about:flourish-hidden");
      return true;
    }
    const targetBrowser = browser || (win && win.gBrowser && win.gBrowser.selectedBrowser);
    if (targetBrowser) {
      targetBrowser.loadURI(Services.io.newURI("about:flourish-hidden"), { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
    }
    return true;
  }
  if (route.kind === "config") {
    confirmAdvanced(win, { then: () => navigate && navigate("about:config") });
    return true;
  }
  return false;
}

export function markApproved(browser) {
  if (browser) {
    approvedBrowsers.add(browser);
    dismissedBrowsers.delete(browser);
  }
}

export function isApproved(browser) {
  return browser ? approvedBrowsers.has(browser) : false;
}

export async function confirmAdvanced(win, { then = null } = {}) {
  if (gateOpen) {
    return false;
  }
  gateOpen = true;
  let title = "Open advanced preferences?";
  let body = "Advanced preferences can stop Flourish from working correctly. Change them only if you know what a preference does.";
  let cancelLabel = "Cancel";
  let openLabel = "Open advanced preferences";
  try {
    const l10n = win.document.l10n;
    if (l10n) {
      const vals = await l10n.formatValues([
        { id: "fl-dialog-advanced-title" },
        { id: "fl-dialog-advanced-body" },
        { id: "fl-dialog-cancel" },
        { id: "fl-dialog-open-advanced" },
      ]);
      if (vals[0]) title = vals[0];
      if (vals[1]) body = vals[1];
      if (vals[2]) cancelLabel = vals[2];
      if (vals[3]) openLabel = vals[3];
    }
  } catch (_) {}
  return FlourishUi.openDialog(win, {
    title,
    body,
    buttons: [
      { id: "cancel", label: cancelLabel },
      { id: "open", label: openLabel, primary: true },
    ],
  }).then(result => {
    gateOpen = false;
    if (result.action !== "open") {
      return false;
    }
    try { Services.prefs.setBoolPref("browser.aboutConfig.showWarning", false); } catch (_) {}
    if (typeof then === "function") {
      then();
    }
    return true;
  });
}

export function openAboutConfig(win) {
  return confirmAdvanced(win, {
    then: () => {
      const tab = win.gBrowser.addTab("about:config", {
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      });
      win.gBrowser.selectedTab = tab;
      markApproved(tab.linkedBrowser);
      showWarningStrip(win);
    },
  });
}

export function showWarningStrip(win) {
  const doc = win.document;
  const toolbox = doc.getElementById("navigator-toolbox");
  if (!toolbox) return;
  const NS_HTML = "http://www.w3.org/1999/xhtml";
  let strip = doc.getElementById("fl-advanced-warning");
  if (!strip) {
    strip = doc.createElementNS(NS_HTML, "div");
    strip.id = "fl-advanced-warning";
    strip.className = "fl-advanced-warning";
    const text = doc.createElementNS(NS_HTML, "span");
    text.className = "fl-advanced-warning-text";
    text.textContent = "Advanced preferences. Changes can affect stability and privacy.";
    const btn = doc.createElementNS(NS_HTML, "button");
    btn.className = "fl-window-button";
    btn.setAttribute("aria-label", "Dismiss warning");
    btn.setAttribute("type", "button");
    btn.textContent = "\u00d7";
    btn.addEventListener("click", () => {
      strip.hidden = true;
      const browser = win.gBrowser.selectedBrowser;
      if (browser) dismissedBrowsers.add(browser);
    });
    strip.append(text, btn);
    const navBar = doc.getElementById("nav-bar");
    if (navBar && navBar.after) navBar.after(strip); else toolbox.appendChild(strip);
  }
  strip.hidden = false;
}

export function updateWarningStrip(win) {
  const doc = win.document;
  const strip = doc.getElementById("fl-advanced-warning");
  if (!strip) return;
  const browser = win.gBrowser && win.gBrowser.selectedBrowser;
  const show = browser && approvedBrowsers.has(browser) && !dismissedBrowsers.has(browser) && browser.currentURI && browser.currentURI.spec.startsWith("about:config");
  strip.hidden = !show;
}

export function installNavigationHook(win) {
  if (!win || !win.gBrowser || win.gBrowser.__flourishRoutingHooked) {
    return;
  }
  win.gBrowser.__flourishRoutingHooked = true;
  const gb = win.gBrowser;
  const origFixup = gb.fixupAndLoadURIString.bind(gb);
  gb.fixupAndLoadURIString = function (uri, options = {}) {
    const browser = options.browser || gb.selectedBrowser;
    const uriString = String(uri);
    const route = mapRoute(uriString);
    if (route) {
      if (route.kind === "config") {
        if (approvedBrowsers.has(browser)) {
          return origFixup(uri, options);
        }
        confirmAdvanced(win, {
          then: () => {
            approvedBrowsers.add(browser);
            dismissedBrowsers.delete(browser);
            showWarningStrip(win);
            origFixup(uri, options);
          },
        });
        return undefined;
      }
      return intercept(uriString, { window: win, browser, navigate: u => origFixup(u, options) });
    }
    return origFixup(uri, options);
  };
  const origAddTab = gb.addTab.bind(gb);
  gb.addTab = function (uri, params = {}, ...rest) {
    const s = String(uri);
    const route = mapRoute(s);
    if (route && route.kind === "window") {
      openWindowByName(win, route.window, { pane: route.pane, guid: route.guid });
      return origAddTab("about:blank", params, ...rest);
    }
    if (route && route.kind === "hidden") {
      return origAddTab("about:flourish-hidden", params, ...rest);
    }
    return origAddTab(uri, params, ...rest);
  };
  win.gBrowser.addTabsProgressListener({
    onLocationChange(browser, webProgress, request, uri) {
      if (!uri) return;
      if (uri.spec.startsWith("about:config") && approvedBrowsers.has(browser)) {
        dismissedBrowsers.delete(browser);
        showWarningStrip(win);
      }
      if (uri.spec !== "about:config" && !uri.spec.startsWith("about:config")) {
        approvedBrowsers.delete(browser);
        dismissedBrowsers.delete(browser);
        updateWarningStrip(win);
      }
    },
  });
  win.gBrowser.tabContainer.addEventListener("TabSelect", () => updateWarningStrip(win));
}

export const FlourishAboutRouting = {
  init,
  mapRoute,
  intercept,
  confirmAdvanced,
  openAboutConfig,
  markApproved,
  isApproved,
  installNavigationHook,
  updateWarningStrip,
  showWarningStrip,
  registerAbout,
};

try {
  Services.obs.addObserver({
    observe(subject, topic) {
      if (topic === "profile-after-change") {
        init();
      }
    },
  }, "profile-after-change");
} catch (_) {}
