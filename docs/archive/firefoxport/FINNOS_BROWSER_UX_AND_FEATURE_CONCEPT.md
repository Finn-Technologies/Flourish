# FinnOS Browser — UI & Feature Concept

**Status:** Product/UX proposal for the Firefox migration  
**Date:** 24 December 2026  
**Scope:** Browser experience, UI modes, feature selection, download manager, FinnUI requirements, design references and licensing notes.  
**Not in scope:** Replacing the current browser engine, implementing the full migration, or redesigning FinnOS itself.

---

## 1. Product direction

FinnOS Browser should combine the familiarity of a conventional browser with the efficiency of a modern sidebar browser. It should feel calm, lightweight and immediately understandable—not like a browser that exposes every possible feature at once.

The product should take inspiration from:

- **Chrome / Helium:** familiar horizontal tabs, conventional navigation, compact controls and a low-friction first-use experience.
- **Arc / Zen:** vertical tabs, a persistent sidebar, pinned destinations, a clear separation between frequently used and temporary tabs, and a compact/focus-oriented layout.
- **Ardia:** onboarding that lets users choose a top-tab or sidebar layout, pinned tabs and folders, profiles, a command bar, a restrained downloads popover, and optional split/peek workflows.
- **Elaris:** careful native-UI hierarchy, restrained surfaces, good focus states, reduced-motion support, accessible controls, and a coherent component/token system.

These are references for interaction and product decisions, not a request to reproduce another browser pixel-for-pixel.

### Product principles

1. **Familiar first, powerful when needed.** A first-time user should be able to open a page, search, go back, create a tab and find a download without learning a new workflow.
2. **One browser, two layouts.** Classic and Sidebar modes must share the same underlying tab, navigation, history, bookmark and download models.
3. **Minimal by default.** Do not add a feature just because another browser has it.
4. **Native FinnUI only.** Every visible browser-chrome control must use the existing native FinnUI component system. Do not introduce GTK widgets, GPUI, Elaris UI, or an unrelated component library for browser chrome.
5. **Use Gecko's mature services.** Reuse Firefox's browser capabilities wherever possible instead of reimplementing downloads, permissions, profiles, extensions, security prompts or web navigation.
6. **Extend without clutter.** Advanced functions should be optional, discoverable and hidden until needed.
7. **Preserve the current FinnOS visual identity in the migration.** This concept defines browser-specific behavior and layout, not a wholesale FinnOS redesign.

---

## 2. Onboarding: choose the browser layout

The first-run onboarding should ask one clear question:

> **How would you like your tabs to appear?**
>
> - **Classic** — tabs across the top, like Chrome and Helium.
> - **Sidebar** — vertical tabs in a collapsible sidebar, like Arc and Zen.

Show a small, accurate preview of each mode. Do not make the user configure many other preferences before browsing. The choice should be changeable later in Settings, without losing or recreating tabs.

### Mode A — Classic

Target users: people coming from Chrome, Edge, Safari or Helium.

- Horizontal tab strip at the top.
- Familiar navigation and address/search field below or integrated into the top toolbar, following the current FinnOS window conventions.
- New Tab button at the end of the tab strip.
- Pinned tabs appear in a compact, visually distinct section at the start of the strip.
- Overflow behavior should remain understandable: tabs scroll or open a simple tab list; never shrink to unreadable widths.
- Keep the toolbar limited to Back, Forward, Reload/Stop, Omnibox and a small set of status/action icons.

### Mode B — Sidebar

Target users: Arc and Zen users, people with many open tabs, and users who prefer a vertical overview.

- A left sidebar containing the FinnOS Browser identity, pinned/favorite destinations, the tab list and a New Tab action.
- Tabs show favicon, readable title, loading state and a subtle audio indicator where relevant.
- The sidebar can collapse to a narrow icon rail and expand again. Width can be resized, with a sensible default and a reset option.
- The navigation/omnibox area remains easy to find and is not hidden among unrelated sidebar controls.
- A clear separator distinguishes pinned destinations from currently open tabs.
- Optional folders/groups may be added later; do not make nested folders mandatory for basic tab use.

### Shared behavior in both modes

- Same tabs and same session; switching modes only changes presentation.
- Reordering by drag-and-drop, with clear insertion indicators.
- Pin/unpin, duplicate, mute, close, reopen closed tab and close other tabs.
- Keyboard shortcuts follow familiar Firefox/browser conventions where possible.
- Context menus use the same commands and wording in both modes.
- Mode selection is a preference, not a separate profile or separate browser build.

**Do not implement two different tab engines.** The layout is a view over a shared tab model.

---

## 3. Visual direction and FinnUI requirements

### Visual target

Aim for a restrained blend rather than a direct clone:

- Zen: clean vertical-tab hierarchy and compact/focus mode.
- Arc: clear sidebar, pinned destinations and strong spatial organization.
- Helium: low visual noise, compact controls and privacy-first defaults.
- Ardia: modern but practical composition, layout choice, useful popovers and a command bar that does not dominate the interface.
- Elaris: consistent native control geometry, accessible focus and selection states, restrained hover/press feedback and reduced-motion behavior.

The result should look premium but remain familiar. Avoid excessive blur, glass effects, gradients, decorative borders, oversized icons, unnecessary labels and permanently visible tool panels. Use FinnOS's existing design language and tokens.

### FinnUI is mandatory

All browser chrome must be constructed from **native FinnUI components**:

- Buttons and icon buttons
- Text fields and the omnibox input
- Tabs and tab rows
- Menus, context menus and popovers
- Sidebar rows and section headers
- Badges, progress bars and status indicators
- Dialogs, sheets and settings controls
- Toasts and notifications within the browser UI

Do not pull in Elaris UI, GPUI, GTK, Qt or another UI toolkit as a parallel component system. Reuse existing FinnUI components first. If a browser-specific control is missing, add it to FinnUI or build it as a composed FinnUI component.

### Important engineering gate: FinnUI ↔ Firefox chrome

This requirement must be validated before the UI migration is considered architecturally settled.

Firefox's desktop browser chrome is rendered inside its own privileged UI environment (HTML/XUL/CSS/JavaScript). Noraneko's current interface approach is also web-technology based. A native Rust widget toolkit cannot simply be mounted inside Firefox's chrome as if it were a normal web component.

Therefore, Phase 1/2 must establish which of these is actually supported by the current FinnUI implementation:

1. **FinnUI has a web-compatible renderer or component export.** If so, create a supported FinnUI-to-Firefox-chrome adapter and use the same component definitions/tokens where feasible.
2. **FinnUI is exclusively native Rust.** Then a separate native FinnUI shell around an embedded Gecko surface would be required. This is a materially different architecture and must be prototyped first; desktop Gecko is not provided as a simple drop-in WebView in the same way as WebKitGTK or WebView2.
3. **A controlled native/Gecko integration bridge exists in FinnOS.** Document and test window ownership, input routing, focus, accessibility, clipboard, drag-and-drop, resizing, GPU surfaces and Wayland behavior before committing to it.

Do not silently replace native FinnUI with HTML lookalikes and call that compliance. If there is no supported integration path, stop and present the trade-off for an explicit architecture decision.

---

## 4. Recommended feature set

### 4.1 Core release — include

| Feature | Decision | Scope |
|---|---|---|
| Back / Forward / Reload / Stop | Include | Familiar navigation controls. |
| Omnibox | Include | Search and URL entry in one field, suggestions and clear loading/security state. |
| Horizontal tabs | Include | Classic mode. |
| Vertical tabs | Include | Sidebar mode. |
| Pinned tabs | Include | Small persistent set, visually distinct from open tabs. |
| Reorder / duplicate / close / reopen | Include | Basic tab management. |
| Session restore | Include | Restore windows/tabs after restart or crash, with a clear privacy policy. |
| Bookmarks / favorites | Include | Simple bookmark action and searchable list. |
| History | Include | Search, visit list and clear-history controls. |
| Download manager | Include | Dedicated FinnUI interface; details below. |
| Find in page | Include | Standard Ctrl+F behavior. |
| Private window | Include | Use Gecko's private-browsing behavior; do not invent a separate privacy engine. |
| Site permissions | Include | Camera, microphone, location, notifications, clipboard and pop-up permissions through Gecko's existing permission/security services. |
| Extension support | Include | Preserve Firefox WebExtensions support and normal installation/management pathways. |
| Passwords and autofill | Reuse Firefox | Do not build a parallel password manager. |
| Tracking protection | Reuse Gecko | Start with Firefox's supported protection; expose understandable controls. |
| Basic new-tab page | Include | Search field and favorites; no news feed or content recommendations. |

### 4.2 Add after the first stable release

| Feature | Decision | Reason |
|---|---|---|
| Workspaces / Spaces | Later | Useful, but adds state and profile semantics. Start with simple tab groups only if users need them. |
| Split View | Later | Valuable for power users; needs careful sizing, focus, keyboard and session behavior. Start with two panes, not four. |
| Peek / link preview | Later | Useful Arc/Elaris idea, but must not steal focus or create surprise navigation. |
| Command bar | Later | Search tabs, bookmarks, history and browser actions from one keyboard-first surface. |
| Picture-in-Picture polish | Later | Reuse Firefox's existing PiP implementation; do not build a second video player. |
| Tab sleeping / memory saver | Later | Only after measuring memory use and using safe Gecko lifecycle APIs. |
| Import from other browsers | Later | Import bookmarks, history and supported profile data after core migration. |

### 4.3 Explicitly out of scope for the initial browser

- Built-in AI assistant, page summarizer or AI search.
- Social feeds, news feeds, email, chat or a built-in office suite.
- Whiteboard/easel functionality.
- A custom sync server or account system. Revisit only after local profile/session behavior is stable.
- A custom password manager.
- A custom ad-blocking engine. Keep Gecko's tracking protection and allow compatible extensions; review any bundled extension's license separately.
- A custom browser extension API.
- A command-line agent automation API in the first release.
- Multi-connection download acceleration, scheduler/queues and an external download engine.
- Automatic opening or execution of downloaded files.
- Complex nested workspace/folder systems in the first release.

The guiding rule: if Firefox already provides a secure and mature implementation, FinnOS Browser should integrate it rather than replace it.

---

## 5. FinnOS Download Manager — product specification

A dedicated download manager is worth building because it is a visible, useful product feature and can be given a much better FinnUI presentation than a generic browser downloads page.

### Entry points

1. A downloads icon in the toolbar, with a small badge or progress indicator while downloads are active.
2. A compact, non-modal popover for quick actions. It should not unnecessarily steal focus from the web page.
3. A full Downloads page/panel for search, recent history and management.

The compact popover and full page must show the same underlying download data.

### Download list

Each row should show:

- File icon/type and filename.
- Source site/domain (not a long tracking-heavy URL by default).
- File size and downloaded amount when available.
- Progress bar and percentage for active downloads.
- Transfer speed and estimated remaining time only when reliable; hide them when unknown or unstable.
- Clear state: downloading, paused, completed, failed, cancelled or awaiting security decision.

Sort newest first. Separate active downloads from recent completed/failed downloads without creating many categories.

### Actions

**Active download:** Pause, Resume, Cancel, Copy source link (optional), show details.

**Completed download:** Open, Show in folder, Copy file path, Remove from list.

**Failed download:** Retry, Show details, Remove from list.

**Clear completed:** Remove completed entries from the list without deleting the actual files.

File deletion must be a separate explicit action, with a clear confirmation and wording. “Remove from list” must never delete the file from disk.

### Persistence and privacy

- Persist download metadata and status across restarts for normal windows.
- Keep private-window downloads scoped to the private session and do not write their metadata into normal browsing history/download history.
- Scope download lists to the correct Firefox profile/container where applicable.
- Never expose full URLs, local paths or filenames in routine logs/telemetry.
- Do not automatically execute downloaded files.
- Preserve Gecko's download reputation/security checks and warning flows. FinnUI should present them clearly; it must not bypass them.
- Use the user's configured Downloads directory and the FinnOS file/portal integration.

### Backend rule

Use Firefox's existing download subsystem and security checks as the source of truth. FinnOS Browser owns the presentation and browser-specific commands, not a second HTTP downloader. Do not introduce aria2, a parallel download service or custom multi-connection logic in the first release.

### Later enhancements

- Search and filters by file type/status/date.
- Multi-select and bulk remove from list.
- Optional auto-clear of old completed entries (never auto-delete files).
- Better retry explanations and file integrity details.
- Drag completed downloads into another application/page, if the FinnOS windowing and drag-and-drop integration supports it safely.

---

## 6. Reference review: what to learn from each browser

### Zen Browser

**Borrow the product ideas:**
- Vertical tabs as a first-class layout.
- Compact mode that gives the page more room.
- Workspaces as a later organizational feature.
- Glance/quick preview as a later feature.
- Split View as a later feature.

**Do not copy:** Zen's vertical-only product decision. FinnOS explicitly needs both Classic and Sidebar modes. Zen's own FAQ describes vertical tabs as a core design choice and says horizontal tabs are not planned in the near future.

References: [Zen website](https://zen-browser.app/), [Zen FAQ](https://docs.zen-browser.app/faq).

### Arc

**Borrow the product ideas:**
- Sidebar as a coherent home for tabs and pinned destinations.
- Strong visual separation between favorites and temporary tabs.
- Spaces as a useful later concept.
- Compact/focus-oriented interaction model.
- A downloads surface that is easy to reach but does not dominate the interface.

**Do not copy:** A large workspace system, easels, boosts or a dense collection of panels. The aim is to retain Arc's clarity, not its entire feature surface.

### Helium

**Borrow the product ideas:**
- Calm, compact interface.
- Sensible layout choices and customization without clutter.
- Privacy-conscious defaults and clear user consent.
- Avoid unsolicited accounts, telemetry and background services.

**Do not copy:** Helium's Chromium-specific patches or bundled code. Helium is GPL-3.0, so its source should not be brought into an MIT FinnOS component.

Reference: [Helium repository and license](https://github.com/imputnet/helium).

### Ardia

Ardia is particularly relevant because it combines Arc-like sidebar workflows with a conventional top-tab option. Its current documentation describes pinned tabs, folders/groups, profiles, command bar, Split View, Peek and plugins. Its December 2026 release notes also document a native Downloads popover, profile-scoped download lists and download cleanup behavior.

**Borrow the product ideas:**
- Onboarding choice between top tabs and sidebar.
- Pinned destinations and simple tab grouping.
- A collapsible sidebar.
- A command bar later, not as a required first-run concept.
- Split View and Peek later.
- A compact Downloads popover connected to a full Downloads page.
- Clear profile separation and privacy boundaries.

**Do not copy the architecture wholesale:** Ardia is a Rust/GPUI desktop application with its own Chromium-based engine distribution. It is not a Firefox UI framework. Its own source files are Apache-2.0, but the distributed app is GPL-3.0 because of its Helium-derived engine and other components. Its GPUI components also do not directly become FinnUI components.

References: [Ardia documentation](https://ardia.dev/docs), [Ardia repository](https://github.com/ardia-browser/ardia), [Ardia NOTICE](https://github.com/ardia-browser/ardia/blob/main/NOTICE), [Ardia release notes](https://ardia.dev/release-notes/).

### Elaris

Elaris is a Rust browser with an Arc-inspired interface, vertical tabs, Peek, Split View, private windows, downloads, history and session restore. Its UI framework is Elaris UI, derived from Rune. Its UI-design documentation is useful for native UI patterns: shared spacing/radius/typography tokens, consistent tab/popover surfaces, focus and selection treatment, reduced motion, WCAG contrast testing and a component gallery.

**Borrow the design principles:**
- Explicit surface hierarchy for active tabs, groups and popovers.
- Focus/selection states that are not confused with decorative borders.
- Reduced-motion support.
- Accessibility-aware component contracts.
- Component gallery and visual-state testing.
- Shared design tokens rather than one-off dimensions.

**Do not copy Elaris source code or Elaris UI into an MIT FinnOS component.** The Elaris repository declares GPL-3.0-only for the project. Its UI kit is part of that project. Reimplement the ideas using FinnUI instead.

References: [Elaris repository](https://github.com/obliqueco/elaris), [Elaris architecture](https://github.com/obliqueco/elaris/blob/main/docs/architecture.md), [Elaris UI design guide](https://github.com/obliqueco/elaris/blob/main/docs/ui-design.md), [Elaris license](https://github.com/obliqueco/elaris/blob/main/LICENSE).

---

## 7. Can we reuse code from Ardia or Elaris?

### Elaris: no direct code reuse for an MIT FinnOS UI

The Elaris repository declares **GPL-3.0-only**. Its native UI framework and component kit live inside that project. Copying Elaris UI implementation code into FinnUI or a MIT-licensed browser component would create a licensing conflict with the desired MIT distribution model.

Recommendation: use Elaris as a design/architecture reference only. Reimplement the relevant component behavior natively in FinnUI. Do not copy code, CSS, icons or assets without a separate license review.

### Ardia: selected source files may be reusable, but audit each file

Ardia's NOTICE says the distributed application is GPL-3.0 because its engine is built with Helium's GPL-3.0 patches, while Ardia's own source files are Apache-2.0. Therefore:

- A standalone Ardia-authored file explicitly covered by Apache-2.0 can generally be reused in a separate project if the Apache-2.0 conditions are followed.
- Preserve copyright and license notices, include the Apache-2.0 license text/attribution, identify modifications, and respect any NOTICE requirements.
- Do not copy Helium-derived patches, Chromium/CEF code, uBlock Origin code or other GPL/third-party files into the MIT FinnOS UI.
- Do not assume every file in the Ardia repository is Apache-2.0. Verify file provenance, headers, dependencies and the applicable third-party license before reuse.
- Ardia uses GPUI; its controls are not native FinnUI components. Directly transplanting UI components would likely bring GPUI coupling and defeat the FinnUI requirement.

Recommendation: **reimplement Ardia's UX ideas in FinnUI**. Consider copying only small, clearly Apache-2.0, framework-independent utilities if a file-by-file audit proves that they are independent of GPL code and practical to reuse.

This is an engineering license assessment, not legal advice. Before shipping, maintain a source-level Software Bill of Materials (SBOM) and have the final license inventory reviewed.

---

## 8. Proposed release plan

### First migration release

Focus on a usable Firefox-based browser while preserving the existing FinnOS design language:

- Classic and Sidebar onboarding modes.
- FinnUI-based browser chrome, subject to the FinnUI/Gecko integration gate.
- Navigation and omnibox.
- Shared tab model and session restore.
- Bookmarks and history.
- Dedicated FinnUI Download Manager.
- Private windows and site permissions.
- Firefox extensions and password functionality.
- Wayland, x86_64 first; keep AArch64 in CI/build planning.

### First follow-up release

- Tab groups/folders if user testing supports them.
- Command bar/quick switch.
- Peek/link previews.
- Improved download search/filtering.
- More keyboard shortcuts and accessibility polish.

### Later release

- Split View.
- Workspaces/Spaces (clearly distinguished from separate browser profiles).
- Memory-saving tab lifecycle features, after measurement.
- Optional sync, only after deciding on account, server and privacy requirements.
- Visual redesign only after the Firefox migration and functional parity are stable.

---

## 9. Acceptance criteria for the UI migration

The UI migration is complete only when:

- Both onboarding layouts work and can be changed later without losing tabs.
- Every visible browser-chrome control is implemented using native FinnUI components.
- The same tab model powers horizontal and vertical views.
- The browser is usable with keyboard and mouse; focus is visible and predictable.
- Reduced-motion preferences are respected.
- The Download Manager supports pause/resume/cancel/retry/open/show-in-folder/remove-from-list, with safe separation from file deletion.
- Private downloads do not leak into regular download history.
- No download is automatically executed.
- Existing Firefox security warnings and permission controls remain effective.
- The UI remains compact and uncluttered in both layouts.
- No Elaris GPL-3.0-only code or Helium GPL-3.0 code has been copied into MIT FinnOS components.
- Any reused Ardia file has a documented Apache-2.0 provenance and preserved notices.

---

## 10. Research references

- [Zen Browser — product and feature overview](https://zen-browser.app/)
- [Zen Browser FAQ — horizontal vs vertical tabs](https://docs.zen-browser.app/faq)
- [Helium — product and source/license](https://github.com/imputnet/helium)
- [Ardia — product documentation](https://ardia.dev/docs)
- [Ardia — current repository and build architecture](https://github.com/ardia-browser/ardia)
- [Ardia — NOTICE and component licensing](https://github.com/ardia-browser/ardia/blob/main/NOTICE)
- [Ardia — release notes, including Downloads behavior](https://ardia.dev/release-notes/)
- [Elaris — repository and product overview](https://github.com/obliqueco/elaris)
- [Elaris — architecture](https://github.com/obliqueco/elaris/blob/main/docs/architecture.md)
- [Elaris — native UI design guide](https://github.com/obliqueco/elaris/blob/main/docs/ui-design.md)
- [Elaris — GPL-3.0-only license](https://github.com/obliqueco/elaris/blob/main/LICENSE)

**Final product recommendation:** build a quiet, familiar browser with two layout choices, make FinnUI the only browser-chrome component system, reuse Gecko's mature browser services, and give downloads the one custom manager that materially improves the everyday experience. Everything else should earn its way into the product.
