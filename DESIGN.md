# Flourish Design Language: Quiet Glass

Status: normative design specification for the next Flourish browser chrome.
Baseline: `feat/flourish-2.0-firefox`, commit `7c65296f48802187db9f76bfab35d8007479472d` (2026-12-25).
Scope: the experimental Firefox/Gecko-based Flourish browser. Flourish is experimental and is not the default FinnOS browser; it may become the default later.
Companion document: [PLAN.md](PLAN.md).

This document defines appearance and interaction. It does not claim that a component already exists. The current branch has a GTK3 prototype on `main` and a Firefox 162.0.2 bridge/CSS build on this branch; the component specifications below are the target that `PLAN.md` schedules. Existing Firefox features are used, restyled, hidden, removed, or extended as described in the feature table there; only surfaces that do not exist in Firefox are built new.

## 1. Design position

**Quiet Glass is a solid interface with a small amount of glass.** The page is the brightest, largest thing in the window. Chrome is quiet, flat, and evenly spaced. Translucent material appears only where something genuinely floats above the page: menus, dropdowns, popovers, command palettes, and notifications. Everything else is solid.

Seven rules decide almost every case:

1. **The page leads.** Browser chrome uses neutral surfaces and one blue accent. No gradients, glow, decorative images, or animated backgrounds in chrome.
2. **One accent, one meaning.** Blue marks focus, selection, progress, and the primary action. It does not decorate section headings or icons at rest.
3. **Glass means floating.** A surface may be translucent only if it overlays page content and can be dismissed. Windows, settings, cards, rows, buttons, tabs, toolbars, downloads, extensions, the store, and onboarding are never glass.
4. **Tint means state or Space.** Neutral washes mark hover, press, and selection. Blue wash marks a selected control. A Space colour appears only as a 6px dot and an 8% sidebar tint. There is no fourth job for colour.
5. **Type is one family.** Fixel Display at 400 and 500 only. Size and muted colour create hierarchy; no synthetic bold, italics, or second typeface.
6. **Motion confirms, never performs.** Controls respond in 80 to 240ms. Tab selection is instantaneous. Nothing bounces, springs, pulses, or loops, except an indeterminate progress bar when a real operation is running.
7. **Plain words.** Labels name the thing or the result. No marketing voice, no cute empty-state jokes, and no "AI" or assistant language anywhere in the chrome.

### 1.1 Material layers

There are exactly three material layers. A surface belongs to one layer; layers do not mix inside one component.

| Layer | Surfaces | Material | Shadow | Rules |
| :--- | :--- | :--- | :--- | :--- |
| 0: ground | Window background, chrome, tab strip, toolbar, sidebar, settings sidebar, page background behind content | Solid `--fl-ground` or `--fl-chrome`. Optional frosted window effect is an OS-level preference, not a CSS surface. | None | No glass cards on top of this layer. |
| 1: page | Web content, internal Flourish pages, onboarding content area, store, settings pane, downloads and extensions lists | Solid `--fl-canvas` for the page field, `--fl-tile` for tiles and cards. | None | Always solid. Never frosted, even when Layer 0 has an OS frost. |
| 2: controls | Tabs, buttons, fields, toggles, rows, cards, chips, badges, list items, toolbar buttons | Solid `--fl-tile`, `--fl-input`, or a state wash plus a hairline. | None at rest | No glass. No drop shadow at rest. Hover stays flat. |
| 3: floating | Menus, dropdowns, popovers, command palette, context menus, notification cards, modal dialog frame | Glass panel or glass tile with backdrop blur. | Floating shadow (and a hairline in dark). | Only this layer is translucent. No glass on glass. Never place a glass surface inside another glass surface. |

Glass is disabled when any of these is true: the user prefers reduced transparency, the desktop reports "Reduce Transparency", a forced-colors or High Contrast mode is active, the compositor cannot blur, or the window is in a locked-down mode where transparency would reveal content behind it. In those cases every glass surface becomes `--fl-tile` with a 1px `--fl-hairline` border, and the shadow remains. Tooltips, buttons, badges, and any surface under 24px are never glass. Rows and cards are never glass because they are not floating.

### 1.2 State model

Every interactive component uses the same state order. State is never communicated by colour alone: selected controls also use a check, a fill, a position, or an `aria-selected` state; focus always has a visible ring.

| State | Light treatment | Dark treatment | Notes |
| :--- | :--- | :--- | :--- |
| Rest | Base surface and `--fl-ink` or `--fl-mute` label | Same roles | Hairline only where the component needs an edge. |
| Hover | `--fl-hover` over the base | `--fl-hover` over the base | 110ms in, 200ms out. No lift, no shadow. |
| Press | `--fl-press` over the base | `--fl-press` over the base | 80ms in, 180ms out. 1px content shift down is allowed for buttons only. |
| Focus-visible | Two-tone ring: 2px `--fl-ground` gap, 2px `--fl-accent-ink` ring. On filled accent or danger use a 2px white inner ring and 2px accent or white outer ring. | Same roles | Never remove the outline. Keyboard focus only; pointer focus does not show the ring. Ring is outside the control and never causes layout shift. |
| Disabled | 45% opacity on the whole control, no hover response | 45% opacity | A disabled control keeps its layout size and remains readable to assistive technology with `aria-disabled`. |
| Selected | Neutral selection uses `--fl-nav-selected`; control selection uses `--fl-accent-wash-selected` plus an accent mark; selected tab uses `--fl-tile` plus a hairline and `--fl-ink` | Same roles | Selection does not clear on hover. Hover adds a wash on top of the selected base. |

Invalid input uses `--fl-danger` for the 1px border and the 11/15 helper text, plus a plain-language message. Error is never shown by red text alone. Success and warning follow the same pattern with `--fl-success` and `--fl-warning`.

## 2. Colour tokens

Values are CSS hex. Where a source colour was written as ARGB (for example `#14000000`), the table gives the equivalent CSS RGBA value (`#00000014`). Tokens are emitted from `design/tokens.json` into `ui/tokens.css` and `ui/tokens-light.css` / `ui/tokens-dark.css` by `scripts/sync-tokens.py`; no component may define a raw colour.

### 2.1 Role tokens

| Token | Light | Dark | Role and permitted use |
| :--- | :--- | :--- | :--- |
| `--fl-ground` | `#FBFBFD` | `#0B0D12` | Window bone, gaps around the page, outermost background. |
| `--fl-chrome` | `#FBFBFD` | `#11151E` | Tab strip, toolbar, sidebar, utility window title bar, solid floating-panel replacement. |
| `--fl-tile` | `#FFFFFF` | `#171B24` | Raised controls at rest: tab selected, card, field on a tile, menu row, toast, dialog. |
| `--fl-input` | `#F4F6FA` | `#1C212D` | Address field at rest, search fields, text inputs, segmented-control trough, toggle track off. |
| `--fl-canvas` | `#F2F4F8` | `#0E1117` | Page field for internal Flourish pages and the main pane behind grouped cards. |
| `--fl-ink` | `#0F141A` | `#F5F7FA` | Primary text, active icon, selected label. |
| `--fl-mute` | `#646D7A` | `#949DAE` | Secondary text, captions, placeholder, inactive icons. |
| `--fl-dim` | `#4B5260` | `#B4BCCB` | Supporting body text where mute is too light, metadata on canvas. |
| `--fl-hairline` | `#00000014` | `#FFFFFF22` | Control and container borders, dividers with meaning, focus base. |
| `--fl-hairline-soft` | `#0000000D` | `#FFFFFF12` | Group dividers, quiet card outline, list separators. |
| `--fl-accent` | `#0066DB` | `#0066DB` | Filled accent surface: primary button, toggle on, progress fill, selected check. Same value in both themes. |
| `--fl-accent-ink` | `#0066DB` | `#5CAEFF` | Accent text, link, focus ring, selected icon, accent outline. Never use on a large filled accent surface. |
| `--fl-on-accent` | `#FFFFFF` | `#FFFFFF` | Text and icons on `--fl-accent`. White on #0066DB is 5.35:1. |
| `--fl-accent-wash-hover` | `#0066DB1A` | `#0066DB1A` | Hover tint on a selectable control, 10% accent. |
| `--fl-accent-wash-selected` | `#0066DB29` | `#0066DB29` | Selected tint on a control, 16% accent. |
| `--fl-nav-selected` | `#0F141A12` | `#FFFFFF24` | Selected navigation row or neutral selected list item. |
| `--fl-hover` | `#0F141A0E` | `#FFFFFF0E` | Neutral hover wash, 5.5% of ink or white. |
| `--fl-press` | `#0F141A17` | `#FFFFFF17` | Neutral press wash, 9% of ink or white. |
| `--fl-danger` | `#DC2626` | `#E03E42` | Danger text, icon, and 1px validation border only. |
| `--fl-danger-fill` | `#DC2626` | `#DC2626` | Destructive filled button. White text is 4.83:1 in both themes. Do not use #E03E42 behind white text. |
| `--fl-success` | `#15803D` | `#22C55E` | Success text and icon. |
| `--fl-warning` | `#B45309` | `#F59E0B` | Warning text and icon. |
| `--fl-white` | `#FFFFFF` | `#FFFFFF` | Icons or text on filled accent and danger surfaces, and the toggle thumb. |
| `--fl-scrim` | `#00000066` | `#00000099` | Modal dialog backdrop only. Not used for dropdowns or menus. |

Contrast checks for the shipped pairings: ink on ground 17.9:1 light and 18.11:1 dark; mute on ground 5.07:1 light and 7.12:1 dark; accent ink on ground 5.18:1 light and 8.29:1 dark; white on accent 5.35:1; white on danger fill 4.83:1; danger on ground 4.67:1 light and 4.57:1 dark. The lowest permitted text pairing is 4.5:1. Hairlines and disabled controls are exempt from text contrast; they are not used as the only signal.

### 2.2 Glass, blur, and shadow tokens

| Token | Light | Dark | Use |
| :--- | :--- | :--- | :--- |
| `--fl-glass-panel` | `#FBFBFDA6` | `#11151EA6` | 65% chrome colour for menus, dropdowns, popovers, command palette. |
| `--fl-glass-tile` | `#FFFFFFD9` | `#171B24D9` | 85% raised tile colour for notifications and small floating cards. |
| `--fl-blur-panel` | `35px` | `35px` | Backdrop blur for panel glass. |
| `--fl-blur-notification` | `15px` | `15px` | Backdrop blur for notification cards. |
| `--fl-shadow-floating` | `0 8px 32px rgba(0, 0, 0, 0.12)` | `0 12px 40px rgba(0, 0, 0, 0.45)` | Layer 3 surfaces only. Dark also gets a 1px `--fl-hairline` edge. |
| `--fl-shadow-dialog` | `0 16px 48px rgba(0, 0, 0, 0.18)` | `0 16px 48px rgba(0, 0, 0, 0.45)` | Modal dialogs only; pair with the scrim and a hairline in dark. |

Glass surfaces must be opaque enough that text behind them cannot reduce legibility. Text on glass uses `--fl-ink` on light and dark; never place body text directly on the blurred area without a glass fill. A glass panel that must contain a scrollable list keeps the list area on a solid `--fl-tile` inset only if the list needs its own scroll boundary; otherwise the list rows sit directly on the panel glass and the panel itself scrolls. A nested floating surface inside a menu or popover is not allowed. Use an inline expansion instead.

### 2.3 Space palette

Space colour is identity, not decoration. It appears as a 6px dot beside the Space name and as an 8% tint of the sidebar ground behind the Space's section. It does not tint tabs, toolbars, buttons, links, or page content. The default Personal Space uses no colour and no tint.

| Space | Token | Colour | 8% sidebar tint (light) | 8% sidebar tint (dark) |
| :--- | :--- | :--- | :--- | :--- |
| Blue | `--fl-space-blue` | `#0066DB` | `#0066DB14` | `#0066DB14` |
| Teal | `--fl-space-teal` | `#0E8C87` | `#0E8C8714` | `#0E8C8714` |
| Green | `--fl-space-green` | `#2F8F4E` | `#2F8F4E14` | `#2F8F4E14` |
| Amber | `--fl-space-amber` | `#B26A00` | `#B26A0014` | `#B26A0014` |
| Violet | `--fl-space-violet` | `#6A4CD1` | `#6A4CD114` | `#6A4CD114` |
| Rose | `--fl-space-rose` | `#C0426A` | `#C0426A14` | `#C0426A14` |

The dot must also carry a non-colour cue in the Space menu and settings: the Space name and a check mark on the current Space. A Space colour is never the only way to tell Spaces apart.

## 3. Typography

One family: **Fixel Display**. Weights 400 and 500 only. Font size is in px, line height in px. Medium 500 is reserved for primary buttons, the single key number in a dialog, and the wordmark; if only Regular is available, use 400 and do not synthesise bold. The FinnOS SDK currently ships only `FixelDisplay-Regular.otf`; `PLAN.md` records the missing Medium file as an asset task.

| Role | Weight | Size / line | Colour at rest | Use |
| :--- | :--- | :--- | :--- | :--- |
| Tab label | 400 | 12 / 16 | `--fl-ink` selected, `--fl-dim` inactive, `--fl-mute` hover | Horizontal and vertical tabs; truncates with ellipsis, never wraps. |
| Address | 400 | 14 / 20 | `--fl-ink`; URL host can use `--fl-dim` | Address field and command bar input. |
| Menu, list, field label | 400 | 14 / 20 | `--fl-ink` primary, `--fl-mute` secondary | Menu items, rows, text and search fields, toggle labels, card titles. |
| Control label | 500 | 14 / 20 | `--fl-on-accent` on accent, `--fl-ink` otherwise | Buttons and segmented choices. Falls back to 400 without Medium. |
| Panel title | 400 | 16 / 22 | `--fl-ink` | Window title, dialog title, store detail title, settings card heading. |
| Page heading | 400 | 26 / 32 | `--fl-ink` | Onboarding title, top-level page title in settings, downloads, extensions, store. |
| Section heading | 400 | 12 / 16 | `--fl-mute` | Group labels such as "Today", "Installed", "Advanced". No uppercase transform, no letter spacing. |
| Detail / meta | 400 | 11 / 15 | `--fl-mute` | File size, install date, shortcut hint, helper text, error explanation. |
| Micro | 400 | 10 / 14 | `--fl-mute` | Badges and counts only where 10px has 4.5:1 contrast; not for body text. |
| Keycap | 500 | 11 / 14 | `--fl-dim` | `Ctrl`, `Shift`, and shortcut keycaps on `--fl-input`, radius 4px, 1px hairline. |
| Empty-state line | 400 | 14 / 20 | `--fl-dim` | One sentence explaining the empty state and, if useful, one action below it. |

Text never uses accent colour for whole paragraphs. Links in body copy use `--fl-accent-ink` with underline on hover; navigation uses ink. Headings do not use 500 except the wordmark and primary button labels. Maximum line length for onboarding and settings prose is 68 characters.

## 4. Spacing, sizes, and radii

### 4.1 Spacing scale

| Token | Value | Common use |
| :--- | :--- | :--- |
| `--fl-space-0` | 0 | Reset |
| `--fl-space-05` | 2px | Dot-to-label gap, focus gap |
| `--fl-space-1` | 4px | Icon-to-label, tab gap, toolbar gap, vertical row rhythm |
| `--fl-space-2` | 8px | Popover padding, row horizontal padding, card inner gaps, sidebar padding |
| `--fl-space-3` | 12px | Card padding, block gap, button horizontal padding |
| `--fl-space-4` | 16px | Window content padding, group gap, page side gutters |
| `--fl-space-5` | 20px | Detail pane padding, onboarding block separation |
| `--fl-space-6` | 24px | Settings content gutter, store grid gap |
| `--fl-space-8` | 32px | Page top spacing, onboarding step gap |
| `--fl-space-10` | 40px | Empty-state vertical offset |
| `--fl-space-12` | 48px | Large section separation |
| `--fl-space-16` | 64px | Onboarding visual margin |

Spacing uses this scale only. Component-local optical values that are not on the scale (a 1px border, a 2px focus gap, a 6px dot) are defined as size tokens, not as arbitrary padding.

### 4.2 Fixed sizes

| Token | Value | Applies to |
| :--- | :--- | :--- |
| `--fl-toolbar-height` | 48px | Main toolbar and the slim toolbar inside utility windows. |
| `--fl-tabstrip-height` | 40px | Horizontal tab strip, including the 4px bottom inset. |
| `--fl-tab-height` | 32px | Horizontal tab; vertical tab rows use the 36px row height. |
| `--fl-tab-height-compact` | 28px | Tab in the compact layout's 32px secondary row above the address field. |
| `--fl-toolbar-height-compact` | 44px | Toolbar row in the compact layout; the address field keeps its 36px height with 4px vertical padding. |
| `--fl-bookmarks-height` | 32px | Bookmarks bar when the user turns it on; off by default. |
| `--fl-control-height` | 32px | Default button, field, select, segmented control, search field. |
| `--fl-control-height-compact` | 28px | Icon-only toolbar button, tab close, row action. |
| `--fl-icon-button-hit` | 32px | Minimum hit box for every icon button, including 28px visual buttons. |
| `--fl-row-height` | 36px | Settings navigation, lists, pickers, download-style list rows. |
| `--fl-menu-row-height` | 32px | Menu items, dropdown results, command palette results. |
| `--fl-tab-close` | 20px visual, 28px hit | Tab close button; visible on hover, selected, or keyboard focus. |
| `--fl-site-icon` | 16px | Tab favicon, address field, menu row. Larger site tiles use 24px. |
| `--fl-icon` | 16px | Inline icons, buttons, rows. Window headers and empty states use 20px. |
| `--fl-icon-stroke` | 1.5px | All chrome icons on a 24x24 grid. |
| `--fl-space-dot` | 6px | Space dot. |
| `--fl-toggle-track` | 36x20px | Toggle visual; 40x28px hit area. |
| `--fl-toggle-thumb` | 16px | Toggle knob, 2px inset. |
| `--fl-progress-track` | 4px | Download and operation progress bars, radius 999px. |
| `--fl-sidebar-width` | 220px expanded, 48px collapsed | Vertical tab strip and Settings navigation. |
| `--fl-settings-content-max` | 680px | Maximum width of the settings pane content before it centers. |

### 4.3 Radii

| Token | Value | Applies to |
| :--- | :--- | :--- |
| `--fl-radius-xs` | 4px | Badges, chips, keycaps, tiny status pills, progress bar. |
| `--fl-radius-sm` | 6px | Buttons, text fields, search fields, menu rows, segmented options. |
| `--fl-radius-md` | 8px | Horizontal tabs, rows, tiles, hover cards, toasts, Space dot container, extension icon tile. |
| `--fl-radius-lg` | 12px | Windows, menus, dropdown panels, popovers, cards, grouped panels, store cards, onboarding option cards. |
| `--fl-radius-notification` | 18px | Notification cards and in-window toasts. |
| `--fl-radius-pill` | 999px | Address field, capsule search in onboarding, switches, avatars, filter pills. |

Concentric rule: a nested surface has a radius no larger than its parent minus the gap between them. In practice: tabs (8) inside the strip (0); rows (8) inside a pane (0); cards (12) inside a window (12); a 6px menu row inside a 12px menu with 8px padding would mathematically want an 4px radius, so menu rows use 6px and are treated as flat list items, not as a nested rounded surface. Cards inside cards are not used; a group inside a card is a flat section separated by a `--fl-hairline-soft` divider. Buttons sit directly on the card or window surface. Pills use 999px wherever they appear, regardless of nesting.

## 5. Motion

Motion tokens come from FinnOS and are the only durations and easing curves allowed. Hover and press transitions are for background, border, and opacity. Geometry changes use the surface tokens. Transform is reserved for toggle thumbs, 1px button press offsets, and the command palette opening from its anchor (opacity plus 4px translate at most).

| Token | Value | Easing | Use |
| :--- | :--- | :--- | :--- |
| `--fl-motion-hover-in` | 110ms | ease-out | Background and border on pointer enter. |
| `--fl-motion-hover-out` | 200ms | ease-out | Background and border on pointer leave. |
| `--fl-motion-press-in` | 80ms | ease-out | Press wash in. |
| `--fl-motion-press-out` | 180ms | ease-out | Press wash out. |
| `--fl-motion-surface-open` | 240ms | ease-out | Menus, dropdowns, popovers, dialogs, command palette, onboarding step change. Opacity plus 4px translate. |
| `--fl-motion-surface-close` | 160ms | ease-in-out | Closing the same surfaces. Opacity plus 4px translate back. |
| `--fl-motion-scrim-in` | 200ms | ease-out | Modal scrim fade in. |
| `--fl-motion-scrim-out` | 140ms | ease-in-out | Modal scrim fade out. |
| `--fl-motion-theme` | 360ms | ease-in-out | Theme token swap only. Disabled under reduced motion. |

Zero-duration interactions: tab selection, tab hover, tab close, tab reorder, toolbar button press, toggle state change, checkbox tick, pin or unpin, and switching Settings panes. These change on the input frame with no easing and no bounce. Menus and dropdowns animate only on open and close; their rows and hover states are instant or use hover-in at most. A progress bar's determinate fill uses a 200ms width transition; an indeterminate bar may loop only while a real operation is running and must stop when the operation ends. No skeleton shimmer if reduced motion is on; show a static "Loading" row instead.

Reduced motion (`prefers-reduced-motion: reduce` or the FinnOS setting): all transitions become 0ms; floating surfaces appear and disappear by opacity only; no translate, scale, or looping motion. Reduced transparency and High Contrast follow section 1.1.

## 6. Icons and brand mark

- 16px line icons with 1.5px stroke on a 24x24 grid, round caps and joins, from the MIT-licensed Hugeicons Free set already normalised in `ui/icons/`. No filled icon variants, no two-tone icons, no emoji as an icon.
- 20px is used only for window headers and empty states; 24px favicons are used only in site shortcuts and the new-tab tile grid. Extension-supplied icons render at 32px or 40px in the extensions window, and 48px in the store card, from the AMO response, with a neutral placeholder when absent.
- Current inventory is 13 icons. The new chrome requires at least the additional icons listed in `PLAN.md` (back, forward, reload, stop, plus, close, search, downloads, extensions, menu, settings, history, bookmarks, sidebar, split view, spaces, pin, mute, reader, translate, zoom, timer, sync folder, store, trash, external open, folder, check, chevron, info, warning, and lock states). Every icon is added to `ui/icons/` with the existing Hugeicons licence notice.
- The Flourish mark is the existing simple monogram in `ui/brand/flourish-mark.svg`, recoloured to `--fl-accent-ink` when it sits on chrome, and to `--fl-on-accent` when it sits on a filled accent surface. It is not placed on every toolbar; it appears on onboarding, the new-tab page at 24px, and the About card.
- Favicons are site-provided, rendered at 16px in tabs and at 24px in tiles, on a 24px tile with 8px radius. A failed favicon shows the 16px globe icon, never a letter unless the site tile is a user shortcut without a favicon.
- Browser product icons, app icon, and the in-product wordmark are Flourish only. Engine logos and wordmarks must not appear in chrome, packaging, notification titles, or the store. The one exception in normal chrome is the About card and About dialog, which state `Uses the Gecko engine, version <version>.` as plain text in 14/20 body type, with no Gecko logo. The stock diagnostic pages (`about:support`, `about:gpu`, `about:policies`, `about:licenses`, `about:config`, reachable through the Advanced path) keep their stock text because altering them would falsify support information. `PLAN.md` lists the exact files and strings to change.

## 7. Component specifications

Common rules for every component: colours come from the role tokens in section 2; text from section 3; spacing from section 4; motion from section 5. A state not mentioned explicitly uses the global state model in section 1.2. "Selected" applies only to components that can be selected; where it does not apply, it is marked n/a. Tooltips are solid `--fl-tile`, radius 6px, 6px by 8px padding, 11/15 text, 1px `--fl-hairline`, floating shadow, and are never glass. They appear after 500ms of hover or immediately on keyboard focus and never contain interactive content.

### 7.1 Tab

**Anatomy.** Favicon 16px, label, optional audio icon 12px, optional timer badge, close button 20px visual with a 28px hit area. Pinned tabs show a 16px favicon only; when no favicon is available, they show a single 12/16 500 letter from the title. A pinned tab never shows a close button; its tooltip includes the full title and "Pinned".

| Property | Horizontal | Vertical |
| :--- | :--- | :--- |
| Height | 32px | 36px |
| Radius | 8px | 8px |
| Horizontal padding | 10px | 10px |
| Gap between favicon, label, close | 4px | 8px between leading icon and label; 4px to trailing |
| Width | 120px minimum, 220px maximum, flexible | Full strip width minus 16px side padding |
| Label | 12/16 400, one line, ellipsis | 12/16 400, one line, ellipsis |
| Close visibility | Hidden at rest on inactive tabs; shown on hover, on the selected tab, and on keyboard focus | Always shown when expanded; hidden in the 48px collapsed rail |
| Pinned size | 32x32px, centred in the strip with 4px gaps | 36x36px hit row, icon centred on the 48px rail |

**Colour and states.**

| State | Surface | Label and icon | Close |
| :--- | :--- | :--- | :--- |
| Rest, inactive | Transparent; no border | `--fl-dim` label, favicon normal | Hidden until hover |
| Hover | `--fl-hover`, radius 8px | `--fl-ink` label | Appears, hover wash on the 20px button |
| Press | `--fl-press` | `--fl-ink` | Press wash |
| Focus-visible | Base surface unchanged | `--fl-ink` | Two-tone focus ring around the tab or the focused close button |
| Disabled (window locked or tab closing) | 45% opacity | 45% opacity | 45% opacity, no response |
| Selected, active window | `--fl-tile` plus 1px `--fl-hairline` | `--fl-ink` label; favicon normal | Visible, `--fl-ink` on hover |
| Selected, inactive window | `--fl-tile` plus 1px `--fl-hairline-soft` | `--fl-dim` label | Visible at 45% opacity until hover |
| Selected and hovered | `--fl-tile` plus `--fl-hover` overlay | `--fl-ink` | Visible |
| Pinned at rest | Transparent | 16px favicon; no label | Not available |
| Pinned selected | `--fl-tile` plus hairline | Favicon normal | Not available |

**Motion.** Selection, hover, close, pin, and unpin are instant, 0ms, with no scale, no slide, and no bounce. The close button appears by opacity only at hover-in if the platform needs a transition, but the hit area is always present once visible. Clicking close removes the tab on the next frame; there is no collapse animation. Dragging a tab uses the platform's native drag image and a 2px accent insertion line.

**Interaction.** Single click selects, middle click closes, double click toggles the strip size only if the user has enabled that shortcut in Settings. `Ctrl+W`, `Ctrl+T`, `Ctrl+Shift+T`, `Ctrl+Tab`, and `Ctrl+1` to `Ctrl+9` use the editable shortcut map. Keyboard focus reaches every tab in strip order. The close button is a separate focus stop and has `aria-label="Close <title>"`.

**Tab context menu.** The menu uses 7.6 with no nested submenus. Items, top to bottom: "New tab to the right", "Reload", "Duplicate", "Pin tab" or "Unpin tab", "Auto-close timer..." (reads "Auto-close timer: <time> left..." when a timer is set, where `<time>` is for example "14 min"; the dialog is in `PLAN.md` section 7.4), "Add tab to folder...", "Move to new window", "Close tab", "Close other tabs", "Close tabs to the right". Items that do not apply to the tab are hidden. A tab with a timer shows the 12px timer badge before its close button and its tooltip appends "Closes in <time>".

### 7.2 Tab strip

**Horizontal strip.** 40px high, `--fl-chrome` background, 4px top and bottom padding, 8px left and right padding, 4px gap. A 1px `--fl-hairline` line separates it from the toolbar below. Tabs fill from the left; a 28px new-tab button with a 32px hit box follows the last tab, and pinned tabs sit first, separated from regular tabs by a 1px by 16px `--fl-hairline` divider with 8px horizontal margin. The strip scrolls horizontally by wheel or trackpad, shows 28px overflow buttons only when tabs overflow, and never shows a permanent scrollbar. A drag indicator is a 2px `--fl-accent` vertical line with 4px rounded ends. In the compact layout the same strip is a 32px secondary row placed directly above the toolbar: 2px top and bottom padding, 4px tab gap, tabs 28px high with 8px horizontal padding, no Space header or bottom utility row, overflowing tabs reachable by horizontal scroll and a 28px overflow button only when needed. It is the same native tab strip, not a second component.

**Vertical strip.** 220px wide by default, resizable from 180px to 320px, collapsible to a 48px icon rail. `--fl-chrome` background, 8px padding, 4px gap. Top to bottom: a 36px Space switcher row (6px dot, Space name, chevron), a 36px search-tabs row (search icon, label "Tabs", shortcut hint), tab groups, the tab list, a Live folders group when at least one folder exists, a 4px flexible gap, and a bottom 32px utility row with new tab, downloads, and menu buttons. The Live folders group has a 12/16 400 `--fl-mute` heading "Folders" and one 28px row per folder: radius 6px, 8px horizontal padding, 8px gap, 16px folder icon, 12/16 400 name, and a right-aligned member count in 11/15 `--fl-mute`. Rows use the menu item states in 7.6 (rest, hover, press, focus, disabled 45% when the folder has no readable members). Single click opens every member as a tab in the current Space and leaves the folder in place; the row context menu holds "Open folder", "Rename...", and "Delete folder...". In `top` and `compact` layouts the same list is reached from "Folders" in the application menu (`PLAN.md` section 7.5). A non-default Space adds an 8% Space tint behind its own section only, with a 12px section heading row (6px dot and 12/16 400 name); the tint never spans the toolbar or page. Collapsed rail: 48px wide, 8px vertical padding, 4px gap, 32px icon rows, no labels, tooltips on hover.

**States.** The strip background is always solid `--fl-chrome`; it does not hover or select. Its controls use the icon-button states in 7.7. The Space switcher row: rest transparent, hover `--fl-hover`, press `--fl-press`, focus ring, disabled 45%, selected/current Space `--fl-nav-selected` with a check and a 6px dot. Section headings are not interactive. The resize handle is a 6px invisible hit area that shows a 1px `--fl-hairline` on hover and uses `col-resize`; it has no selected state.

**Motion.** Tab movement, selection, and close are instant. Collapsing or expanding the vertical strip uses 240ms open and 160ms close on width and opacity, ease-out and ease-in-out respectively, with no overshoot; reduced motion makes it instant. The Space menu uses the menu motion in 7.6. The strip never animates its own background.

### 7.3 Toolbar

**Geometry.** 48px high, `--fl-chrome` background, 8px left and right padding, 4px gap, one 32px vertical centreline. A 1px `--fl-hairline` line sits under the toolbar when the page or tab strip touches it. Groups are separated by a 1px by 20px `--fl-hairline-soft` divider with 4px horizontal margin. In the compact layout the toolbar row is 44px high with 4px vertical padding around the 36px-high controls; the compact tab row sits directly above it with no divider line between them.

Left to right: back, forward, reload or stop (one button whose icon changes with loading state), address field (flexible, minimum 240px, maximum none), then site actions inside the address field, then a 4px gap, then downloads 28px, extensions 28px, split view 28px only when a split is available or active, Spaces 28px in horizontal mode, and the menu button 28px. All icon buttons are 28px visual inside a 32px hit box, radius 6px, 16px icon. Back and forward are disabled at the ends of history. Reload changes to Stop while a page is loading; its tooltip and accessible name change from "Reload" to "Stop loading". In vertical mode the Spaces button moves to the strip header and is not duplicated in the toolbar.

The optional bookmarks bar is off by default. When enabled it is 32px high, 8px side padding, 4px gap, rows 28px high with radius 6px, a 16px favicon, and 12/16 400 labels. Its first item is "Bookmarks" or a folder tree; the last item is "All bookmarks".

**States.** Toolbar icon buttons: rest transparent with `--fl-dim` icon; hover `--fl-hover` with `--fl-ink` icon; press `--fl-press`; focus ring; disabled 45% with no hover; selected or active tool `--fl-accent-wash-selected` with `--fl-accent-ink` icon and a 2px bottom marker inside the button only for a persistent tool such as an open split view. The toolbar itself has no hover or selected state.

**Motion.** Toolbar buttons are instant on press and hover with no translate. Reload-to-Stop changes the icon on the loading-state frame with no cross-fade. The address dropdown opens below the toolbar with surface motion.

### 7.4 Address field

**Geometry.** 36px high, fully pill-shaped (999px), `--fl-input` at rest, 1px `--fl-hairline`, 0 12px padding, 8px gap between the leading site icon and text, 14/20 400 text. Leading site icon is 16px: lock for HTTPS, warning icon for a certificate or mixed-content problem, globe for plain HTTP or an internal page. The host is `--fl-ink`; any path and query are `--fl-dim`; the placeholder "Search or enter an address" is `--fl-mute`. Trailing site actions are 28px hit buttons inside the field: Reader when the page is readable, Translate when the page is not in the interface language, Zoom when zoom is not 100%, a timer icon when auto-close is set, and a bookmark star. They appear only when relevant; hidden actions do not reserve space.

**Colour and states.**

| State | Surface | Border or ring | Text and icon |
| :--- | :--- | :--- | :--- |
| Rest, unfocused | `--fl-input` | 1px `--fl-hairline` | Text `--fl-ink`; site icon `--fl-mute`; placeholder `--fl-mute` |
| Hover, unfocused | `--fl-input` plus `--fl-hover` | 1px `--fl-hairline` | Unchanged |
| Press, unfocused | `--fl-input` plus `--fl-press` | 1px `--fl-hairline` | Unchanged |
| Focus | `--fl-tile` | 2px `--fl-accent-ink` ring outside a 2px `--fl-ground` gap; border becomes transparent | `--fl-ink`; placeholder `--fl-mute`; selected text `--fl-accent` with `--fl-on-accent` |
| Focus with dropdown open | `--fl-tile` | Same focus ring; no second ring on the panel | Text `--fl-ink`; trailing field actions remain inside the field |
| Disabled | `--fl-input` at 45% opacity | Hairline at 45% | 45% opacity, not editable |
| Selected text | Selection fill `--fl-accent` | Not applicable | Selected text `--fl-on-accent` |
| Invalid scheme (pasted, not submitted) | `--fl-input` | 1px `--fl-danger` | Helper text in the dropdown: "This address cannot be opened." |

The field grows no taller on focus. All rings use box-shadow or outline so text and icons never move. At 240px wide, trailing actions collapse into a single 28px overflow button; the field never shows a second row. While editing, the URL is shown in full instead of the display form, and the site icon changes to a search icon when the input is treated as a search query. There is no "Ask AI", assistant button, or sparkle inside the field.

**Motion.** Focus ring and surface change use hover-in timing, 110ms, or appear instantly if the platform reports reduced motion. The dropdown follows 7.5. Text selection and typing are native and have no custom animation.

### 7.5 Dropdown

The dropdown is the floating panel for address suggestions, search suggestions, tab search, and field autocomplete. It is the only autocomplete surface; the address field does not open separate popovers for each provider.

**Geometry.** Layer 3, radius 12px, `--fl-glass-panel`, 35px backdrop blur, 1px `--fl-hairline-soft` edge, floating shadow, 8px padding, 4px below the address field or search field, aligned to the field's left edge, width equal to the field but at least 360px and at most 720px, maximum height `min(420px, 60vh)` with internal scroll. On narrow windows it may extend to the window's right padding but never off-screen or under the window controls.

**Rows and zones.** Each single-line result is 32px high, radius 6px, 8px horizontal padding, 8px gap, 16px icon on the left, 14/20 400 primary line and optional 11/15 right-aligned detail. A two-line result (page title plus URL) is 44px high with 4px vertical padding; the primary line is 14/20 400 `--fl-ink` and the secondary line is 11/15 400 `--fl-mute`, both ellipsised. Group labels are 12/16 400 `--fl-mute` with 8px top and 4px bottom padding. A divider is 1px `--fl-hairline-soft` with 4px vertical margin. The footer hint row is 28px high, 11/15 `--fl-mute`: "Enter to open. Shift+Enter for a new window. Esc to close."

**States.**

| State | Surface | Text and icon | Notes |
| :--- | :--- | :--- | :--- |
| Rest row | Transparent on panel glass | `--fl-ink` primary, `--fl-mute` secondary, `--fl-mute` icon | No hover wash on rows with a URL action until hovered |
| Hover row | `--fl-hover`, radius 6px | `--fl-ink` primary, `--fl-dim` icon | Instant |
| Press row | `--fl-press`, radius 6px | `--fl-ink` | Instant; the action runs on pointer up inside the row |
| Keyboard focus / active result | `--fl-nav-selected`, radius 6px, plus a 2px inset left bar in `--fl-accent-ink` | `--fl-ink` primary, `--fl-accent-ink` action icon | This is the single keyboard cursor; mouse hover does not move it until the pointer moves onto a row |
| Disabled row | 45% opacity, no hover | 45% opacity | Used for unavailable actions, not for hidden results |
| Selected/current result | `--fl-nav-selected` with a 16px check at the right and `aria-current` | `--fl-ink` | For the already-open tab or the current search engine; one selected result per group at most |
| No results | Panel glass with 12px 16px padding | 14/20 `--fl-ink` "No matches"; 11/15 `--fl-mute` "Press Enter to search for this text." | Replaces the row area; no illustration |
| Loading results | Panel glass; a 32px row with the 16px search icon and "Searching..." in `--fl-mute` | No spinner unless loading lasts longer than 400ms; then a static 16px activity mark | Never blocks typing |
| Disabled panel (parent field disabled) | Solid tile fallback, hairline, 45% opacity | 45% opacity | Does not open |

**Motion.** Open with 240ms ease-out, opacity from 0 to 1 and translateY from -4px to 0; close with 160ms ease-in-out in reverse. Rows are instant. Scrolling is native and inertial; no scroll-linked transforms. Under reduced motion, open and close are opacity only, 0ms or native instant.

**Keyboard.** `ArrowDown` and `ArrowUp` move the active result, wrapping only within the results and never into group labels; `PageUp` and `PageDown` move five rows; `Enter` opens the active result; `Shift+Enter` opens it in a new window where supported; `Ctrl+Enter` opens it in a new tab; `Escape` closes the dropdown and returns focus to the field; `Tab` completes the active search or URL and moves focus out. The active result is announced with `aria-activedescendant`. No menu or submenu may open from inside the dropdown; multi-step actions happen in the row or in the main menu.

### 7.6 Menu

The menu covers the application menu, tab context menu, page context menu, Space menu, and overflow menus. It is one component with one geometry.

**Geometry.** Layer 3, radius 12px, `--fl-glass-panel`, 35px blur, 1px `--fl-hairline-soft` edge, floating shadow, 8px padding, minimum width 240px, maximum width 320px, maximum height 70vh with a 4px scrollbar gutter. It is anchored 4px from its trigger or pointer, flips above or left when it would cross the window content edge, and is clamped inside the window. One column only; no nested submenus.

Item: 32px high, radius 6px, 8px horizontal padding, 8px gap, 16px leading icon where used, 14/20 400 label, 11/15 400 shortcut hint or chevron at the right. Group label: 12/16 400 `--fl-mute`, 8px top and 4px bottom padding. Separator: 1px `--fl-hairline-soft` with 8px vertical margin. The menu header, when used for a Space or account-less profile, is 36px high with a 6px Space dot or 24px profile tile and 14/20 label.

**States.**

| State | Surface | Content | Notes |
| :--- | :--- | :--- | :--- |
| Rest item | Transparent on panel glass | `--fl-ink`; shortcut `--fl-mute`; icon `--fl-mute` | Destructive item uses `--fl-danger` text and icon, not a red fill |
| Hover item | `--fl-hover`, radius 6px | `--fl-ink`; shortcut `--fl-dim`; icon `--fl-ink` | Instant |
| Press item | `--fl-press`, radius 6px | `--fl-ink` | Action fires on release inside the row |
| Keyboard focus / active item | `--fl-nav-selected`, radius 6px, 2px inset left bar `--fl-accent-ink` | `--fl-ink`, icon accent if it is a checkbox-like toggle | Never draw a separate outer ring that clips at the panel edge |
| Disabled item | 45% opacity, no hover | 45% opacity | Remains focusable with `aria-disabled="true"` so its reason can be read from the tooltip |
| Selected item (checkable) | Transparent with a 16px accent check and `--fl-accent-ink` icon | `--fl-ink` label | Used for current layout, Spaces, zoom, and toggles; never a filled accent row |
| Menu panel, opening/closing | Glass panel; fallback to tile plus hairline when glass is off | Panel content | Never scrolls horizontally; long labels ellipsis, shortcut remains visible |

**Motion.** Panel open 240ms ease-out, opacity plus 4px translate from the anchor's direction; close 160ms ease-in-out. No staggered items, no animated chevrons, no ripple. Under reduced motion the panel changes by opacity only.

**Keyboard.** `ArrowDown` and `ArrowUp` move by one item and skip separators and group labels; `Home` and `End` jump to the first and last item; type-ahead matches labels; `Enter` or `Space` activates; `Escape` closes and returns focus to the trigger; `Tab` closes and moves to the next toolbar control. Checkable items use `menuitemcheckbox` with `aria-checked`, not a toggle switch inside a menu.

### 7.7 Buttons

**Variants.** Primary (one per view or dialog), secondary, ghost, quiet icon-only, destructive filled, and destructive outline. Primary actions are valid on their own surface: "Import" on onboarding, "Install" in the store, "Delete file" only in a confirmation dialog. Two primary buttons never appear in the same row.

| Property | Default | Compact | Large (onboarding and empty states) |
| :--- | :--- | :--- | :--- |
| Height | 32px | 28px visual, 32px minimum hit box | 36px |
| Horizontal padding | 12px | 10px | 16px |
| Minimum width | 64px | 28px for icon-only; 56px with label | 88px |
| Radius | 6px | 6px | 6px |
| Icon | 16px, 8px gap before label | 16px, 6px gap | 16px, 8px gap |
| Label | 14/20 500, fallback 400 | 14/20 500, fallback 400 | 14/20 500, fallback 400 |
| Icon-only | 28px visual in 32px hit box, square | Same | Not used |

**Colour and states by variant.**

| Variant | Rest | Hover | Press | Focus-visible | Disabled | Selected/pressed-in toggle |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Primary | `--fl-accent` fill, `--fl-on-accent` label and icon, no border | Accent fill plus `--fl-hover` overlay | Accent fill plus `--fl-press` overlay; 1px down | 2px white inner ring, 2px `--fl-accent-ink` outer ring | 45% opacity, no hover | n/a |
| Secondary | `--fl-tile`, 1px `--fl-hairline`, `--fl-ink` label, `--fl-dim` icon | Tile plus `--fl-hover` | Tile plus `--fl-press`; 1px down | Two-tone gap and accent ring | 45% opacity | `--fl-accent-wash-selected` fill, 1px `--fl-accent-ink` border, accent icon, ink label |
| Ghost | Transparent, `--fl-ink` label, `--fl-dim` icon | `--fl-hover` | `--fl-press`; 1px down | Two-tone gap and accent ring | 45% opacity | `--fl-accent-wash-selected`, accent icon, accent-ink label |
| Quiet icon-only | Transparent, `--fl-dim` icon | `--fl-hover`, `--fl-ink` icon | `--fl-press`; no translate in toolbar or tab strip | Two-tone gap and accent ring | 45% opacity | `--fl-accent-wash-selected`, `--fl-accent-ink` icon |
| Destructive filled | `--fl-danger-fill`, `--fl-white` label and icon | Danger fill plus `--fl-hover` overlay | Danger fill plus `--fl-press` overlay; 1px down | 2px white inner ring, 2px accent outer ring | 45% opacity | n/a |
| Destructive outline | Transparent or tile, 1px `--fl-hairline`, `--fl-danger` label and icon | `--fl-hover` | `--fl-press`; 1px down | Two-tone gap and accent ring | 45% opacity | n/a |

**Rules.** No button has a gradient, glow, icon circle, or shadow at rest. Buttons never contain a toggle or a second button. A button that opens a menu has a 16px chevron after the label and `aria-haspopup="menu"`. Icon-only buttons always have an accessible name and a tooltip. Hover is 110ms in and 200ms out; press fill is 80ms in and 180ms out. The 1px down shift exists only on pointer press for default and large buttons, never on toolbar or icon-only buttons, and never on keyboard activation.

### 7.8 Toggles

**Geometry.** Visual track 36x20px, radius 999px, inside a 40x28px hit box. Thumb 16px circle, 2px inset from the track edge, white with a 1px `--fl-hairline-soft` edge. Label is 14/20 400 `--fl-ink` to the left with an 12px gap; helper text, when needed, is 11/15 `--fl-mute` under the label. The toggle sits at the trailing edge of a row when the row uses one; it is never centred between two labels.

**States.**

| State | Track | Thumb | Label and helper |
| :--- | :--- | :--- | :--- |
| Rest, off | `--fl-input` plus 1px `--fl-hairline` | 2px from left | `--fl-ink`; helper `--fl-mute` |
| Hover, off | `--fl-input` plus `--fl-hover` | Unchanged | Unchanged |
| Press, off | `--fl-input` plus `--fl-press` | Unchanged until activation on release | Unchanged |
| Focus-visible, off | Track unchanged | Track gets a 2px `--fl-ground` gap and 2px `--fl-accent-ink` ring | Unchanged |
| Disabled, off | 45% opacity | 45% opacity | 45% opacity |
| Selected/on | `--fl-accent` fill, no border | 2px from right | `--fl-ink` |
| Hover, on | Accent plus `--fl-hover` overlay | 2px from right | Unchanged |
| Press, on | Accent plus `--fl-press` overlay | 2px from right | Unchanged |
| Focus-visible, on | Accent fill; 2px white inner ring and 2px `--fl-accent-ink` outer ring | 2px from right | Unchanged |
| Disabled, on | 45% opacity | 45% opacity | 45% opacity |

**Motion.** The thumb moves 16px in 160ms ease-out with no overshoot; under reduced motion it changes position instantly. The track colour changes in the same 160ms or instantly. Clicking the label toggles the control; `Space` toggles it when focused. Onchange is announced through `aria-checked` and, for settings that take effect immediately, a 14/20 status line under the row that reads "On" or "Off" only when the label alone is ambiguous.

### 7.9 Rows

**Geometry.** A standard row is 36px high, radius 8px, 10px horizontal padding, 8px gap, 16px leading icon (or 24px site tile where identity matters), 14/20 400 label, optional 11/15 400 metadata right-aligned or under the label. A two-line row is 48px high with 4px vertical padding and a 16px leading icon. A compact menu row is governed by 7.6, not this section. Row groups have 4px between rows and 8px between groups. Dividers are 1px `--fl-hairline-soft` inset by 10px, used only between logical groups, not between every row.

**States.**

| State | Surface | Content | Notes |
| :--- | :--- | :--- | :--- |
| Rest | Transparent on canvas, tile, or card | Label `--fl-ink`; metadata `--fl-mute`; icon `--fl-mute` | Non-interactive rows keep this state for the life of the screen |
| Hover | `--fl-hover`, radius 8px | Label `--fl-ink`; icon `--fl-dim` | Instant or 110ms |
| Press | `--fl-press`, radius 8px | Label `--fl-ink` | Instant |
| Focus-visible | Base surface unchanged | Unchanged | 2px `--fl-accent-ink` ring drawn inside the row (negative 2px offset) so it is never clipped by the list |
| Disabled | 45% opacity | 45% opacity | No hover or press response |
| Selected, navigation row | `--fl-nav-selected`, radius 8px | Label `--fl-ink`; icon `--fl-accent-ink`; 2px by 16px accent marker at the left edge, vertically centred | `aria-current="page"`; keyboard focus still draws its ring over the selected surface |
| Selected, selectable list row | `--fl-accent-wash-selected`, radius 8px | Label `--fl-ink`; trailing 16px `--fl-accent-ink` check | `aria-selected="true"`; one check per row, no marker bar |
| Selected and hovered | Selected surface plus `--fl-hover` overlay | `--fl-ink` | Still shows the check or marker |

**Rules.** A row is either a link, a button, a radio-like choice, a checkbox-like choice, or a static item, never a container with nested buttons. If a row needs a secondary action, it is a separate 28px icon button with a 32px hit box at the trailing edge and a 4px gap; clicking that button does not select the row. Rows never use glass. Two-line rows use 14/20 label and 11/15 meta. Motion is hover and press only; selection is instant.

### 7.10 Cards

A card groups related settings, summary content, or one store item. It is a Layer 1/2 solid surface, never glass, and never contains another card.

**Geometry.** Radius 12px, `--fl-tile` fill, 1px `--fl-hairline-soft` border at rest for non-interactive cards; interactive cards use `--fl-hairline` so they read as controls. Padding 12px, 8px gap between children, 12px gap between sections. On a card, the heading is 16/22 400 `--fl-ink`, body is 14/20 400 `--fl-dim`, and metadata is 11/15 400 `--fl-mute`. An optional 28px icon tile with a 16px icon sits at the top-left with an 8px gap before the heading; the icon tile is `--fl-input` with radius 8px. Cards never lift on hover and never gain a shadow. A section inside a card is flat, separated by a 1px `--fl-hairline-soft` divider with 8px vertical margin, not by a second rectangle.

**States (interactive cards; non-interactive cards have only rest and disabled).**

| State | Surface | Border and content | Notes |
| :--- | :--- | :--- | :--- |
| Rest | `--fl-tile` | 1px `--fl-hairline`; heading `--fl-ink`; body `--fl-dim` | No shadow |
| Hover | `--fl-tile` plus `--fl-hover` | Border becomes `--fl-hairline` with `--fl-accent-ink` 1px only if the whole card is the primary choice | Cursor is pointer; 110ms hover-in |
| Press | `--fl-tile` plus `--fl-press` | Press wash only | No translate for a whole card; if the card is a button, 1px down is allowed on pointer press |
| Focus-visible | Rest surface | 2px `--fl-ground` gap and 2px `--fl-accent-ink` ring outside the card | Ring sits in the surrounding gutter; cards have at least 8px gutter |
| Disabled | 45% opacity | 45% opacity | No hover |
| Selected | `--fl-accent-wash-selected` over `--fl-tile` | 1px `--fl-accent-ink` border; 16px accent check in a 20px badge at the top-right; `aria-checked="true"` or `aria-selected="true"` | Used by onboarding option cards, store item selection, and single-choice cards. Hover adds `--fl-hover` on top; the check stays. |

**Motion.** Hover-in 110ms, hover-out 200ms, press-in 80ms, press-out 180ms; selection is instant. No scale, lift, or diagonal slide. A card disclosure (advanced section) opens with 240ms height and opacity ease-out and closes with 160ms ease-in-out; reduced motion is instant. Large cards never use the surface translate used for floating panels.

### 7.11 Windows

**Frame.** A Flourish utility window uses `--fl-chrome` for its title bar and `--fl-canvas` for its content field. When the compositor draws client-side corners the outer radius is 12px; otherwise the window manager owns the corner and no CSS corner is forced. There is no glass, no image behind the chrome, and no marketing banner. Title bar is 40px high, 12px left and right padding, title 16/22 400 `--fl-ink` left-aligned after a 16px Flourish mark or 16px section icon. Controls at the right are 28px visual in 32px hit boxes with 4px gaps; Close is `--fl-ink` at rest with `--fl-hover` on hover. Content padding is 16px on every side; a page header is 26/32 400 `--fl-ink` with optional 14/20 400 `--fl-mute` supporting line, and 16px below it before the first group. Content is centered when the pane would otherwise exceed 680px of text width.

**States.**

| State | Title bar | Title and mark | Controls |
| :--- | :--- | :--- | :--- |
| Active rest | `--fl-chrome`, 1px `--fl-hairline` bottom edge | `--fl-ink` | Close at `--fl-ink`; other controls `--fl-dim` |
| Inactive | `--fl-chrome` | Title `--fl-mute`; mark 45% opacity | Controls 45% opacity until pointer enters the window |
| Hover control | Unchanged | Unchanged | `--fl-hover`, radius 6px; close uses `--fl-press` only on press |
| Press control | Unchanged | Unchanged | `--fl-press`, radius 6px |
| Focus-visible control | Unchanged | Unchanged | Two-tone gap and accent ring |
| Disabled control | Unchanged | Unchanged | 45% opacity, no hover |
| Selected | Not applicable at window level | Not applicable | Not applicable; the OS marks the active window |

**Sizes and minimums.**

| Window | Default | Minimum | Notes |
| :--- | :--- | :--- | :--- |
| Browser window | User choice | 720x480px | Standard Flourish chrome; the page can go smaller if the user resizes. |
| Settings | 960x680px | 760x560px | 220px sidebar collapses to a 56px icon rail under 820px window width. |
| Downloads | 760x560px | 560x420px | One pane; header controls wrap to two rows at minimum width. |
| Extensions | 1000x700px | 820x580px | List plus detail; below 900px the detail pane replaces the list in place with a Back button. |
| Store | 1000x700px | 820x580px | Search plus grid; three columns at 1000px, two at 820px, one below 680px. |
| Onboarding | 900x620px | 760x540px | One centered column, maximum 560px wide, no scrolling at minimum height. |
| Confirmation dialog | 420px wide | 360px wide | Height follows content; max 80vh with body scroll. |

**Dialogs.** A confirmation dialog is Layer 3: radius 12px, `--fl-glass-panel` with 35px blur, shadow dialog, 1px `--fl-hairline-soft` edge, 20px padding, `--fl-scrim` behind it, title 16/22 400, body 14/20 400 `--fl-dim`, 16px below body, actions right-aligned with 8px gap, Cancel left of the confirming action. The confirming action is primary for a neutral action and destructive filled for deletion. A modal uses `role="dialog"`, `aria-modal="true"`, focus trapped until dismissed, `Escape` cancels, and focus returns to the trigger. No dialog is used for ordinary settings changes; those happen in place. Dialog open 240ms opacity plus 4px scale from 0.98 to 1 is not allowed because scale is not in the motion budget, so use opacity plus 4px translateY only. Scrim fades 200ms in and 140ms out. Under reduced motion, both are instant with opacity.

**Utility window opening and closing.** The operating system animates a new window. Flourish does not add a CSS window-open animation. In-window panes replace their content instantly except when a dialog or dropdown opens as specified. A utility window is single-instance per application: choosing Downloads when it is already open focuses that window and brings it to the front; choosing Settings with a specific pane from a menu opens that pane instead of a second Settings window.

### 7.12 Downloads window

**Layout.** 760x560px default, 560x420px minimum. Title bar as in 7.11. Content on `--fl-canvas`, 16px padding. Header row: page heading "Downloads" on the left; a 32px search field 240px wide with 16px search icon and placeholder "Search downloads" on the right. Below, 12px gap, a filter row of four pills: "All", "Active", "Completed", "Failed". Each pill is 28px high, radius 999px, 12px horizontal padding, 14/20 400. Below that, 8px gap, the list fills the remaining height and scrolls as one surface.

**Filter pills.** Rest transparent with `--fl-dim` label; hover `--fl-hover`; press `--fl-press`; focus two-tone ring; disabled 45%; selected `--fl-accent-wash-selected` with `--fl-accent-ink` label and a 16px check only when the check does not crowd the row. The selected pill is announced with `aria-pressed="true"` or as a tab; "All" is selected by default.

**List.** Group heading "Active" appears only while a transfer is running; completed groups are "Today" and "Earlier", 12/16 400 `--fl-mute`, 8px top and 4px bottom padding. Each download row is 56px high, radius 8px, 12px horizontal padding, 12px gap. Leading 40x40px `--fl-input` tile, radius 8px, with a 24px file-type icon. Text column: filename 14/20 400 `--fl-ink`, ellipsised; meta 11/15 400 `--fl-mute` (size, time remaining, or "Completed"); if failed, meta is `--fl-danger` and reads "Download failed." plus a 11/15 `--fl-mute` reason on the next line if available. Trailing actions are 28px icon buttons (Cancel while a download is running; Retry when it failed; Open, Show in folder, and Remove when it is completed) with 32px hit boxes; only actions valid for that state are visible, and Open or Show in folder also appears as a text button when the row is selected. A running download shows a 4px progress track under the meta line, `--fl-input` track, `--fl-accent` fill, radius 999px, with `role="progressbar"` and an accessible percentage. A canceled row shows meta "Canceled" in `--fl-mute` with Retry and Remove icon buttons. There is no Pause action in any state.

| State | Row surface | Progress and actions | Notes |
| :--- | :--- | :--- | :--- |
| Rest | Transparent | Track and fill visible only while active | Completed rows show "Open" and "Show in folder" on hover or selection |
| Hover | `--fl-hover`, radius 8px | Actions become fully opaque | 110ms in |
| Press | `--fl-press` | Action under the pointer uses its button press | Row itself does not activate on click |
| Focus-visible | Row unchanged | Focus ring on the row or on the focused icon button | Row is a focus stop only when it has actions; buttons are separate focus stops |
| Disabled | 45% opacity | Actions disabled with `aria-disabled` | Used while a file is being verified or removed |
| Selected | `--fl-nav-selected`, radius 8px | Persistent Open and Show in folder text buttons at the right | Single selection; Up, Down, Enter, and Delete operate on the selected row |
| Failed | Transparent | Meta in `--fl-danger`; Retry icon button visible | Retry re-requests the original URL |

**Empty and error states.** True empty: centered 20px download icon, 8px gap, heading 16/22 "No downloads yet", 4px gap, body 14/20 `--fl-dim` "Files you download appear here. They are saved to your Downloads folder." Search or filter with no matches: 16px search icon, "No downloads match your search.", 12px gap, ghost button "Clear search". If the Downloads folder cannot be written, a 36px row at the top of the list, solid tile, hairline, danger icon, reads "Downloads folder is not available." and offers a secondary button "Choose folder".

**Destructive confirmation.** Removing an entry from the list opens no dialog; it removes the row and offers "Undo" for 8 seconds in a 36px toast, radius 18px, glass tile, blur 15px, bottom-left of the content, with a ghost "Undo" button. Deleting the file from disk always opens a confirmation dialog: title "Delete file from disk?", body "This removes the file from your Downloads folder. This cannot be undone.", actions "Cancel" and destructive filled "Delete file". The two actions are never swapped or combined.

**Motion.** Rows are instant on hover and press, except the 110ms hover wash. Progress fill width transitions over 200ms; when a download completes, the progress track disappears on the next frame and the meta changes to "Completed" with no celebratory animation. Toast enters with 240ms opacity and 4px rise; leaves with 160ms opacity. No preview badge and no simulated rows: every row is backed by `Downloads.ALL` (see `PLAN.md`).

### 7.13 Extensions window

**Layout.** 1000x700px default, 820x580px minimum. Utility window frame and title bar from 7.11. Content on `--fl-canvas` with 16px padding. Header: page heading "Extensions" left, supporting line "Additions you have installed." in 14/20 `--fl-mute` below it; on the right a 32px search field 240px wide with placeholder "Search extensions" and a secondary button "Install from file...". Below 16px gap is the two-pane region, filling the remaining height.

Left pane is the installed list, 340px wide (min 300px, max 400px), transparent on canvas, scrolling. Rows are 56px high, radius 8px, 8px padding, 8px gap: 32x32 extension icon in a `--fl-input` tile with radius 8px, name 14/20 400 `--fl-ink` ellipsised, summary 11/15 400 `--fl-mute` ellipsised, trailing toggle on the right. Each row is a selectable item with an adjacent toggle, not a button inside a button: the row region selects the extension and the toggle region has its own hit area. Use a 12px gap between the row label column and the toggle.

Right pane is one card on the canvas: radius 12px, `--fl-tile`, 1px `--fl-hairline-soft`, 20px padding, scrolling. Top row: 40px extension icon in a 40x40 `--fl-input` tile, radius 8px; title 16/22 400 `--fl-ink`; version and author 11/15 `--fl-mute`. Description 14/20 400 `--fl-dim`, maximum 68 characters per line. Then 12px, a 1px `--fl-hairline-soft` divider, then section heading "Permissions" 12/16 `--fl-mute`, followed by 36px rows with a 16px icon and 14/20 labels ("Read and change data on all sites", "Access browsing history", and the extension's declared permissions in plain language). Then a 36px toggle row "Run in Private Windows" with helper "Off by default." Then actions: destructive outline "Remove", secondary "View listing" when the extension came from AMO, and ghost "Copy ID". Remove opens the confirmation dialog: title "Remove <name>?", body "Its data will be deleted from this profile. You can install it again later.", actions "Cancel" and destructive filled "Remove".

**States.** Pane backgrounds do not hover. Extension list rows follow 7.9 selectable rows: rest transparent; hover `--fl-hover`; press `--fl-press`; focus ring inside row; disabled 45%; selected `--fl-nav-selected` with a 2px left accent marker and `--fl-accent-ink` icon outline, while the extension's own icon stays full colour. The trailing toggle follows 7.8: rest off, hover, press, focus, disabled 45%, on with accent fill. The detail card is not itself interactive, so it has only rest and disabled (45% if the extension is being removed). Permission rows are static; no hover. Header buttons follow 7.7.

| Area | Rest | Hover | Press | Focus-visible | Disabled | Selected |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| List row | Transparent, ink name, mute summary | `--fl-hover` | `--fl-press` | Inset 2px accent ring | 45% opacity | `--fl-nav-selected`, accent marker, icon tile hairline |
| Row toggle | Off: input track; on: accent track | Wash overlay on track | Press overlay on track; thumb moves on release | Two-tone ring around track | 45% opacity | On/off by thumb position and `aria-checked` |
| Detail card | Tile plus soft hairline | No hover | No hover | Not focusable as a whole | 45% opacity while removing | Not applicable |
| Action buttons | By variant in 7.7 | Variant hover | Variant press | Variant focus | 45% opacity if invalid | Not applicable |

**States of the pane.** Loading reads "Loading extensions..." in 14/20 `--fl-mute` at the top-left of the list; no spinner for the first 400ms. Empty library: centered 20px extensions icon, heading 16/22 "No extensions installed", body 14/20 `--fl-dim` "Add one from the store or install a signed .xpi file.", buttons secondary "Open store" and ghost "Install from file...". No search matches: "No extensions match your search." with ghost "Clear search". A file install failure appears as a 36px inline error row above the list with danger icon and 14/20 text, not a modal: "That file could not be installed. Only signed extensions from addons.mozilla.org are accepted." When an extension asks for a new permission at runtime, Gecko's native permission prompt decides the request; the detail pane's Permissions list is informational and never grants anything.

**Motion.** Row hover and press only; list selection is instant. Toggle thumb follows 7.8. Detail pane content replaces instantly. Remove dialog follows dialog motion. No puzzle-piece or sparkle motion, no count-up, no confetti after install; a completed install adds the row and shows a 14/20 status line "Installed" in the detail header for the current view only.

### 7.14 Store page

The store is Flourish's own window for discovering signed extensions through the public addons.mozilla.org catalog. It is a page built as native browser chrome, not a hosted web page, and it is not Firefox Add-ons branding. It never shows promoted placements, sponsored tiles, "recommended for you" rows driven by tracking, or an AI assistant.

**Layout.** 1000x700px default, 820x580px minimum, same utility window frame and title bar as 7.11. Title bar title "Extension Store"; content on `--fl-canvas` with 16px padding. Header row: page heading "Extensions" 26/32 left; search field 32px high, flexible up to 480px, placeholder "Search extensions"; a secondary "Installed" button opens the Extensions window. Below 12px, a horizontal row of filter pills: "All", "Privacy", "Appearance", "Tabs", "Search", "Downloads", "Developer tools", "Other". The row scrolls horizontally when it exceeds the content width. Pills follow the Downloads filter style: 28px high, radius 999px, 12px horizontal padding, 14/20 400; rest transparent with `--fl-dim` label, hover `--fl-hover`, press `--fl-press`, focus ring, disabled 45%, selected `--fl-accent-wash-selected` with `--fl-accent-ink` label and a 16px check. The category list comes from AMO categories filtered to extension types; labels are Flourish's plain names and map to AMO slugs in one table in `PLAN.md`.

Below 12px, the results area fills the rest and scrolls. It is a responsive grid: three columns at 1000px content width, two at 820px, one at 680px, with 16px gap. No left sidebar and no hero banner. A result card is 12px radius, `--fl-tile`, 1px `--fl-hairline-soft`, 16px padding, and contains: 48x48 icon at top-left in an `--fl-input` tile with radius 8px; name 16/22 400 `--fl-ink`, clamped to two lines; author 11/15 `--fl-mute`; description 14/20 `--fl-dim`, clamped to three lines; at the bottom, a 28px status/meta line ("4.8 (12,345)" in 11/15 `--fl-mute`) and a 28px button on the right. The button reads "Install" in primary style when not installed, "Installed" as a disabled secondary with a 16px check when installed, and "Update" as secondary when a newer version exists. While installing, the same button is disabled and reads "Installing..." with no spinner in the button; the card gets a 4px progress track under the meta line only if bytes are being downloaded. The whole card is not clickable; the title is a link-style button that opens the detail view. No card lifts on hover and no card has a shadow.

**Detail view.** Opening a card replaces the grid in place with a single column on `--fl-canvas`, max width 760px, 24px gutter, and a back button "Back to results" (ghost, 16px arrow-left). It is a page, not a glass overlay. Header: 48px icon, name 26/32 400, author and version 11/15 `--fl-mute`, primary "Install" or disabled "Installed", destructive outline "Remove" only when installed. Below: description 14/20 `--fl-dim`, max 68 characters per line, and a 12px section with heading "Permissions" 12/16 `--fl-mute`, then 36px rows with 16px icons and plain-language permission text. "Version history" is a collapsed disclosure using the card disclosure motion. "View on addons.mozilla.org" is a ghost button with an external-open icon that opens the public listing in a normal browser tab. Screenshots are optional and appear as solid-tile images with 8px radius in a horizontal strip; no autoplay, no video, no carousel animation.

**States (result card and detail actions).**

| State | Card | Title | Action button |
| :--- | :--- | :--- | :--- |
| Rest | `--fl-tile`, 1px `--fl-hairline-soft` | `--fl-ink`, underline only on hover | By variant in 7.7 |
| Hover (pointer over the card) | `--fl-tile` plus a 1px `--fl-hairline` border; no wash on the whole card because the card is not clickable | Title colour unchanged; the title target itself gets `--fl-hover` with 6px radius | Hover state of its own variant |
| Press | Card unchanged | Title target gets `--fl-press` only while pressed | Press state of its own variant |
| Focus-visible | Card unchanged | Title target gets the two-tone ring | Button gets the ring |
| Disabled | 45% opacity only for the unavailable action, never the whole card | Title remains readable | 45% opacity and `aria-disabled="true"` |
| Selected (category pill) | Not applicable | Not applicable | Accent wash, accent label, 16px check, `aria-pressed="true"` |
| Installed | Card unchanged | Title unchanged | Disabled secondary "Installed" with 16px check at 100% label opacity but no hover; the control is removed from the tab order and labelled as status text |
| Installing | Card unchanged | Title unchanged | Disabled "Installing..." with a 4px indeterminate bar at the bottom edge of the card if byte progress is unavailable; the bar is the only looping motion in the product and stops when the install completes or fails |
| Failed | Card unchanged | Title unchanged | Secondary "Retry"; a 36px inline error row above the grid reads "Installation failed." with 11/15 cause text in `--fl-mute` |

**Loading, empty, and error views.** Initial loading uses six static skeleton cards with 12px radius and `--fl-input` fill, each with a 48px square, two 12px-high bars, and one 28px-high button bar; no shimmer under reduced motion, and a 14/20 "Loading extensions..." line above the grid for assistive technology. Empty search: centered 20px search icon, heading 16/22 "No extensions match your search", body 14/20 `--fl-dim` "Try a shorter search or another category.", ghost "Clear search". Network failure or AMO unavailable: centered 20px warning icon, heading 16/22 "The extension store is unavailable", body 14/20 `--fl-dim` "Check your connection and try again. Installed extensions still work.", primary "Try again". The store never falls back to a bundled catalog and never shows cached results as current without a visible "Last updated" time in 11/15 `--fl-mute`.

**No sponsored placements.** The API response may include promoted or recommended fields. Flourish ignores them: it renders only organic search results in the order returned for the user's query, with no promoted badge, no paid slot, and no injection of specific extensions except the explicit uBlock Origin offer in onboarding. The only pinned result allowed is an exact-name search match, which sorts first because it is the exact match, not because it is sponsored. Categories and search results are read-only from AMO; installation happens through Gecko's native signed-add-on installer. No tracking pixels, no analytics query parameters, and no remote fonts or scripts are loaded into the store window.

**Motion.** Card hover is 110ms in and 200ms out on the hairline only; the card does not move. The grid does not stagger in. A loaded batch replaces skeletons instantly. The indeterminate install bar moves linearly and stops on completion; under reduced motion it becomes a static 4px accent stripe at 20% opacity with no loop. Detail view replaces grid instantly and scrolls to the top; no shared-element zoom or fly-in.

### 7.15 Settings window

**Layout.** 960x680px default, 760x560px minimum. Utility window frame from 7.11. Inside: a two-column layout with no gap between columns. The left navigation is 220px wide, `--fl-chrome`, 1px `--fl-hairline` right edge, 12px top and bottom padding, 8px horizontal padding. At window widths under 820px it collapses to a 56px icon rail; the selected pane's icon and tooltip remain visible. The right content field is `--fl-canvas`, with 16px outer padding and the pane content centered at a maximum width of 680px, 24px left and right gutters when wider.

**Sidebar.** Top: 36px title row with 20px Flourish mark and "Settings" in 16/22 400 `--fl-ink`. Below it 8px gap, a 32px search field with 16px search icon and placeholder "Search settings", full sidebar width. Below 12px, navigation groups:
- "Browser": General, Appearance, Tabs & Layout, Spaces, Downloads
- "Data": Privacy & Data, Passwords, Extensions
- "System": Shortcuts, Sync, Advanced

"Advanced" is a collapsed disclosure at the bottom, closed by default, with a 16px chevron and the 12/16 group label above it; inside are "Advanced preferences" (opens `about:config` after an explicit confirmation sheet inside Flourish) and "Export settings..." (writes `flourish-settings.json`). No other item in normal navigation opens `about:config`.

Navigation rows are 36px high, radius 8px, 10px padding, 8px gap, 16px icon, 14/20 400 label, no trailing count. Current item uses the selected navigation row from 7.9: `--fl-nav-selected` surface, `--fl-ink` label, `--fl-accent-ink` icon, and a 2px by 16px accent marker at the left, plus `aria-current="page"`. Group labels are 12/16 400 `--fl-mute`, 12px top and 4px bottom padding, 10px left padding. Sidebar footer is a 32px "About Flourish" ghost button; it opens an About card in the content pane, not a modal. The word "Firefox" and the engine mark do not appear in this sidebar.

**Content pane.** A page heading at the top, 26/32 400 `--fl-ink`, for example "Tabs & Layout", with a 14/20 `--fl-dim` one-sentence summary if the pane needs it, 16px below. Groups follow, 24px apart. A group has an optional 12/16 400 `--fl-mute` heading (for example "Tab placement", "Startup", "Privacy"), 8px below it a solid tile card (7.10) with 12px padding and 0 to 16px horizontal inner padding; settings rows inside a card are 48px high when they have a label and helper, 36px when single-line, with the label column flexible and a 12px gap before the trailing control (toggle, select, value, or chevron). Dividers between rows are 1px `--fl-hairline-soft` inset 12px. Text field (for example homepage or download folder) is 32px high, `--fl-input`, 1px hairline, radius 6px, 12px padding, 14/20; focus uses two-tone accent ring. Selects use the dropdown panel from 7.5 when open and a 32px secondary-style field at rest. No pane uses its own primary accent colour, radius picker, frame-gap slider, density control, font-scale slider, or arbitrary `userChrome.css` editor; those controls from the 0.9.2 page are removed. Appearance offers System, Light, Dark, an "Always show the bookmarks bar" toggle (off), and a "Reduce transparency" toggle that mirrors the platform setting only within Flourish.

**Search.** One search field filters every setting in every group, including Advanced. Typing at least two characters replaces the pane with a results list grouped by destination pane, rows 48px high with setting label 14/20 and pane name 11/15 mute, using the 36px two-line row with 4px padding from 7.9. Selecting a result opens its pane, scrolls the row to the top third, and applies a 2px `--fl-accent-ink` focus ring and a one-time 360ms `--fl-accent-wash-selected` highlight that fades to the rest surface; under reduced motion the highlight is a static 1s outline. No matches: "No settings match <query>." and a ghost "Clear search". Escape clears the query and returns to the pane that was open.

**States.** Sidebar rows follow 7.9 navigation rows. Cards are non-interactive containers. Setting rows themselves do not hover; the trailing control shows hover, press, focus, disabled, and selected/on states according to 7.7 or 7.8. A select field at rest is `--fl-input` with hairline and `--fl-ink` value; hover adds `--fl-hover`; press `--fl-press`; focus two-tone ring; disabled 45%; open state shows the accent ring and the dropdown panel. Text fields follow the address field's field states, without the pill radius: rest `--fl-input`, focus `--fl-tile` plus ring, invalid 1px danger border plus 11/15 helper text. Collapsed disclosure rows are 36px rows with a 16px chevron that rotates 90 degrees in 160ms; the disclosure body expands with 240ms height ease-out and closes in 160ms, reduced motion instant. Advanced closed is the default; search with a query expands it automatically only in the results view, never changing the saved disclosure state.

**Panes and required controls.** Each pane uses the same heading, group heading, card, and row anatomy. No pane introduces a new control type.

| Pane | Groups and controls |
| :--- | :--- |
| General | Startup ("Open previous windows and tabs", "Restore previous session" for crashed sessions), Homepage ("Open the start page" / "Open a custom page" with field), Start page ("Clean new tab" toggle on, helper "A start page with one field and the sites you pin. No suggestions."), Import ("Import browser data..." secondary button opens the import dialog in `PLAN.md` section 7.7), Search ("Search engine" select with helper "Used for searches from the address field.", listing at most the top ten engines for the system language in stock order and preselecting the current default; "Show search suggestions in the address field" toggle off by default), Language ("Language" select, "Offer to translate pages" toggle). |
| Appearance | Theme (System, Light, Dark segmented control); "Always show the bookmarks bar" toggle; "Reduce transparency" toggle; "Use system accent for focus" toggle is not offered because accent is fixed. No custom colours, radii, fonts, or densities. |
| Tabs & Layout | Tab placement (Top, Side, Compact segmented control; Compact is available only here and is not offered in onboarding); "Collapse the tab strip to icons" toggle only for Side; "Show close button on inactive tabs" toggle; "Open new tabs in a background tab" toggle; Split view ("Remember pane sizes" toggle, "Open links in the active pane" toggle). Changing placement updates all open windows immediately. |
| Spaces | List of Spaces with name, dot, and default state; "New Space" secondary button; "Edit Spaces..." opens inline editor for name and one of six colours; "Delete Space..." is destructive outline and confirms. No container wording, no "Multi-Account Containers". |
| Downloads | "Save files to" with folder field and "Choose folder..." button; "Ask where to save each file" toggle; "Show downloads window when a download starts" toggle; "Remove completed downloads from the list after" select (Never, 7 days, 30 days). |
| Privacy & Data | "Block cross-site tracking" select (Standard, Strict, Custom) with a 14/20 helper line; "Delete cookies and site data when Flourish closes" toggle; "Play DRM content" toggle, on by default, with helper "Uses Google Widevine, downloaded by Flourish the first time a site needs it."; "Clear browsing data..." secondary button opens a solid-page panel, not a web about: page. Telemetry is not offered and is off; "Send usage data" does not appear. |
| Passwords | "Save passwords" toggle (on) with helper "Passwords are stored in the system keyring. Flourish never fills them into pages for you."; "Clear the clipboard after copying a password" toggle (on); "Manage passwords..." secondary button opens the vault window. The vault lists sites and usernames with "Copy username", "Copy password", and "Remove" actions, and an "Add password" secondary button. Passwords are never captured from page forms, never autofilled, and need no account. |
| Extensions | "Installed extensions" list with an "Open extensions" button; "Install uBlock Origin" is shown only when not installed; "Open store" secondary button. No "Firefox Add-ons" wording. |
| Shortcuts | Command, shortcut keycap, and row action "Edit" for each editable command; Reset all shortcuts (destructive outline, confirmation). Conflicts show a 11/15 danger message under the row and disable Save until resolved. |
| Sync | "Sync to a folder" heading; folder field and "Choose folder..."; toggles "Sync bookmarks, history, Spaces, and settings" (on), "Include passwords" is not offered (passwords never leave the device), "Encrypt with a passphrase" toggle off, passphrase field appears only when encryption is on; primary "Sync now"; last sync meta; "Disconnect folder" destructive outline. No account, no sign-in, no cloud provider named. |
| Advanced | Folded by default. Inside: "Advanced preferences..." secondary button with helper "Opens the full preferences editor. Changes can break Flourish." Confirming button "Open advanced preferences". "Show welcome again" secondary button with helper "Opens the welcome window again. Nothing is reset until you finish or skip it." "Export settings..." secondary. "Reset Flourish settings..." destructive outline with confirmation. No other entry point to about:config appears in chrome. |

The Advanced preferences confirmation is a dialog: title "Open advanced preferences?", body "Advanced preferences can stop Flourish from working correctly. Change them only if you know what a preference does.", actions "Cancel" and primary "Open advanced preferences". On confirm, Flourish opens the existing `about:config` in a tab with a 40px solid warning strip above the page content, 14/20 `--fl-ink`, reading "Advanced preferences. Changes can affect stability and privacy."; the strip is native chrome and dismissible for that tab only. If the user types `about:config` in the address field, Flourish first shows the same confirmation dialog; it never navigates directly.

**Motion.** Pane switches are instant and retain scroll position per pane for the session. Sidebar hover and press use the row tokens. Search results appear on the keystroke that changes the query; no filtering animation. Checkbox/toggle changes are instant to state, with only the thumb slide in 7.8. Disclosure and dialog motion as specified above. No animated sidebar indicator; the selected row changes on the next frame.

### 7.16 Onboarding screens

**Shell.** 900x620px default, 760x540px minimum. No tab strip and no toolbar; it is a single utility window with the standard 40px title bar titled "Welcome to Flourish" and a close control. Content is `--fl-canvas`, with a 560px maximum column centered horizontally and 32px top padding, 24px bottom padding. Top-left inside the column is the 24px Flourish mark and "Flourish" wordmark in 16/22 500 (400 fallback); top-right is "Skip setup" as a ghost button, the same size and visual weight as the footer's secondary actions. Titles are 26/32 400 `--fl-ink`; supporting text is 14/20 400 `--fl-dim`, maximum 68 characters per line; 16px below a title before body content. The window has three screens maximum, each with its own content and the same footer geometry: a 32px-high footer row, 16px above it a 1px `--fl-hairline-soft` divider, left side a three-dot progress indicator (each dot 6px; complete `--fl-accent`, current `--fl-accent` at 100% with a 16px wide capsule, future `--fl-hairline`; non-colour cue via step count text for assistive technology "Step 1 of 3"), right side "Back" ghost when not on step 1 and the forward action: secondary "Continue" on steps 1 and 2, primary "Start browsing" on step 3. "Skip setup" is always visible at the top-right and is never smaller than a 32px hit target. There is no fourth screen, no feature tour, no "What's new", no sign-in prompt, no account mention, no default-browser ask, and no survey.

**Screen 1: Bring your things.**

- Title: "Bring your bookmarks and passwords."
- Body: "Choose a browser to copy from. Pick only what you want to bring; you can import later in Settings."
- Content: a 2-column grid of source cards at 560px width (1 column under 460px content width), 8px gap, each card 72px high, 12px radius, 12px padding, 16px leading icon, name 14/20 400, one-line supported-items summary 11/15 mute. Sources in this order: "Chrome", "Edge", "Firefox", "Zen", "Brave", "Arc", "Dia", "Bookmarks file". Each card's summary states only what the adapter can actually read on this platform and is generated from the adapter capability table in `PLAN.md`; sources whose adapter has not passed its fixture tests are hidden until verified, and a verified source that is not installed on this machine keeps its place in the grid, is disabled, and shows "Not found" as its summary. Selecting a source card uses the selected state from 7.10: accent wash, 1px accent border, 16px check at top-right, `aria-checked="true"`. The cards form a single-choice radio group with no default selection.
- After selecting a source, a group expands in place above the forward button with a 12/16 "What to bring" heading and a 36px row per data type: "Bookmarks" (checked and disabled when only bookmarks are available), "History", "Passwords" (with 11/15 helper "Saved passwords are copied once into the system keyring." only when supported), "Extensions" (helper "Installed extensions that exist on the store are matched by name and installed after setup."), "Open tabs" (helper "Opened in this window after setup."). Each option row is 36px, radius 8, 10px padding, 8px gap, 16px 1px checkbox (checked: accent fill, white check; indeterminate: accent outline with 6px accent dash), rest transparent, hover `--fl-hover`, press `--fl-press`, focus ring inside the row, disabled 45%. If multiple profiles are detected, a 32px select field appears above the options with label "Profile"; default is the most recently used profile. If a selected source's profile disappears before Continue is pressed, the card returns to disabled, the selection clears, and a 14/20 `--fl-dim` line under the grid reads "No <source> profile was found on this computer." The "Bookmarks file" card stays enabled at all times; choosing it reveals a ghost "Choose bookmarks file..." action.
- Forward action: secondary "Continue". It is disabled at 45% until a source is selected or the user chooses a file; "Skip setup" remains enabled. Selecting a source does not start the import until "Continue" is pressed. On Continue, the import runs in place, replacing the cards with a 560px-wide 12px-radius card containing a 36px row per item type; each row shows a 16px spinner only after 400ms, label 14/20, and status 11/15 ("Bookmarks: 412 copied", "History: not selected", "Passwords: skipped", "Extensions: 2 will be installed", "Open tabs: 4 ready"). Errors appear as 11/15 `--fl-danger` text under the affected row and never block moving on unless the whole import failed. "Continue" becomes enabled when the import ends; if it fails entirely, the button reads "Try again" and a ghost "Continue without importing" appears next to it.
- Footer: "Skip setup" top right; Back hidden on step 1; Continue on the right.

**Screen 2: Choose where tabs live.**

- Title: "Choose where tabs live."
- Body: "Pick a starting layout. It changes the preview and the browser right away. You can change it later in Settings."
- Content: a live preview of a full browser window, 560px wide by 260px high at the default window size, radius 12px, 1px `--fl-hairline`, solid `--fl-chrome` top and `--fl-canvas` page; it is a non-interactive mock of the real chrome rendered from the same token values, not a screenshot. Below 12px, two option cards in a row at 560px (stacked at 1 column under 460px): "Tabs on top", "Tabs on the side". Each is 12px radius, 12px padding, title 14/20 400, description 11/15 mute, and the selected state from 7.10 with accent wash, accent border, and check. They form a single-choice radio group; "Tabs on top" is selected by default. Selecting a card changes the preview on the same frame: top shows a 40px horizontal strip with three 32px tabs and a 48px toolbar; side shows a 220px vertical strip at the left with 36px tab rows and the toolbar across the top of the page. The live browser's layout also changes on selection, so this is a real choice, not a video. The preview is marked `aria-hidden="true"`; the radio group labels and descriptions carry the same information. Compact is deliberately not offered here: it can be enabled later in Settings > Tabs & Layout.
- Below the cards, 16px, one 48px setting row: label "Search engine" at 14/20 400, helper "Used for searches from the address field." at 11/15 mute, and a 32px select at the trailing edge listing at most the top ten engines for the system language in stock order. The current default engine is preselected. Opening the select shows the dropdown panel from 7.5; choosing an engine applies it immediately and the choice is kept if the user goes Back or presses Continue. There is no preview of search results and no suggestion switch on this screen.
- Footer: step dots at the left, then the Back ghost button; Continue at the right; "Skip setup" at the top-right. Continue is always enabled and secondary. Skipping from this screen keeps the current selection ("Tabs on top" unless an earlier 0.9.x layout preference was migrated).
- No other controls appear here: no compact-toolbar option, no theme picker (theme follows the system until changed in Settings), no custom accent, no corner radius, no density.

**Screen 3: Start with what helps.**

- Title: "Start with what helps."
- Body: "These are already available in Flourish. Leave on what sounds useful; you can change any of it later in Settings."
- Content: four 48px rows in one 12px-radius `--fl-tile` card with 12px padding and 1px `--fl-hairline-soft`; dividers 1px `--fl-hairline-soft` inset 10px. Each row has label 14/20 400, helper 11/15 mute, and a toggle at the trailing edge using 7.8. Defaults are shown in the table.

| Row label | Helper (exact) | Toggle default |
| :--- | :--- | :--- |
| "Clean new tab" | "A start page with one field and the sites you pin. No suggestions." | On |
| "Spaces" | "Keep work and private browsing in separate Spaces, each with its own sign-ins." | On |
| "uBlock Origin" | "Block ads and trackers. You can turn it off for any site." | On |
| "Reader button" | "Show a Reader button in the address field when a page has an article view." | Off |

Rows are not clickable as buttons; the label and helper toggle the switch by `for` association, giving a larger target than the switch alone. Row states are the toggle states in 7.8; hovering the label does not add a row wash because the row is not a control itself. "uBlock Origin" is installed only after "Start browsing" is pressed; the helper states that it is preinstalled in the sense of being offered by Flourish, not bundled code. If the device is offline, pressing Start attempts the signed install and shows a 14/20 inline line under the row, "uBlock Origin could not be installed yet. You can install it from the store later."; setup still completes and the browser opens. The other three toggles apply immediately to the profile.
- Below the card, 12px, a 14/20 `--fl-dim` note: "Flourish is experimental. It does not send usage data anywhere, and it does not ask to become your default browser." This note is plain text, not a dismissible banner. No other prompts follow setup.
- Footer: Back ghost, step dots, primary "Start browsing" right, "Skip setup" top right. Skip from this screen leaves defaults as listed; it does not install uBlock Origin. Start applies the setup, opens the browser to a clean new tab, and closes the onboarding window. Onboarding never appears again after Skip or Start, unless the user chooses "Show welcome again" in Settings > Advanced. There is no tour overlay on first launch, no callout bubbles, and no second prompt about defaults, sync, accounts, extensions, or surveys.

**Shared onboarding states and motion.** Option cards use rest, hover, press, focus, disabled, and selected from 7.10. Buttons use 7.7. Toggles and checkboxes use 7.8 and the row checkbox states above. Screen changes are instant with a 160ms opacity cross-fade of the content block only; no horizontal slide, no parallax, no illustration animation. Step content height may differ; the footer stays pinned to the bottom of the content area so actions never move vertically between steps. Under reduced motion, cross-fades are instant. No sound, no confetti, no progress percentage, and no progress bar beyond the three-dot step indicator.

### 7.17 Peek panel

Peek lets a person look at a linked page without leaving the current one. It is the only surface where page content lives inside a floating chrome panel; it is not a second tab and not a second browser view.

**Trigger.** The link context menu has an item "Peek link" with the 16px search icon. It is disabled, with the tooltip "This link cannot be shown here.", for `javascript:`, `file:`, `about:`, `chrome:`, `view-source:`, and empty links. Peek is available only in normal browser windows; it is not offered in private windows or when the link has a `download` attribute. Nothing opens on hover or on Alt-click.

**Geometry.** Layer 3 floating panel: radius 12px, `--fl-glass-panel`, 35px backdrop blur, 1px `--fl-hairline-soft`, floating shadow. Default 520x380px, minimum 360x240px, maximum 70% of the window width and 80% of the window height. It opens 8px from the pointer, clamped to 16px inside the window content edges; it never covers the window controls. A 40px header row holds a 16px link icon, the link's domain in 14/20 400 `--fl-ink` (ellipsised), a compact secondary button "Open in tab", and a 28px quiet close button. The content area below is a solid `--fl-canvas` inset, separated from the header by a 1px `--fl-hairline-soft` divider, with no glass over page pixels.

**Behaviour.** Opening Peek starts loading the link in a remote, sandboxed `<browser>` in the content process; it has no access to chrome privileges or to the Flourish modules. The page receives clicks, scrolling, and video playback up to what its own site allows, but no form of the panel can navigate the underlying tab. Links clicked inside Peek do nothing; the reader uses "Open in tab". The panel closes on Escape, on the close button, or on a pointer press outside it, and never more than one Peek panel is open per window. It has no address field, no bookmarks, no extensions, and no tabs.

**States.** Header and buttons use 7.7 and 7.11. Loading shows the header at once and a 32px row with a 16px activity mark and "Loading..." in 14/20 `--fl-mute` only after 400ms. A failed load replaces the content area with a solid tile, 16px warning icon, 14/20 `--fl-dim` "This page cannot be shown here.", and a compact secondary "Open in tab". If the page cannot be embedded by its own policy, the content area stays blank and shows the same failure line instead of an empty frame.

**Motion.** Open and close use the panel surface motion from 7.6 (240ms open, 160ms close, opacity plus 4px translate from the anchor); reduced motion is opacity only and instant. Nothing else in the panel animates.

## 8. What Flourish takes from other browsers, and what is its own

Flourish learns from products and projects without copying their identity or their code. The table records the intended debt so reviews can tell influence from imitation, and so `CREDITS` in `PLAN.md` can be kept accurate. No proprietary code, assets, or text from Arc, Dia, or any other closed product is used. No GPL-licensed code is copied from Helium or Ardia into Flourish. Any Zen or other MPL-2.0 source that is copied keeps MPL-2.0 and a file-level notice; the baseline plan treats Zen as a reference unless a task explicitly says otherwise.

| Source | What Flourish takes | What Flourish does not take | What becomes Flourish's own |
| :--- | :--- | :--- | :--- |
| **Arc** | The usefulness of vertical tabs with pinned sites, Spaces that separate sign-ins, split view that is easy to reach, a command bar that can open tabs and search, link peeking, and an import-first welcome. Public user reports also confirm that Spaces and split view are the features people miss most when they leave. | No Boost or CSS injection editor in normal UI, no AI chat or "pinch" summaries, no account, no Easel or collaborative surface, no forced sidebar-only layout, no proprietary icons, illustrations, wording, or motion. | Flourish's own three-step onboarding wording, Spaces as a quiet sidebar section with a six-colour dot and 8% tint rather than an app-like sidebar, a four-pane split manager built on Gecko, and a command bar that is the same address field with providers rather than a separate assistant-like surface. |
| **Helium** (GPL-3.0; reference only) | The discipline of a low-noise chrome and the idea that a browser can offer distinct tab placements, including tabs at the top, tabs at the side, and a compact toolbar. Its public layout model lists Classic, Compact, Vertical, and Dynamic, which shows that a small, named set of layouts is easier to understand than a wall of toggles. | No code or assets, because its licence is not compatible with Flourish's MIT files. No Chromium engine or Brave-derived ad-blocking stack. No automatic Dynamic layout that changes placement without an explicit user choice. No copied labels, icons, or visual skin. | The three explicit choices in onboarding ("Tabs on top", "Tabs on the side", "Compact toolbar"), each rendered by the live browser and changeable later, with a single shared chrome implementation instead of three skins. The compact layout uses Flourish's own 32px secondary row, not another product's toolbar. |
| **Zen** (MPL-2.0) | Proof that a Firefox-derived browser on the same 162.0.2 runtime can present its own settings window and branded chrome, the value of a token file that drives both chrome and pages, and design patterns such as Spaces, compact mode, a split view, and a quiet restored-profile flow. Its style-token documentation is a useful model for category-scoped tokens. | No Zen Mods, no theme marketplace, no UI that edits `userChrome.css`, no forced compact address bar, no Zen branding, no copy of its welcome flow, and no assumption that a sidebar must be always visible. If any MPL-2.0 source is copied instead of reimplemented, the copied files stay MPL-2.0 and are credited; MIT files never absorb MPL-2.0 code without that notice. | The Quiet Glass material model, Fixel typography, FinnOS role-token names, the no-glass-on-cards rule, the three-step onboarding, and the decision to keep a conventional address field visible in every layout. |
| **Search** (MIT; reference only) | The confidence to be quiet: one field, a short tab list, no start-page suggestion feed, no accounts, and no promotional chrome. It is a useful counterweight to feature-bloat reviews of other browsers. | No WebKit engine, no macOS-only assumptions, no permanent hiding of the toolbar or address field, no copy of its name, wordmark, layout dimensions, or code. | Flourish keeps a normal toolbar and address field, offers tabs on top as the default, and puts the "clean new tab" idea behind a plain on/off choice rather than treating emptiness as a principle. The clean new tab is Flourish's own small wordmark, one field, and up to ten pinned 24px site tiles. |
| **Dia** | The "Tuesday morning" test: a person switching browsers should find their bookmarks, passwords, and familiar actions without learning a new workflow first. Import is the first task, choices are few, language is plain, and the novelty budget is spent on only a few things. | No proprietary code, branding, illustrations, copy, or chat-first interface. No AI assistant, no account, no sidebar that hides the address field by default, and no "boring browser" positioning borrowed as marketing copy. | The exact three onboarding screens, the visible "Skip setup" at the same size as other actions, no fourth screen or later prompt carousel, and the commitment that every choice previews or applies a visible change: import, layout, and the four opt-in features. |
| **Ardia** | Design-system discipline: one primitive per role, tokens rather than one-off values, explicit material and elevation rules, states defined before polish, and verification as part of the design rather than a final screenshot. The 0.9.2 "one radius for every control" approach is deliberately replaced by the role-based radii in section 4.3. | No code, because Ardia's implementation is reference only and is not copied into Flourish. No visual skin, illustration set, product layout, naming, or copy. | The concrete layer table (solid ground and pages, glass only when floating), the state order shared by every control, the no-accent-decoration rule, and the checkable acceptance list in section 9. |

### 8.1 What is Flourish's own

Beyond the individual borrowings above, these choices belong to Flourish and should not be diluted to look like another browser:

- **Quiet Glass as a constraint, not a theme.** Most "glass" browser concepts frost the sidebar, tabs, toolbar, and cards. Flourish frosts none of them. Only menus, dropdowns, popovers, the command palette, notifications, and dialogs float. Turning transparency off changes material, not layout.
- **FinnOS bones.** Fixel Display, the FinnOS spacing and motion tokens, the exact role palette, the focus ring, and the Space dot and tint are shared with the rest of FinnOS. No custom accent, density, radius, or font-scale sliders exist in the product because the operating system already owns those decisions.
- **A stable three-layout promise.** Tabs on top, tabs on the side, and compact toolbar are the only placements. The browser does not add new chrome arrangements behind heuristics. Every layout keeps the same toolbar actions, address field, Spaces entry, and shortcuts.
- **Plain, account-free setup.** Three screens, import first, a real layout preview, four feature toggles, and then a working browser. No sign-in, no default-browser request, no feature tour, no second prompt. "Skip setup" is always as reachable as "Continue".
- **Extensions without a storefront voice.** The store is a quiet catalog of signed add-ons fetched from AMO, with no promoted slots, no "recommended for you" row, no dark-pattern install buttons, and no remote code in the store window. uBlock Origin is offered once, in plain language, and installed as a signed add-on.
- **Experimental by statement.** The product says "Flourish is experimental" in onboarding and About, does not ask to become the default browser, and does not present itself as the default FinnOS browser. That is a design commitment, not a temporary disclaimer to remove in marketing copy.

## 9. Design acceptance checklist

A chrome change is not done until all of these are true on the current branch. `PLAN.md` turns these into task-level done conditions.

- [ ] Every colour, radius, size, shadow, and duration in changed CSS resolves through a token from `ui/tokens.css`; the token lint reports no raw hex, `rgb()`, `hsl()`, or arbitrary px radius outside the generated token files.
- [ ] Light and dark tables in section 2 are the only values emitted; the theme switch uses `light-dark()` or the generated `[data-theme]` block, with the 360ms theme token and an instant swap under reduced motion.
- [ ] Text contrast is at least 4.5:1 for every text token pairing in use; white text never sits on `#E03E42`; accent text uses `--fl-accent-ink`, not `--fl-accent`, in dark mode.
- [ ] No glass appears on a tab, toolbar, sidebar, row, card, button, badge, tooltip, onboarding card, settings pane, downloads row, extensions row, or store card. No glass appears inside another glass surface. Glass-off, reduced-transparency, forced-colors, and High Contrast modes render a solid tile with a hairline.
- [ ] Every interactive component in changed code has rest, hover, press, focus-visible, disabled, and, where applicable, selected states implemented with the roles in section 7. Focus is visible on keyboard navigation and never clipped by a container.
- [ ] Disabled controls are never the only place an explanation exists; a helper line or tooltip says why. Errors use text plus colour. State is never conveyed by colour alone.
- [ ] Tabs and toolbar controls respond with zero-duration selection and hover. Menus, dropdowns, dialogs, and onboarding use only the motion tokens in section 5. Reduced motion removes all translation, scale, and looping motion, leaving the indeterminate progress bar static.
- [ ] Onboarding has exactly three screens with the exact wording in 7.16, offers only Tabs on top and Tabs on the side on screen 2, offers the top-ten search engine select on screen 2, keeps "Skip setup" visible and at least as easy to reach as the forward action, has no account or default-browser prompt, and has no later feature-tour prompt. Each choice either previews or applies a visible change.
- [ ] No screen shows the Firefox name, Mozilla name, flame logo, puzzle-piece badge, "Firefox Account", "Mozilla Account", "Firefox View", "More from Mozilla", or "Firefox Add-ons" in visible chrome. "Firefox" may appear only as an import source name, a licence notice, or a technical compatibility note that the user deliberately opens.
- [ ] The clean new tab shows the small Flourish wordmark, one field, and pinned site tiles only. It has no suggestions, ads, sponsored tiles, news feed, weather card, clock as a focal element, AI box, or "Recommended" row.
- [ ] The address field never shows an AI button, sparkle, "Ask" label, or assistant entry. Search providers come only from the user's search settings.
- [ ] At 200% text zoom and at the minimum window sizes in section 7.11, no primary action is clipped, no label overlaps a control, and the content remains usable with keyboard only. At forced-colors, selected rows retain a visible border or marker, focus is visible, and icons are not the only label.
- [ ] A visual review capture exists for each new surface in both themes at default and minimum width, saved under `screenshots/quiet-glass/` with the date and commit in the filename or adjacent index, before the task is marked done.

The current GTK3 prototype on `main` is a historical sketch and is not reviewed against this checklist. The next implementation starts from the Firefox 162.0.2 bridge and patch baseline described in [PLAN.md](PLAN.md).


