// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Bundled uBlock Origin: installs the signed XPI from distribution/flourish on
// first run and exposes a Quiet Glass toolbar button that opens its dashboard.
import { FlourishUi } from "chrome://browser/content/flourish/FlourishUi.sys.mjs";

const UBO_ID = "uBlock0@raymondhill.net";

function distributionDir() {
  try {
    const greDir = Services.dirsvc.get("GreD", Ci.nsIFile);
    return PathUtils.join(greDir.path, "distribution", "flourish");
  } catch (_) {
    return null;
  }
}

export async function findManifest() {
  const dir = distributionDir();
  if (!dir) return null;
  const manifestPath = PathUtils.join(dir, "ublock-origin.manifest.json");
  try {
    if (!(await IOUtils.exists(manifestPath))) return null;
    const manifest = JSON.parse(await IOUtils.readUTF8(manifestPath));
    return { dir, manifest, xpiPath: PathUtils.join(dir, manifest.file) };
  } catch (_) {
    return null;
  }
}

export async function ensureUBlock() {
  try {
    const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
    const existing = await AddonManager.getAddonByID(UBO_ID);
    if (existing) return existing;
    const info = await findManifest();
    if (!info) return null;
    const file = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    file.initWithPath(info.xpiPath);
    if (!file.exists()) return null;
    const install = await AddonManager.getInstallForFile(file, "application/x-xpinstall");
    await install.install();
    return await AddonManager.getAddonByID(UBO_ID);
  } catch (err) {
    Cu.reportError("FlourishBundled: uBlock install failed: " + err);
    return null;
  }
}

export function openUBlockDashboard(win) {
  try {
    const policy = WebExtensionPolicy.getByID(UBO_ID);
    if (!policy) {
      FlourishUi.showToast(win, { message: "uBlock Origin is not installed." });
      return;
    }
    const url = policy.getURL("dashboard.html");
    win.gBrowser.addTab(url, { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
  } catch (err) {
    Cu.reportError("FlourishBundled: " + err);
  }
}

export async function injectUBlockButton(win) {
  const doc = win.document;
  if (doc.getElementById("fl-ublock-button")) return;
  if (!doc.getElementById("nav-bar-customization-target")) return;
  const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
  const addon = await AddonManager.getAddonByID(UBO_ID);
  if (!addon) return;
  const btn = doc.createElementNS("http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul", "toolbarbutton");
  btn.id = "fl-ublock-button";
  btn.className = "toolbarbutton-1 fl-toolbar-button fl-ublock-button";
  btn.setAttribute("label", "uBlock Origin");
  btn.setAttribute("tooltiptext", "uBlock Origin");
  btn.setAttribute("data-fl-accent", "true");
  const img = doc.createElementNS("http://www.mozilla.org/keymaster/gatekeeper/there.is.only.xul", "image");
  img.className = "toolbarbutton-icon fl-toolbar-icon";
  img.setAttribute("src", "chrome://browser/content/flourish/icons/ublock.svg");
  btn.appendChild(img);
  btn.addEventListener("command", () => openUBlockDashboard(win));
  const container = doc.getElementById("nav-bar-customization-target");
  const anchor = doc.getElementById("fl-split-button") || doc.getElementById("fl-downloads-button");
  container.insertBefore(btn, anchor || null);
}

export async function initBundled(win) {
  await ensureUBlock();
  await injectUBlockButton(win);
}

export const FlourishBundled = { ensureUBlock, injectUBlockButton, initBundled, openUBlockDashboard };
