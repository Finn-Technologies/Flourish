# FinnOS Firefox Patch Series

Keep patches against upstream Mozilla Firefox / Gecko **minimal, isolated, explicit, and easy to rebase**.

## Rules

1. Every patch file must be listed in `series` in application order.
2. Prefer documented Firefox preferences, enterprise policies, WebExtensions, and XDG/D-Bus interfaces before adding a source patch.
3. Never commit unrelated Floorp, Noraneko, or Zen product features here.
4. Every patch header must state:
   - Purpose / why a pref or policy is insufficient
   - Target license (normally `MPL-2.0`)
   - Upstream Firefox version tested against
5. `scripts/apply-patches.sh` stops immediately on any failed patch — never bypass failed checks.
