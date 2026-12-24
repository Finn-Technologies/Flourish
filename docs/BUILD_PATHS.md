# Build Paths — Fast UI/Artifact vs Native (`x86_64` & `aarch64`)

This document defines the three build paths for the FinnOS Browser (Flourish).

---

## 1. Fast UI / Prebuilt Runtime Loop (Default for Phase 2–3)

- **Used for:** `ui/` CSS tokens, `userChrome.css`, `bridge/user.js`, `bridge/policies.json`, WebExtension adapters.
- **Disk:** ~350 MB (`.cache/` + `.runtime/x86_64/`).
- **Speed:** Seconds. No C++/Rust compilation.
- **Commands:**
  ```sh
  ./scripts/fetch-runtime.sh x86_64
  ./scripts/run-dev.sh
  ```
- **When NOT enough:** Changes requiring Gecko C++/Rust modifications or custom branding compiled into the binary.

---

## 2. Artifact Build (Firefox Source + Prebuilt Gecko Binaries)

- **Used for:** Editing Firefox's built-in JS/CSS/XUL/FTL browser-chrome files without compiling Gecko.
- **Config:** `config/mozconfig.artifact` (`--enable-artifact-builds`, `--enable-default-toolkit=cairo-gtk3-wayland`).
- **Disk:** ~10–15 GB (source checkout + `obj-artifact`).
- **Commands (once Mozilla source is checked out into `upstream/firefox-source/`):**
  ```sh
  ./scripts/apply-patches.sh upstream/firefox-source
  MOZCONFIG="$PWD/config/mozconfig.artifact" ./upstream/firefox-source/mach build
  ```

---

## 3. Native Full Builds (`x86_64` and `aarch64`)

- **Used for:** Final releases, custom FinnOS/Flourish branding (`--with-app-name=flourish`), or any Gecko source patches in `patches/series`.
- **Configs:**
  - `config/mozconfig.x86_64` — Primary Linux target (`x86_64-pc-linux-gnu`).
  - `config/mozconfig.aarch64` — Secondary ARM64 target (`aarch64-unknown-linux-gnu`, `glibc >= 2.28`, `libstdc++ >= 6.0`).
- **Hardware / Disk Requirements:**
  - **40–60+ GB free disk** per target (recommended: CI runner or dedicated build host).
  - 8+ GB RAM (16+ GB comfortable).
- **Required packages (Fedora example):**
  - `cbindgen`, `nasm`, `nss-devel`, `nspr-devel`, `pulseaudio-libs-devel` (plus already-present `clang`, `rustc`, `cargo`, `gtk3-devel`, `dbus-devel`, `pipewire-devel`, `python3`, `node`).

### Current Host Blockers (Verified 2026-12-24 on Fedora 44 x86_64)

- **Disk:** ~77 GB free (92% used) — sufficient for path 1 & 2, tight for path 3.
- **Missing packages for native build:** `cbindgen`, `nasm`, `nss-devel`, `nspr-devel`, `pulseaudio-libs-devel`.
- **AArch64:** Official Mozilla `linux-aarch64` tarball (`162.0.2`) and SHA-256 are pinned and ready in `upstream/runtime.lock.json`, and `config/mozconfig.aarch64` is prepared. **Not yet executed on ARM64 hardware** — must be verified on an AArch64 host/CI runner in Phase 6.
