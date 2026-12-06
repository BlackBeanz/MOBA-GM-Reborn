# Experimental save optimization — phase 1

This branch adds portable gzip-compressed JSON careers without changing the live database schema or deleting records. Plain JSON remains supported for editors and older game builds. The experimental schema-packed .mobagm.gz prototype is NOT a native game format yet; use the standalone unpacker first.

## Export
Open Commissioner > Export League. Compressed JSON is selected when the browser supports CompressionStream. All normal data categories including box scores are enabled by default, and destructive champion-data omission remains opt-in. Use plain JSON for older builds. A compressed save can be decompressed with a conventional gzip utility.

## Restore
Create New League > Import league file accepts JSON and gzip JSON. Gzip is recognized by its magic bytes. An inflated-size safeguard of 512 MiB applies to gzip files. Plain JSON remains available; very large careers may still exceed browser memory.

## Verification
Run npm test and npm run build. The codec-specific suite can be run separately with node --test tools/portable-save.test.cjs.

Local Node 22 codec tests passed (4/4). The same committed codec was tested against League 86, 2026 preseason: 357621242 bytes of original JSON became 21762084 gzip bytes. SHA-256 of JSON.stringify(parsed) matched after encoding and decoding. 3791 players, 123 teams, 3632 retained games. This validates file encoding, not the game restore pipeline.

Manual acceptance:
1. Back up the source career before using this experimental branch.
2. Export a new career as JSON and gzip with all standard categories selected; restore both as separate careers.
3. Import the supplied League 86 JSON or its standard .json.gz copy; confirm career year, managed club, players, contracts, historical statistics, champion mastery, standings, awards and competition archive.
4. Advance one split and one offseason after restoring. Verify active competition progression and old match reports.
5. Repeat export during a modular competition, including empty legacy series. Confirm bad gzip reports an error without creating a career.
6. Test the browser memory footprint on a larger career. Do not merge until the full build and browser acceptance pass.

## Not in phase 1
No changes to IndexedDB storage, retention policy, champion mastery schema, player feat triggers, free-agent generation, Studio, or packed save compatibility. Those require independent profiling, migrations and simulation regression tests.
