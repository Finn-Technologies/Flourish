// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// FlourishState v2: single owner of Quiet Glass settings and feature state.
// One promise queue per profile, atomic writes (temp file + rename), validation
// on every read and write, and preservation of unknown keys for forward compat.

const SCHEMA_VERSION = 2;
const STATE_FILE = "flourish-state.json";
const LEGACY_RELATIVE = ".config/finn/flourish-state.json";

const LAYOUTS = ["top", "side", "compact"];
const THEMES = ["system", "light", "dark"];
const TRANSPARENCY = ["auto", "on", "off"];
const SPACE_COLORS = ["none", "blue", "teal", "green", "amber", "violet", "rose"];
const RETENTION = [0, 7, 30];
const MAX_SPACES = 8;
const MAX_FOLDERS = 20;

export const DEFAULTS = Object.freeze({
  version: SCHEMA_VERSION,
  layout: "top",
  theme: "system",
  reduceTransparency: "auto",
  accentColor: "#6746E8",
  accentColor2: "#12B5C9",
  gradientAccent: true,
  chromeOpacity: 85,
  glassBlur: 35,
  ambientTint: 12,
  newtab: { clean: true },
  homepage: { mode: "newtab", url: "" },
  suggestions: false,
  spacesEnabled: true,
  spaces: [],
  folders: [],
  pins: [],
  tabs: { closeOnInactive: false },
  splitView: { rememberSizes: true, openLinksInActivePane: false },
  downloads: { retentionDays: 30, showWindowOnStart: true },
  drmEnabled: true,
  passwords: { enabled: true, clearClipboard: true },
  searchEngineName: "",
  extensionSlugs: {},
  activeSpace: "",
  shortcuts: {},
  sync: { connected: false, folder: "", lastSync: 0 },
  onboardingCompletedAt: 0,
  onboardingSkipped: false,
  onboardingVersion: 0,
  migratedLayout: null,
  migratedFromBridgeAt: null,
});

let statePath = null;
let current = null;
let queue = Promise.resolve();
let initialized = false;
const listeners = new Map();
let observerRegistered = false;

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function asBool(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

function asString(value, fallback, maxLength = 2048) {
  if (typeof value !== "string") {
    return fallback;
  }
  const s = value.trim();
  if (s.length > maxLength) {
    return s.slice(0, maxLength);
  }
  return s;
}

function asEnum(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function asHexColor(value, fallback) {
  return /^#[0-9a-fA-F]{6}$/.test(String(value || "")) ? String(value) : fallback;
}

function clampNum(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function asHttpsUrl(value) {
  const s = asString(value, "", 2048);
  if (!s) {
    return "";
  }
  try {
    const url = new URL(s);
    if (url.protocol === "https:" || url.protocol === "http:") {
      return url.href;
    }
  } catch (_) {}
  return "";
}

function cleanSpace(raw, index) {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const name = asString(raw.name, "", 24).slice(0, 24).trim();
  if (!name) {
    return null;
  }
  return {
    id: asString(raw.id, `space-${index + 1}`, 64) || `space-${index + 1}`,
    name,
    color: asEnum(raw.color, SPACE_COLORS, "none"),
    userContextId:
      Number.isInteger(raw.userContextId) && raw.userContextId > 0
        ? raw.userContextId
        : null,
  };
}

function cleanFolder(raw, index) {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const name = asString(raw.name, "", 24).slice(0, 24).trim();
  if (!name) {
    return null;
  }
  const members = Array.isArray(raw.members) ? raw.members.slice(0, 12) : [];
  return {
    id: asString(raw.id, `folder-${index + 1}`, 64) || `folder-${index + 1}`,
    name,
    members: members
      .filter(m => m && typeof m === "object")
      .map(m => ({
        url: asHttpsUrl(m.url),
        title: asString(m.title, "", 200),
        memberIndex: Number.isInteger(m.memberIndex) ? m.memberIndex : 0,
      }))
      .filter(m => m.url),
  };
}

function cleanPin(raw) {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const url = asHttpsUrl(raw.url);
  if (!url) {
    return null;
  }
  return {
    label: asString(raw.label, "", 64),
    url,
  };
}

function cleanShortcuts(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") {
    return out;
  }
  for (const [command, accel] of Object.entries(raw)) {
    if (typeof command === "string" && typeof accel === "string" && accel.length <= 64) {
      out[command] = accel;
    }
  }
  return out;
}

/** Validate and normalise a raw state object, preserving unknown top-level keys. */

function cleanExtensionSlugs(value) {
  const out = {};
  if (Array.isArray(value)) {
    // Migration: legacy array of ids/slugs becomes id -> id entries.
    for (const s of value) {
      if (typeof s === "string" && s) out[s] = s;
    }
    return out;
  }
  if (value && typeof value === "object") {
    let n = 0;
    for (const [k, v] of Object.entries(value)) {
      if (n >= 50) break;
      if (typeof k === "string" && k && typeof v === "string" && v) {
        out[k.slice(0, 128)] = v.slice(0, 128);
        n++;
      }
    }
  }
  return out;
}

export function validateState(raw, previous = null) {
  const input = raw && typeof raw === "object" ? raw : {};
  const base = previous && typeof previous === "object" ? previous : {};
  const merged = { ...base, ...input };
  const out = {
    version: SCHEMA_VERSION,
    layout: asEnum(merged.layout, LAYOUTS, DEFAULTS.layout),
    theme: asEnum(merged.theme, THEMES, DEFAULTS.theme),
    reduceTransparency: asEnum(
      merged.reduceTransparency,
      TRANSPARENCY,
      DEFAULTS.reduceTransparency
    ),
    accentColor: asHexColor(merged.accentColor, DEFAULTS.accentColor),
    accentColor2: asHexColor(merged.accentColor2, DEFAULTS.accentColor2),
    gradientAccent: asBool(merged.gradientAccent, DEFAULTS.gradientAccent),
    chromeOpacity: Math.round(clampNum(merged.chromeOpacity, 40, 100, DEFAULTS.chromeOpacity)),
    glassBlur: Math.round(clampNum(merged.glassBlur, 0, 60, DEFAULTS.glassBlur)),
    ambientTint: Math.round(clampNum(merged.ambientTint, 0, 60, DEFAULTS.ambientTint)),
    newtab: {
      clean: asBool(merged.newtab?.clean, DEFAULTS.newtab.clean),
    },
    homepage: {
      mode: asEnum(merged.homepage?.mode, ["newtab", "custom"], "newtab"),
      url: asHttpsUrl(merged.homepage?.url),
    },
    suggestions: asBool(merged.suggestions, DEFAULTS.suggestions),
    spacesEnabled: asBool(merged.spacesEnabled, DEFAULTS.spacesEnabled),
    spaces: Array.isArray(merged.spaces)
      ? merged.spaces
          .map(cleanSpace)
          .filter(Boolean)
          .slice(0, MAX_SPACES)
      : [],
    folders: Array.isArray(merged.folders)
      ? merged.folders
          .map(cleanFolder)
          .filter(Boolean)
          .slice(0, MAX_FOLDERS)
      : [],
    pins: Array.isArray(merged.pins) ? merged.pins.map(cleanPin).filter(Boolean).slice(0, 10) : [],
    tabs: { closeOnInactive: asBool(merged.tabs?.closeOnInactive, false) },
    splitView: {
      rememberSizes: asBool(merged.splitView?.rememberSizes, true),
      openLinksInActivePane: asBool(merged.splitView?.openLinksInActivePane, false),
    },
    downloads: {
      retentionDays: RETENTION.includes(Number(merged.downloads?.retentionDays))
        ? Number(merged.downloads.retentionDays)
        : DEFAULTS.downloads.retentionDays,
      showWindowOnStart: asBool(merged.downloads?.showWindowOnStart, true),
    },
    drmEnabled: asBool(merged.drmEnabled, DEFAULTS.drmEnabled),
    passwords: {
      enabled: asBool(merged.passwords?.enabled, true),
      clearClipboard: asBool(merged.passwords?.clearClipboard, true),
    },
    searchEngineName: asString(merged.searchEngineName, "", 64),
    extensionSlugs: cleanExtensionSlugs(merged.extensionSlugs),
    activeSpace: asString(merged.activeSpace, "", 64),
    shortcuts: cleanShortcuts(merged.shortcuts),
    sync: {
      connected: asBool(merged.sync?.connected, false),
      folder: asString(merged.sync?.folder, "", 1024),
      lastSync: Number.isFinite(merged.sync?.lastSync) ? merged.sync.lastSync : 0,
    },
    onboardingCompletedAt: Number.isFinite(merged.onboardingCompletedAt)
      ? merged.onboardingCompletedAt
      : 0,
    onboardingSkipped: asBool(merged.onboardingSkipped, false),
    onboardingVersion: Number.isFinite(merged.onboardingVersion)
      ? merged.onboardingVersion
      : 0,
    migratedLayout: ["classic", "sidebar", "compact", "top", "side"].includes(merged.migratedLayout) ? merged.migratedLayout : null,
    migratedFromBridgeAt:
      typeof merged.migratedFromBridgeAt === "string" ? merged.migratedFromBridgeAt : null,
  };
  // Unknown-key preservation for forward compatibility.
  for (const key of Object.keys(merged)) {
    if (!(key in out)) {
      out[key] = clone(merged[key]);
    }
  }
  return out;
}

function stateFile() {
  if (statePath) {
    return statePath;
  }
  let profileDir = "";
  try {
    profileDir = PathUtils.profileDir || "";
  } catch (_) {}
  if (!profileDir) {
    profileDir = Services.dirsvc.get("ProfD", Ci.nsIFile).path;
  }
  return PathUtils.join(profileDir, STATE_FILE);
}

function legacyStateFile() {
  let home = "";
  try {
    home = PathUtils.homeDir || "";
  } catch (_) {}
  if (!home) {
    try {
      home = Services.dirsvc.get("Home", Ci.nsIFile).path;
    } catch (_) {}
  }
  if (!home) {
    return null;
  }
  return PathUtils.join(home, ...LEGACY_RELATIVE.split("/"));
}

/** Map a 0.9.x bridge state object into the v2 shape. */
export function migrateLegacyState(raw) {
  const legacy = raw && typeof raw === "object" ? raw : {};
  const layoutMap = { classic: "top", sidebar: "side", compact: "compact" };
  const mappedLayout = layoutMap[legacy.layout] || "top";
  const themeMap = { system: "system", light: "light", dark: "dark" };
  const spaces = Array.isArray(legacy.spaces)
    ? legacy.spaces
        .map((name, i) =>
          typeof name === "string"
            ? { id: `space-${i + 1}`, name: name.slice(0, 24), color: "none", userContextId: null }
            : null
        )
        .filter(Boolean)
    : [];
  const folders = Array.isArray(legacy.folders) ? legacy.folders : [];
  const pins = Array.isArray(legacy.pins) ? legacy.pins : [];
  return validateState({
    layout: mappedLayout,
    theme: themeMap[legacy.scheme] || "system",
    reduceTransparency: legacy.reduceTransparency || "auto",
    drmEnabled: legacy.drmEnabled !== false,
    spaces,
    folders,
    pins,
    homepage:
      typeof legacy.homepage === "string" && legacy.homepage
        ? { mode: "custom", url: legacy.homepage }
        : { mode: "newtab", url: "" },
    suggestions: legacy.searchSuggestions === true,
    searchEngineName: typeof legacy.engine === "string" ? legacy.engine : "",
    migratedLayout: ["classic", "sidebar", "compact"].includes(legacy.layout) ? legacy.layout : mapLegacyLayout(legacy.layout),
    migratedFromBridgeAt: new Date().toISOString(),
  });
}

function mapLegacyLayout(layout) {
  if (layout === "classic") {
    return "top";
  }
  if (layout === "sidebar") {
    return "side";
  }
  return null;
}

function logWarning(message) {
  try {
    if (typeof Cu !== "undefined" && Cu.reportError) {
      Cu.reportError(`FlourishState: ${message}`);
    } else {
      dump(`FlourishState: ${message}\n`);
    }
  } catch (_) {}
}

async function readJsonFile(path) {
  if (!path) {
    return { exists: false, value: null, corrupt: false };
  }
  if (!(await IOUtils.exists(path))) {
    return { exists: false, value: null, corrupt: false };
  }
  try {
    const text = await IOUtils.readUTF8(path);
    return { exists: true, value: JSON.parse(text), corrupt: false };
  } catch (_) {
    return { exists: true, value: null, corrupt: true };
  }
}

async function writeAtomic(state) {
  const target = stateFile();
  const dir = PathUtils.parent(target);
  await IOUtils.makeDirectory(dir, { ignoreExisting: true, createAncestors: true });
  const tmp = `${target}.tmp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const data = JSON.stringify(state, null, 2) + "\n";
  await IOUtils.writeUTF8(tmp, data);
  await IOUtils.move(tmp, target, { noOverwrite: false });
}

async function loadOrMigrate() {
  const target = stateFile();
  const read = await readJsonFile(target);
  if (!read.exists) {
    const legacyRead = await readJsonFile(legacyStateFile());
    if (legacyRead.exists && !legacyRead.corrupt && legacyRead.value) {
      const migrated = migrateLegacyState(legacyRead.value);
      return migrated;
    }
    return validateState({});
  }
  if (read.corrupt || typeof read.value !== "object" || read.value === null) {
    await backupCorrupt(target, read.corrupt ? "corrupt" : "invalid");
    return validateState({});
  }
  if (Number(read.value.version) > SCHEMA_VERSION) {
    await backupCorrupt(target, "newer-version");
    return validateState({});
  }
  return validateState(read.value);
}

async function backupCorrupt(path, reason) {
  const stamp = Date.now();
  const backup = `${path}.${reason}.bak-${stamp}`;
  try {
    await IOUtils.copy(path, backup, { noOverwrite: false });
    logWarning(`backed up ${reason} state file and replaced it with defaults`);
  } catch (_) {
    logWarning(`could not back up ${reason} state file; replacing it with defaults`);
  }
}

function notify(changed) {
  if (!changed.length) {
    return;
  }
  const event = { changed, state: clone(current) };
  for (const listener of listeners.get("change") || []) {
    try {
      listener(event);
    } catch (err) {
      logWarning(`subscriber error: ${err}`);
    }
  }
}

function enqueue(task) {
  const run = queue.then(task, task);
  queue = run.catch(() => {});
  return run;
}

export async function init(options = {}) {
  if (options.path) {
    statePath = options.path;
    initialized = false;
    current = null;
  }
  if (initialized && current) {
    return get();
  }
  return enqueue(async () => {
    if (initialized && current) {
      return clone(current);
    }
    const loaded = await loadOrMigrate();
    current = loaded;
    await writeAtomic(current);
    initialized = true;
    return clone(current);
  });
}

export function get() {
  return current ? clone(current) : clone(validateState({}));
}

export function subscribe(event, listener) {
  if (!listeners.has(event)) {
    listeners.set(event, new Set());
  }
  listeners.get(event).add(listener);
  return () => listeners.get(event)?.delete(listener);
}

export function update(mutator) {
  return enqueue(async () => {
    const before = current || validateState({});
    const draft = clone(before);
    if (typeof mutator === "function") {
      mutator(draft);
    }
    const next = validateState(draft, before);
    const changed = [];
    for (const key of Object.keys(next)) {
      if (JSON.stringify(next[key]) !== JSON.stringify(before[key])) {
        changed.push(key);
      }
    }
    await writeAtomic(next);
    current = next;
    notify(changed);
    return clone(current);
  });
}

/** Reset the module for tests (not used in production). */
export function _resetForTests() {
  statePath = null;
  current = null;
  queue = Promise.resolve();
  initialized = false;
  listeners.clear();
  observerRegistered = false;
}

export function _setPathForTests(path) {
  statePath = path;
  initialized = false;
  current = null;
}

export function ensureObserver() {
  if (observerRegistered) {
    return;
  }
  observerRegistered = true;
  const observer = {
    observe(_subject, topic) {
      if (topic === "profile-after-change") {
        init().catch(err => logWarning(`init failed: ${err}`));
      }
    },
  };
  try {
    Services.obs.addObserver(observer, "profile-after-change");
  } catch (_) {}
}

export const FlourishState = {
  DEFAULTS,
  SCHEMA_VERSION,
  init,
  get,
  update,
  subscribe,
  validateState,
  migrateLegacyState,
};

ensureObserver();
