# Vendored upstream data

Source: https://github.com/zen-browser/site-search-dumps
Commit: 3c41a820c79e1177300de9f3b8d8eebfe4cfd4553414ed0ddec71d1b20d615e9
License: MPL-2.0 (see LICENSE in this folder)

Vendored files: `sites/*.xml`, `scripts/sites.py`, `README.md`, `LICENSE`.

Flourish uses the upstream validator/generator unchanged to produce
`bridge/site-search.json`. Refresh this folder from upstream and run
`python3 scripts/sync-site-search.py --write` after updating.
