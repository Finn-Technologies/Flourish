# Patch Maintenance & Firefox Update Guide

This document explains how **Flourish** tracks upstream Mozilla Firefox / Gecko updates cleanly while keeping our own branding, stripped feature set, and minimal MPL-2.0 source patches maintainable.

## 1. Architecture Separation

| Layer | Location | License | Survives Firefox updates without rebase? |
| :--- | :--- | :--- | :--- |
| **Rust Launcher & Layout Prefs** | `src/main.rs`, `src/url.rs` | MIT | Yes |
| **Enterprise Policies** | `bridge/policies.json` | MIT | Yes (documented Mozilla policy API) |
| **Preferences** | `bridge/user.js` | MIT | Yes (re-verify removed/renamed prefs) |
| **Design Tokens & Chrome/Content CSS** | `ui/tokens.css`, `ui/userChrome.css`, `ui/userContent.css` | MIT | Mostly (check Shadow DOM / selector changes) |
| **Icons & Brand SVGs** | `ui/icons/`, `ui/brand/` | MIT | Yes |
| **Minimal Gecko Source Patches** | `patches/*.patch` (`patches/series`) | MPL-2.0 | **Needs `apply-patches.sh --check` / rebase per release** |

## 2. Current Patch Series (Tested against Firefox `162.0.2`)

1. **`0001-sidebar-utility-dock.patch`**
   - **Target:** `browser/components/sidebar/sidebar-main.css`
   - **Why a patch is needed:** Firefox 162 renders the 4 bottom utility icons inside `sidebar-main`'s Shadow DOM; plain `userChrome.css` cannot style their rounded dock container.
   - **Effect:** Adds a clean `8px`-radius subtle container around `.buttons-wrapper` when expanded and enforces `0ms` transitions under `prefers-reduced-motion: reduce`.

2. **`0002-flourish-branding.patch`**
   - **Targets:**
     - `browser/branding/unofficial/locales/en-US/brand.ftl`
     - `toolkit/content/errors/net-error-illustrations.mjs`
     - `toolkit/content/widgets/moz-page-nav/moz-page-nav.css`
     - `browser/components/preferences/preferences.js`
   - **Why a patch is needed:** Enterprise policies and `userContent.css` cannot rewrite Fluent branding strings (`— Mozilla Firefox` window titles, `about:*` copy), the Shadow-DOM `<net-error-card>` mascot SVG references (`no-connection.svg`, `security-error.svg`), the Shadow-DOM Settings header Firefox logo (`moz-page-nav.css` → `.logo`), or the locked `browser.settings-redesign.enabled` default pane (`paneSync` with `Account and sync` / default-browser fox banner).
   - **Effect:** Rebrands core strings to **Flourish / FinnOS** (`brand-shorter-name`/`brand-short-name`/`brand-shortcut-name`/`brand-product-name` = `Flourish`, `brand-full-name` = `Flourish Browser`, `vendor-short-name` = `FinnOS`), points error illustrations to `resource://flourish-brand/error-offline.svg` and `error-security.svg`, swaps the Settings header logo to `resource://flourish-brand/flourish-mark.svg`, and opens `about:preferences` on `paneHome` instead of `paneSync`.
   - **Artifact-build note:** the artifact build compiles the `unofficial` branding, whose `brand.ftl` carries `Nightly` strings; the hunk therefore starts at line 19 (`@@ -19,9 +19,9 @@`) and must keep the following `trademarkInfo = { " " }` line as trailing context. Without it `git apply` rejects the hunk. `scripts/apply-patches.sh` is idempotent: it skips a patch when `git apply --reverse --check` succeeds, so re-running it on an already patched source tree neither fails nor duplicates changes.

## 3. Step-by-Step Firefox Upgrade Workflow

### Step 1: Bump the pinned version
Update `upstream/runtime.lock.json` with the new Firefox version, source tarball SHA-256, and `x86_64` / `aarch64` artifact SHA-256 checksums.

### Step 2: Fetch the updated runtime (for dev/QA)
```bash
./scripts/fetch-runtime.sh x86_64
```
Sync `bridge/policies.json` into `.runtime/x86_64/firefox/distribution/policies.json`.

### Step 3: Verify patches against the new upstream source tree
```bash
./scripts/apply-patches.sh --check /path/to/mozilla-firefox-src
```
If a patch fails:
1. Apply with 3-way context to inspect conflicts:
   ```bash
   git -C /path/to/mozilla-firefox-src apply --3way patches/0001-sidebar-utility-dock.patch
   ```
2. Update the hunk cleanly against the new file.
3. Regenerate the patch using `git diff`, preserving the MPL-2.0 header and updating `# Upstream Firefox version tested against: <new-version>`.
4. Never skip or disable failing patches silently.

The script is safe to re-run: patches already present in the source tree are detected via `git apply --reverse --check` and skipped.

### Step 4: Verify assets, tokens, policies, and runtime
```bash
./scripts/check.sh
./scripts/run-dev.sh --dump-bridge-check
```
Confirm all **109** live checks pass: `scripts/test-bridge.py` (48), `scripts/test-ui.py` (23 interactive own pages), `scripts/test-profile-sync.py` (14, fresh-profile state seeding), `scripts/test-branding.py` (7, patched-runtime branding on the artifact build), `scripts/test-native-host.py` (9, real WebExtension Native Messaging round trips), and `scripts/test-site-search.py` (8, site-search keyword bookmarks + URL bar result). Optional desktop checks: `scripts/test-platform-portal.py` (2), `scripts/test-platform-mpris.py` (4), `scripts/test-platform-drag.py` (3).

### Step 5: Re-run Visual QA
Capture fresh screenshots covering:
- Classic & Sidebar (Light & Dark)
- `about:newtab` (verify Flourish mark & wordmark, zero Pocket/Discover/sponsored cards)
- `about:neterror` (verify Flourish offline illustration, zero Firefox fox mascot)
- `about:preferences` (verify Sync/Account, More from Mozilla, and Labs are hidden)
- Many tabs, narrow (`840×700`), desktop (`1280×800`, `1366×768`), wide (`1920×1080`), focus ring, reduced motion.

## 4. Packaging & `resource://flourish-brand/` Registration
`scripts/build-artifact.sh` copies `ui/brand/flourish-mark.svg`, `error-offline.svg`, and `error-security.svg` into `toolkit/content/flourish-brand/` and registers them in `toolkit/content/jar.mn` as:
```text
% resource flourish-brand %contentaccessible/flourish-brand/ contentaccessible=yes
  contentaccessible/flourish-brand/flourish-mark.svg (flourish-brand/flourish-mark.svg)
  contentaccessible/flourish-brand/error-offline.svg (flourish-brand/error-offline.svg)
  contentaccessible/flourish-brand/error-security.svg (flourish-brand/error-security.svg)
```
This keeps the binary SVGs out of MPL-2.0 patch diffs while ensuring `resource://flourish-brand/*.svg` resolves cleanly inside `<net-error-card>` Shadow DOM during source builds.

**Deploying an artifact build to another machine/VM:** `obj-artifact/dist/bin` produced by the artifact build contains thousands of absolute symlinks pointing back into the build host's source tree (7,859 of them for Firefox `162.0.2`; they appear as broken links on any other machine and cause `Missing chrome or resource URL` startup failures). Copy the tree with symlinks dereferenced, e.g. `tar -chzf - -C upstream/firefox-source/obj-artifact/dist bin | ssh <vm> 'tar -xzf - -C <runtime-dir>/firefox --strip-components=1'`, and verify the target has `0` symlinks. After deploying, copy `bridge/autoconfig.js` to `defaults/pref/`, `bridge/flourish.cfg` to the runtime root, and `bridge/policies.json` to `distribution/` (the launcher/tests do this when the runtime dir is writable).

## 5. Rollback
Because patches are isolated in `patches/series` and upstream binaries are pinned by SHA-256 in `upstream/runtime.lock.json`, reverting a broken upgrade is a single `git revert` of the lockfile + patch commit followed by `./scripts/fetch-runtime.sh`.
