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
