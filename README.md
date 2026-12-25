# FinnOS Browser (Flourish) — Firefox Runtime Foundation

Flourish runs the FinnOS browser UI on a reproducible **Mozilla Firefox / Gecko** runtime (Wayland-first, Linux `x86_64` and `aarch64`). Current UI/bridge version: **0.9.2**, built on unmodified Firefox `162.0.2` plus the MIT Rust launcher.

> **Positioning:** Flourish is developed as a separate evolution alongside **Elaris** (which remains the main browser in `finn os/`). Nothing in this foundation modifies `finn os/`.

## What is implemented

- **Own browser chrome:** Classic (horizontal) and Sidebar (vertical) layouts over one Gecko `gBrowser`, compact pinned tabs and a calm horizontal tab strip, native Split View, native link preview (AI key points blocked), Flourish-styled toolbar, URL bar and menus.
- **Own internal pages:** Calm New Tab with a flowing contour-line canvas and no search-engine picker, 10-state error pages, onboarding with real layout switching, downloads preview, and a full Flourish Settings UI (11 searchable panes, custom colors, frame gap / radius / tint / density / font scale / compact mode, `user.js` export). Internal surfaces that remain engine-native are restyled and de-branded with Flourish wording and marks.
- **Live Settings bridge:** internal pages send messages through `ui/ipc.js` to the Layer B autoconfig bridge (`bridge/flourish.cfg`), which applies theme/layout prefs to chrome and sets the real default search engine (`DuckDuckGo`, `Google`, `Bing`, `Wikipedia`) via `SearchService`.
- **Phase 5 system integration:** pure-Rust `flourish-launcher` with profile sync, `--system-check`, desktop entry + icon + Native Messaging installer, and a framed-stdio Native Messaging host.

See [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md), [docs/PHASE_5_SYSTEM_INTEGRATION.md](docs/PHASE_5_SYSTEM_INTEGRATION.md), and [docs/FINNUI_GECKO_GATE.md](docs/FINNUI_GECKO_GATE.md) for details and honest boundaries.

## Layout

| Path | Owner / License | Purpose |
| :--- | :--- | :--- |
| `upstream/runtime.lock.json` | FinnOS (MIT metadata) | Pinned Firefox release (`162.0.2`), URLs, and official SHA-256 sums for `x86_64` and `aarch64` |
| `patches/` | Per-target (MPL-2.0 for Gecko) | Minimal ordered Firefox patch series (`series`) — zero unrelated Floorp/Zen features |
| `bridge/` | FinnOS (MIT) | Layer A (`user.js`, policies) and Layer B (`autoconfig.js`, `flourish.cfg`) integration; no private Gecko hacks |
| `ui/` | FinnOS (MIT) | Chrome/user-content CSS, own Settings/New Tab/Error/Onboarding/Downloads pages, MIT icons, token baseline |
| `src/` | FinnOS (MIT) | Pure-Rust `flourish-launcher`: profile sync, URL/pin handling, system probe, Native Messaging host |
| `config/` | FinnOS (MIT) | Reproducible `mozconfig` profiles (`artifact`, `x86_64` native, `aarch64`) |
| `scripts/` | FinnOS (MIT) | Fetch/verify runtime, patch validator, dev launcher, desktop installer, automated checks |
| `docs/` | FinnOS (MIT) | Build paths, feature matrix, Phase 5 integration, FinnUI ↔ Gecko gate |

## Quickstart (Fast UI / Prebuilt Runtime Loop)

```sh
./scripts/fetch-runtime.sh x86_64   # Downloads & verifies Firefox 162.0.2 into .runtime/x86_64/
./scripts/check.sh                  # Validates lockfile, patches, bridge, scripts, licenses
./scripts/run-dev.sh                # Launches with Wayland + isolated .profile-dev/ + FinnOS bridge
```

For headless and automated bridge verification:

```sh
./scripts/run-dev.sh --smoke-test           # Headless screenshot into .cache/smoke.png
./scripts/run-dev.sh --dump-bridge-check    # Live Marionette chrome-context bridge verification
python3 ./scripts/test-bridge.py            # 48 live Marionette bridge checks
python3 ./scripts/test-ui.py                # 23 interactive own-page checks
cargo test --offline                        # 14 launcher unit tests
./scripts/install-desktop.sh --dry-run      # Preview user-level desktop + native-host install
./scripts/build-artifact.sh --verify-lock   # Verifies pinned Firefox source archive metadata
```

See [docs/BUILD_PATHS.md](docs/BUILD_PATHS.md) for fast artifact/UI builds vs full native `x86_64` and `aarch64` builds.
