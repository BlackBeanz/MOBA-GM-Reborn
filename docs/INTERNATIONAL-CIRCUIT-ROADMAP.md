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
