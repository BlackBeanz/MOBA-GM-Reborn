## 0.20.1-hotfix.2 / Studio 0.16.4 — UI consolidation

- Split-aware standings, searchable team editor with portable branding, reorganized God Mode and Settings, and organization-themed administrative panels.
- Retired inherited basketball shot-location/stat-distribution screens, redirecting old bookmarks to statistics. Kept native championship details and coach options.
- 240 tests passed, one skipped; isolated browser checks and ten-year standings audit passed. Full build remains blocked by missing esbuild; live persistence unverified. See ROADMAP.md for scope, compatibility and next milestones.

# Interface Renaissance — 0.12.0 / Studio 0.7

## Install and deploy

This is a UI-only integration against the supplied `MOBA-GM-Reborn-0.11.0-Studio-0.7-source.zip`. Use the matching hotfix from the 0.11.0 `moba` directory after stopping the server and exporting your careers. It checks original file hashes and saves backups. If local changes conflict, use the complete source in a separate folder rather than overwrite your work. Run `npm run build` then `npm start` from that directory (for a fresh extraction, run `npm install --legacy-peer-deps --no-fund --no-audit` first). No dependencies were added or upgraded.

For ATSPACE, upload the **contents** of the rebuilt `build/` directory to the existing document root, including `index.html`, `boot.js`, `reborn-theme.css`, `ui-2026.css`, `gen/`, `editor/`, assets and `.htaccess`. Keep the working Apache rules; the original 0.11.0 `.htaccess` is unmodified. Close all game tabs before deployment, then hard-refresh. The same site origin should preserve local IndexedDB careers. Do not clear browser data. Test on a copy of a save first; live save loading was not exercised here. The Studio link opens a new tab and does not edit an active career's project; the existing import/export workflow applies.

## What's implemented

- New shared color palette, dense statistical tables, UI controls and typography. Existing glyphicons and original logo asset retained; no new web fonts, graphic downloads or packages.
- Searchable desktop navigation, sticky simulation header, mobile quick navigation (Club/Roster/Market/League/More). The old dropdown menu remains available for specialized actions, God Mode, phase skips, etc. Pop-up views omit the navigation shell. The density toggle is presentation-only and persists in localStorage.
- Club dashboard uses existing view data, including current native split record, payroll, cash, natural role coverage, upcoming native games, recent match reports, standings, inbox, lineup, team/league leaders and latest Studio edition. The dashboard does not infer a custom season's game count from native rules.
- Recruitment desk, roster, player profile and shared tables are reskinned, with a chart of recorded displayed OVR/POT history. Existing player data, sorting, filters, pagination, roster drag handles and contract actions are retained. Sortable DataTable headings have keyboard activation and sort state.
- Dedicated Studio competitions page at `/l/:lid/studio_competitions`. Displays existing current/historical cup panels, team records, player telemetry, qualifications and honors; uses the existing compiler to show a configured year timeline without claiming completion status. Native playoff views remain available. Studio 0.7 visual styling matches the game; the graph, JS modules, schema, qualification and tournament logic are unchanged.

## Validation and limitations

All original worker, common/data source, editor JavaScript and fixture files remain byte-identical. Automated tests include route inventory, split-specific navigation, role coverage, linked graph order and v6 pre-/post-playoff timeline placement, rating history. The original full suite ran successfully apart from the dependency-backed compile test, skipped because npm registry DNS is unavailable. Updated JSX in plain-JS components was syntax checked with the installed TypeScript parser, not the actual Flow/esbuild build. Actual Studio editor JS and CSS were tested in Chromium at 1440 and 390px using an inlined document and a localStorage shim (the browser blocked local HTTP navigation). Tested default graph preview, auto layout, zoom, JSON export and page-width overflow. This is not a real hosted or bundled-game test.

Design decisions: retain React 15/Bootstrap for this first integrated visual release to avoid breaking legacy view contracts. Dark theme only; classic/light themes, virtualized grids, PWA and a framework migration remain future work. The timeline is planned order, not a dynamic phase completion tracker. Only the main screens were restructured; other legacy pages inherit the shared skin and may need adjustments. No new gameplay features or save-format changes. The 2019 full-season stress test is still pending.

## Local smoke test before deployment

1. `npm test`, then `npm run build` and `npm start`.
2. Open an existing native career, check roster editing, free agent negotiations, match reports, table sorting/filtering, density preference, and simulation including Alt+P.
3. Open a Studio 0.7 career, verify the matching year graph, current and archived cups, qualifier provenance, and DE bracket results. Confirm native playoffs still work.
4. Test at desktop and mobile sizes; open More, search for a page, navigate, check table scrolling, return to dashboard and use the simulation menu.
5. Simulate a year and export a copy. Compare existing benchmark and record any browser console errors. Test 2019 format separately, using the same 0.11 baseline settings.
