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
- **Commands (once Mozilla source is checked out and configured in `upstream/firefox-source/`):**
  ```sh
  ./scripts/apply-patches.sh upstream/firefox-source
  cd upstream/firefox-source
  MOZ_ARTIFACT_TASK=EbfD1hSaSDGCHgQQSSOraA MOZCONFIG="$PWD/../../config/mozconfig.artifact" ./mach build
  ```
- **Deploy local runtime:** `./scripts/fetch-runtime.sh x86_64 --from-artifact` (or the auto-detected default when `obj-artifact/dist/bin` exists) runs `scripts/deploy-artifact-runtime.sh` and dereferences symlinks into `.runtime/x86_64/firefox`.
- **Output / verification:** incremental rebuild takes a few seconds; `obj-artifact/dist/bin` contains the patched chrome files (`brand.ftl`, `net-error-illustrations.mjs`, `moz-page-nav.css`, `preferences.js`) and the `resource://flourish-brand/` SVGs registered in `jar.mn` by `scripts/build-artifact.sh`. Run the live suites against it with `--firefox $PWD/upstream/firefox-source/obj-artifact/dist/bin/firefox --launcher $PWD/target/release/flourish-launcher --profile-root /tmp/opencode` (`test-bridge.py` 48, `test-ui.py` 23, `test-profile-sync.py` 14, `test-branding.py` 7, `test-native-host.py` 9, `test-site-search.py` 8).
- **Deployment pitfall:** the artifact `dist/bin` contains absolute symlinks into the build source tree; when copying it to a VM or another machine, dereference them (`tar -chzf -`) and check the target has zero symlinks (see `docs/PATCH_MAINTENANCE.md` §4).
- **Patches vs. full build:** the artifact build already includes both patches in `patches/series`; a full native compile is only needed for Gecko C++/Rust changes.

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

### Native Linux x86_64 Build (Verified 2026-12-25 in an Ubuntu 24.04 Docker container)

The host lacks write access for system packages, so the native build was run in a
Fedora/Ubuntu container with the repository bind-mounted at `/work`:

- **Toolchain installed in the container:** `clang-19` + `lld-19` + `llvm-19-dev` + `libclang-19-dev`, Rust `1.95.0` via rustup, `cbindgen 0.29.4` via cargo, `nasm 2.16`, `make`, `wasi-libc`, `node 18`, plus the GTK3/DBus/PulseAudio/NSS/NSPR/Wayland development packages.
- **Build config delta:** the container lacked a complete wasi-sdk C++ ABI, so the
  build used `--without-wasm-sandboxed-libraries` (the repository's default
  `config/mozconfig.x86_64` keeps wasm sandboxing enabled for hosts with a full
  wasi-sdk). No repository config file was changed.
- **Command:**
  ```sh
  docker exec flourish-native bash -lc \
    'export PATH=/root/.cargo/bin:$PATH; export WASI_SYSROOT=/usr; \
     export MOZCONFIG=/work/.native-mozconfig; \
     cd /work/upstream/firefox-source && ./mach build'
  ```
  (`.native-mozconfig` was a temporary copy of `config/mozconfig.x86_64` with
  `ac_add_options --without-wasm-sandboxed-libraries` appended.)
- **Result:** build completed successfully in ~60 min, `obj-x86_64-linux` ~14 GB;
  `obj-x86_64-linux/dist/bin/flourish --version` reports
  **`Mozilla Flourish 162.0.2`**.
- **Verification against the native binary (inside the container):**
  `python3 scripts/test-branding.py --firefox /work/upstream/firefox-source/obj-x86_64-linux/dist/bin/flourish`
  → **7/7 PASSED** (Flourish window title, brand SVGs, `paneHome`, Settings logo,
  Settings/neterror titles, offline error illustration).
- **AArch64:** Official Mozilla `linux-aarch64` tarball (`162.0.2`) and SHA-256 are pinned in `upstream/runtime.lock.json`, `fetch-runtime.sh aarch64` downloads and verifies it, and a headless launch under `qemu-user` produces a screenshot; the Rust launcher was also compiled for arm64 and runs `--help` under emulation. A full native `aarch64` `mach build` has not been executed yet; it still needs an AArch64 host/CI runner.
