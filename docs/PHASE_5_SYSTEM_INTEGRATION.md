# Phase 5 — Rust & FinnOS System Integration

Status: **implemented (verification scope noted below)**  
Branch: `feat/firefox-bridge-0.9.0`

## 1. Integration Strategy

Flourish keeps the architecture boundary from `FINNOS_BROWSER_ARCHITECTURE_CONCEPT.md`:

- **Browser runtime:** unmodified Firefox/Gecko `162.0.2` (with isolated MPL-2.0 source patches in `patches/`).
- **FinnOS integration layer:** lightweight pure-Rust CLI/host (`flourish-launcher`, MIT, zero external crate dependencies).
- **Linux platform interfaces:** XDG Desktop Portals, D-Bus session bus, MPRIS (via Firefox native media keys), `.desktop` + MIME registration, and Mozilla WebExtensions Native Messaging.

No separate native Gecko embedding shell is built because upstream Firefox does not ship a supported general-purpose desktop embedding API comparable to WebView2 or WebKitGTK.

## 2. Implemented Components

| Component | Path | Purpose |
| :--- | :--- | :--- |
| System probe CLI | `src/system.rs` (`flourish-launcher --system-check [--json]`) | Detects `WAYLAND_DISPLAY`, `DISPLAY`, `XDG_SESSION_TYPE`, `DBUS_SESSION_BUS_ADDRESS`, `xdg-desktop-portal`, clipboard tools (`wl-clipboard`/`xclip`/`xsel`), `xdg-settings` default browser, desktop entry & native host manifest. |
| Native Messaging host | `src/native_host.rs` (`flourish-launcher --native-host`) | MDN-compliant 4-byte little-endian length-prefixed JSON host (`<= 1 MiB` frame cap) exposing `ping`, `get_layout`, `set_layout`, `get_pins`, and `system_info`. |
| Desktop entry | `packaging/org.finnos.Flourish.desktop` | Registers `http`, `https`, `about`, `text/html`, `application/xhtml+xml` MIME handlers + quick actions (New Window, Private Window, Classic, Sidebar). |
| Native Messaging manifest | `packaging/native-messaging/org.finnos.flourish.json` | Declares `org.finnos.flourish` host for `finnos-integration@finn-os.org`. |
| User-level installer | `scripts/install-desktop.sh` | Safe `--dry-run` default; `--install`, `--uninstall`, and optional `--set-default`. |
| Portal prefs | `bridge/user.js` | `widget.use-xdg-desktop-portal.{file-picker,mime-handler,open-uri} = 1`. |
| Wayland default | `src/main.rs` | Sets `MOZ_ENABLE_WAYLAND=1` when not explicitly overridden. |

## 3. Platform Interfaces & Coverage

- **Wayland:** Enabled by default in `flourish-launcher`. Live GUI verification requires a compositor session; headless Marionette verifies runtime prefs and APIs.
- **XDG Desktop Portals:** Enabled via `bridge/user.js` and probed via `--system-check`.
- **D-Bus & MPRIS:** Firefox provides native MPRIS2 integration over D-Bus on Linux when `DBUS_SESSION_BUS_ADDRESS` is available.
- **Clipboard & Drag-and-Drop:** Delegated to Firefox's Linux/Wayland platform layer; clipboard helper availability is reported by `--system-check`.
- **Notifications:** Uses Gecko's native notification pipeline (portal/D-Bus backed on Linux).
- **Default browser handling:** Registered via `packaging/org.finnos.Flourish.desktop` and optionally set via `scripts/install-desktop.sh --install --set-default`.

## 4. Verification Commands

```bash
cargo test --manifest-path Cargo.toml --offline
cargo build --manifest-path Cargo.toml --release --offline
./target/release/flourish-launcher --system-check --json
./scripts/install-desktop.sh --dry-run
./scripts/check.sh
./scripts/run-dev.sh --dump-bridge-check
```

## 5. Honest Remaining Boundaries

- **Native Gecko rebuild:** Shadow-DOM branding patches (`patches/0001-*.patch`, `patches/0002-*.patch`) apply cleanly against extracted `162.0.2` files, but full browser rebuild still requires missing host packages (`cbindgen`, `nasm`, `nss-devel`, `nspr-devel`, `pulseaudio-libs-devel`).
- **AArch64 runtime verification:** Lockfile, `mozconfig.aarch64`, and Rust arch detection cover `aarch64`, but no local ARM64 host is available in this environment to execute live GUI tests.
- **Real compositor tests:** Interactive Wayland file-picker dialog, drag-and-drop across windows, and hardware media-key MPRIS controls must be verified on a live FinnOS Wayland session.
