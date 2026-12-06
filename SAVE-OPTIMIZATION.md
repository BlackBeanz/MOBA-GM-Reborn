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


## Phase 2: compact live player storage (experimental DB v23)

The versioned storage adapter encodes only players and playerStats. All simulation, cache, view and export callers still see the existing decoded record shape. Champion tables store shared field schemas and values; sparse mood arrays store their length and nonzero positions; explicitly present positive-zero legacy fields in playerStats use two masks. Other data, unusual custom shapes and nonzero values are retained. Missing, undefined, negative zero, Infinity and NaN remain distinguishable where supported by structured cloning. No physical keys or indexed fields change. JSON object property enumeration order is not a compatibility guarantee.

Version 22 rows remain readable after upgrade. New imports and subsequent writes use the compact encoding; unchanged old and retired records remain uncompressed until rewritten. No bulk migration runs automatically. Older builds cannot reopen version 23 databases. Always use a different browser origin for this experiment (PowerShell: `$env:PORT="3041"; npm start`) and restore a backup into that origin rather than opening your main career. To roll back, export ordinary JSON and import into a fresh version 22 career. Do not attempt to downgrade the database in place.

Run:
```sh
node --test tools/compact-records.test.cjs
node tools/benchmark-compact-records.cjs path/to/career.json.gz
npm test
npm run build
```

League 86 benchmark (decimal bytes; excludes nested player stats from the player row):
- 3,791 players: 60,094,220 -> 46,518,491 JSON-equivalent bytes.
- 11,096 playerStats: 15,564,918 -> 6,788,959 JSON-equivalent bytes.
- Combined: 75,659,138 -> 53,307,450 bytes (29.54% reduction).
- Node V8 structured-clone serialization proxy: 67,524,305 -> 48,751,672 bytes (27.80% reduction).
- All 14,887 records passed structured-clone encode/decode deep equality. Four focused Node tests passed, using a mock Backboard contract for adapter coverage. The codec and tests were verified against the committed blob hashes.

These results measure serialization, not physical IndexedDB allocation, RAM or simulation throughput. No full build or real Backboard browser acceptance was performed: dependency download and test browser navigation were blocked by the environment. The cache intentionally remains decoded. Games, feats, historical retention, player population and Studio are unchanged.

Acceptance gate:
1. Use an isolated port and import League 86 (JSON or gzip), keeping the original backup.
2. Verify player pages, champion mastery (including missing carry), free agency, roster changes, historical player stats, and league standings.
3. Simulate through at least a split and an offseason, save, reload, and re-export. Confirm the career progresses, all records remain accessible, and no internal storage marker appears in exports.
4. Test a v22 career on a disposable copy/origin to verify mixed raw and compact rows. Verify rollback by restoring an ordinary JSON export to an unmodified build on another origin.
5. Compare browser storage estimates, cache load and flush times on isolated identical careers; record the actual performance and disk impact before merging. Test the full suite and build. If an issue appears, stop the experiment and retain the pre-upgrade backup.
