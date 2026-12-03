# Match Engine 2.0 — calibration foundation

Experimental branch from feature/modular-only. Phase 2 adds opt-in runtime pacing and combat. New built-in presets on this branch opt into V2; existing projects remain V1 unless explicitly upgraded.

## Dataset

Use the separately supplied `mobagm_professional_benchmarks.json` (schema_version 1), generated from the user-supplied Oracle's Elixir CSV archive. Keep raw data and full derived benchmark outside the runtime bundle. The archive covers 2014–2020 and 2022–2026; 2021 is missing, 2026 is partial. The benchmark includes descriptive annual, league, role and patch distributions. It is not a training/holdout split. League coverage varies. Some historical columns may use zero placeholders; in particular, the 2014 dragon and vision-score values should not be interpreted as actual absence of those mechanics. Inspect source coverage before fitting.

## Commands

From the repository root, put the benchmark file and optional exported save outside the repository or in an ignored local directory:

```sh
npm run calibrate:matches -- save /path/to/benchmarks.json 2023 /path/to/league.json
npm run calibrate:matches -- seeded /path/to/benchmarks.json 2023 3000
npm test
```

The first command evaluates retained games for the selected year, not all career matches. The second calls the current fast engine with fixed seeds and repeatable synthetic rosters. Its year is the comparison target only; it does NOT change runtime game rules or simulate authentic historical rosters. Keep these two samples separate. Outputs include counts, population SD, interpolated percentiles, signed deltas, relative deltas (when defined), and integrity issues. Missing target years fail explicitly. No calibration threshold is enforced yet.

Legacy fields are normalized in the validator: fg = kills, fga = deaths, fgp = assists, tp = CS, drb = dragons, tov = Barons, pf = towers. Team gold is not compared because current trb is a simplified generated proxy; vision and inhibitor placeholders are excluded. Blue side is not inferred from home/away. Real-world zero placeholders in older source columns require review.

## Initial 2023 reference

| Metric | League 44 (2536 games) | Professional (11097 games) |
|---|---:|---:|
| Duration mean, minutes | 29.9832 | 31.2496 |
| Duration population SD | 3.2189 | 5.5951 |
| Total kills mean | 31.5840 | 28.3214 |
| Total kills population SD | 5.8782 | 9.3368 |
| Absolute kill difference mean | 7.1108 | 10.3009 |
| Winner fewer kills | 8.08% | 3.5325% |

## Implementation sequence

1. Establish benchmark schema, save audit and deterministic synthetic comparison.
2. Create independent, opt-in versioned gameplay profile and pacing/combat model; keep legacy default and deterministic serial/parallel parity.
3. Calibrate joint distributions of duration, combat, economy, objectives and wins using real data split by game ID or time. Validate on untouched holdout samples; never treat these descriptive summaries as fitted coefficients or independent validation.
4. Add era-aware champion pools and drafts, tactical identities and role-level resource allocation, followed by vision and late-game systems.
5. Validate real roster simulations, replay consistency, save/resume, and performance on mobile and desktop before considering integration with develop.

The synthetic fixture is deliberately small and cannot establish realistic upset rates or regional balance. Match data only measures associations, not causal mechanics. Do not tune a statistic independently in a way that violates kill/death conservation, objective supply or winner/replay consistency.

## Pacing and combat V2 prototype

Select a fresh built-in preset on this branch to test V2, or set `studioProject.matchEngineVersion` to 2 in an exported project/save for subsequent games. Version 1 or absent retains the legacy engine. New V2 match records contain `matchFlow.engineVersion: 2`; existing records are not rewritten. A mixed-version save should not be treated as a pure V2 sample. The fast batch worker receives the version with each game. The CLI supports explicit version selection:

```sh
npm run calibrate:matches -- seeded /path/to/benchmarks.json 2023 3000 1
npm run calibrate:matches -- seeded /path/to/benchmarks.json 2023 3000 2
```

The prototype retains the existing stage-based winner probability; it adds a skewed duration model, shared fight intensity, and a kill margin tied to realized mid/late control. Existing player attribution and objective logic remain in place. This is NOT a new economy model, historical ruleset or independently simulated timeline. Parameters are preliminary estimates against the 2023 aggregate targets, not coefficients fitted to a holdout dataset.

A local component-only check reused 5,067 archived stage states from League 44 and 45 with neutral tactical modifiers and an independent deterministic random stream. It produced mean duration 31.149 min (SD 5.583), mean total kills 28.180 (SD 9.283), mean absolute margin 10.250, 4.381% winners with fewer kills, and 6.256% games over 40 min. This is a conditional resampling check, not a full engine run, not held-out professional validation. Full browser and multi-season tests are required before promotion.
