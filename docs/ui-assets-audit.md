# UI Assets & Icon Audit — Flourish (`0.9.x`)

## 1. Icon Family Selection (MIT Only)

| Family | License | Grid / Stroke | Fit for FinnOS Browser (`Flourish`) | Decision |
| :--- | :--- | :--- | :--- | :--- |
| **Hugeicons Free (FinnOS Shell Stroke Rounded)** | **MIT** (`@hugeicons/core-free-icons`, verified in `finn os/assets/icons/LICENSE-hugeicons.md`) | `24×24`, `1.5px` stroke, round caps & joins | Already the canonical FinnOS desktop icon language; matches Fixel Display geometry and calm rounded chrome | **Selected (primary & only family)** |
| **Tabler Icons** | MIT | `24×24`, `2px` stroke default | Slightly heavier/boxier than FinnOS shell icons; would create visual weight mismatch with desktop | Rejected |
| **Phosphor Icons** | MIT | `256×256` source, 6 weights | Rich set, but diverges from existing `finn os/assets/icons/shell/` stroke language | Rejected |

> **Rule:** Never mix Hugeicons Pro assets, stock art, or secondary icon families into `ui/icons/`. Every icon in `ui/icons/` is normalized to a `24×24` viewBox, `1.5px` stroke, `stroke-linecap="round"`, `stroke-linejoin="round"`, and rendered strictly as a monochrome CSS mask or crisp inline SVG.

## 2. Logical Size Scale

| Context | Logical Size | Usage |
| :--- | :--- | :--- |
| Inline / Compact | `16px × 16px` | URL-bar lock/globe state, Classic tab favicon, vertical `New Tab` `+`, tab close `×` |
| Toolbar Controls | `18px × 18px` | Back, Forward, Reload, Sidebar Toggle, App Menu (`≡`) |
| Pinned / Rail | `18px–20px` | Pinned-tile favicons, collapsed sidebar rail icons |
| Empty / Onboarding | `24px × 24px` | Layout switcher hints, empty states, error icons |

## 3. Flourish Browser Chrome Icon Inventory (`ui/icons/`)

All SVGs below are sourced from the MIT-licensed FinnOS shell Hugeicons-grid set (`finn os/assets/icons/shell/`, verified against `finn os/assets/icons/LICENSE-hugeicons.md`) and normalized to `viewBox="0 0 24 24"`:

| Asset | Purpose | Size | Source |
| :--- | :--- | :--- | :--- |
| `ui/icons/sidebar-toggle.svg` | Toggle Classic ↔ Sidebar / expand rail | `18px` | `finn os/assets/icons/shell/sidebar-toggle.svg` (rescaled to 24×24 grid) |
| `ui/icons/arrow-left.svg` | Navigate back | `18px` | `finn os/assets/icons/shell/arrow-left.svg` |
| `ui/icons/arrow-right.svg` | Navigate forward | `18px` | `finn os/assets/icons/shell/arrow-right.svg` (rescaled to 24×24 grid) |
| `ui/icons/refresh.svg` | Reload current page | `18px` | `finn os/assets/icons/shell/refresh.svg` |
| `ui/icons/plus.svg` | New Tab (`+ New Tab`) | `16px` | `finn os/assets/icons/shell/plus.svg` |
| `ui/icons/x.svg` | Close tab | `16px` | `finn os/assets/icons/shell/x.svg` (rescaled to 24×24 grid) |
| `ui/icons/menu.svg` | Application menu (`≡`) | `18px` | Hugeicons-grid stroke-rounded 3-line menu (matches `list.svg` geometry) |
| `ui/icons/lock.svg` | Secure HTTPS indicator | `16px` | `finn os/assets/icons/shell/lock.svg` (rescaled to 24×24 grid) |
| `ui/icons/globe.svg` | Missing favicon / web fallback | `16px` | `finn os/assets/icons/shell/globe.svg` (rescaled to 24×24 grid) |
| `ui/icons/search.svg` | Search / URL field cue | `16px` | `finn os/assets/icons/shell/search-01.svg` (normalized stroke to 1.5px) |
| `ui/icons/download.svg` | Downloads toolbar glyph | `18px` | `finn os/assets/icons/shell/download.svg` (rescaled to 24×24 grid) |
| `ui/icons/settings.svg` | Settings / Preferences glyph | `18px` | `finn os/assets/icons/shell/settings-02.svg` (rescaled to 24×24 grid) |

## 4. Typography & Design Tokens
- **Primary font:** **Fixel Display** (MacPaw & AlfaBravo, `SIL Open Font License 1.1`), referenced via `--finn-font-family` in `ui/tokens.css`.
- **Fallback stack:** `"DejaVu Sans", sans-serif` (ensures readable glyphs even when Fixel Display is not installed locally).
- **Single source of truth:** `ui/tokens.css` is generated exclusively by `python3 scripts/sync-tokens.py` from `finn os/ui/_tokens.fui`.
- **Motion tokens:** All durations (`--finn-motion-hover-in: 110ms`, `--finn-motion-surface-open: 240ms`, etc.) drop to `0ms` under `@media (prefers-reduced-motion: reduce)`.
