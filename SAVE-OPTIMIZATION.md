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


## Develop integration — prospect development and compact saves

Develop integration includes the gzip portable format, indexed export assembly, and v23 reversible compact physical records. Export a backup in ordinary JSON before opening an existing v22 career with this build; v23 cannot be opened by older builds. On an isolated origin, import that backup and test before upgrading an important career. Existing raw records are packed lazily when rewritten. Gzip remains ordinary JSON after decompression; the separately prototyped custom packed envelope is not a supported in-game import. Match and player feat retention are unchanged.

V3 newly generated undrafted prospects start with 60% of the previously generated canonical ability and champion mastery, retaining their potential ceiling. Imported players and generated contracted starting rosters are not rerated. At each actual development tick, free agents and undrafted players receive 25% of positive attribute/mastery changes (before integer rounding); ordinary negative changes, aging and potential evolution remain. This uses contract status at the development tick, not a full-season employment history. Signed players retain existing exposure-based growth. These weights are provisional; monitor future recruitment, age progression, player quality and academy throughput.

Four new prospect tests and four existing compact-record tests passed in an isolated JS harness with mock storage/clone semantics. The actual portableSave.js blob (3099eb2a6066319a5e12af1fc41ed1653d1f5203) was run in Node 22: gzip round trip, plain/BOM JSON, corrupt input, size limit and custom packed format rejection checks passed. League 90 (2030 preseason) measured 29,474,481 bytes original, 13,049,312 bytes minified, 1,577,698 bytes gzip (94.65% smaller); parsed JSON SHA-256 b715d2879538ee7200441744d21a5f2bd5f2c32724038917409ca143a4a88a96 matched after round trip. Full browser integration, physical IndexedDB allocation and production build still require acceptance.

Run `npm test`, `npm run build`, and test a new career plus export/reload of a disposable imported backup on a separate origin. Check prospect entry distributions and progression for unsigned vs signed cohorts over five seasons. Before deploying to Public Test or Main, verify browser database upgrade/flush/reload and historical player statistics.
