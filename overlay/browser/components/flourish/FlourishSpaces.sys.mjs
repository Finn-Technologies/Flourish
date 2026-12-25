// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Spaces: each Space maps to a stock ContextualIdentityService identity.
import { FlourishState } from "chrome://browser/content/flourish/FlourishState.sys.mjs";

const COLOR_MAP = {
  none: "grey", blue: "blue", teal: "turquoise", green: "green",
  amber: "yellow", violet: "purple", rose: "pink",
};
export const MAX_SPACES = 8;

function cis() {
  return ChromeUtils.importESModule("resource:///modules/ContextualIdentityService.sys.mjs").ContextualIdentityService;
}

export function getSpaces() {
  const state = FlourishState.get();
  const spaces = state.spaces || [];
  if (!spaces.length) {
    return [{ id: "personal", name: "Personal", color: "none", userContextId: null }];
  }
  return spaces;
}

export async function ensureIdentities() {
  const state = FlourishState.get();
  const spaces = state.spaces || [];
  if (!spaces.length) return spaces;
  let service;
  try { service = cis(); } catch (_) { return spaces; }
  let changed = false;
  const next = spaces.map(sp => {
    if (sp.userContextId && service.getPublicIdentityFromId(sp.userContextId)) return sp;
    try {
      const identity = service.create(sp.name, "fingerprint", COLOR_MAP[sp.color] || "grey");
      changed = true;
      return { ...sp, userContextId: identity.userContextId };
    } catch (_) {
      return sp;
    }
  });
  if (changed) {
    await FlourishState.update(d => { d.spaces = next; });
  }
  return next;
}

export async function createSpace(name, color = "none") {
  const trimmed = String(name || "").trim().slice(0, 24);
  if (!trimmed) throw new Error("A Space needs a name.");
  const state = FlourishState.get();
  if ((state.spaces || []).length >= MAX_SPACES) throw new Error("You can have up to 8 Spaces.");
  let service = null;
  try { service = cis(); } catch (_) {}
  let userContextId = null;
  if (service) {
    const identity = service.create(trimmed, "fingerprint", COLOR_MAP[color] || "grey");
    userContextId = identity.userContextId;
  }
  const space = { id: `space-${Date.now()}`, name: trimmed, color, userContextId };
  await FlourishState.update(d => { d.spaces = [...(d.spaces || []), space]; });
  return space;
}

export async function deleteSpace(id) {
  const state = FlourishState.get();
  const space = (state.spaces || []).find(s => s.id === id);
  if (!space) return;
  try {
    const service = cis();
    if (space.userContextId) service.remove(space.userContextId);
  } catch (_) {}
  await FlourishState.update(d => { d.spaces = (d.spaces || []).filter(s => s.id !== id); });
}

export function getCurrentSpace(win) {
  const spaces = getSpaces();
  const id = win && win.__flourishSpaceId;
  return spaces.find(s => s.id === id) || spaces[0];
}

export function setCurrentSpace(win, id) {
  const spaces = getSpaces();
  const space = spaces.find(s => s.id === id);
  if (!space) return;
  win.__flourishSpaceId = space.id;
  try { Services.obs.notifyObservers(win, "flourish-space-changed", space.id); } catch (_) {}
}

export function hookWindow(win) {
  if (!win || !win.gBrowser || win.gBrowser.__flourishSpacesHooked) return;
  win.gBrowser.__flourishSpacesHooked = true;
  const gb = win.gBrowser;
  const orig = gb.addTab.bind(gb);
  gb.addTab = function (uri, params = {}, ...rest) {
    try {
      if (params && typeof params === "object" && params.userContextId === undefined) {
        const space = getCurrentSpace(win);
        if (space && space.userContextId) {
          params = { ...params, userContextId: space.userContextId };
        }
      }
    } catch (_) {}
    return orig(uri, params, ...rest);
  };
}

export const FlourishSpaces = { getSpaces, ensureIdentities, createSpace, deleteSpace, getCurrentSpace, setCurrentSpace, hookWindow };
