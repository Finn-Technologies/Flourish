# FinnOS Browser (Flourish) — Firefox Runtime Foundation

Phase-2 foundation for running the **Flourish** browser UI on a reproducible **Mozilla Firefox / Gecko** runtime (Wayland-first, Linux `x86_64` and `aarch64`).

> **Positioning:** Flourish is developed as a separate evolution alongside **Elaris** (which remains the main browser in `finn os/`). Nothing in this foundation modifies `finn os/`.

## Layout

| Path | Owner / License | Purpose |
| :--- | :--- | :--- |
| `upstream/runtime.lock.json` | FinnOS (MIT metadata) | Pinned Firefox release (`162.0.2`), URLs, and official SHA-256 sums for `x86_64` and `aarch64` |
| `patches/` | Per-target (MPL-2.0 for Gecko) | Minimal ordered Firefox patch series (`series`) — zero unrelated Floorp/Zen features |
| `bridge/` | FinnOS (MIT) | Minimal integration layer (runtime defaults, Wayland/portal prefs, enterprise policy, Chrome CSS/token loader) |
| `ui/` | FinnOS (MIT) | Existing FinnOS token baseline (`tokens.css`) ready for Phase 3 UI port (no redesign) |
| `config/` | FinnOS (MIT) | Reproducible `mozconfig` profiles (`artifact`, `x86_64` native, `aarch64`) |
| `scripts/` | FinnOS (MIT) | Fetch/verify runtime, strict patch validator, dev launcher, automated checks |
| `docs/` | FinnOS (MIT) | Build paths (fast UI/artifact vs native) and Phase 2 notes |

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
python3 ./scripts/test-bridge.py            # Same check directly
./scripts/build-artifact.sh --verify-lock   # Verifies pinned Firefox source archive metadata
```

See [docs/BUILD_PATHS.md](docs/BUILD_PATHS.md) for fast artifact/UI builds vs full native `x86_64` and `aarch64` builds.
