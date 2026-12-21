# Match Engine 2.0 — calibration foundation

Experimental branch from feature/modular-only. Phase 2 introduced V2 pacing. The current staged rewrite is engine version 3. Fresh built-in presets on this experimental branch activate V3; existing projects retain their recorded version (absent means V1).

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

For the historical V2 pacing prototype set `studioProject.matchEngineVersion` to 2 in an exported project/save for subsequent games. Version 1 or absent retains the legacy engine. New V2 match records contain `matchFlow.engineVersion: 2`; existing records are not rewritten. A mixed-version save should not be treated as a pure V2 sample. The fast batch worker receives the version with each game. The CLI supports explicit version selection:

```sh
npm run calibrate:matches -- seeded /path/to/benchmarks.json 2023 3000 1
npm run calibrate:matches -- seeded /path/to/benchmarks.json 2023 3000 2
```

The prototype retains the existing stage-based winner probability; it adds a skewed duration model, shared fight intensity, and a kill margin tied to realized mid/late control. Existing player attribution and objective logic remain in place. This is NOT a new economy model, historical ruleset or independently simulated timeline. Parameters are preliminary estimates against the 2023 aggregate targets, not coefficients fitted to a holdout dataset.

A local component-only check reused 5,067 archived stage states from League 44 and 45 with neutral tactical modifiers and an independent deterministic random stream. It produced mean duration 31.149 min (SD 5.583), mean total kills 28.180 (SD 9.283), mean absolute margin 10.250, 4.381% winners with fewer kills, and 6.256% games over 40 min. This is a conditional resampling check, not a full engine run, not held-out professional validation. Full browser and multi-season tests are required before promotion.

## Version 3: shared staged match simulation

The runtime used for regular-season and modular tournament jobs now supports engine version 3. It generates farm, combat, objectives and gold in three bounded stages (0–10, 10–15, 15–end minutes). Economic leads affect subsequent control. Victory is resolved from final control, resources, kills and map progression rather than selecting a winner before the statistics. Objectives use shared spawn opportunities for a preliminary 2023 reference ruleset. A successful closing team has at least three lane towers and two nexus towers. Player gold allocation reconciles to the stage-generated team economy; trb remains gold in thousands for compatibility. This is an aggregate simulation, not a tick-accurate reproduction of League. Existing live replays remain estimated timelines derived from totals; checkpoint values are not reconstructed replay events.

### Attribute adapter

New gameplay attributes are optional fields on the active rating row's `gameplayAttributes` object: mechanics, laning, teamfighting, farming, macro, objectiveControl, consistency, teamwork (0–100). These are provisional dimensions, not a completed player development or scouting redesign. Missing dimensions fall back to OVR. Explicit attributes drive baseline ability, stage control, farm, kill/death/assist allocation and variance. The worker strips its temporary attribute object from the result. Existing ratings, player contracts, draft logic and career records are not migrated. A later attributes project must implement generation, growth, scouting, UI, training and migration before these fields are authoritative for management decisions.

### Environment settings

Studio sidebar → Match Engine → Staged simulation (experimental). Select Entire career, Tier ID, Division ID or Competition ID. Blank inherits; 1.00 is neutral. The project persists `matchEngineVersion:3` and optional `matchTuning`. Precedence for each individual field is global → shared tier → shared division → explicit competition. Mixed-tier matches do not inherit either team's tier-specific modifier, unless a tournament override applies. Untiered divisions resolve to tier ID 1; use actual topology tier IDs (not the displayed tier level). Current team division determines the tier after promotion/relegation. Separate competition overrides resolve from the active fixture owner, including concurrent cups. Configuration is currently project-wide (not historical-era-specific).

| Field | Range | Effect |
|---|---|---|
| statScale | 0.50–1.50 | Overall combat and farm volume; gold responds to those resources |
| killRate | 0.50–1.60 | Combat frequency independent of farm |
| farmRate | 0.65–1.25 | CS generation independent of kill frequency |
| durationScale | 0.75–1.35 | Closing time, subject to 16–65 minute bounds |
| volatility | 0.60–1.60 | Stage performance uncertainty |
| objectiveRate | 0.65–1.25 | Tower and neutral objective capture opportunities |

Illustrative configuration (not fitted):
```json
{
  "matchEngineVersion": 3,
  "matchTuning": {
    "default": {"statScale": 1},
    "tiers": {"2": {"killRate": 1.15, "farmRate": 0.90, "volatility": 1.15}},
    "competitions": {"academy-cup": {"killRate": 1.20}}
  }
}
```

Use actual competition IDs, not competition names. These multipliers never directly modify player ratings or rescale final box scores. They are applied inside the simulation before outcome resolution. Unconfigured projects remain neutral; no automatic lower-tier penalties were selected.

2023 empirical relative kill-rate reference from the supplied Oracle's Elixir benchmark (ratio of mean kills/minutes, lower league versus corresponding top league):

| Pair | Top games | Lower games | Relative kills/min |
|---|---:|---:|---:|
| LCS / NACL | 264 | 860 | 1.227 |
| LCK / LCKC | 487 | 499 | 1.126 |
| CBLOL / CBLOLA | 242 | 248 | 1.062 |
| LJL / LJLA | 258 | 91 | 1.204 |
| LFL / LFL2 | 242 | 249 | 1.195 |
| LPL / LDL | 755 | 848 | 1.096 |

These ratios illustrate the need for regional and tier variation, but are not independent estimates of player skill or fitted multipliers. Apply only after calibrating a corresponding top-tier profile; actual league coverage varies.

### Preliminary full fast-engine check

A 3,000-game synthetic fixture with varying team and player strengths, alternate deterministic seeds, draft stage differences and neutral tactics yielded zero integrity failures. The revised staged engine and professional 2023 targets:

| Metric | V3 synthetic | Professional 2023 |
|---|---:|---:|
| Duration mean | 31.49 | 31.25 |
| Duration SD | 5.60 | 5.60 |
| Total kills mean | 28.10 | 28.32 |
| Total kills SD | 10.46 | 9.34 |
| Absolute kill difference mean | 8.58 | 10.30 |
| Winners with fewer kills | 8.17% | 3.53% |
| Winners behind in gold at 15 min | 13.93% | 25.17% |
| Team gold | 56,656 | 56,730 |
| Dragons/team | 2.13 | 2.16 |
| Barons/team | 0.72 | 0.74 |
| Towers/team | 5.62 | 6.03 |
| Heralds/team | 0.98 | 0.99 |

Paired synthetic runs using statScale 0.8, 1.0 and 1.2 generated 22.53, 28.10 and 33.66 combined kills per game, and mean gold/team of 50,718, 56,656 and 62,581. This confirms control responsiveness, not empirical academy calibration. No gold reconciliation failures in those runs. The synthetic sample is not a true held-out professional evaluation. Kill dominance, comeback frequency, extreme imbalance, role attribution and objective progression need further calibration. Existing replay timeline remains estimated, and era-specific objectives are not yet modeled. Strong explicit attribute gaps produced near-certain wins in the synthetic test and require calibration against actual team strength before the rating migration.

Use `npm run calibrate:matches -- seeded /path/to/benchmarks.json 2023 3000 3` or `npm run calibrate:matches -- save /path/to/benchmarks.json 2023 /path/to/league.json 3`. The final argument filters retained saves to the specified engine version when provided; the report includes per-version counts. V3 regular and competition records persist engine version, gold leads at 10 and 15 minutes and at the end, and resolved tuning. Only V3 records are eligible for meaningful gold and Herald benchmark comparisons. This check is read-only; no existing save is rewritten.

## Player ability model (first native rating phase)

Engine version 3 careers now store `gameplayAttributes` and `gameplayAttributeVersion:1` on the active rating row. The eight canonical abilities are role-weighted into overall. All weights are provisional, not fitted to match-level player data. Player initial talent and natural role still originate from the established roster generator; the translated ability vector is centered on the legacy OVR and given small specialty variation. Existing imported active non-retired rows are initialized from legacy data or existing explicit abilities; historical rows remain untouched. Previously running V3 saves translate on match load and persist the new row at the next annual development cycle.

The shared model is `src/js/common/esportsAttributes.cjs`. Annual V3 development uses age, headroom to potential, coaching and prior-season native player-stat participation (currently not the separate competition ledger). Mechanical ability declines sooner than macro and teamwork. Potential, MMR, champion mastery, recruitment and contracts continue to use the existing management infrastructure with updated overall ability. Legacy keys remain stored, with approximate deltas maintained for remaining compatibility surfaces. They are not deleted. V3 preserves natural roles rather than randomly reassigning them with the legacy position classifier. Automatic role retraining, ability-specific training, prospect ceilings, team cohesion, separate injury resistance and an empirical player-aging fit are still future work. Do not assume the provisional development coefficients reproduce real career outcomes.

The player detail page and rating directory show the new abilities; historical legacy estimates are translated at read time. Worker-side scouting fuzz is applied to ability estimates using the established scouting budget and God Mode rules. Native editing in God Mode supports individual abilities and OVR boosts; it preserves learned champion mastery. Other management pages and Studio roster editing may still show legacy compatibility fields.

Validation: a seeded synthetic migration check over 10,000 rating rows across all five roles preserved every starting OVR. Generated specialty variation had a mean OVR difference of -0.0048. In a component-level career curve check, 1,000 simulated players per condition began with eight 55 ratings and fixed potential 85; at age 25 regular players with better coaching averaged 77.39 OVR versus 68.32 for reserves with weaker coaching. These are illustrative model results, not a full offseason/league test or independently validated career curves.

Prior V3 CI passed (run 47052121737). A fresh CI run and multi-season save/export test are required for the player overhaul before promotion.

## Activation safeguard (League 47, 2028 preseason)

League 47 requested numeric engine V3, but all 2,552 retained games and 11,830 player rating rows lack the V3 and native-rating markers. Its five-year results cannot validate the new model. Inspection found an unversioned UI/worker asset path and reusable SharedWorker, a plausible mixed-deployment failure; the save cannot establish the exact cause.

Each build now injects a unique ID into all bundles, writes gen/runtime-build.json, versions bootstrap/UI/worker requests, and verifies the main worker before opening the database. The build executes a V3 game against the actual compiled simulation-worker bundle before replacing a previous working build. Parallel worker results are checked against their build and requested engine; invalid results are discarded and recomputed with verified serial simulation. The main worker independently checks every batch before persisting results. V3 requires actual gold checkpoints. Match records store engineVersion and buildId; the club dashboard displays the requested version, current build and first verified match of the season. Annual V3 development asserts canonical native ability rows. No match tuning or player-pool coefficients changed.

Smoke test:
1. Close every game tab (including any old deployment tabs on the same origin). Build the latest feature/match-engine-2 checkout and deploy the complete build directory together; do not mix individual assets. Reopen with a hard refresh. Never clear IndexedDB or site data.
2. Start a fresh built-in V3 preset. Simulate one regular-season batch. The club dashboard should show Match engine V3 and a verified match ID. Check that the build ID matches gen/runtime-build.json. Export games, players and game attributes.
3. Run `npm run verify:engine -- /path/to/save.json 2023` (choose the actual season). Require retainedGames > 0, incorrectEngineGames=0, missingGoldTelemetry=0, nativeRatingRows= signedPlayers, both verification flags true. For an older career, mixed historical engine records remain mixed; prefer fresh test careers.
4. Simulate through one modular competition and one annual transition, re-export, and check those seasons separately. Only after those pass, repeat a five-year test. Older results are not retroactively relabeled.

The new protection is not proof of a successful real browser deployment. The build-specific SharedWorker must not be used concurrently with an older worker on the same IndexedDB database; close old tabs first. The separate player-identity branch is not merged here.

## Coaching-funded development roster (V3)

The first five ordered players remain starters. The next funded positions are gold-accented development slots; remaining contracted players are reserves. Capacity is 0–4 slots, one per 10,000 internal annual coaching budget units, capped at maxRosterSize minus five. These are training assignments, not additional contract capacity or academy teams. Drag roster rows to assign them; automatic sorting keeps the normal starting five and prioritizes reserve upside when slots are funded. The budget editor previews capacity.

During each successfully saved regular-season game, players receive training credit (actual starter 1.0, assigned development player 0.65, ordinary reserve 0.35). Accumulate per-player counts in developmentTraining with season; no fictional games, kills, champion experience or role appearances are awarded. Annual development uses the weighted rate relative to the prior club's regular schedule (or median prior schedule for departed players), with the existing exposure ceiling of 1.2. Only the learning term is scaled, not independent aging and variance. Historical rating rows retain developmentExposure for auditing. No retroactive training is invented for older saves; no recorded opportunities retains the previous participation-based fallback. Training currently counts regular-season games only; tournament-only experience and detailed training histories remain future work. Midseason budget and lineup changes affect subsequent credits. Existing roster limits, free-agent generation, retirement, salary rules and match outcome coefficients remain unchanged. Thresholds and percentages are provisional.

## Promotion competitions and coaching/player identity integration

Experimental branch feature/promotion-and-tactics is based on consolidated release c78671b. It reconciles the prior identity prototype with the V3 runtime guards and funded development slots. The new NA promotion-series preset (na-promotion-playoff) retains six premier and four Challenger clubs, 42 regular-season games, separate championships, and a summer best-of-five between the bottom premier club and the current Challenger champion. The winner enters/remains in the upper division next season; the loser enters/remains in the lower division. The original automatic exchange preset remains unchanged.

Schema 22 supports movement rules with optional competitionId. The named event must follow the summer championship, have exactly twice the contested slots as entrants, and finish with a single elimination-format stage (single/double elimination or stepladder). Exactly the configured number of teams from each linked division must qualify. Top half of the completed placements receives upper-tier slots. The current year's completed career-ledger edition is required, with exact unique placements and balanced exchange. Missing or corrupt records fail explicitly; no standings fallback. The offseason records studioMovementHistory and uses current club membership. Changes between different topology snapshots still use the existing explicit structural-era membership behavior, rather than applying a previous era's promotion result. No cross-conference movement, franchise eligibility, automatic expansion, or extra relegation slots are implemented. Tie-breaking in ranked selection remains win percentage then team ID; bottom order reverses the ranking. In double-split careers, competition selection uses the active split standings, not combined annual standings.

Studio qualification pool sources can specify order top/bottom for standings, skip ranked entries, and currentYear:true for prior-event sources. Existing championship points and invitation behavior is preserved. Qualification provenance persists in the career ledger and archive summaries. The movement rule can be edited with a competition ID in League Design; tournament lab supports the new qualification source fields. Linked movement previews require live tournament results and cannot be calculated from standings alone.

V3 match inputs now include persisted player tendencies and role proficiency from the earlier player-identity experiment. The existing team tactical sliders remain active, including tempo, aggression, objectives, carry priority, risk and scaling. Individual role pressure and jungle attention now temporarily steer effective player preferences according to teamwork; fit with the natural player's aggression and the target lane's ability produces bounded stage-control effects. Combat allocation combines effective tendencies, player ability and existing coach participation modifiers. Farm redistribution conserves team CS. Role familiarity adjusts power by 0–16 points, using role-specific ability evaluation. Unconfigured existing players retain neutral preferences and default familiarity, generated players receive bounded varied profiles. No permanent changes to a player's preference result from coaching a single match. Disabled coaching does not steer preferences. The matchFlow.playerIdentityVersion marker distinguishes the new model. Role familiarity and champion exposure use recorded regular and strict-modular competition appearances; development-slot learning credits remain separate, and no fake match statistics are generated. The player profile shows scouting-safe estimates. AI strategy choice, coach ability, training assignments and manual identity editing are not yet implemented. The coefficients are experimental and need empirical and multi-season calibration.

Suggested test: create the new promotion preset, verify both tier championships and the promotion series, advance through offseason, confirm studioMovementHistory and next-season fixtures, then repeat for a second season. For tactical calibration compare neutral plans with pressure/bot-focus/control/scaling plans using identical seeds and team strengths, and inspect versioned match exports. Regression tests include stale source rejection, both promotion outcomes, corrupt placements, a two-season competition bridge, coach response/neutrality, and conserved farm. Main and develop remain unchanged.

## Unified organization strategy (experimental)

Branch feature/organization-strategy builds on feature/promotion-and-tactics (CI success at 145ad69). The new worker module organizationStrategy.mjs provides shared match readiness, tactical compatibility, role-aware roster projection, deterministic one-year development forecasts and annual organization decisions. Only V3 careers opt in. Match readiness uses the same 76% role OVR / 24% champion mastery base, familiarity penalty and injury adjustment as fast simulation, with neutral 50 mastery when no aggregate is available; future draft and champion matchup advantages are deliberately not predicted. Tactical fit is a bounded utility adjustment (not an estimated win probability), based on coach directives, team tactical settings, attributes and preferences; plan selection also reuses the actual engine coachingControl helper.

CPU lineup sorting and trade projections share the same roster projection. Natural-role coverage and explicit regional quotas are maintained; missing natural slots may use a better familiar substitute. Funded development slots prioritize forecast growth and headroom. Trade roster utility incorporates tactical fit and forecast training value, including actual funded slots, while retaining contract, cash, roster size, role coverage and regional restrictions. Counteroffers, trading block, cash-only acquisitions and CPU trades already use the same valuation; partner ranking uses the buyer's contextual strength. Trade responses can identify weaker tactical fit. Recruitment and renewals evaluate the same contextual readiness and forecast development. Optional funded roster positions increase the recruitment target within the existing maximum and payroll budget; low-upside surplus players are filtered unless they provide a meaningful upgrade. No new player-pool generation, retirement, transfer fee, salary or budget regulations are introduced.

At awards, CPU organizations select contending/rebuilding direction from regular-season win percentage, division-relative strength, age/upside and a hysteresis band. Tactical plan selection evaluates six existing presets with a small switching margin. The first regular-season phase also reviews tactical plans without changing strategic direction, so newly created clubs and clubs with offseason roster turnover have usable plans. User-controlled teams are excluded from automatic strategic changes; manual lineup control remains unchanged. The active plan is saved in the existing coaching fields consumed by match workers, and a compact studioOrganizationStrategy record is saved on teams and displayed on current roster pages. The first preseason review uses neutral record context and may retain the previous plan. These are deterministic heuristics, not fitted organizational behavior.

Training forecasts call the native development function with median random inputs and future training rates; the actual annual changes still use realized recorded training and coaching. Forecasts are not promises of player growth. Trade/AI utility may use true underlying ratings internally, as before; no new true-ability display is introduced. No automatic budget reallocations or additional staff, training assignments, coach-specific abilities, team synergy system or in-season tactical adaptation yet. Multiple controlled teams are protected from plan changes. Extended career, large-market performance and UI testing remain necessary.

Regression tests cover tactical fit with equal OVR, role familiarity, constrained roster projection, funded-slot valuation, recruitment budget limits, division-relative direction and actual AI-only strategy update. Legacy valuation paths remain conditional on engine version. 

## Promotion/relegation career hardening

The feature/promotion-complete branch includes the unified organization-strategy branch (CI passed at 0c09bfd). It completes the supported same-conference promotion lifecycle: automatic exchange or a linked summer elimination tournament with 2N eligible entrants, top N placements earning upper-tier membership, and zero to N balanced exchanges. Single-stage elimination events must advance one winner so placements are decisive. The existing 6+4 North American presets remain the reference formats; the series preset uses the bottom LCS club and current Challenger champion in a BO5. Multi-slot configurations can be authored in Studio, including a four-club bracket with two upper places. A club cannot participate in two movement rules in one offseason, even if it survives. Qualification and placements must reconcile when provenance exists.

Before offseason recruitment, validate the entire movement and next-season schedule without writes. Actual movement updates only club division IDs; contracts, finances, IDs and conference membership stay intact. studioMovementHistory v2 entries persist effectiveSeason, old and new membership snapshots, movement outcomes, all contestants, promotions, relegations and survival. An already recorded transition is idempotent and fails if membership conflicts. Strict modular schedule compilation and restored saves validate current division counts and identities. Restoration compares recorded membership when available, preserves existing historical division rows and recovers missing historical divisions only from recorded snapshots. Old histories without snapshots remain supported but cannot be fully verified retrospectively.

Calendar eras with identical seed assignments and division IDs preserve earned membership even if rules, names or presentation change. Apply the completed season's movement rules, not the incoming era's rules. Explicitly different seed assignments or division topology still trigger a deliberate structural reset; the recorded history distinguishes that from competitive exchange. The standings page displays pending qualification, active survival/promotion series, decided outcomes and applied movement; no rank-based prediction is misrepresented as a confirmed result.

Regression coverage includes zero/one/two exchanges, corrupt provenance, stale source rejection, incumbent survival, era rule changes versus deliberate reset, restore mismatch, idempotent transitions, and five seasons using seeded actual V3 matches and real modular tournament/structure modules with mocked persistence. The five-season fixture exercises 210 regular games and 15 completed tournament editions; serialized state is restored at matchday and season boundaries. It does not simulate real IndexedDB transactions, contract movement, or full career aging and is not a substitute for an exported browser career test.

Scope remains same-conference fixed-size divisions, summer/offseason movement, one upper and lower partner per division. No expansion/contraction, cross-region promotion, in-season mobility, or separate franchise licensing. Simultaneous direct and contested slots for the same pair are not supported by the current one-rule-per-pair design. Existing match and management coefficients are unchanged.

## Stabilization: short-season awards and career isolation

Promotion-complete passed CI (47160079352). Browser playtest then reported a phase-change error at the end of the first promotion season. The old annual awards routine requires >10 appearances for MVP and unconditionally dereferences 15 candidates. The 6+4 double round-robin preset gives 10 and 6 regular games per club, so it can produce no eligible MVPs and crash. Fix the awards handler instead of changing fixtures: modular awards use 60% of actual club regular-season games for MVP and 80% for stat leaders, bounded to at least one appearance. Legacy MVP threshold remains unchanged; all-league awards are bounded by available candidates. History displays missing awards and variable-length regional results safely. Underlying phase errors now appear in the escaped notification with season/phase context. The exact browser exception was not provided, so this is a confirmed source defect and plausible explanation, not confirmation that every browser failure is resolved. Real awards-handler regression exercises the short preset and sparse candidate pools. Keep a pre-transition save before retrying; a failure after mutations may require restoring an earlier export.

Other stabilization fixes: reset absent league defaults when opening another career; persist verified engine provenance before phase/UI progression; make V3 roster projection honor explicit and default regional eligibility rules; use assigned-role readiness in AI strategy and trade assessments. No simulation or player population coefficients changed. Branch feature/stabilization is separate from the playtest branch. Full browser career verification remains required.

## Winter live career pilot and preset review

Branch feature/winter-presets starts from stabilization 55f0893 (green CI). Winter is explicitly opt-in via schema 22, modularOnly, yearDriven and winterRuntime=true. The earlier design-only winterRuntime.mjs checkpoint prototype remains intact; live careers use the same normal regular match worker, tournament bridge and persisted split fields as other splits, not a second simulated calendar. Winter-only counters feed Winter qualification and standings; annual wins/losses include all regular splits. Existing phase numbers are reused: regular -> MSI-phase Winter competitions -> management break -> SECOND_HALF Spring -> MSI-phase Spring competitions -> management break -> SECOND_HALF Summer -> PLAYOFFS -> annual management. No extra annual aging, contract renewal or payroll assessment is introduced for Winter. Management breaks are currently phase boundaries, not a simulated countdown. Runtime excludes Winter with tier movement until combined tests exist. Old design-only projects still require explicit activation; Studio offers the opt-in.

New winter-circuit preset: 57 fictional clubs in the existing six-region topology, 250 Winter regular games, 500 each Spring/Summer, six concurrent Winter regional playoffs, five regional champions qualify for a First Stand-inspired international group/knockout, then the existing global-circuit Spring and Summer championships, MSI and Worlds. The five-entrant group produces four ranked knockout finishers in the current generic placement model. This is a functional three-split pilot, not an accurate historical 2025 reconstruction. Two directly executed Winter editions verified all five qualification sources; automated regression covers two full years of tournament bridge transitions and actual Winter management/next split handlers with mocked persistence. Browser full-career, manual/live controls, historical awards/stats screens and import mid-split require playtest.

Preset review priorities after Winter verification:
- Keep the verified 6+4 automatic and contested promotion presets as compact functional sandbox formats, not claims about a specific historical LCS year.
- Separate historical-inspired starts from sandbox and experimental formats; old dates currently change competition graphs more accurately than the underlying club topology. 2013/2014/2015/2016 reuse 57-club condensed topology; 2017/2019/2023 reuse the 116-club 2019 approximation. Do not present these as exact season reconstructions.
- For each historical era define actual regional membership, team counts, series formats and qualification paths from dated official rules; verify regular fixtures, regional champions, international entrant counts, calendar changes, offseason and player generation.
- Preserve stable preset IDs and saved projects. Changes to built-in templates should affect only new careers. Avoid replacing a validated custom calendar on restore.
- Prioritize a real three-split era after the pilot is green; First Stand-inspired pilot uses existing regions, not actual 2025 region labels or complete historical scheduling. Full historical roster/format pass is deferred until this gate is verified.

## Historical preset overhaul, first pass

Base feature/winter-presets at 6bbc2db passed all CI steps (47166167639). New branch feature/preset-overhaul adds explicit historical-inspired topology presets without replacing old preset IDs or saved projects. New Career distinguishes rebuilt historical eras, era-inspired calendars, regional sandboxes and experimental formats, including correct three-split labels.

2023 Swiss Era (worlds-2023-rebuilt): 91 fictional clubs, nine regions, counts LCS 10 / LEC 10 / LCK 10 / LPL 17 / PCS 10 / VCS 8 / CBLOL 10 / LJL 8 / LLA 8. Double round robin per division (890 regular matches per split). MSI 13 entrants: two from each LCK/LPL/LEC/LCS, one each from PCS/VCS/CBLOL/LJL/LLA, five direct and eight play-in, eight-team double elimination. Worlds Qualifying Series BO5 between fourth NA/EU seeds; Worlds 22 entrants, fourteen direct (4 CN, 4 KR, 3 EU, 3 NA), eight play-in (2 PCS, 2 VCS, one each BR/JP/LLA and WQS winner), 16-team Swiss and 8-team elimination. Actual domestic schedules, LEC third split, championship-points allocation and Swiss advancement/elimination remain approximations. No real players or team identities.

2025 Five-Region Era (worlds-2025-rebuilt): 60 fictional clubs: LTA 16 (8 NA + 8 BR origins), LEC 10, LCK 10, LPL 16, LCP 8. Five-region Winter single round robin (358 regular games); Spring and Summer double round robin (716 each). First Stand: five champions, BO3 round robin, four advance to BO5 knockout. MSI: two per region, six direct and four play-in, eight-team double elimination. Worlds: three per region plus two fourth seeds, single BO5 play-in and 16-team Swiss. This initial template uses fixed 2025 bonus recipients (LCK for First Stand MSI bye; LCK/LPL for Worlds extra slots), NOT simulated international performance-based bonus allocation. LTA combines North/South; domestic scheduling and playoffs are standardized; no Fearless Draft or full LCK season format. Winter permitted with fixed single-tier topology, not tier movement. New profiles persist unchanged in future years unless the user edits the calendar. Region-specific roster creation reuses available fictional club brands, adds unique placeholder identities when the existing pool is too small and shares one resolver across UI and worker. Restore uses exported teams and project rather than regenerating them.

Sources for international slot rules and formats: Riot Games, Deep Dive: LoL Esports International Event Formats (2023), https://lolesports.com/en-US/news/deep-dive-lol-esports-international-event-formats ; Worlds 2023 Primer, https://lolesports.com/en-US/news/worlds-2023-primer ; LoL Esports in 2025, https://lolesports.com/news/lol-esports-in-2025 ; MSI 2025 Primer, https://lolesports.com/en-US/news/msi-2025-primer ; Worlds 2025 Heads to China, https://lolesports.com/en-GB/news/worlds-2025-heads-to-china . Domestic sizes informed by Leaguepedia spring-season standings and published tournament fields, with fictional roster composition chosen for playability. Full browser creation, annual phase transitions, roster balance and multi-year persistence must still be tested. Direct calendar simulations completed all events for both new presets. Added two-year bridge/roster regression tests. Older 2013–2019 templates remain era-inspired; revising those topologies and adding dynamic qualification allocation are follow-up tasks.
