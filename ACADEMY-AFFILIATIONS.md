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
