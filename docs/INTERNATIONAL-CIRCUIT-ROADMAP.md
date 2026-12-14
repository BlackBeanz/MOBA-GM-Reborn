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
