# Transfer economy and competitive balance roadmap

Development branch: `feature/transfer-economy`. Base: stabilized `feature/player-market-valuation`. Keep changes isolated until user approves integration.

## Gate 0 — stabilization
- Baseline: 575/575 automated tests passed, game compiled and packaged, Studio/build verification passed (CI #884).
- Transfer Phase 1: 580/580 tests passed, game compiled and packaged, Studio/build verification passed (CI #894).
- Both runs failed only at artifact upload due to GitHub storage quota. Do not delete artifacts or bypass validation to solve it.

## Phase 1 — seller-driven transfer economy
Implemented AI listings, reserve fees, competing same-window offers, player preference checks, financial pressure for independent regional clubs, atomic transfer settlement and dollar display fixes. Transfer ceiling $250,000, 25% of positive cash. Preserve existing wages and contract term; external academy sales remain disabled. Dedicated UI, persistent bids and development compensation remain future work. Validate in real careers.

## Phase 2 — offseason clearing
First pass implemented: essential-vacancy batches at days 7, 1 and 0, repeat after final weekly negotiations; protect held players, stop recruitment when coverage and minimum headcount are satisfied, reserve natural-role slots, bound emergency wage envelope to required minimum salary costs and hard cap. Added regression coverage in tools/offseason-clearing.test.cjs. Latest test and build status must be checked from CI on the current head. Full-roster replacement still pending: never assume releasing a guaranteed contract saves payroll. Prefer legal sales, expiring contracts and explicit dead-payroll-inclusive replacement plans. Do not force transactions on user clubs.

## Phase 3 — independent Tier 2 recovery
Distinguish independent regional clubs from linked academies. Audit actual transfer activity and cash receipts; introduce bounded development compensation only through conserved transfers, and avoid artificial money creation. Evaluate sustainable payroll and recovery strategies.

## Phase 4 — competition simulation
Audit repeated champions, rating distributions, role/draft/tactical effect and match variance using controlled seeds. Avoid indiscriminate randomness and changes to proven talent curves. Add calibration metrics and tests.

## Phase 5 — integration
Require full tests/build verification, multi-season live playtest and user approval before merging to develop/main or releasing. Document outstanding blockers and exact commit hashes. Each hourly development iteration should inspect the real branch/CI state, make a bounded useful change when possible, add regression coverage, and report the next action. If blocked, work on independent checks or report readiness without gratuitous commits.

## Checkpoint — 2026-12-08
- CI #899 at 547ae81b772d41119434919736bf9f544d627718: 584/584 tests, compile, Studio verification, build verification and browser packaging passed; artifact upload failed due to storage quota.
- Phase 1 hardening: fd84f81629bb800b61bcdd5fa3b4463cb63201d4 rejects nonpositive wages and missing/noninteger contract expiry in seller listings; 6a2bbd368127e11f53acd5e7af1e57b7dc7b6916 adds regression coverage. Fresh CI pending verification.
- Next: sustainable contracted starter replacement, then persistent listings/bids and independent Tier 2 compensation. Preserve guaranteed liabilities, player consent and cash conservation. No release or integration without approval.

## Replacement planning checkpoint
- CI #902 at 7ac444b9a6ad8bbeaefa607f44bf3680e712a2cc: 585/585 tests, compile, Studio/build verification and browser packaging passed; artifact quota remains the only failure.
- Added pure conservative full-roster replacement planner (a04d28b72cd27d4eeb8afd97dd8d8667968545be) and regression coverage (df96a5831c1c6f8ed5f57407b6d560ddc7cc1689). No live worker integration yet. It requires a same-role expiring incumbent, meaningful upgrade, complete role coverage and full existing payroll plus new wage within budget and cap. No speculative transfer proceeds or payroll savings.
- Next: inspect contract expiry processing, regional legality, user/affiliate control, negotiation and atomic departure/signing interfaces before connecting planner to worker. Do not release a player merely because a plan exists. Fresh CI and live acceptance pending.

## Renewal-window checkpoint
- CI #905 at 23a33a12c2cb50dcad3dcbf3304915bfa87a3181: 586/586 tests, compilation, Studio/build verification and browser packaging passed; artifact quota only failure.
- phase.js processes expiring contracts before free agency; do not attempt to release expired incumbents from the later recruitment worker. Added pure renewalUpgrade evaluation (79b77b63efc10685bb93a6db8c28dc30477188cc) and tests (51a11a6681246dc8d3b169fce4e9d4d399ccccc3). Requires retained roster already covers minimum and roles, same-role upgrade, budget/cap and caller eligibility. No live integration or reserved signing yet.
- Next: connect to renewal decisions only for independent AI clubs, using actual recruitment quote and regional legality, accounting for other renewal candidates and market competition. Do not treat candidate availability as consent or guaranteed signing. Fresh CI pending.

## Live renewal integration checkpoint
- CI #908 at 570e1096c26ec0c863e0da777acb72b939c8c7ba: 587/587 tests, compile, Studio/build verification and browser packaging passed; artifact quota only failure.
- 89353e7dc372a0532729f5f4b6f275e836310656 integrates optional upgrade vacancy at final renewal only, for independent non-user native clubs originally at capacity, using chooseRecruit for quote and regional eligibility. Existing retained coverage required; no guaranteed contract release or speculative signing. 6c49b3985b03634ecaaa7e8fc444576bdab840b4 adds source integration guards. Fresh CI pending.
- Conservative limitation: only the final renewal is considered, and the initial free-agent pool may be competed for by multiple clubs; no candidate is reserved. Live career acceptance and behavioral worker tests still needed. Next audit actual upgrade frequency and cap/renewal interactions before broadening scope.

## Renewal competition checkpoint
- CI #911 at dcd06ea40c25cb28d08cbc8ebc40a531c3372e61: 588/588 tests passed, compile, Studio/build verification and browser packaging passed; artifact upload quota remains the only failure.
- 7e81512f3c5c2959ff9d43d5e18f344f9faf40f4 excludes already-targeted free agents from later optional renewal plans in the same phase; 6a5576cb8a0be6bd1dc94f13f74c4db690f5ba2a adds source regression guards. This is a planning-only set, not an exclusive bid or signing reservation. Existing free agency competition remains intact. Sequential priority is a conservative tradeoff; live frequency and fairness remain unverified.
- Next: behavioral tests and career audit of optional vacancies and replacement outcomes; independent Tier 2 transfer accounting audit can proceed in parallel. Fresh CI pending.

## Behavioral renewal checkpoint — 2026-12-09
- CI #914 at d8b9fddc536ec16bedff7e0062a9e8198d73753f: 589/589 tests passed, compile, Studio/build verification and browser packaging passed. Artifact upload failed due to quota; no artifacts deleted.
- eb42bed485f31eb94d159a12a4982c79f9100a09 adds behavioral planner coverage for unaffordable top target, competing target exclusion, deterministic fallback, eligibility and nonmutation. This exercises the pure evaluator, not a full worker career. Fresh CI pending.
- Next: inspect independent Tier 2 fee settlement and recovery accounting; live career acceptance remains required before integration.

## Autonomous operation 001 — 2026-12-10
- d0476266276d2222ab8301c65e32bb1e0ec3e6bf adds behavioral coverage for repeated bidirectional settlements, cumulative paid/received counters, treasury conservation and rejection nonmutation. CI pending; no career acceptance claimed.
- Next: inspect treasury precision and independent development compensation eligibility before changing settlement policy.

## Regional financial recovery checkpoint — 2026-12-10
- CI #918 at 8a4105fb38a2ea8bc26fa8591a41ad8da79f637d: 591/591 tests passed, compile, Studio/build verification and browser packaging passed. Artifact upload quota remains the only failure.
- 651b7a81ce037d3ca1b6da6f5d32563dea722fa4 and 53a5d3ca8933970de4a32a2800bcd55711ecc5c9 establish a recovery allowance for indebted independent Tier 2+ clubs: hold back up to 20% of discretionary annual wage capacity, capped at outstanding debt, preserve minimum roster floor subject to hard cap, do not alter contracts or directly credit cash. Academies and premier clubs exempt. Transfer receipts remain one-time treasury funds.
- 85adfce6804c8434369889c86b2db542a8a934dc and de700c2a8f4b1a3bb9a871acd27d5cc01b4cf921 show net season result including transfer income minus fees, separate from operating result and prize sharing. 453e131500b01e33f02f1b289de7bb0757b7c0b2 adds three regression tests. Two new pure checks and four existing finance checks passed via isolated execution of committed source with test/assert shim; worker integration and full CI pending.
- Next: verify CI, audit minimum roster completion for indebted clubs, add reliable development provenance before any third-party compensation, and assess live sales and recovery rates. Do not invent compensation or count transfer receipts as recurring wages. Phase 4 match calibration may proceed independently if the economic gate requires a playtest. No merge or release authorized.

## Youth development provenance checkpoint — 2026-12-10
- CI #924 at f12c69e8165af04c0d07efb787b03b8a48256cc6: 594/594 tests passed, compilation, Studio/build verification and browser packaging passed; artifact upload quota remains the only failure.
- 08fa1d57d4d1f0f674e39fd6914b81167515c6cd records observed youth training by season, actual club, tier and parent affiliation, ages 16–23; b62fb1e90caa078ffb21190646bab05d2ee74780 connects recording to completed V3 regular-game training. Credit is integer hundredths of the existing training assignment weight, adjusted for workload. Legacy save history is not guessed or backfilled. 9f581e3cad7040babc21fcc992fbe01b4185f611 adds four pure behavioral tests, all passed in isolated committed-source execution. Full CI pending.
- Compensation eligibility is a read-only query, not a payment. Third-party independent regional clubs must have been independent at the recorded training time and still be independent and active, with at least eight full-credit equivalents. Buying and selling clubs are excluded from this third-party pool. No money is distributed yet. Existing training and rating calculations are unchanged. Regular-season attribution only; does not claim exhaustive tournament or historical exposure.
- Next: inspect Cache.commitTradeBatch support for additional treasury rows and transaction guards; implement a bounded fee-funded compensation split only if all recipients can be validated and included atomically. Add payment ledger and replay/invalid recipient tests. Preserve cash and guaranteed contracts. Check live recovery and roster coverage. No merge or release authorized.

## Interface integration gate — user priority, 2026-12-10
- Before further mechanics, complete the page-by-page acceptance checklist in [UI-INTEGRATION-AUDIT.md](UI-INTEGRATION-AUDIT.md). Source inventory covers 69 ordinary routes plus custom competition/history views, with all ordinary UI/worker exports matched. This is not browser acceptance.
- Restored current coach and strategy display on Roster; separated previous coach history into optional disclosure; reset historical worker state and refresh on phase changes. Added coach access and current split/net finances on overview; Winter on roster; net transfer results on league finances; consistent raw player market quotes and sustainable wage room; youth development attribution on player profile. Added tools/page-integration.test.cjs. See audit for remaining gaps.
- CI #928 on provenance baseline: 598/598 tests and build verification passed; artifact quota blocked upload. New UI commits require fresh CI and real browser smoke tests. Prioritize actual page integration fixes over additional simulation features. Resume compensation and match calibration after integration pass; do not merge without approval.

## International circuit priority — 2026-12-13
User-directed new focus: expand third-party club tournaments (IPL, IEM, EWC), regional relay events (Rift Rivals), All-Star selection and a fictional national-team World Cup replacing First Stand in opt-in fictional calendars only. Work is isolated on `feature/international-circuit`, forked from validated transfer-economy commit a87a3f60af73b9f791c9419d8024815d783cb20d (610/610 tests, compile/package passed; artifact quota issue). Follow docs/INTERNATIONAL-CIRCUIT-ROADMAP.md on that branch for this new track. Five targeted checks passed at d6d45f53d201db722c2d58da3c3ce1898f2c2249; full CI #974 pending. Keep historic calendars unchanged, do not merge branches or bypass interface acceptance. Representative selection is preview-only until isolated match integration and save/reload are verified.
