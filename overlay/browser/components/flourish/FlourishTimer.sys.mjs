// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Auto-close timer: per-window Map<tab, {deadline, timerId}>, chunked setTimeout.
import { FlourishUi } from "chrome://browser/content/flourish/FlourishUi.sys.mjs";

const timersByWindow = new Map();

function mapFor(win) {
  if (!timersByWindow.has(win)) timersByWindow.set(win, new Map());
  return timersByWindow.get(win);
}
function fmt(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  return `${Math.ceil(s / 60)} min`;
}
function updateLabel(tab, entry) {
  if (!tab) return;
  if (!entry) {
    tab.removeAttribute("data-fl-timer");
    return;
  }
  tab.setAttribute("data-fl-timer", fmt(entry.deadline - Date.now()));
}
function arm(win, tab, entry) {
  const check = () => {
    const map = mapFor(win);
    if (map.get(tab) !== entry) return;
    const left = entry.deadline - Date.now();
    updateLabel(tab, entry);
    if (left <= 0) {
      map.delete(tab);
      try { win.gBrowser.removeTab(tab); } catch (_) {}
      return;
    }
    entry.timerId = win.setTimeout(check, Math.min(60000, left));
  };
  entry.timerId = win.setTimeout(check, Math.min(60000, entry.deadline - Date.now()));
}

export function getTimer(win, tab) {
  return mapFor(win).get(tab) || null;
}
export function setTimer(win, tab, minutes) {
  clearTimer(win, tab);
  const deadline = Date.now() + Math.round(minutes * 60000);
  const entry = { deadline, timerId: null };
  mapFor(win).set(tab, entry);
  arm(win, tab, entry);
  updateLabel(tab, entry);
}
export function clearTimer(win, tab) {
  const map = mapFor(win);
  const entry = map.get(tab);
  if (entry) {
    if (entry.timerId) win.clearTimeout(entry.timerId);
    map.delete(tab);
  }
  updateLabel(tab, null);
}
export function clearAll(win) {
  const map = mapFor(win);
  for (const [tab, entry] of map) {
    if (entry.timerId) win.clearTimeout(entry.timerId);
    updateLabel(tab, null);
  }
  map.clear();
}
export function promptTimer(win, tab) {
  return FlourishUi.openDialog(win, {
    title: "Auto-close timer",
    body: "Close this tab after a set time. Enter minutes.",
    input: { placeholder: "15", value: "15" },
    enterConfirms: true,
    buttons: [
      { id: "cancel", label: "Cancel" },
      { id: "set", label: "Set timer", primary: true },
    ],
  }).then(res => {
    if (res.action !== "set") return;
    const minutes = Math.max(1, Math.min(600, Number(res.value) || 0));
    if (!minutes) return;
    setTimer(win, tab, minutes);
  });
}
export function initWindow(win) {
  try { win.addEventListener("unload", () => clearAll(win), { once: true }); } catch (_) {}
}
export const FlourishTimer = { getTimer, setTimer, clearTimer, clearAll, promptTimer, initWindow };
