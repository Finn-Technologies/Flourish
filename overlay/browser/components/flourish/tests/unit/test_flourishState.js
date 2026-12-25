// SPDX-License-Identifier: MIT
// Copyright (c) 2026 The FinnOS contributors

// Unit tests for FlourishState.sys.mjs. Runs in xpcshell.


const p = msg => { dump(msg + "\n"); };
let mod;
try {
  mod = ChromeUtils.importESModule("chrome://browser/content/flourish/FlourishState.sys.mjs");
} catch (_) {
  const dir = Services.env.get("FLOURISH_MODULE_DIR");
  if (!dir) {
    throw new Error("FlourishState module unavailable and FLOURISH_MODULE_DIR not set");
  }
  const rh = Services.io
    .getProtocolHandler("resource")
    .QueryInterface(Ci.nsIResProtocolHandler);
  rh.setSubstitution("flourish-test", Services.io.newURI(`file://${dir}/`));
  mod = ChromeUtils.importESModule("resource://flourish-test/FlourishState.sys.mjs");
}
const {
  FlourishState,
  validateState,
  migrateLegacyState,
  init,
  get,
  update,
  subscribe,
  _setPathForTests,
  _resetForTests,
} = mod;

const { IOUtils } = globalThis;
const { PathUtils } = globalThis;

async function run() {
  let passed = 0;
  const check = (cond, name) => {
    if (!cond) {
      throw new Error(`FAIL: ${name}`);
    }
    passed++;
    p(`PASS  ${name}`);
  };
  const eq = (a, b, name) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) {
      throw new Error(`FAIL: ${name} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
    }
    passed++;
    p(`PASS  ${name}`);
  };

  // 1. defaults
  init;
  eq(validateState({}).layout, "top", "default layout is top");
  eq(validateState({}).theme, "system", "default theme is system");
  eq(validateState({}).newtab.clean, true, "clean new tab defaults on");
  eq(validateState({}).downloads.retentionDays, 30, "default retention is 30 days");

  // 2. validation and clamping
  const v = validateState({
    layout: "auto",
    theme: 42,
    reduceTransparency: "nope",
    downloads: { retentionDays: 99, showWindowOnStart: "yes" },
    spaces: [{ name: "  Work  ", color: "pink" }, { name: "" }],
    folders: Array.from({ length: 30 }, (_, i) => ({ name: `F${i}` })),
    pins: [{ url: "javascript:alert(1)", label: "bad" }, { url: "https://example.org/", label: "Ex" }],
    tabs: { closeOnInactive: "true" },
  });
  eq(v.layout, "top", "invalid layout clamps to top");
  eq(v.theme, "system", "invalid theme clamps to system");
  eq(v.reduceTransparency, "auto", "invalid transparency clamps to auto");
  eq(v.downloads.retentionDays, 30, "invalid retention clamps to 30");
  eq(v.spaces.length, 1, "empty space names dropped");
  eq(v.spaces[0].name, "Work", "space name is trimmed");
  eq(v.spaces[0].color, "none", "invalid space colour becomes none");
  eq(v.folders.length, 20, "folders capped at 20");
  eq(v.pins.length, 1, "invalid pin scheme dropped");
  eq(v.tabs.closeOnInactive, false, "non-boolean toggle falls back");

  // 3. unknown-key preservation
  eq(validateState({ futureKey: { a: 1 } }).futureKey.a, 1, "unknown keys are preserved");

  // 4. write queue ordering, atomic write, subscriber changed keys
  const dir = PathUtils.join(PathUtils.tempDir, `flourish-state-test-${Date.now()}`);
  await IOUtils.makeDirectory(dir, { ignoreExisting: true });
  _resetForTests();
  _setPathForTests(PathUtils.join(dir, "flourish-state.json"));
  const seen = [];
  subscribe("change", e => seen.push(e.changed));
  await init();
  const results = await Promise.all([
    update(s => { s.layout = "side"; }),
    update(s => { s.theme = "dark"; }),
    update(s => { s.hint = "x"; }),
  ]);
  eq(results[2].layout, "side", "concurrent updates apply in order");
  eq(results[2].theme, "dark", "concurrent updates keep earlier changes");
  eq(seen.map(c => c[0]), ["layout", "theme", "hint"], "subscriber receives changed keys only");
  const files = await IOUtils.getChildren(dir);
  eq(files.length, 1, "atomic replace leaves no temp file");
  const onDisk = JSON.parse(await IOUtils.readUTF8(files[0]));
  eq(onDisk.version, 2, "file has schema version 2");
  eq(onDisk.hint, "x", "unknown key persisted");

  // 5. migration from a 0.9.x bridge fixture
  _resetForTests();
  let legacy = migrateLegacyState({
    layout: "sidebar",
    scheme: "dark",
    drmEnabled: false,
    spaces: ["Work", "Home"],
    folders: [{ name: "Docs", members: [] }],
    pins: [{ label: "Example", url: "https://example.org/" }],
  });
  eq(legacy.layout, "side", "sidebar migrates to side");
  eq(legacy.theme, "dark", "scheme migrates to theme");
  eq(legacy.drmEnabled, false, "drm copied");
  eq(legacy.spaces[0].name, "Work", "spaces array becomes Spaces");
  eq(legacy.folders[0].name, "Docs", "folders copied");
  eq(legacy.pins[0].url, "https://example.org/", "pins copied");
  eq(legacy.migratedLayout, "sidebar", "old layout kept for onboarding pre-selection");
  eq(migrateLegacyState({ layout: "classic" }).layout, "top", "classic migrates to top");
  eq(migrateLegacyState({ layout: "compact" }).layout, "compact", "compact kept");
  check(typeof legacy.migratedFromBridgeAt === "string", "migration timestamp recorded");

  // 6. corrupt and newer-version handling
  const corruptDir = PathUtils.join(PathUtils.tempDir, `flourish-state-corrupt-${Date.now()}`);
  await IOUtils.makeDirectory(corruptDir, { ignoreExisting: true });
  _resetForTests();
  const corruptPath = PathUtils.join(corruptDir, "flourish-state.json");
  await IOUtils.writeUTF8(corruptPath, "{ not json");
  _setPathForTests(corruptPath);
  const afterCorrupt = await init();
  eq(afterCorrupt.layout, "top", "corrupt file replaced by defaults");
  const corruptFiles = (await IOUtils.getChildren(corruptDir)).map(f => PathUtils.filename(f));
  check(corruptFiles.some(f => f.includes("corrupt.bak")), "corrupt file backed up");

  const newerDir = PathUtils.join(PathUtils.tempDir, `flourish-state-newer-${Date.now()}`);
  await IOUtils.makeDirectory(newerDir, { ignoreExisting: true });
  _resetForTests();
  const newerPath = PathUtils.join(newerDir, "flourish-state.json");
  await IOUtils.writeUTF8(newerPath, JSON.stringify({ version: 99, layout: "side" }));
  _setPathForTests(newerPath);
  const afterNewer = await init();
  eq(afterNewer.layout, "top", "newer version replaced by defaults");
  const newerFiles = (await IOUtils.getChildren(newerDir)).map(f => PathUtils.filename(f));
  check(newerFiles.some(f => f.includes("newer-version.bak")), "newer file backed up");

  p(`All ${passed} FlourishState checks passed.`);
  await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
  await IOUtils.remove(corruptDir, { recursive: true, ignoreAbsent: true });
  await IOUtils.remove(newerDir, { recursive: true, ignoreAbsent: true });
}

let done = false;
let failure = null;
run().then(
  () => { done = true; },
  err => { failure = err; done = true; }
);
while (!done) {
  Services.tm.spinEventLoopUntil("flourish-state-test", () => done);
}
if (failure) {
  p("FAIL " + failure + "\n" + (failure.stack || ""));
  quit(1);
}
quit(0);
