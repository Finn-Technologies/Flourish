# FinnOS Browser (Flourish) — Firefox Runtime Foundation

Flourish runs the FinnOS browser UI on a reproducible **Mozilla Firefox / Gecko** runtime (Wayland-first, Linux `x86_64` and `aarch64`). Current UI/bridge version: **0.9.2**, built on Firefox `162.0.2` plus the MIT Rust launcher. The runtime is compiled through the artifact build with the two minimal MPL-2.0 patches in `patches/` (see [docs/BUILD_PATHS.md](docs/BUILD_PATHS.md)), so the Flourish branding in window titles, Settings and error pages is real.

> **Positioning:** Flourish is developed as a separate evolution alongside **Elaris** (which remains the main browser in `finn os/`). Nothing in this foundation modifies `finn os/`.

## What is implemented

- **Own browser chrome:** Classic (horizontal) and Sidebar (vertical) layouts over one Gecko `gBrowser`, compact pinned tabs and a calm horizontal tab strip, native Split View, native link preview (AI key points blocked), Flourish-styled toolbar, URL bar and menus.
- **Own internal pages:** Calm New Tab with a flowing contour-line canvas and no search-engine picker, 10-state error pages, onboarding with real layout switching, downloads preview, and a full Flourish Settings UI (11 searchable panes, custom colors, frame gap / radius / tint / density / font scale / compact mode, `user.js` export). Internal surfaces that remain engine-native are restyled and de-branded with Flourish wording and marks.
- **Live Settings bridge with fresh-profile persistence:** internal pages send messages through `ui/ipc.js` to the Layer B autoconfig bridge (`bridge/flourish.cfg`), which applies theme/layout prefs to chrome, sets the real default search engine (`DuckDuckGo`, `Google`, `Bing`, `Wikipedia`) via `SearchService`, and persists the full visual/behaviour state to `~/.config/finn/flourish-state.json`. `flourish-launcher --sync-profile` seeds a fresh profile from it (`chrome/profile-defaults.json` / `.js`); the bridge hydrates theme, accent, radius, gaps, density, toolbar, layout and engine on first run, so a new profile opens with the previous session's look before Settings is ever opened.
- **Site search shortcuts:** `bridge/site-search.json` (generated from the vendored `site-search-dumps` data under `vendor/site-search-dumps/`, MPL-2.0) registers the primary keyword of each site (`yt`, `gh`, `hn`, `wiki`, `reddit`, `spotify`, `twitch`, `twitter`) as Firefox keyword bookmarks in a `Flourish Site Search` folder through Layer B, so typing e.g. `yt cats` searches YouTube directly. Setup is idempotent and never overwrites an existing user keyword.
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
| `vendor/site-search-dumps/` | Zen Browser (MPL-2.0) | Vendored site-search site definitions + upstream validator/generator (`UPSTREAM.md` records provenance) |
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
python3 ./scripts/test-profile-sync.py      # 14 checks: state -> fresh profile seeding (Settings + New Tab)
python3 ./scripts/test-branding.py          # 7 checks: patched runtime branding (title, SVG resources, Settings, neterror)
python3 ./scripts/test-native-host.py       # 9 checks: real WebExtension -> Native Messaging host round trips
python3 ./scripts/test-site-search.py       # 8 checks: site-search-dumps keyword bookmarks + URL bar result
python3 ./scripts/test-platform-portal.py   # 2 checks: real XDG portal FileChooser.OpenFile (needs desktop session)
python3 ./scripts/test-platform-mpris.py    # 4 checks: real MPRIS2 D-Bus PlayPause controls
python3 ./scripts/test-platform-drag.py     # 3 checks: cross-window tab drag & drop (needs display)
cargo test --offline                        # 14 launcher unit tests
./scripts/install-desktop.sh --dry-run      # Preview user-level desktop + native-host install
./scripts/build-artifact.sh --verify-lock   # Verifies pinned Firefox source archive metadata
```

The six live suites take `--firefox`, `--launcher` and `--profile-root` (for example `--firefox $PWD/upstream/firefox-source/obj-artifact/dist/bin/firefox --launcher $PWD/target/release/flourish-launcher --profile-root /tmp/opencode`) and together cover **109 checks** on host and in the FinnOS VM. The three platform scripts add 9 live desktop checks (XDG portal, MPRIS2, cross-window tab drag). `scripts/fetch-runtime.sh` automatically deploys the patched local artifact build when it exists and otherwise falls back to the prebuilt Mozilla binary.

See [docs/BUILD_PATHS.md](docs/BUILD_PATHS.md) for fast artifact/UI builds vs full native `x86_64` and `aarch64` builds.
