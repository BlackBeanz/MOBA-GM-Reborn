# Academy affiliations — experimental milestone 1

## Model
Add `parentTid` to an existing academy team record. A missing or null value is independent. Team IDs remain stable; a parent can have multiple children, but nested academies, self links, missing parents, different competitive regions and same-division parent/child pairs are rejected. The child is a separate competition participant. It keeps its name/abbreviation, division, results, history, coach, coaching plan, budget, salaries, staff costs and roster. Parent logo, color, national identity and working language are inherited; shared identity edits go through the parent organization. The parent strategy governs affiliates, but tactical and training settings remain local. The relation persists in team records and normal league exports; no database version upgrade is necessary.

## Roster authority
The senior and academy roster pages show a combined affiliation workspace. Select the source squad, destination, player, and optional exchange player. The worker checks parent management access, phase/simulation locks, stable player IDs, both squads' role coverage, roster sizes, import eligibility and separate payroll limits (including outstanding released-player salary). It stages all ownership and new statistics rows through the existing atomic cache batch. Contracts and player IDs are retained; salary responsibility follows the new team. No transfer fee or duplicate player. The current version permits movements in preseason and free agency only. Selecting a child during career creation resolves to the parent; direct academy management via job switching or multiteam mode is blocked.

AI evaluates senior and academy squads before the annual regular season begins. It can make at most one same-role exchange per academy per review when an academy player is at least four readiness points better than the best existing senior player in that role. The score also considers academy performance loss and youth upside. All moves must pass the same checks as manual assignments. The human parent is excluded from this automatic review unless autoplay is enabled. Senior teams recruit first; academy recruitment uses parent strategy. The user academy receives automatic coverage signings when incomplete and cannot bid against user-managed negotiations. External academy trades are intentionally blocked until centralized recruitment and contract negotiation support is added.

## Setup
Use an existing export with a matching modular-only v3 calendar, senior and academy divisions already present, and no promotion/relegation rules involving the affiliated divisions. This milestone does not create extra teams or automatically rewrite competition qualification. Ensure the calendar schedules both divisions and explicitly excludes academy teams from senior-only tournaments where appropriate.

```powershell
git fetch origin
git switch --track origin/experimental/academy-affiliations
npm install
npm test
npm run build
$env:PORT="3042"
npm start
```

List teams and choose actual IDs:
```powershell
node tools/link-academies.cjs "career.json" --list
node tools/link-academies.cjs "career.json" "academy-test.json" 10:0 11:1
```
IDs 10:0 and 11:1 are examples only (child:parent), not verified roster IDs. The utility also accepts ordinary gzip JSON inputs, writes a new plain JSON output, and refuses to overwrite an existing file. Import the output as a new career on port 3042; keep the original backup. The game normalizes shared identity at import. This branch is based on develop, not the experimental save optimization branch.

## Validation
Seven focused pure-logic regression cases passed using the committed CommonJS module in an isolated JavaScript harness. Five worker cases passed with injected budget/readiness functions and mocked cache/phase services: user-team AI exclusion, staged swap/history/contract preservation, unauthorized manager rejection, active simulation rejection, and closed-window rejection. These are not full browser or real IndexedDB tests. The Node regression suite is in tools/academy-affiliations.test.cjs.

Manual acceptance:
1. Import a compatible two-division career with explicit parentTid.
2. Open both squad pages and verify shared branding and separate budgets, coach, results and roster.
3. Exchange two same-role players in preseason. Check history and salary responsibility; attempt an invalid one-way move and verify neither roster changes.
4. Simulate a full season and offseason. Verify separate schedules, AI promotion logic, recruitment, financials and saved affiliations after reload/export/restore.
5. Check senior-only tournament qualification and ensure no conflicting schedules.
6. Confirm ordinary unlinked careers still work.

## Next milestones
Native academy start preset and eligibility rules, direct parent-controlled academy signings/renewals and external transfers, family-wide scouting and recruitment scoring, in-season registration windows and scheduling safeguards, and eventually Studio authoring support. Academy promotion/relegation and cross-affiliate transfers need separate explicit rules. No full build or browser playtest was run in this session.


## Milestone 2 — native North America Academy System preset

Create New League > Experimental formats > North America · Academy System. No manual JSON editing is necessary for this preset. The existing ten modern North American brands retain IDs 0–9; their academy squads use IDs 10–19 and parentTid 0–9. All twenty squads share conference 0 and are assigned to separate senior and academy divisions. The academy is not an independent job choice.

- Single annual Summer split; division-scoped double round robin, 90 fixtures in each division (180 total), 18 per squad.
- Top six in each division enter its own best-of-five single-elimination championship with third-place series. The academy championship runs before the senior championship; neither qualifies clubs for the other.
- Senior prize pool $80,000 ($44,000 / $20,000 / $9,600 / $6,400). Academy prize pool $20,000 ($12,000 / $5,000 / $2,000 / $1,000). Prize amounts are raw dollars, paid to the competing squad.
- Generated careers use the existing eight-player-per-team creation loop (160 initial contracted players before subsequent talent/roster processing). Academy age generation uses 17–20, lower initial rating and higher potential inputs. This is an initial balancing choice, not a cap on academy player age. Senior generation retains the ten-team strength scale; academy branding is shared, initial popularity is approximately 45% of the parent's (minimum 1). Finances, tactics, coach and competition results remain separate.
- Division standings reuse the current standings view. No promotion/relegation. This is a sandbox, not a historical reconstruction. Studio authoring itself was not changed.

Validation: five new preset regression tests and seven existing affiliation tests passed in an isolated JavaScript harness running the committed CommonJS sources, using a stub of the base-team helper with the ten-club population pattern. Verified both qualification pools use only their own top six, the expected schedule and home/away pair counts, the native New Career setup payload, inherited branding, and classic NA regression. Run `node --test tools/academy-preset.test.cjs tools/academy-affiliations.test.cjs` and `npm test` locally. A full worker/browser/IndexedDB test remains outstanding; generated actual player rating/age distributions, financial balance, the entire season lifecycle and save/reload have not been measured.

Build on port 3042 as above; start the new preset, select a senior club, verify the affiliation panel and both divisions, perform a legal swap, simulate a season and offseason, verify separate championship results/payouts, then reload. Export and restore the new career before merging. Direct academy contract negotiation, comprehensive family-wide AI recruitment/retention, and academy promotion/relegation remain next milestones.


## Milestone 3 — historical academy variants and split-break roster review

The regional academy sandbox passed the user's browser playtest. Four new starts are listed under Rebuilt historical eras, with the unmodified original starts retained. These are era-inspired fictional closed affiliate divisions, not exact real tier-two league reconstructions.

| Preset ID | Senior | Academy | Total | Affiliated regions |
|---|---:|---:|---:|---|
| worlds-2019-academy | 116 | 22 | 138 | NA, China |
| worlds-2019-msi-academy | 116 | 22 | 138 | NA, China |
| worlds-2023-rebuilt-academy | 91 | 37 | 128 | NA, Korea, China |
| worlds-2025-rebuilt-academy | 60 | 26 | 86 | Korea, China |

Senior IDs, identities, fixture sets, competition IDs, selection quotas and seeding graphs are preserved. Academy IDs are appended, not interleaved. Domestic qualifier pools use explicit senior divisions; academy championship pools use their own divisions. All have a division-scoped double round robin per Spring/Summer and top-six BO5 playoffs, with provisional $20,000 prize pools. Winter uses a single round robin, senior-only regional qualifications and separate academy championships before First Stand. The graph cap rises from 40 to 48 to accommodate the 42-node 2019 profiles. The 2023 model reflects the affiliated component at the start of the year, not the subsequent real-world withdrawals. Mixed independent teams, Europe's ERLs, and Americas 2025 tier-two guest/promotion pathways are intentionally deferred. Pre-2018 presets and the original modern ones are unchanged; no existing save is automatically expanded.

Affiliation topology is validated against the actual team IDs (including missing links, self links, chains, conflicting division and promotion rules). Historical imports must already match the extended team pool and parent IDs; no legacy roster remapping. Generated rating strength uses the parent's population for academy ability calibration while retaining the original senior scale and independent lower child popularity. Custom roster import expansion and automatic affiliation formation/dissolution across eras remain unimplemented.

Modular Spring/Summer management breaks now allow parent-controlled roster moves and one AI review per academy before the next schedule is installed. Current split and team-specific stats rows are staged through the existing batch, following game.js's latest-stat-row contract; salaries/contracts stay with the player. Manual moves require paused simulation. Active regular season and tournaments remain closed. Direct parent-controlled academy free-agent signing/renewals and comprehensive family-wide AI retention/transfer valuation are still pending.

Validation: 17 focused cases (12 prior + five new) passed with committed CommonJS sources in an isolated JS harness. Actual base roster helper arrays were also loaded to validate the four historical variants. Simulated each tournament chain with injected game winners and deliberately high academy standings; all completed with correct-tier entrants including the dynamic 2019 MSI/Worlds allocation and Winter First Stand. Regular fixture counts per split: 2019 1162 (940 senior), 2023 1342 (890 senior), 2025 Winter 523 (358 senior) and Spring/Summer 1046 (716 senior). Five additional mocked worker checks passed for split-break exchanges, reversal, AI review, phase and simulation locks. Not a full browser build, actual match-engine test, save/load test or financial stress test.

Run `node --test tools/academy-affiliations.test.cjs tools/academy-preset.test.cjs tools/historical-academies.test.cjs`, then npm test and npm run build. Use existing isolated port 3042. Test one 2025 career through Winter, Spring and Summer, verify each championship's entrant tier and payouts, manually swap between splits, and export/reload. Then test 2019 dynamic Worlds through two years to confirm stable affiliations and seeding. Keep the regional sandbox as a smaller control. Develop, Public Test and Main are unchanged.


## Milestone 4 — organization-aware management AI and independent Tier 2

Ownership is identified solely by parentTid, not division, tier, name, or region. A team with no parent is an independent organization even when it shares a Tier 2 division with affiliates. An independent organization can also be the root of its own family. Existing division-level qualification, separate budgets, coaches, rosters, player contracts, team IDs and records are preserved.

The new common organizationAcademyAI.cjs module constructs ephemeral family snapshots using the existing match-readiness evaluator. It records role-specific starter strengths, prospect upside and depth across the parent and children. No persistent copy of those records is stored.

- Recruitment: shuffle organizations, then process each parent's senior squad followed by its affiliates. Refresh the family view as roster changes and reserved rival bids occur. The normal chooseRecruit path incorporates a bounded succession preference for young academy prospects, discounts redundant senior bench signings where an academy successor exists, and permits an affordable development signing during an upgrade window. Existing local eligibility, roster size, cap and budget checks still apply. No shared payroll.
- Retention: process parents before their affiliates, use family-aware retention scores and prioritize credible academy prospects even without first-team development slots. Actual salary offers, player preference to explore the market, and local roster/budget rules remain active. Family members are not external alternatives in the market-exit calculation.
- Internal reviews: before each split and at weekly free-agency decision points (days 28, 21, 14, 7, 1), the parent selects the best legal assignment across its children. Up to three moves per organization per review; no player may move twice within that review. Direct promotions, same-role exchanges and development demotions are considered. A development move must improve opportunity without reducing senior starting strength. The existing atomic assignment batch, eligibility and finance checks remain in place. Human-managed parents are excluded from automatic assignments except in autoplay. Existing emergency academy signings and delegated academy renewals still operate; direct user academy negotiation UI is not implemented.
- Trade valuation: a senior squad's surplus bench depth is modestly discounted if an academy player provides a comparable future option. Academy players never count as registered senior starters, and ordinary trade eligibility checks remain unchanged. External academy trades remain disabled.
- Coaching strategy: parent strategy is determined first and inherited by its affiliates, including when a local head coach has a conflicting strategic preference. Tactical plans and squad evaluation still use each club's own roster.
- Negotiation rivals: only one active rival bid per organization, with same-family and human-controlled affiliate rivals blocked. Revalidate the destination squad's actual payroll and eligibility at signing.

### Mixed development sandbox

New Career > Experimental formats > North America · Mixed Development League (na-mixed-tier2).
20 squads, 14 independent organizations: 10 senior teams, 6 affiliated academy teams, and 4 standalone lower-tier clubs (Cascade Rivals, Harbor Five, Prairie Circuit and Summit Collective). Independent clubs are selectable management jobs; selecting an affiliate resolves to its parent. Two distinct 10-team double round robins, 180 regular fixtures total, top six in each division qualify for the separate championships. Tier 2 is open to both ownership types; senior championship qualification is division-specific. No promotion/relegation or international qualification is included in this sandbox. Random career selection now chooses uniformly among independent clubs rather than giving roots with academies extra chances.

This is a fictional proof of mixed-ownership behavior, not an ERL historical preset. Existing historical academy variants use the updated management AI without needing calendar changes. Mixed historical ERL/Challenger rosters, affiliation changes, eligibility for tier promotion and direct parent-controlled academy contract UI are still pending.

### Verification

24 focused committed regression cases passed in the isolated JavaScript harness (17 earlier plus seven new). Four additional mocked worker/management cases passed: parent user protection; cross-affiliate review selects the strongest upgrade first without touching an independent club or moving anyone twice; existing chooseRecruit selects a prospective academy successor and rejects unaffordable signings; independent recruitment scoring remains unchanged. These use synthetic players and injected readiness/finance/cache functions, not actual browser gameplay. One initial development-demotion test fixture had two almost equally valuable prospects competing for the same academy starting position; it was corrected to test a clear development opportunity, rather than weakening the assignment threshold. New numeric weights, three-move review cap, and mixed-club identities are provisional balancing choices.

Run:
```sh
node --test tools/academy-affiliations.test.cjs tools/academy-preset.test.cjs tools/historical-academies.test.cjs tools/organization-academy-ai.test.cjs
npm test
npm run build
```
Test the mixed sandbox as both a senior parent and an independent lower-tier club. Simulate multiple offseasons with autoplay, inspect transfers, expiry and retention, promotion/demotion, budgets and role coverage. Then test the 2025 historical variant through multiple seasons. Watch youth progression, recruitment churn and payroll, and compare independent lower-tier competitiveness. Full worker build, IndexedDB and browser career tests remain outstanding. Develop/Public Test/Main and separate Studio authoring pipeline are unchanged.


## Milestone 5 — pipeline stabilization (League 92)

Based on the 2036 preseason export. Atlas Forge (tid 4) had $104,300 active payroll; Atlas Academy (tid 14) had $242,100. Both had six players and the academy's best natural-role player was stronger in all five roles. Strict per-squad compliance prevented constructive reallocation.

- Parent-first internal assignments at the existing weekly offseason reviews and split-opening reviews; also review immediately before offseason-to-preseason recruitment. Consider up to five moves per family, without moving the same player twice within a review. Prioritize senior role/size repair, then meaningful starter upgrades, then development opportunity. Cross-role exchanges can fill senior vacancies when the donor maintains coverage.
- A repair cannot create a new missing role, worsen regional eligibility, exceed the roster maximum, or create/worsen a hard salary-cap violation. Existing deficiencies may remain if not made worse. A senior vacancy may use a sixth academy player only if at least five academy players and all five natural roles remain. Affiliated roster-only recruitment runs after split-opening review and stops at restored coverage. Human senior parents retain assignment control; independent clubs retain their own strategy.
- Soft budget exception: an existing contract can follow a promotion even if the parent's payroll rises above its soft budget, bounded by the larger of its existing payroll or its sustainable budget plus the smaller of three minimum contracts and 45% of that budget. The donor's obligations must not increase above its own budget, combined payroll cannot increase through assignment, and no inter-club cash or debt transfer occurs. Demotions do not receive the exception. Existing hard-cap excess may be reduced but not worsened. This is a provisional balancing decision; not a new external signing allowance.
- Parent team records retain studioAcademyReview (latest season, review count, candidate/beneficial/legal counts, rejection categories, up to 20 accepted decisions). Ordinary assignment events and statistics still use the existing batch. No per-candidate event spam.
- Random new V3 careers: generate up to eight players per club within the recurring sustainable payroll envelope (six or more under standard settings if the minimum salary floor is feasible). Allocate salary premiums proportionally above the minimum; preserve generated contract duration and signed salary history. No assumed prize money or reserve spending. If custom cap is below the minimum roster salary floor, the existing salary floor prevails; an impossible custom cap remains a configuration issue. Imported careers and explicit roster contracts are not repriced.
- Active signed players with recorded training exposure receive a 15% boost to the learning component of annual attribute development. AI projected professional development uses the same multiplier. Newly generated players and unsigned growth are unchanged.

Verification: 17 focused regression cases passed using the committed CJS sources in an isolated JavaScript harness, including seven existing affiliation tests, four prospect tests and six new pipeline cases. The Atlas fixture uses the actual saved player IDs, roles, ratings, ages and current contracts, OVR as a readiness proxy, and conservative estimated budgets of $99,412 and $230,008 (zero-reputation model, no prize allowance). Old strict planner: zero assignments. New planner: three exchanges (JGL/MID/SUP); senior payroll $139,100, academy payroll $207,300, combined $346,400 unchanged. A mocked worker review with the same inputs committed six player changes/six stats rows/three events and recorded rejection counters, preserved contracts, skipped the human-managed parent and left an independent club unchanged. These are not a complete career simulation or proof of actual match readiness or budgets in the running game.

Build Develop, import a disposable copy of League 92 and advance through the 2036 split; inspect team studioAcademyReview and assignment events. Also start a fresh mixed development league and compare first-year payroll/operating margin. Test the full suite and browser build locally, plus gzip export/reimport. Keep pre-upgrade backups. Direct user academy contract negotiation, external Tier 2 scouting/transfer balancing, further youth recruitment tuning and ERL expansion remain separate work.
