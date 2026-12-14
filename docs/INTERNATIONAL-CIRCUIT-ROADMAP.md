# Expanded international circuit — development track

## Phase 1 — club invitationals (implemented templates)

- IPL-style: 16 clubs, four BO1 groups for seeding, all advance to BO3 double elimination with BO5 final. Inspired by IPL5 (2012); not a recreation of its group-to-bracket routing or exact final rules.
- IEM-style: 8 clubs, two four-team GSL groups (BO1 opening, BO3 subsequent), four advance to crossed BO3 semifinals and BO5 final. Inspired by IEM Season X/XI, not edition-specific.
- EWC-style: 8 clubs, BO3 quarterfinals/semifinals, BO5 final; bracket based on 2024 edition. Explicit placement prizes are game-balance defaults, not certified historical prize schedules. Existing revenue-sharing rules apply to club competitions.
- Use explicit invitations, division-specific standings, prior placements or championship-point sources. Standings invitations must specify division to avoid accidental academy participation. Points and prior sources must be configured carefully for the actual topology. No default era calendars modified.
- Suggested calendar: post-Spring club events or post-Summer year-end invitationals, using existing lifecycle. Do not insert midseason extra matches during a locked phase. No automatic replacement of First Stand.

CLI: `node tools/add-invitational.cjs input.json output.json options.json` where options JSON is e.g.:
```json
{
  "kind":"ewc",
  "profileId":"double-default",
  "afterId":"springPlayoffs",
  "id":"ewc-club-cup",
  "sources":[
    {"scope":"conference","conference":0,"division":0,"take":2},
    {"scope":"conference","conference":1,"division":1,"take":2},
    {"scope":"conference","conference":2,"division":2,"take":2},
    {"scope":"conference","conference":3,"division":3,"take":2}
  ]
}
```
Use actual schema-22 profile/node/division IDs; example only. Input not overwritten; output must not already exist. Import result into Studio and validate against real roster before starting career. Existing saves unchanged.

## Phase 2 — representative teams (selection and preview implemented)

Competition hub shows provisional regional and national starting lineups for V3 careers. Eligible signed players, legal natural roles, injury exclusion, fatigue-adjusted current OVR; regional identity = current club conference, national identity = recorded born.country (proxy, not verified citizenship). Regional maximum two per club, national maximum five. Deterministic role feasibility prevents a high-rated early pick blocking remaining roles. No ratings exposed in preview. No new team IDs, database writes, simulated fixtures, salary changes or fake historical records.

Next: immutable edition-local representative roster IDs, selection windows/locks, substitutions, dedicated match adapter with native match simulation, separate competition statistics and honors, and save/reload. Do not write national appearances into club regular-season records, pay national prize money to club treasuries, or reassign player tid/contract. Decide whether call-ups impact workload through normal health system only after validating scheduling. Add user selection and transparent AI criteria, later vote model and individual All-Star formats.

## Phase 3 — Rift Rivals

Historical 2017–19 regional variants. Club entrants and results remain individually attributed; regional aggregate standings, multi-club relay series and league-level winner needed. A single-club tournament is not a faithful substitute. Add explicit relay/rotation rules, legal no-overlap schedules, regional points, separate prizes/honors and edition-specific templates.

## Phase 4 — fictional Nations World Cup

Proposed 16 national teams (four groups of four, BO1 single round robin, eight qualifiers, BO3 quarterfinals and semifinals, BO5 final, optional bronze). Qualification based on available legal rosters and separate national ranking/qualifier events rather than club championship points; country pool and quotas configurable. Start with 8-team fallback only if explicitly configured and validated; do not manufacture eligible players. Proposed annual Winter slot replaces First Stand only in opt-in fictional profiles after representative matches work; preserve historical calendars, Winter domestic results, MSI/Worlds paths and existing First Stand records. Verify all downstream dependencies before enabling. Separate country honors and finances; no double counting club prize pools or championships.

## Evidence and validation

Historical references: https://lol.fandom.com/wiki/IGN_ProLeague_Season_5 ; https://liquipedia.net/leagueoflegends/Intel_Extreme_Masters/Season_X/World_Championship ; https://lol.fandom.com/wiki/Esports_World_Cup_2024 ; https://lol.fandom.com/wiki/Rift_Rivals_2017 ; https://na.leagueoflegends.com/en/featured/2018-global-esports-event-announcement .
Baseline transfer-economy a87a3f60af73b9f791c9419d8024815d783cb20d: CI #965 610/610 tests, compile and package passed; artifact quota failed. Four new targeted tests executed on actual committed tournament/selector modules via isolated JS test harness: all passed, including full brackets and non-mutating calendar insertion. No full career or browser acceptance yet. Preserve UI integration acceptance gate; this track is isolated and must not merge without explicit approval.

## Phase 2 checkpoint — isolated representative exhibitions
- Previous CI #974 at d6d45f53d201db722c2d58da3c3ce1898f2c2249 passed 615/615 tests, compile, Studio/build verification and browser packaging. Artifact quota prevented upload.
- RepresentativeEvents creates a deterministic, edition-local bracket with four, eight or sixteen complete national/regional teams, chosen by lineup readiness. Four teams play knockout; eight/sixteen use groups then elimination (BO3, BO5 final). No automatic small-field fallback. The selected five-player squads, match-engine input, champion pool and tuning are copied at start. Current club affiliation is recorded as of selection. Existing contracts and all club state untouched. One active exhibition at a time and one edition per mode/year. No automatic calendar changes. Completed editions discard internal simulation inputs but retain squads and match results.
- RepresentativeMatches calls the real V3 runMatch/makeJob with the normal draft order, frozen champion pool, cloned lineups, deterministic per-game seeds and default/event tuning only. Result validation requires expected fixture, V3 gold telemetry, winner and ten exact starters in natural roles. Record whole wave on a cloned state; game IDs are edition-local. No calls to club result writer, schedule, team finances, injury, development or native stat updates.
- API persists exclusively studioRepresentativeEvents, guarded by simulation/phase lock, autoplay and league identity checks; default empty attribute resets on league switch. Competition hub supports launch, next-wave simulation, locked squads, group tables, match champion picks/KDA and edition history. Older saves are opt-in. National eligibility is born.country proxy, not verified citizenship. No user roster editing, reserves/substitutions, official caps or national ranking yet. No guaranteed release into calendar until real browser and save/reload acceptance.
- Four new regression tests in 50cbdd028abde54d405697e728f6e0271c5cf5d6: two pure committed-source tests passed; full real V3 tournament/reload test and API integration source guard queued in CI #984. Group standings and tuning isolation added afterward (f3026ad038e8407fbbe7af07f0864246a6e7159d); fresh CI required. No full live career playtest claimed. An attempted isolated execution of full dependency closure exceeded connector call budget; rely on actual CI for match-engine integration test.
- Next: verify full suite, exercise browser launch and repeated save/reload, add configurable reserve call-ups and representative honors, then implement separate regional relay fixtures for Rift Rivals. Only after safe scheduled event lifecycle integration, replace First Stand for fictional profiles explicitly configured to do so. Historical presets remain untouched. No branch merge authorized.

## Phase 3 checkpoint — Rift Rivals-style regional relay
- Baseline exhibition CI #988 at 47d1f0d592d68ce8f4040599045f3bcdeb58f011: 619/619 tests passed including real V3 representative tournament and reload tests; compile, Studio verification and browser packaging passed. Artifact upload failed only because of storage quota.
- Added experimental relay format using two explicitly chosen conferences with four eligible premier independent clubs each. Qualification uses current split win percentage with club ID tiebreak. Academy, disabled and lower-tier clubs excluded; every selected club requires five healthy natural-role starters. Selection and champion pool are frozen for the edition.
- Four mandatory BO1 games pair like seeds, alternating side assignment. At 2–2 only, the two top seeds play the fifth deciding match; aggregate regional score identifies the regional champion, never an individual club champion. This is an inspired fictional variant, not an edition-exact historical format. Region and club identities and player match records remain separately attributed.
- Reuses representative V3 match runner, guarded API, separate saved edition records and competition hub. User can choose two eligible regions, see aggregate score, locked club squads and match results. Does not change official calendars, domestic standings, finances, contracts or injuries. No regional prizes yet. Existing one active exhibition and one edition per mode/year restriction applies.
- Added three relay tests at ccc5b40f8413304b741a7ce054076b8452b0f10b; two new relay model tests plus two existing representative model tests passed in isolated execution of committed modules. Real V3 relay integration test and fresh full CI pending. Next: confirm full build, test browser and save/reload, add edition-specific multi-region relay rules and representative honor summaries; then scheduled lifecycle integration, starting with explicit fictional profiles. Historical calendars and First Stand unchanged. No merge authorized.

## International honors checkpoint
- Baseline CI #997 at a689fb87482ccd7360ee873f46e636e49b34c1eb: 622/622 tests passed including actual V3 relay, compile, Studio verification and packaging; artifact quota prevented upload.
- Added read-only representativeHonors.cjs: selections, individual match appearances/wins, KDA totals, completed national/regional exhibition gold/silver, and relay regional championship/runner-up participation. No bronze awarded without a bronze match. Duplicate edition IDs and duplicate/invalid match evidence cannot increase awards. Medal tables are separate per event mode. Existing edition records are authoritative, not duplicated on player awards or club career ledger. No official caps or native awards are granted by exhibitions.
- Player profile displays representative career including historical club at selection; competition hub displays separate national, regional All-Star and relay honors tables. Optional unnotable-player/ratings cleanup retains actual representative participants; explicit deletion of all retired players still works. No automatic calendar changes.
- Four additional tests at 2d891b224f7402edd1a8fb54956859c4ceb68ae7. Seven pure model checks (three new honors and four existing exhibition/relay) passed in isolated committed-source execution; source integration guard, real V3 tests and full build await CI. Browser acceptance not yet performed.
- Next: verify CI and live career, then add reserve selection and substitution at edition boundaries; add coach selection and explicit national eligibility; integrate scheduled representative events in opt-in fictional calendar only after acceptance. Historical First Stand untouched. No merge authorized.

## Historical reconstruction and fictional calendar milestone

Baseline CI #1006 at 2607ff0f98a31ad014e56395baae288198335f3b: 626/626 tests, compilation, Studio/build verification and browser packaging passed; artifact quota prevented upload.

### Reconstructed club formats
Use tools/add-invitational.cjs with an options JSON containing "edition" instead of "kind", plus actual profileId, afterId and qualification sources. Historical formats are defined in src/editor/historical-international.js. They simulate alternate outcomes, not recorded historical results.

- ipl-2012: 16 entrants in four BO1 GSL groups, group winners/runners-up enter upper bracket, remaining clubs enter lower bracket. BO3 elimination series; BO5 final starts with one game awarded to upper champion. This advantage does not count as a played game. Exact historical pairing/draw order and prize distribution not guaranteed. https://lol.fandom.com/wiki/IGN_ProLeague_Season_5
- allstar-2014: five club entrants, BO1 round robin, top four, BO3 semifinals/BO5 final, $50,000 winner prize; the separate All-Star Challenge is not represented. https://www.gamespot.com/articles/all-star-invitational-format-and-schedule/1100-6437623/
- iem-2016: eight clubs, two GSL groups; opening and winners matches BO1, elimination and deciders BO3; crossed BO3 semifinals and BO5 final. Explicit invitations/qualification provided by caller. Exact historical prize allocation not asserted. https://nexus.leagueoflegends.com/en-us/2016/02/everything-you-need-to-know-about-iem-ka/
- ewc-2024: eight entrants, BO3 quarters/semis, BO5 final; $400k, $200k, $100k each 3–4, $50k each 5–8. Existing game revenue sharing may redistribute those configured prize amounts. https://liquipedia.net/leagueoflegends/Esports_World_Cup/2024
- ewc-2025: 12 entrants, first qualification source must supply the four direct playoff seeds; remaining eight in two BO1 GSL groups, four advance; BO3 quarters/semis/bronze, BO5 final. Exact placement prizes and cross-game EWC club points not implemented. https://liquipedia.net/leagueoflegends/Esports_World_Cup/2025

The representative exhibition UI also offers All-Star Shanghai 2013 (five user-mapped region slots, Southeast Asia receives a bye, opening losers get one last-chance series, BO3 all rounds) and Rift Rivals 2017 NA–EU (three eligible clubs per region, 18 cross-region BO1s, best club from each region qualifies for independent BO5 final). Current selection uses ratings/readiness or split standings, not recorded historical player votes; tied standings use deterministic original seed as fallback. 2013 Worlds extra-slot consequences, other Rift Rivals variants and special solo/duo challenges are not implemented. Sources: https://www.surrenderat20.net/2013/05/explore-2013-league-of-legends-all-star.html ; https://lol.fandom.com/wiki/Rift_Rivals_2017/NA-EU .

### Fictional World Cup opt-in
Run `node tools/enable-nations-cup.cjs input.json output.json profileId 16 8 4` on a schema-22 year-driven V3 modular live-Winter profile. It adds winterDraft.nationsCup={count:16,fallbackCounts:[8,4]} and does not overwrite input. Existing built-in and historical presets unchanged. Compiler preserves domestic Winter events but removes club invitational from live schedule; rejects later qualification references to removed event. It retains original international draft config for compatibility but sets internationalEnabled=false and publishes Nations World Cup in the compiled sequence. The phase transition automatically simulates the separate national edition before moving to Spring, using deterministic V3 match waves; completed edition recorded once per year. Field uses only configured sizes; if even smallest is impossible, records cancellation. No club roster/finance/health/stat mutation and no official historical records altered. Manual exhibition and scheduled World Cup IDs remain distinct. Actual phase transition, Studio editor display and save/reload require live acceptance. Reserve management, representative coaches, fan voting and nationality verification are still outstanding.

### Validation
Five club formats completed through actual modular bracket runtime; thirteen targeted pure checks (four historical-club, two historical representative, seven existing) passed using committed modules. A separate check with the worlds-2019 sample roster preserved all 13 domestic rules and replaced only the international event. New full V3 scheduled runtime and compile-season tests committed at 858f49b2355e14f84ffd2af2a76e49398a9eaddd; CI #1028 pending at review. No real career playthrough, historical entrant database or historical preset migration performed. No branch merge authorized. Next: confirm CI, live playtest opt-in calendar, verify actual historical roster mappings, then reconstruct remaining event-specific variants and implement reserve/coach/voting systems.

## Seamless lifecycle and navigation — integration follow-up
- Feature branch international-lifecycle forked from verified private web test 7ceaa7b420e03f255d971417ddf591934db68c13 (634 tests passed, 31 Studio calendars and 19 compiled starting databases passed). Existing downloadable prerelease unchanged.
- Two additional opt-in starts: circuit-2013 (57 clubs, Shanghai All-Star rules after Spring; LMS approximates GPL region), circuit-2017 (116 clubs, NA–EU Rift Rivals after MSI). Each sets profile.representativeSchedule in its starting year only; future years preserve original base calendar. No migration of existing careers or default historical starts. Strict validation checks V3/schema22/modular/year-driven, split, distinct region slots and league membership when available.
- Normal Spring-to-Summer and Summer-to-offseason transitions run configured representative events once, before roster changes. Deterministic V3 match waves, separate edition IDs and isolated state. Known roster eligibility shortages record cancellation, other errors surface. No club stats, health, budget or contract changes. Manual exhibitions remain independently available.
- Dedicated Representative competitions navigation, direct edition links from player career and Event History, Winter history filtering, scheduled-event status on hub, timeline entries, calendar vs manual medal table separation. Older scheduled World Cups infer Winter, older manual editions without a recorded split are Unscheduled; no fabricated dates. Corrected React 15 incompatibility in region selector (no Fragment).
- Targeted source checks confirmed both new presets validate against sample rosters and have no repeated future schedule; history deduplication, cancellation display and older edition split fallback checked. New regression tests for full V3 scheduled All-Star, archive navigation, schedule boundaries and medal scope committed. Full CI/live career acceptance pending; no replacement public test archive published this cycle. Reserve substitutions, national coaches, workload consequences and historical voting/entrants still outstanding.
