# Flourish 2.0 Firefox Polish Notes

Date: 2026-12-25
Branch: `feat/flourish-2.0-polish`

## Scope

This pass focuses on the visible browser experience around the existing engine
bridge. It does not rewrite `bridge/flourish.cfg`, `patches/0002-flourish-branding.patch`
or `src/main.rs`, because another workstream is editing those files in parallel.

## Changes

- Classic horizontal tabs: compact pinned tabs at the start of the strip, clear
  active-tab surface and a visible close action on the active tab.
- Internal Flourish pages: all visible copy reviewed against the anti-slop
  rules, removed em dashes, removed engine brand names from visible text, added
  an empty state for New Tab favorites, labelled form controls, improved
  keyboard navigation for Settings and Onboarding, and replaced the onboarding
  CLI command with a normal user-facing note.
- Downloads: preview entries are labelled with a Preview badge and the copy
  now states that actions only affect the preview. Copy confirmation resets on
  blur or pointer leave instead of a timer.
- De-branding: `ui/userContent.css` restyles and replaces engine-native wording
  and marks on `about:addons`, `about:logins`, `about:protections`,
  `about:privatebrowsing` and the preferences shell. The shadow-DOM header logo
  in `moz-page-nav` is collapsed with the heading-logo custom property.
- Automated checks: `scripts/check.sh` now rejects em dashes and engine brand
  strings in own HTML/JS and verifies all chrome icon assets exist.
  `scripts/test-bridge.py` adds a pinned-tab geometry check and a new
  `scripts/test-ui.py` exercises the own pages interactively.

## Known boundary

A prebuilt Firefox 162 runtime still renders some engine-owned text inside
closed shadow roots (for example the empty password list sentence and the
engine error card). Those strings need the compiled branding patch series or
a native rebuild and are not reachable from `userContent.css` alone. Own
pages, toolbar chrome, internal page headers and the visible protection/add-on
surfaces in this pass are de-branded.
