# Public Test 1 — 0.24.0-alpha.1

Public-facing copy and navigation cleanup, current release identity, updated help and career backup guidance. Experimental coaching and estimated replays remain optional/test features. No new game mechanics in this pass.

## Development — Team tactical identity

Six opt-in team-level strategy dimensions, composition-dependent stage tradeoffs, bounded objective contests and farm redistribution, integrated with the active fast engine and replay. Initial experimental tuning; pending CI and gameplay validation.

## Development — Active-engine watched match telemetry

Optional aggregate replay for selected native/Studio fixtures, actual combat and draft allocations, estimated timing/economy, authoritative final result and a modern watch selector. No simulation outcome changes or persistent timeline history. CI/browser verification pending.

## Development — Coaching foundation

Per-club opt-in tactical participation, corrected support instructions and save isolation, role controls and presets. Active fast simulation consumes the plan; default seeded outcomes preserved. Legacy detailed simulation and active live replay telemetry need separate integration. Pending CI/live verification.

## Development — Live telemetry and historical match reports

Observed gold history, schematic objective map and lane events, unified native/modular match reports, player leaders and searchable archive. Historical evidence retained; no simulated outcomes changed. CI/browser verification pending.

## Development — Live match broadcast workspace

Event-driven replay, branded scoreboard, draft and objective comparison, pause/step/skip controls and bounded event rendering. Saved match results unchanged. CI and live browser verification pending.

# Reborn 0.23.0 / Studio 0.17.3 — Management workspace release

Consolidated regional policy eras, recruitment/negotiation, organization and player presentation, league/club finances, staff communications, transfer market and statistics. No new financial or contract rules. Back up existing careers before upgrading. Individual feature builds passed; combined release CI and remaining live checks determine validation status. Known limitation: the original finance freeze was not independently reproduced with the affected save. Live match refresh is the next development increment.

## Development — Recruitment, analytics and staff communications

Modernized transfer market, offers, prospects, watch list and statistical workspaces. Add optional phase-based staff reports, preserve required owner acknowledgements. Pending CI and browser checks.

## Development — Finance, inbox and power rankings

Bulk league finance retrieval, safe table preferences, financial dashboard, searchable inbox, more robust ranking model. Existing economic rules preserved. Pending CI and live validation.

## Development — Management workspace refresh

Modernized recruitment, retention and negotiation presentation, player and roster overview, organization identity and shared responsive workspace styles. Legacy team-creation routes redirect to organization editing; updated in-game guide and removed outdated external prospect import instructions. Financial and contract rule changes deferred. CI and browser checks pending.

## Development — Regional import quotas

Optional regional era local-starter minimum, quota-aware AI lineup selection, projected trade restrictions, recruitment and conservative compiled-start validation. Strict policy transitions can stop simulation until compliant. Pending automated and live validation.

## Development — Rules & Economy (first increment)

God Mode supports region-specific residency and language-learning policy eras with season-based activation, using existing annual progression. Global defaults and prior career history remain intact. Local starter minimum now validates whole numbers 0–5. Per-region import quotas and financial rules remain future work. Not yet a released version.

## Reborn 0.22.2 / Studio 0.17.2 — compiled starts

Studio Database can now export fresh-career specs containing a validated roster and calendar. Select one of seven templates, edit identities and generation inputs, validate, then export and import the `*-start.json` in New Career. Supported live topologies: 10 NA/EU, 57 and 116 international clubs. See [ROADMAP.md](ROADMAP.md) and [template library](data/starting-templates/README.md). Existing saves are unchanged. A rebuild is required.

## 0.22.1-hotfix.1 — Organization gradient and bracket branding

- Standings color gradients, full-color bracket participants, adaptive contrast and persistent appearance controls. No gameplay changes.

## 0.22.1 / Studio 0.17.1 — Starting database & roster refresh

81 nationality name pools, new generated gamer IDs, modern default organization identities, primary colors and working languages across supported modes. Existing imported careers retain their identities. Studio creates and edits reusable starting-database drafts; playable draft compilation remains 0.22.2. See [ROADMAP.md](ROADMAP.md) for implementation, tests and compatibility. Full game rebuild required for new default roster.

## 0.21.1 / Studio 0.16.4 — Negotiation, transfer market and mobile parity

Bounded AI offers, role recruitment, negotiated treasury fees and guarded cache transfers. Mobile drawer parity, removal of duplicate legacy navigation and dark-theme contrast fixes. See [ROADMAP.md](ROADMAP.md) for full implementation, tests, financial constraints and pending live verification. Full rebuild required.

## 0.21.0 / Studio 0.16.4 — Esports trade valuation

- Replace inherited asset-value exponentiation with `src/js/worker/core/tradeValuation.mjs`, a deterministic before/after roster utility. Existing `team.valueChange` callers share `team.tradeAssessment`. Scores are utility points, not market prices. All previous saves load without migration. Calendar schema 19 and suite schema 3 unchanged.
- Natural starters follow the same MMR-first natural-slot assignment as CPU roster sorting (stable PID tie-break). Current ability contribution is `1.1*max(0,OVR-25)+max(0,OVR-50)^2/80`, with bounded injury penalty; first/second natural-role backups contribute 22%/7%, further backups no direct ability value. Missing natural roles and roster-size deficiencies are penalized. Development uses age-adjusted upside and more weight for rebuilding organizations; current-ability weight is unchanged by strategy. Contract cost compares raw annual pay to `contractDemand` and min contract using bounded log ratios, remaining seasons capped at 4, small retention bonus for contracted starters, and capped payroll pressure versus existing recruitment budget. Released-player payroll included. Local starter and shared-language bonuses are small. Constants are initial balancing defaults, not empirically calibrated market values.
- Observed performance: cache index by immutable career ledger and year. Only completed modular edition breakdowns from current and previous year, normalized to other players in the same edition and role using smoothed log KDA (at least five comparison appearances), previous year half weight, at least five observed player games, 20-game shrinkage, maximum +/-3 points per starter. No direct award, cross-region raw-KDA, or fabricated old-stat bonus. Missing coverage neutral. Native regular-season performance and reputation-adjusted valuation deferred; no exposed hidden OVR/delta in the trade UI.
- Transaction validation: unique current owners, valid contracts, no recently acquired or expired contracts, no hidden legacy draft-pick assets. Preserve deadline/fantasy-draft restrictions and explicitly close spring playoffs. New projected roster restrictions prevent worsening natural-role holes, size shortages/excess, or local starter quota; old roster deficiencies can be repaired incrementally. Projected lineup does not alter managed-club manual lineup order. Preserve existing 125% incoming/outgoing salary rule for clubs over cap; compute all values in consistent raw payroll units. God Mode must be enabled to force a deal; may bypass roster/cap/valuation warnings but never ownership, contract locks, or trade windows. No cash/fee/buyout transactions. Revalidate all transfers and clone before existing cache writes; full atomic rollback under interrupted writes remains unverified. Old draft-pick store retained, not deleted, but picks cannot be traded in this MOBA game.
- Proposals, trading block and counteroffers use the same AI score. CPU-to-CPU exchanges require positive utility for both organizations. Existing greedy counteroffer routine remains (at most five added assets, return last acceptable legal candidate on exhaustion); comprehensive multi-asset negotiation search is 0.21.1. Trade page shows qualitative assessment, correct payroll labels, full club names and stable team IDs in selector. No new rating/stat or simulation formula changes.
- Read-only `npm run audit:trades -- <league.json>` enumerates eligible same-role projected starter swaps for 10-, 57- and full-club subsets, reporting legal/mutually beneficial and invalid counts. It does not execute trades or estimate actual trade frequency. 

## 0.20.2 / Studio 0.16.4 — Advanced statistics and awards

Permanent champion/role breakdowns, competition leaderboards, Finals MVP and role-specific All-Tournament teams. See [ROADMAP.md](ROADMAP.md) for complete implementation, validation, limitations and next trade valuation milestone. Rebuild the game to deploy.

## 0.20.1-hotfix.2 / Studio 0.16.4 — UI consolidation

- Split-aware standings, searchable team editor with portable branding, reorganized God Mode and Settings, and organization-themed administrative panels.
- Retired inherited basketball shot-location/stat-distribution screens, redirecting old bookmarks to statistics. Kept native championship details and coach options.
- 240 tests passed, one skipped; isolated browser checks and ten-year standings audit passed. Full build remains blocked by missing esbuild; live persistence unverified. See ROADMAP.md for scope, compatibility and next milestones.

## 0.20.1-hotfix.1 / Studio 0.16.4 — Organization presentation hotfix

- Full organization names (legacy `region` field) are restored by default in unified competition history, modular brackets, match lists and native bracket cards. Settings offers an abbreviation toggle. Stable team IDs, regional seed labels and roster links remain unchanged. Fixed and connected bracket cards are widened; unusually long names wrap or can be inspected via tooltips. Other legacy screens retain their existing label conventions.
- Settings (existing `/options` route, now also linked from the sidebar) groups display, organization branding and retention controls. One validated primary color per club is persisted in `gameAttributes.clubPresentation` (version 1), keyed by tid. Colors are shared by competition displays and club menu accents; default theme if unset. Accents can be disabled independently of bracket colors. Managed club branding applies throughout the league shell, with selected-club overrides for supported roster, finance, history, schedule and match-log pages. No game-mechanic effects. Prior localStorage color choices can be imported explicitly and saved; reset returns to standard theme. Current branding applies to historical records, not era-specific colors.
- Existing saves default to full names, standard theme for unconfigured clubs, and enabled accent mode. Settings are exported with game attributes. Calendar schema 19, suite schema 3, Studio 0.16.4 unchanged. Next release remains 0.20.2 — Advanced Statistics and Awards; then trade logic overhaul. Ecosystem expansion deferred.

## 0.20.1 / Studio 0.16.4 — Unified competition history

- Player profiles use one filterable Competition history table for native regular-season rows, native playoff aggregates and completed modular editions. Compact and full stat lines preserve games, age, team, per-game K/D/A and the legacy detailed columns; totals weight by observed games, with explicit field coverage. The old separate regular-season and playoff tables are removed, not their underlying data. Legacy native champion tables remain labeled separately. Team history combines regular seasons and championship results; old season summaries are collapsed.
- Event History combines both splits, regular-season standings, native championship summaries and modular editions, including ledger-only entries, prizes and active editions. Former Spring/Summer History list URLs now open filtered Event History; native detail routes remain supported. At spring/summer completion, manual simulation opens the corresponding event timeline, while autoplay/live play-by-play avoids a redirect. Native regular-season counts refresh on entry or phase change; historical standings links use the existing native view and are not a reconstructed split-specific bracket.
- Modular player telemetry adds optional `statLine.version:1` counts/sums arrays keyed by `Live.statLineFields`. Only actually observed finite nonnegative values from accepted starter telemetry are retained; genuine zero is distinct from missing. These compact lines survive bracket/box-score deletion via the career ledger. Older entries are not backfilled, including pre-upgrade matches whose box scores may still exist. Native player win counts are unavailable; native legacy stat extraction semantics remain unchanged. Active modular competitions are not included in completed career stat lines.
- Brackets show region plus regional entry ordinal when entrants have recorded conference IDs across multiple regions. Ordinals reflect original entry order, not guaranteed historical league finish or later reseed. Team labels navigate by stable club ID to the existing roster/overview page, including duplicate abbreviations. Optional team-name colors use contrasting text and are saved per league in browser localStorage (not exported with the career). Native bracket cards use the same links/colors. Event History also exposes color settings.
- No calendar schema, suite schema, database-store or trade logic change. Calendar 19, suite 3, Studio 0.16.4 remain supported. Champion/role rollups, comprehensive league-wide leaderboards, finals evidence and scouting remain 0.20.2 work before trade overhaul. Full build/live IndexedDB validation still required.

## 0.20.0 / Studio 0.16.4 — Unified match capture

Modular tournament games now persist in the existing box-score store with stable edition/stage/series/game identity and captured starter/role/champion stats. Game Log renders modular box scores separately; player-games CSV includes provenance. Existing ledger totals, prizes, regular-season accounting and calendar schema 19 remain unchanged. Capture coverage survives archive compaction. No historical box scores are invented. Disable **Auto Delete Old Box Scores** in league Options to retain details across seasons, and select **Box Scores** when exporting. Run `npm run audit:matches -- <league.json>` to verify retained match evidence. See `ROADMAP.md` for contributor implementation and live verification checklist. Studio version is unchanged; the roadmap in the editor is refreshed. Source rebuild required.

## 0.19.4 / Studio 0.16.4 — Advanced graph gates

Schema 19 adds winner-side conditional gates, skipped A/B routing without fictitious games, same-depth graph reseed pools, one-pass multi-team BO1 tiebreak mini-leagues, and optional head-to-head ranking within tied clusters. Existing schemas and presets are supported unchanged. Use `data/studio-advanced-gates-suite.json` in Studio or `data/studio-advanced-gates-test.json` as a fresh NA custom calendar. `data/studio-mini-league-test.json` tests group tie behavior. Gates preserve entrant count and require a real championship final; arbitrary variable-output branches and recursive ties are deferred. Full game compilation requires installed esbuild and dependencies. The project owner's updated roadmap prioritizes unified competition statistics next and trade logic after that; ecosystem expansion is deferred. See `ROADMAP.md` for exact implementation rules, verification, work packages and contributor checklist.

## 0.19.3 / Studio 0.16.3 — Generalized tournament draws

Schema 18 adds configurable seed pots, optional conference separation and two-team BO1 tiebreakers. The ordered group qualification ports remain compatible. Existing presets and schemas are unchanged. Import `data/studio-general-worlds-test.json` as a custom two-split 2019 calendar, or `data/studio-pot-draw-test.json` as a fresh NA career. The corresponding editable small suite is `data/studio-pot-draw-suite.json`. See `ROADMAP.md` for implementation limits, test counts and contributor checklist. General-stage Worlds retains the 2019 allocations and uses generic stages; it is not an exact recreation of all historical rules. Full compilation requires esbuild and installed dependencies.

## 0.19.2 / Studio 0.16.2 — Group ports and ready-series scheduling

Schema 17 supports ordered group-rank/direct ports, explicit group seed lists, and independent graph dependency scheduling. See `ROADMAP.md` for exact rules, tests, live verification gaps and contributor checklist. Load `data/studio-group-ports-suite.json` into Studio or `data/studio-group-ports-test.json` as the custom calendar for a fresh NA career. Previous schemas remain supported.

# 0.19.1 / Studio 0.16.1 — Graph refinement

Schema 16 adds direct seed qualification ports and optional highest-versus-lowest reseeding after the first single-elimination round. Studio supports click-to-connect series ports, ordered advancement and a new direct qualifier template. Live graph results show connected routes and resolved advancement slots; reseeded stages display only actual rounds. Use `data/studio-graph-refinement-test.json` in a fresh NA career and `data/studio-graph-refinement-suite.json` in Studio. Older presets and schema 1–15 remain supported. See `ROADMAP.md` for implementation status, test requirements and known limitations.

# 0.17.0 / Studio 0.13 — Regional Competition Architecture

- New schema 12: seeded stepladder stages (2–256 entrants, odd BO1–BO9), and `points` qualification pool sources. Existing schemas 1–11 are supported; no automatic conversion of saved careers.
- Points sources specify `conference`, `take`, `rankings: [{sourceId, points: [first, second, ...]}]`, optional `exclude: [{sourceId,take}]` and `skip`. All referenced events must be completed elimination competitions in the same season, before the dependent event. Rankings are listed oldest-to-newest; points sum across the listed events; only participants in the sources who belong to the selected conference are ranked. Exclusions are applied before skipping ranks. Ties use placement in the last listed event, current split win percentage, then team ID. Unlisted placements receive zero. No previous-season fallback. Graph validation checks source ordering; actual quotas are verified at launch.
- New Regional Gauntlet Circuit preset: 57 clubs, concurrent regional championships, six-team MSI, six concurrent three-team BO5 summer qualification gauntlets, 16-team Worlds. Summer champions qualify directly; four three-slot regions also qualify their highest-ranked remaining points team; the gauntlet winner fills the final slot in every region. Points weights are illustrative rather than a reproduction of any particular historical year.
- Each gauntlet begins with seeds 2 and 3, winner faces seed 1. Championship placements and points qualification snapshots are stored in competition history, including new condensed archives and the career ledger. Existing incomplete archives are not reconstructed.
- Points-based single-conference pools may be concurrent; distinct conferences and no within-group dependencies are required. Regional labels, series controls, awards and prestige remain intact. Studio supports editing placement tables, exclusions, rank skips and sample stepladder tests, not whole-season simulation.
- Tests: 174 passed, 1 skipped; two simulated years via worker bridge with mocked database, 40 editions and 110 championship game days. Standalone editor Chromium import/preset/edit/test/export checked; actual game build blocked by missing esbuild. Promotion/relegation, exact legacy historical formats and native-stat integration remain deferred.

# 0.16.2 / Studio 0.12.1 — Historical Integrity & Awards

- Championship, tournament MVP, KDA, kills/game and assists/game honors share the existing Awards Records categories with native awards; individual editions retain their source and year/split. Undefeated champion is a new filter. Native award calculations remain unchanged.
- New awards require completed editions with full, reconciled telemetry. Leaders/MVP must have played at least half their team's games. MVP score = 70% of min(KDA/10,1) plus 30% game win rate; ties prefer games played then player/team ID. Undefeated champion played every game of a lossless title campaign. Existing honors are retained. Archived detailed ledger rows can derive the new honors without replay.
- Retirement cleanup and manual unnotable-player/history cleanup preserve native honorees, Hall of Famers, managed-team alumni and modular honorees. The explicit delete-all options remain destructive by design.
- Modular Hall of Fame route: at least 50 recorded competition games, three distinct seasons and 10 weighted honor points. Champion=1, MVP=2, KDA/kills/assists leader=0.5 each, prestige/5 multiplier (unrated uses 2/5), max four points per year. Undefeated honor is commemorative, no additional points. Existing native induction remains unchanged. Retained retired players eligible under the new rules are checked at the next regular-season start; new retirements are checked immediately. Deleted players are not recreated.
- Competition history and Awards Records display recorded names for missing profiles; full biographies, regular-season histories and finals-specific telemetry cannot be recovered. No project schema change, no tournament/economy changes. Studio 0.12.1 displays the same honors when a save is loaded.
- Regression fixture: 245 completed editions and minimal player metadata from League 23 (2043), 164 runnable tests pass, one dependency-related skip. Full build requires npm dependencies; actual IndexedDB/UI tests remain necessary.

# 0.16.1 / Studio 0.12 — Concurrent regional competitions

- The International Circuit preset now uses schema 11: six regional championships run concurrently per split, then MSI/Worlds runs once all six finish. Existing schema 1–10 projects keep their sequential execution and historical results; no automatic conversion of ongoing careers.
- In Studio, select a standalone competition and use **Concurrent group ID** in the Node Inspector. Give adjacent nodes on the same side of the playoff anchor the same ID. Each must draw entrants from one distinct conference (direct conference selection or one conference source in a pool); leave blank for sequential events. Groups are shown with ⇉ and teal borders. The graph remains a linear order with grouped execution, not a general branching graph.
- Regional labels are restored across elimination brackets, group/Swiss tables, match and player records, dashboard series, new-career preset cards and the editor. New tournament entrants snapshot their conference label. Old records use available conference/division definitions, not guessed historical membership.
- Shared daily fixtures are validated, routed to each independent competition, archived and settled together in the existing checkpoint flush. All source results are available before dependent events launch. Old saves can be imported; fresh International Circuit careers automatically use concurrency. To use this calendar in another new career, export it from Studio or use `data/studio-concurrent-circuit.json`.
- Validation: 158 tests passed, one dependency-related skip, no failures. Deterministic 57-team comparison: 64+63 serial championship days vs 25+24 concurrent days, identical placements and qualifying teams. Actual simulator test: 169 games in 34 days with five multicore batches and full telemetry. Browser editor tested via Chromium; full game compilation remains unavailable because esbuild is missing. In-game UI and IndexedDB resume still require live testing. No measured wall-clock speedup claim.

### 0.16.0 — New career setup & modular calendars (Studio 0.11)

New careers default to North America Classic, a modular six-team BO5 playoff with top-two byes and a third-place match. Choose Europe Classic for the equivalent European roster, North America Open for an eight-team double-elimination championship, or International Circuit for 57 clubs across six regions. All four use ordinary editable schema-10 Studio calendars covering all supported years; no separate calendar import is required. Built-in projects are in `data/studio-presets/`, available from Studio's calendar selector and the game's Export calendar button. The legacy format selector remains available, including historical formats. Existing career imports preserve their saved calendar and format rather than silently migrating to a new preset. Roster-only imports may select compatible calendars; incompatible declared formats are rejected.

International Circuit runs regional double round robins, then six regional championships in each split, followed by MSI (six champions, double round robin to four-team knockout) or Worlds (16 qualifiers, 3/3/3/3/2/2 regional slots, four groups to eight-team knockout). Regional competitions run sequentially. This is a reimagined global format, not a recreation of every native gauntlet, points system or play-in. All presets have no configured prize payments; prestige uses existing reputation rules. Regional champion and international results use the existing career ledger. Native statistics and match logs remain independent; promotion/relegation formats remain legacy. Third-place matches are optional in single-elimination plans with at least four entrants, schema 10; schemas 1–9 remain accepted.

Create League now sends the full worker signature. Preview and validation share the preset catalog and roster checks. Test a fresh NA career (90 regular-season games and six playoff series), EU, imported career restoration, and the international circuit (14 editions per year). Tests include two years of 57-team competition flow with mocked storage and deterministic outcomes. Full game compilation remains unverified because esbuild is unavailable in the test environment. Browser setup preview uses a lightweight UI harness, not the running game or IndexedDB.

### 0.15.0 — The competitive economy (Studio 0.10)

Rated competition reputation now feeds existing management systems. No project schema change; no new editor features. Scores are derived from the permanent career ledger and cached by ledger identity and season. Zero/unrated reputation preserves the existing quote and income formulas. Existing historical records are never retroactively rewarded or re-priced.

At reputation score 100, negotiation mood resistance is reduced by 0.35 (scaled linearly; never below zero for known nonnegative moods), AI renewal demand discounts reach 4%, sponsorship income +10%, merchandise income +8%, and home viewer counts +5%. All effects scale by score/100. Free-agent quotes use the same marketQuote function for AI and human negotiations, recruitment lists, watchlists and profiles. Refusal checks use the effective mood; existing negotiations keep their original quote/mood. Salary bounds, roster and import limits, and the legacy AI signing order/budget rules remain intact. The AI renewal discount applies to its existing base-demand renewal path, not a second discount on manual quotes. No player rating or simulator-strength changes.

Commercial boosts apply to existing regular-season revenue, respecting its current caps. Home viewer uplift also applies to native playoff attendance; custom cups still have no match-day income or viewer logs. The away club uses baseline attendance so there is no hidden cross-club subsidy. Actual uplift is accumulated in optional `TeamSeason.studioCommercialBonus`, included in ordinary sponsorship/merch totals and cash already (do not count it twice), and displayed by season in Team Finances. New season rows reset it to zero. Older saves lack recorded uplift; no reconstruction or payments on load. This is not a sponsorship-contract marketplace; no new AI budgets, sponsorship negotiations, player preferences beyond existing mood, or financial balancing overhaul. Existing native revenue formulas/units are deliberately retained. Native titles are still unrated.

Test project `data/studio-competitive-economy-test.json`: schema 9, 2026–2027 rated single/two-split championships, same prizes as 0.13, native fallback from 2028. In a fresh two-split league, check that spring reputation is reflected in summer quotes, viewer counts and commercial income, and summer results affect offseason negotiations. Export/reload and check the income breakdown and quotes remain unchanged; run into 2028 and later to see decay. Native-only leagues should retain zero bonus. No actual browser IndexedDB or hosted game test was possible here; full build requires installed dependencies.

# Reborn 0.12.1 / Studio 0.8 — Championship replacement preview

This release builds directly on the supplied **0.12.0 Interface Renaissance** source. The new theme, navigation, dashboard, recruitment, roster, player profile and competition workspace are retained. The gameplay change is opt-in.

## Configure

1. Open Studio 0.8. Select a Spring or Summer playoff anchor and attach a valid competition using Tournament Lab.
2. In the node inspector, change **Championship execution** from Native + supplemental cup to **Replace native championship**. Export the season project (schema v7). A stable lowercase competition ID is required; Studio supplies the lowercase node ID if absent.
3. Import this project when creating a fresh career. Replacement currently supports game type 0 (standard single-region) and game type 6 (two-split international). On type 6, replacing Spring requires replacing Summer, because the native summer bracket uses spring points. Summer alone may be replaced. Other types continue to support supplemental cups; a replacement profile matching an unsupported type is rejected.
4. Run the regular season. Any pre-playoff competitions finish first, then the replacement championship runs instead of native bracket creation, and any following competitions run afterward. Payroll assessment and native phase finalization still occur. For results use Studio competitions or the split playoff view. The season summary links to the recorded replacement champion.
5. Try `tools/fixtures/studio-native-replacement-test.json` in 2026. It includes an eight-team DE championship in the single-split profile. The double-split profile has a DE Spring championship followed by a Summer Worlds event using four spring placements plus four remaining summer standings entrants. Both profiles end in 2026 so 2027 returns to native scheduling and playoffs. Start a new league; do not attach a new project to a partially completed season.

## Boundaries

Replacement competitions use the existing Studio simulator and independent telemetry/archive, not the native game log or native playoff stat rows. No fake native bracket, native regional points, playoff-round count, Finals MVP or native championship award is created. Regular-season awards and lifecycle processing remain. Owner playoff mood delta is neutral for a replaced summer because native rounds do not exist. Native all-year/team/player career championship counters, achievements, promotion/relegation, native playoff finances, injuries, and development are not yet integrated. The Studio archive is authoritative for replacement champions; it retains the existing archive size caps. Current pre-/post-playoff placement constraints remain. No manual live draft support was added. Old v1–v6 projects keep their native behavior.

## Validation

`npm test`: 110 passed, 0 failed, 1 dependency-backed compile test skipped. New tests cover schema guards, native scheduler bypass, actual replacement phase entry (isolated function branch), serialized checkpoints, same-split chaining, cross-split qualification, actual fast simulator results and telemetry, and timeline rendering. Standalone Studio tested with Chromium via inlined HTML (v7 import, replacement toggle, test simulation, graph insertion). Full Flow/esbuild compilation is blocked in this environment by missing esbuild. No actual browser career, IndexedDB reload, full multiyear simulation or hosted deployment was performed. Back up existing careers; extract the full source into a new directory, run `npm install --legacy-peer-deps --no-fund --no-audit`, `npm test`, `npm run build`, `npm start`. For hosting deploy all contents of `build/`, not the source archive.

---

## 0.12.0 — Interface Renaissance

- Shared forest-green/teal design tokens and responsive management workspace; persistent searchable desktop sidebar, mobile quick navigation and expandable page menu; native simulation dropdown and keyboard shortcut retained.
- Real club dashboard, starting role coverage, finances, fixtures, recent reports, inbox, standings and leader panels; recruitment and roster styling, player rating-history chart and density preference.
- Read-only Studio competitions route uses the existing archive, brackets, qualification sources and telemetry, plus the matching year's compiled graph timeline (planned order, not actual completion). Native playoffs remain separate. Studio editor 0.7 retains its JavaScript and project schema; shared CSS palette and direct navigation added.
- No worker, database, scheduling, save-format, game rules or dependency changes. UI-only preference is stored in browser localStorage. Modern React, table virtualization, light/classic themes and mobile-native installation are deferred.
- Full browser build cannot be verified in this environment (npm registry DNS unavailable); run npm run build locally. See UI-2026-README.md for validation details.

# 0.11.0 / Studio 0.7

- Ordered mixed qualification pools with exact quotas and stored source provenance.
- Standalone competitions before native playoff matches as well as after native playoffs.
- Checkpointed handoff from pre-playoff cups to native scheduler; native bracket initialization and seeding remain unchanged.
- Schema v6, backwards-compatible with project versions 1–5; latest live Swiss/DE save added as a regression fixture.
- Tests include pre/post chain, actual fast simulation handoff, and editor interactions. Full game build requires npm dependencies.

# Reborn 0.10.0 — Studio 0.6

Double-elimination runtime with optional reset, sequential standalone post-playoff competition nodes, same-split linked qualification, independent player honors, schema v5 and backward compatibility. See STUDIO-README.md for limitations.

# Reborn 0.8.1 — Cup results UI

- Champion/final summary, stage navigation, ranked Swiss and group standings, seeded round-column bracket with byes and pending slots, round-by-round series and archive table.
- No simulation, save format, Studio editor or worker changes. Full historical details remain available only for the latest cup.
- Added read-only UI regression fixture and tests from the completed 2026 cup.

# Reborn 0.8.0 — Studio 0.4

Opt-in supplemental live cups, actual simulation batch integration, checkpointed tournament state, dedicated results panel and graph attachment. See STUDIO-README.md for experimental limitations and testing steps.

# Changes in 0.3 — Simulation Performance

- Removed the 1–3 second fixed batch delay; yield to worker messages and show match progress on large batches.
- Added indexed patch-value and automatic draft candidate paths, with legacy LoL/Dota equivalence tests and synthetic benchmarks.
- Prepare only participating teams; reuse one champion/patch snapshot per batch and avoid cloning full auto-draft databases or retrieving unused raw rosters.
- Fix incorrect champion lane metadata lookup; skip disabled basketball PER/EWA scan and redundant no-op `gs` calls.
- Add per-batch performance diagnostics to browser console. No gameplay stat formulas, database schemas or direct dependencies changed. Existing match simulation remains serial.
- Seven tests passed; one real compilation test skipped. Browser integration, full-season performance and save compatibility still require local testing. React migration deferred to a separate release.

# Changes in 0.2 — Modern Build

- Replaced Browserify, Babel 6, envify, blacklistify and ES5 transformations with esbuild and Babel 7 Flow stripping. Kept JSX/classic React and the original worker model.
- Removed five direct legacy browser polyfill dependencies and disconnected vendored Babel helpers/IndexedDB shims from startup. Require current browsers.
- Updated React/React DOM together to 15.6.2, classnames and Underscore within their existing major versions. Explicitly supply browser events/process packages (formerly implicit Browserify shims).
- Added setup manifest/version checks, build progress, source maps and backup of prior build during replacement.
- Original worker/core and worker/db unchanged byte-for-byte. Same port, origin and database schema.
- npm registry inaccessible in development environment: tests of HTTP server, manifest, and mocked loader pass; actual compilation and browser gameplay unverified. Some legacy transitive deprecations remain possible. No lockfile generated until npm install runs successfully.

# Changes in 0.1

Modified November 29, 2026. See README for setup and limitations.

- Replaced startup and build entry points with cross-platform Node scripts.
- Kept the original worker/core simulation and IndexedDB structures intact.
- Replaced remote account functionality with locally stored achievement gallery.
- Added dark theme and dashboard welcome panel, clarified historical roster options.
- Added test coverage for local HTTP server and missing-build diagnostics.
- Removed obsolete external advertising, online login, payment, analytics and screenshot-upload access from active UI. Added same-origin fetch enforcement.
- Retained original license and legacy dependency configuration for reference.

## 0.3.1 — Worker build compatibility
Removed unused invalid named imports, fixed ES module namespace dispatch, escaped JSX menu arrows, and removed duplicate properties without changing their effective values. No dependency, save schema, or simulation algorithm changes. Full dependency-backed build remains unverified in the development environment.

## 0.3.2 — Fast simulation hotfix

Fix undefined preflight timer and asynchronous error handling; retain a 25ms yield. Replace normal and live match execution with a bounded aggregate engine. Preserve existing draft order, valid manual picks, and legacy result schema; redirect live action to final box score. Limit AI trade frequency, recover missing stats rows, and prevent overlapping stop/restart batches. No dependency changes. Detailed match simulation remains in source, not in the active path. Real IndexedDB integration and browser compilation not verified.

## 0.4.0 — Adaptive multicore and database efficiency

See README for changes, benchmark results, limitations and upgrade instructions.

## 0.4.1 — Worlds progression

Fix duplicate qualifying teams and exact-pair knockout attribution, validate standard single-split Worlds bracket, bound legacy draws, improve autoplay continuation and error reporting. Regression fixture contains only team IDs and tournament standings, not player data. No new dependencies or save schema changes.

## 0.5.0 — Draft, roles and match flow

- Bounded three-stage simulation, role-specific combat and farm, patch strength, champion synergy/counters and mastery. Match flow summary in new box scores.
- AI lineup sorting fills actual role slots, champion history distinguishes role/patch row. No migration.
- Static hosting rewrite fix and consistent version branding.
- 29 passing tests, one skipped dependency-backed compile. 120-team standalone batch equality and actual-save-derived match benchmark.

## 0.6.0 — Recruitment and development
- Role-aware free-agent recruitment, budget/contract consistency, AI retention, and a recruitment desk with role filters and scouting guidance.
- Annual coaching and experience affect development; champion mastery persists; patch-aware MMR selection awaits champion data.
- Match engine and tournament code unchanged; no schema/dependency changes. Regular-market constraints do not replace the legacy emergency roster repair.
- Verification: 38 passed, one dependency-backed test skipped; 120-team mocked recruitment and previous 2036 save replay. Full browser and multi-year progression unverified.

## 0.7.0 — Studio alpha
- Added browser-native node editor, versioned historical format graphs, custom round-robin compilation and preview, CSV export, local project persistence, and free-agency duration settings. Game worker uses the same compiler at split entry and re-signing. Existing game behavior remains the default. Native bracket topology is unchanged. See STUDIO-README.md for setup, limitations and testing.

### Studio 0.2 — editor-only usability update (Reborn 0.7.0)

- Added direct schedule-node deletion, keyboard and toolbar actions, detailed node definitions, protected-phase indicators, and direction-aware obstacle-avoiding connectors with updated auto-layout. Existing project schema and game engine are unchanged.
- 56 automated tests passed; one skipped. Standalone Chromium interaction tests passed. Full game build not rerun.

### 0.13.0 — Competition career integration
- Studio 0.9 / project schema 8: optional placement prize arrays, no prizes by default.
- Independent durable edition ledger with historical migration, player and team career panels, and career championship list.
- Completed-event prize payouts included in team cash, profit and dedicated finance display; existing competition execution and Renaissance theme retained.
- 117 automated tests passed, one skipped; standalone editor Chromium interactions passed; full build blocked locally by missing esbuild. Actual browser game/IndexedDB and UI navigation not verified.

## 0.14.0
- Studio 0.10 / schema 9: optional event prestige and rating controls.
- Completed-edition career ledger provides bounded, decaying competitive reputation; no retroactive rating for ungraded records.
- Competition workspace and team history show reputation; championship panel shows prestige.
- Rated summer replacement results contribute to the existing owner playoff feedback, retaining normal grace-period rules.
- No changes to tournament scheduling, bracket renderer, prize settlement or native simulation strength.

## 0.19.0 / Studio 0.16

- Playable graph stages with winner/loser routes, ordered terminal qualifiers, explicit placements and conditional final reset.
- Reusable built-in and saved bracket library; game-by-game test execution and Lab handoff.
- Schema 15, suite 3, prior schemas preserved. Added shared `ROADMAP.md` and release checklist.
