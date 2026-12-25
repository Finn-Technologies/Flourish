# Phase 5 — Rust & FinnOS System Integration

Status: **implemented and verified in the FinnOS VM (scope and boundaries noted below)**
Date: 2026-12-25
Branch: `feat/flourish-2.0-firefox`
UI/bridge version: `0.9.2` · launcher crate version: `0.6.0`

## 1. Integration Strategy

Flourish keeps the architecture boundary from `FINNOS_BROWSER_ARCHITECTURE_CONCEPT.md`:

- **Browser runtime:** Firefox/Gecko `162.0.2` from the artifact build with the isolated MPL-2.0 source patches in `patches/` applied (branding, error illustrations, Settings default pane); no Gecko C++/Rust code is modified.
- **FinnOS integration layer:** lightweight pure-Rust CLI/host (`flourish-launcher`, MIT, zero external crate dependencies).
- **Linux platform interfaces:** XDG Desktop Portals, D-Bus session bus, MPRIS (via Firefox native media keys), `.desktop` + MIME registration, and Mozilla WebExtensions Native Messaging.

No separate native Gecko embedding shell is built because upstream Firefox does not ship a supported general-purpose desktop embedding API comparable to WebView2 or WebKitGTK.

## 2. Implemented Components

| Component | Path | Purpose |
| :--- | :--- | :--- |
| System probe CLI | `src/system.rs` (`flourish-launcher --system-check [--json]`) | Detects `WAYLAND_DISPLAY`, `DISPLAY`, `XDG_SESSION_TYPE`, `DBUS_SESSION_BUS_ADDRESS`, `xdg-desktop-portal`, clipboard tools (`wl-clipboard`/`xclip`/`xsel`), `xdg-settings` default browser, desktop entry & native host manifest. |
| Native Messaging host | `src/native_host.rs` (`flourish-launcher --native-host` or Firefox-style invocation) | MDN-compliant 4-byte little-endian length-prefixed JSON host (`<= 1 MiB` frame cap) exposing `ping`, `get_layout`, `set_layout`, `get_pins`, and `system_info`. Firefox launches the manifest `path` directly with the caller id (`finnos-integration@finn-os.org` or `chrome-extension://…`) and optional `--parent-window=<id>`; `is_native_host_invocation` in `src/main.rs` recognises that form and speaks the framed stdio protocol instead of treating the caller as a URL. Unit test `detects_firefox_native_host_invocation` covers it. |
| Desktop entry | `packaging/org.finnos.Flourish.desktop` | Registers `http`, `https`, `about`, `text/html`, `application/xhtml+xml` MIME handlers + quick actions (New Window, Private Window, Classic, Sidebar). |
| Native Messaging manifest | `packaging/native-messaging/org.finnos.flourish.json` | Declares `org.finnos.flourish` host for `finnos-integration@finn-os.org`. The installer writes a user-level copy whose `path` points at the installed launcher binary. |
| User-level installer | `scripts/install-desktop.sh` | Safe `--dry-run` default; `--install`, `--uninstall`, and optional `--set-default`. Installs desktop entry, scalable icon, and native-messaging manifest under `$XDG_DATA_HOME` / `$HOME/.mozilla/native-messaging-hosts`. |
| Portal prefs | `bridge/user.js` | `widget.use-xdg-desktop-portal.{file-picker,mime-handler,open-uri} = 1`. |
| Wayland default | `src/main.rs` | Sets `MOZ_ENABLE_WAYLAND=1` when not explicitly overridden. |
| Profile sync | `src/main.rs` (`--sync-profile --profile <dir>`) | Seeds `user.js` with managed layout prefs, rewrites the New Tab homepage to the target profile's own `chrome/newtab.html`, copies launch prefs, reads the bridge-persisted full state (`~/.config/finn/flourish-state.json`, written by `bridge/flourish.cfg` on every Settings change) and writes it to `chrome/profile-defaults.json` + `chrome/profile-defaults.js` along with the search engine, then updates runtime policies. On first start in the fresh profile the bridge hydrates `cleanState` from `profile-defaults.json` (instead of built-in defaults), so theme, accent, radius, gaps, density, toolbar, layout and engine are already live, and mirrors them to `chrome/profile-state.js` for Settings. |

## 3. Platform Interfaces & Coverage

- **Wayland:** Enabled by default in `flourish-launcher`. Live-verified in the FinnOS VM session (`wayland-0` compositor, `session type: wayland`, D-Bus session bus present, `xdg-desktop-portal` present, `--system-check` exit code 0). The probe reported no clipboard helper installed in that VM image.
- **XDG Desktop Portals:** Enabled via `bridge/user.js` and probed via `--system-check`; a real interactive file-picker dialog was not exercised in the VM.
- **D-Bus & MPRIS:** Firefox provides native MPRIS2 integration over D-Bus on Linux when `DBUS_SESSION_BUS_ADDRESS` is available; hardware media keys were not exercised in the VM.
- **Clipboard & Drag-and-Drop:** Delegated to Firefox's Linux/Wayland platform layer; clipboard helper availability is reported by `--system-check`. Cross-window drag-and-drop was not exercised in the VM.
- **Notifications:** Uses Gecko's native notification pipeline (portal/D-Bus backed on Linux).
- **Default browser handling:** Registered via `packaging/org.finnos.Flourish.desktop` and optionally set via `scripts/install-desktop.sh --install --set-default`. The installer's `--set-default` path was not exercised in the VM (the VM default remained `elaris.desktop`).

## 4. Verification Commands

```bash
cargo test --manifest-path Cargo.toml --offline
cargo build --manifest-path Cargo.toml --release --offline
./target/release/flourish-launcher --system-check --json
./scripts/install-desktop.sh --dry-run
./scripts/check.sh
./scripts/run-dev.sh --dump-bridge-check
python3 ./scripts/test-bridge.py --profile-root /tmp          # 48 checks; isolated profile under /tmp when / is full
python3 ./scripts/test-ui.py --profile-root /tmp              # 23 interactive own-page checks
python3 ./scripts/test-profile-sync.py --profile-root /tmp    # 14 checks: state -> fresh-profile seeding
python3 ./scripts/test-branding.py --profile-root /tmp        # 7 checks: patched-runtime branding
python3 ./scripts/test-native-host.py --profile-root /tmp      # 9 checks: real WebExtension native messaging
```

### Evidence collected 2026-12-25

| Check | Result |
| :--- | :--- |
| `cargo test --offline` (host) | 14 passed, 0 failed |
| `bash scripts/check.sh` (host) | 83 PASS, 0 FAIL |
| `python3 scripts/test-bridge.py` (host) | 48 Marionette checks PASSED (patched Firefox 162.0.2 artifact build) |
| `python3 scripts/test-profile-sync.py` (host) | 14 checks PASSED: bridge `state` → `flourish-state.json` → `--sync-profile` → fresh profile chrome attrs/tokens/prefs, Settings form + theme, New Tab theme/engine |
| `python3 scripts/test-branding.py` (host) | 7 checks PASSED: window title `Flourish Browser`, 3 readable `resource://flourish-brand/*.svg`, raw `about:preferences` on `paneHome`, Shadow-DOM `moz-page-nav` logo, Settings/neterror window titles, `<net-error-card>` offline illustration |
| `bash scripts/check.sh` in VM `/data/flourish-vm` | 81 PASS, 0 FAIL (Cargo and `finn os/` token-sync checks are skipped there because the VM has no Rust toolchain and no `finn os/` checkout) |
| `python3 scripts/test-bridge.py --profile-root /tmp` in VM | 48 checks PASSED |
| `python3 scripts/test-ui.py --profile-root /tmp` in VM | 23 checks PASSED |
| `python3 scripts/test-profile-sync.py --profile-root /tmp` in VM | 14 checks PASSED (same assertions against the deployed independent runtime copy) |
| `python3 scripts/test-branding.py --profile-root /tmp` in VM | 7 checks PASSED (same assertions against the deployed independent runtime copy) |
| `python3 scripts/test-native-host.py` (host) | 9 checks PASSED: real temporary WebExtension `browser.runtime.connectNative("org.finnos.flourish")` ping/get_layout/get_pins/set_layout round trips and persisted layout file |
| Artifact build with patches (`MOZCONFIG=config/mozconfig.artifact ./mach build`) | incremental build ~7 s; `dist/bin` contains `brand.ftl` (`Flourish`, `Flourish Browser`, `FinnOS`), `net-error-illustrations.mjs` (`resource://flourish-brand/error-{offline,security}.svg`), `moz-page-nav.css` (`flourish-mark.svg`), `preferences.js` (`paneHome`); `git apply` accepts both patches cleanly and `apply-patches.sh` skips already-applied patches |
| VM runtime deployment | `obj-artifact/dist/bin` contains 7,859 absolute symlinks into the host source tree; deployed as an independent tree (8,198 files, 567 MB, 0 symlinks) by dereferencing (`tar -chzf -`), otherwise the VM fails with missing chrome/resource URLs |
| Live GUI in FinnOS VM (Wayland, fresh synced profile `/tmp/flourish-home/profile`) | bridge state (dark scheme, accent `#BE123C`, radius 13, 110 % zoom, sidebar right, engine `bing`) → `flourish-state.json` → `--sync-profile` → fresh profile hydrated on first run; window title `Settings — Flourish — Flourish Browser`; VM screenshot captured; GUI browser terminated afterwards |
| `flourish-launcher --system-check` in live FinnOS Wayland env + isolated HOME | exit 0, `session type: wayland`, D-Bus yes, portal yes, clipboard none; desktop entry/native manifest reported "no" because that isolated HOME has no integration installed |
| Simulated Firefox native-host invocation (framed stdio: extension id + `--parent-window=0`; `ping`, `get_layout`, `get_pins`) | 3 valid replies, exit 0, no stderr, no leftover bytes |
| `install-desktop.sh --dry-run / --install / --uninstall` in isolated HOME + `XDG_DATA_HOME` (`desktop-file-validate` available) | dry-run wrote 0 files; install wrote desktop entry, icon, native-host manifest; desktop entry validated; uninstall removed the 3 files (2 `update-desktop-database` cache files remain) |
| `install-desktop.sh --install --set-default` in isolated HOME + `XDG_CONFIG_HOME` | wrote `mimeapps.list` with `[Default Applications]` for http/https/html/about; `xdg-settings get default-web-browser` returned `org.finnos.Flourish.desktop` |
| `scripts/fetch-runtime.sh x86_64 --from-artifact` | deployed the patched artifact build to `.runtime/x86_64/firefox` with 0 symlinks; `scripts/test-branding.py` 7/7 passed against it |
| Live GUI (Wayland, `/tmp/flourish-profile*`): onboarding layout switch, Settings panes/custom colors, split view open/menu/separate, link preview, engine switch `bing`/`google`/`ddg` via real `<select>`, same-profile restart persistence, fresh synced profile engine seeding, private window, font scale 115 % on URL bar and tab labels | verified via Marionette chrome/content probes and screenshots; no browser processes left running afterwards |
| Fresh synced profile (`/tmp/flourish-profile4`, launch state Sidebar + right + Bing): bridge mirrors runtime state to `chrome/profile-state.js`; fresh Settings opens showing Sidebar/right/Bing, changing the engine to Google keeps Sidebar/right (`sidebar.verticalTabs`/`sidebar.revamp` true, sidebar 240 px) and only swaps the engine; restored to Bing for the final state | verified live; regression test “Fresh Settings page shows runtime layout and engine, not defaults” and “Changing engine in fresh Settings keeps sidebar layout” added to `scripts/test-bridge.py` |
| `scripts/test-ui.py` (host, 23 checks) | All passed: new tab favorites/empty state, settings panes/search/keyboard/export, onboarding radio + arrow keys, 10 error states, downloads filters/compact view, 420px overflow check |
| `scripts/test-bridge.py` (host, 48 checks) | All passed after UI polish, including compact pinned tabs in Classic layout |
| UI copy and icon hygiene in `scripts/check.sh` | Passed: no em dashes in own HTML/JS, no engine branding strings in own HTML/JS, all chrome icon assets present |
| Taste `motion-lint.mjs` on the five own pages (`newtab`, `settings`, `error`, `downloads`, `onboarding`) | 0 FAIL, 0 WARN on newtab/onboarding, 1 WARN each on settings/error/downloads (compound hover selectors whose base class already declares a transition); timer-driven copy feedback replaced by blur/pointer-leave reset and the clock now wakes at minute boundaries |

## 5. Honest Remaining Boundaries

- **Native Gecko rebuild:** the artifact build (Firefox source + prebuilt Gecko binaries) with both patches works and was live-verified on host and VM. A full native Firefox rebuild (`config/mozconfig.x86_64` / `aarch64`) has still not been executed here because the host lacks `cbindgen`, `nasm`, `nss-devel`, `nspr-devel`, `pulseaudio-libs-devel`.
- **Stock prebuilt runtime vs. patched runtime:** `scripts/fetch-runtime.sh` now prefers the patched local artifact build when present and deploys it with symlinks dereferenced via `scripts/deploy-artifact-runtime.sh`; on a machine without an artifact build it still falls back to Mozilla's unpatched binary, where the branding results only appear after `scripts/build-artifact.sh`.
- **AArch64 runtime verification:** Lockfile, `mozconfig.aarch64`, and Rust arch detection cover `aarch64`, but no local ARM64 host is available in this environment to execute live GUI tests.
- **Interactive platform tests:** a real portal file-picker dialog, cross-window drag-and-drop, and hardware media-key MPRIS controls still need verification on a live FinnOS Wayland desktop session. `--set-default` was verified in an isolated XDG environment.
- **VM test environment:** the VM root filesystem is full; live tests used `/tmp` profiles/HOMEs and `/data/flourish-vm`, leaving `/home/finn` and the VM's own build tree untouched.
