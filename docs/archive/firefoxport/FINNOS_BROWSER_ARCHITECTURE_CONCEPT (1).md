# FinnOS Browser — Architecture Concept

> **Status:** Proposed architecture and migration plan  
> **Product:** FinnOS Browser  
> **Primary platform:** Linux desktop, Wayland-first  
> **Target architectures:** x86_64 and AArch64 (ARM64)  
> **Core principle:** Keep the existing FinnOS browser design for the initial migration. Move the browser foundation to Firefox/Gecko first; redesign only in a later, explicitly separate phase.

---

## 1. Product direction

FinnOS Browser should combine the familiarity and low learning curve of a conventional browser with selected productivity ideas from Arc, Zen and similar browsers.

The browser should:

- Feel familiar to people coming from Chrome, Safari or Firefox.
- Offer both horizontal and vertical tabs.
- Keep the default experience simple, lightweight and uncluttered.
- Make more advanced capabilities optional rather than forcing them into the default interface.
- Integrate cleanly with FinnOS and its own design system.
- Use a mature, well-maintained browser engine rather than creating a new engine.

The initial migration is **not a redesign project**. The current FinnOS browser UI and visual language are the design baseline. Existing layouts, spacing, colors, typography, icons, interaction patterns and animations should be preserved wherever technically possible. Improvements to the visual design belong in a later phase.

## 2. Recommended technical direction

Use **Mozilla Firefox / Gecko as the browser foundation** and build FinnOS-specific browser functionality around it.

Study and selectively reuse ideas and implementation patterns from:

- **Mozilla Firefox:** mature browser runtime, Gecko, WebRender, Stylo, networking, web platform support and browser infrastructure.
- **Noraneko:** modular separation between Firefox integration and browser features. Treat it as an actively developed architectural reference, not automatically as a production-ready drop-in runtime.
- **Floorp 12 and Floorp Runtime:** practical reference for integrating a custom browser UI and maintaining a Firefox-derived runtime with a patch/update workflow.
- **Zen Browser:** reference for user experience and Linux packaging/system-integration choices, not necessarily as the codebase to fork.

Do not assume that any one of these projects can be adopted unchanged. Before selecting code, inspect its current repository structure, build process, release status, architecture support and license notices. Prefer the smallest maintainable set of upstream components and patches.

### Architectural principle

Keep three concerns separate:

1. **Browser runtime:** Firefox/Gecko and the mature browser capabilities it provides.
2. **FinnOS integration layer:** the smallest practical bridge between Firefox and FinnOS-specific functionality.
3. **FinnOS browser UI and product features:** the existing FinnOS UI, migrated without a redesign, plus the browser features FinnOS chooses to expose.

The goal is to avoid carrying an entire feature-heavy browser such as Floorp when FinnOS only needs a small subset of its integration architecture.

## 3. UI and frontend approach

Firefox's desktop browser chrome is not a native Rust widget tree. It is built using Mozilla's browser UI technologies, including HTML, CSS, JavaScript and XUL-related infrastructure. A custom FinnOS browser UI can therefore be implemented within Firefox's browser-chrome environment while Gecko continues to render web content.

The current FinnOS design should be ported into that environment. Candidate frontend technologies include the technologies already proven in the selected upstream integration layer (for example, TypeScript and the framework used by the chosen Noraneko/Floorp code). Do not introduce a new UI framework merely for preference: first establish compatibility with the actual Firefox build and integration architecture.

Preserve the current UI as closely as possible during migration. The initial port should prioritize behavioral and visual parity, not new design exploration.

### Tab model

Use one underlying tab model. Horizontal and vertical tabs should be alternative presentations of the same tabs and browser state—not separate tab implementations.

The initial browser should prioritize:

- Horizontal tabs.
- Vertical tabs.
- Address/search bar and navigation controls.
- New tab, close, pin and reorder behavior.
- Bookmarks and history.
- Downloads.
- Basic settings and themes.
- Firefox extension compatibility and management, to the extent supported by the selected architecture.

More ambitious features such as workspaces, split view, peek/glance, AI features or extensive customization can be added later as independent features.

## 4. Rust and native FinnOS integration

Rust is important to FinnOS, but the project should use it where it provides a real integration or systems benefit.

Recommended division:

- **Firefox browser chrome/UI:** the technologies supported by Firefox's own browser UI environment.
- **Native FinnOS services and utilities:** Rust where appropriate.
- **Firefox-specific native integration:** Rust/XPCOM or other supported Mozilla integration mechanisms only when direct access to Firefox internals is required and the maintenance cost is justified.
- **Communication with FinnOS services:** prefer documented Linux interfaces such as D-Bus and XDG Desktop Portals over bespoke, tightly coupled interfaces.

Do not attempt to embed Gecko in a separate Rust window as the default architecture. Mozilla does not provide a simple, supported general-purpose desktop Gecko embedding API comparable to WebView2 or WebKitGTK. A separate native shell would introduce a substantial integration and maintenance project of its own.

A small separate Rust system service is a reasonable starting point for FinnOS-specific capabilities. Keep it independent from the Firefox runtime wherever possible.

## 5. Linux and FinnOS integration

The browser is Linux-only initially, Wayland-first, and should target both x86_64 and AArch64.

Prefer established desktop and Linux interfaces:

- Wayland support through Firefox's existing Linux platform backend.
- XDG Desktop Portals for file pickers and other portal-mediated desktop access where supported by FinnOS.
- D-Bus for communication with FinnOS services.
- MPRIS for media controls where appropriate.
- Desktop-entry and MIME registration for default-browser and URL handling.
- Native Messaging for extensions that need to communicate with external applications.
- Existing Firefox platform support for clipboard, drag-and-drop, input, windowing and accessibility wherever possible.

Do not replace working Firefox platform integration simply to remove a GTK dependency. GTK may exist as an implementation detail in Firefox's Linux platform layer without determining the visible FinnOS browser design. The browser UI should use FinnOS styling and components.

### Architecture targets

- Linux x86_64 is the first development and release target.
- Linux AArch64 should be included in the build strategy from the beginning, even if its first public release follows x86_64.
- Verify upstream support, build prerequisites, package availability and runtime behavior independently for both architectures.
- Do not assume that a prebuilt Noraneko runtime exists for each target; establish a reproducible build path from the selected Firefox runtime source.

## 6. Licensing

FinnOS itself must remain MIT-licensed. The browser may have a different license if necessary.

A practical starting policy is:

- FinnOS OS and independently developed OS components: MIT.
- Independently authored FinnOS UI/design-system libraries: MIT, where they do not contain or derive from copyleft-covered code.
- Firefox-derived code and modifications to MPL-covered files: comply with MPL-2.0 and preserve required notices.
- Noraneko/Floorp-derived code: follow the actual license and notices of the files being reused; do not assume every file is automatically covered by one license without checking.
- Firefox's third-party dependencies and bundled assets: preserve and satisfy their individual license obligations.

MPL-2.0 is file-level copyleft. Combining MPL components with an MIT-licensed operating system does not automatically relicense the entire OS under MPL. However, modified MPL-covered files and the relevant source distribution obligations must be handled correctly.

Before distributing builds, maintain a license inventory/SBOM, preserve upstream copyright and license notices, document modifications, and verify source availability obligations. Replace Mozilla/Firefox branding and trademarks with FinnOS branding unless the required permissions are obtained. This is an engineering plan, not legal advice; obtain a proper license review before a public release.

## 7. Runtime updates and maintenance

The most important long-term goal is to make Firefox updates predictable and low-maintenance.

Adopt the useful parts of Floorp Runtime's approach:

1. Track upstream Mozilla releases and security updates.
2. Create an automated update branch or pull request when a new upstream version is available.
3. Keep FinnOS-specific Firefox patches small, explicit and separately reviewable.
4. Reapply patches and stop the pipeline when a patch no longer applies cleanly.
5. Build and test the updated runtime.
6. Use an AI coding agent to investigate compatibility failures and propose fixes, not to silently bypass failed checks.
7. Require human review before publishing security-sensitive or production releases.

Keep the FinnOS UI and product features as separate from Firefox internals as practical. This separation is the key to avoiding repeated manual rewrites whenever Firefox changes.

## 8. Development principles

- Inspect before modifying. Understand the current browser repository, build system, UI and existing design before making architectural changes.
- Preserve the current UI throughout the initial migration.
- Prefer incremental, reversible changes over a large rewrite.
- Keep upstream changes separate from FinnOS-specific changes.
- Avoid maintaining unnecessary Floorp or Zen features.
- Do not make a new Rust component unless it solves a real integration requirement.
- Use reproducible builds and automated tests.
- Keep x86_64 and AArch64 in the architecture plan.
- Do not claim compatibility based only on a successful compile; test actual browsing and system behavior.
- Record assumptions, upstream dependencies, patches and known limitations.

## 9. Development phases

The phases are sequential at the architectural level. Tasks within a phase may be split up when useful, but the project should not skip prerequisites or allow parallel work to modify the same files without coordination.

### Phase 0 — Existing project inventory

Understand the current FinnOS browser implementation before changing it:

- Map repository structure, build commands, dependencies and runtime.
- Identify the current UI framework and design-system integration.
- Record existing features and their implementation locations.
- Capture screenshots or other visual references of important states.
- Identify Linux/Wayland assumptions and packaging.
- Record tests, known bugs and current behavior.
- Produce a migration map from current components to the proposed Firefox architecture.

**Deliverable:** an evidence-based inventory and migration plan. No redesign and no destructive changes.

### Phase 1 — Architecture and feasibility proof

- Inspect current Mozilla Firefox, Noraneko, Floorp 12, Floorp Runtime and Zen repositories.
- Verify current licenses, build prerequisites, release state and architecture support.
- Determine the most maintainable Firefox integration route.
- Prove a working Linux x86_64 build and investigate AArch64.
- Demonstrate a minimal custom browser-chrome change.
- Test whether the current FinnOS UI can be ported without a redesign.

**Deliverable:** a working technical spike and an explicit go/no-go recommendation.

### Phase 2 — Runtime and integration foundation

- Set up a reproducible Firefox-derived runtime build.
- Create the minimal integration/bridge layer.
- Remove or avoid unrelated Floorp/Noraneko product features rather than carrying them by default.
- Establish clear interfaces between browser UI, Firefox and FinnOS services.
- Document which changes require native builds and which can use faster UI/artifact builds.

**Deliverable:** a clean, reproducible runtime with a minimal integration layer.

### Phase 3 — Migrate the existing FinnOS UI

- Port the existing browser interface into Firefox's browser-chrome environment.
- Preserve current visual design and interaction patterns.
- Keep the existing design system and assets where possible.
- Ensure horizontal and vertical tabs share one underlying tab model.
- Avoid introducing new visual concepts during migration.

**Deliverable:** the existing FinnOS browser UI running on Gecko with visual and functional parity as far as practical.

### Phase 4 — Browser feature integration

- Integrate navigation, tab lifecycle, address/search, bookmarks, history, downloads, profiles and settings.
- Integrate Firefox extension support and management.
- Keep the feature set deliberately small.
- Add tests for each browser capability.

**Deliverable:** a usable daily-browser MVP with expected core browser behavior.

### Phase 5 — Rust and FinnOS system integration

- Integrate with FinnOS services through documented interfaces.
- Implement required Rust services/components only where justified.
- Integrate portals, D-Bus, MPRIS, desktop entries, default-browser handling and Native Messaging where applicable.
- Test Wayland behavior, file dialogs, clipboard, drag-and-drop, notifications and media controls.

**Deliverable:** a browser that behaves like a well-integrated FinnOS application.

### Phase 6 — Updates, packaging and architecture coverage

- Automate Mozilla upstream update detection and PR creation.
- Add patch validation and compatibility checks.
- Build packages for x86_64 and AArch64.
- Add reproducible CI builds, artifact verification and release checks.
- Add license inventory/SBOM generation and source-notice packaging.

**Deliverable:** maintainable update and release pipelines for both target architectures.

### Phase 7 — Stabilization and release readiness

- Test real websites and web standards behavior.
- Test extensions, profiles, downloads, authentication, media and DRM where supported/licensed.
- Test Wayland and FinnOS integration on supported hardware.
- Measure startup time, memory use and responsiveness.
- Fix regressions, accessibility issues and security-relevant problems.
- Verify clean installation, upgrades and rollback.

**Deliverable:** release candidate with documented limitations and repeatable tests.

### Phase 8 — Later redesign and product expansion

This phase is deliberately postponed until the Firefox migration is stable.

- Revisit the visual design using lessons from the migrated implementation.
- Refine Classic and Compact/vertical-tab experiences.
- Consider optional workspaces, split view and other advanced capabilities.
- Keep optional features modular and avoid bloating the default experience.

**Deliverable:** a deliberate product redesign, not a prerequisite for the initial migration.

## 10. Definition of success

The migration is successful when:

- The existing FinnOS design runs on a mature Firefox/Gecko runtime.
- Core browser features work without reimplementing Firefox infrastructure.
- The browser is usable on Wayland.
- x86_64 is reproducibly buildable and AArch64 has a verified build path.
- FinnOS-specific OS integration uses stable Linux interfaces where possible.
- Firefox updates can be tested and integrated through an automated, reviewable workflow.
- FinnOS itself remains MIT-licensed, with browser and third-party license obligations clearly documented.
- The initial product remains lightweight and familiar; redesign and advanced features are postponed until after the migration.
