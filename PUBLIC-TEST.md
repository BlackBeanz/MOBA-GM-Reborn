# Public Test 1 — organizer checklist

Candidate: 0.24.0-alpha.1, Studio 0.17.3. Do not describe this as a stable release.

## Before inviting testers
- Verify CI tests, compilation, package integrity and version display on the candidate commit.
- Confirm the license and notices ship with the package. Audit third-party logos, fonts, champion artwork, datasets and bundled legacy vendor libraries; remove or replace material lacking permission. The provided newer ZenGM archive has a separate restrictive license. Verify this fork only uses authorized legacy code and original modifications; do not publish newer restricted code. No blanket asset or provenance clearance has been established.
- Verify hosting at a separate test origin (domain/subdomain preferred). Upload the contents of the web archive to the site root, preserving .htaccess; serve JS/CSS correctly, use SPA fallback only for routes, not missing assets, and prefer HTTPS. Do not overwrite an existing site until backups are available.
- Smoke test Chrome/Edge and Firefox; at least one narrow/mobile viewport. Start a fresh career, advance a matchday, watch a match, inspect finances and inbox, sign or renew a player, save tactics and reload. Export a full save and restore it to a new career. Test a larger preset and custom Studio project separately.
- Verify a feedback channel with your testers. The game intentionally directs reports to the person who provided the build rather than to upstream support. Do not publish the private repository or change its visibility automatically.

## Distribute
Use the generated web ZIP for static hosting or the portable ZIP for local play. Portable builds require Node.js (20+) but no npm installation. Extract, then run START-MOBA-GM.bat on Windows or `node tools/server-reborn.cjs --open` from the extracted directory. Keep the terminal open. Share the SHA-256 checksum alongside archives. CI artifacts have limited retention; keep a copy of the validated package for the test.

## Test focus
1. New career and one full regional season; export/restore.
2. Roster, recruitment, finances, inbox and rankings readability.
3. Match replay, final result and report consistency.
4. Coaching settings save/reload; test with and without activation.
5. Larger regional/international formats, promotion/relegation and Studio imports.

## Known limitations
- Experimental tactics are not professionally calibrated; AI strategy is not yet adaptive.
- Fast match playback estimates timing and economy; no persistent replay history, exact positioning or interactive decisions.
- Existing finance/contract rules are retained; further regulation work deferred.
- Legacy imports, long careers and complex calendars need broader browser testing. No save compatibility guarantee across future alpha versions.
- Browser saves are local to the origin and profile. Clearing site data can erase careers.

## Feedback template
Version, browser/device, format/season, exact page/action, reproduction steps, expected behavior, actual behavior, optional screenshot/console message and optional exported save. Share only information the tester is comfortable providing.
