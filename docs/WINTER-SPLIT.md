# Winter split foundation (schema 20)

Live career activation remains disabled. The calendar design and isolated worker execution core are now implemented. In Studio, load an international preset and add a Winter draft under Format Settings. Export/import retains the draft. Remove it before creating a live career. Existing schema 1–19 projects retain their existing lifecycle.

## Calendar contract
Preseason → Winter round robin → regional championships → winter invitational → management break → Spring → MSI → Summer → Worlds → offseason. Regional playoff fields are configurable by conference. The invitational takes one champion from each selected conference; the default five conference IDs are illustrative, not an official First Stand roster. Best-of lengths, advancement and break days are editable. Preview compiles the actual fixtures and preflights qualification. Competition edition ordering recognizes Winter before Spring before Summer.

## Runtime implementation gates
1. Introduce opt-in season phase/state transitions and distinguish Winter standings, games and player statistics without rewriting old split records.
2. Connect fixtures and competition results to the live worker with save/reload, autoplay and season rollover coverage.
3. Define management break rules: contract/transfer windows, lineup changes, eligibility and staff changes. Do not renew contracts, advance ages, generate prospects, or pay annual awards twice.
4. Extend season dashboards, history, reputation, awards, finances, and league export/import; test against one- and two-split careers.
5. Add a modern starting topology and First Stand rules as a separately validated historical preset.

No live Winter matches, extra finances, transfer changes or additional offseason processes are enabled by this milestone.

## Isolated worker execution (milestone 2)

`src/js/worker/core/winterRuntime.mjs` compiles the design into disjoint matchdays and a versioned JSON checkpoint. It consumes the same result shape as the aggregate match simulator. Regular-season standings and observed player telemetry are held separately; regional championships run concurrently, then the invitational receives actual champions. A management-break countdown leads to an explicit same-year Spring handoff.

Every batch is validated before creating a new checkpoint. The adapter accepts a simulation callback and a compare-and-write checkpoint callback. Revision checks reject stale results and failed simulations leave the previous checkpoint unchanged. Tests exercise full 116-club progression, JSON round trips, duplicate/tied/missing results, management days, and actual aggregate-simulator output.

**Still required for activation:** wire the runtime into the career worker's phase/menu/lock handling, use a persisted atomic checkpoint and match IDs, expose Winter records and competition history in career views, implement management actions and financial settlement, and verify actual IndexedDB save/reload and autoplay. The pure runtime intentionally does not mutate annual records, roster contracts or finances.

## Career worker adapter (milestone 3)

The gated `winterWorker.mjs` adapter connects the checkpoint runtime to the shared roster loader, draft setup and parallel/serial match batch engine. It uses a single `studioWinterCheckpoint` game attribute and the existing cache flush. It requires the caller's simulation lock, compares revisions, rejects concurrent actions, and stops on a failed persistence operation. Checkpoint-local match IDs must not be reused as game-log IDs. The seed is stable for a given year/revision/matchup, so retries with identical inputs produce identical outcomes.

The new default attribute is null for ordinary careers. No public worker action or native phase hook invokes the adapter yet. Tests cover mocked cache persistence and restart, not actual browser IndexedDB or a complete live career. Next: connect the adapter under native locks, define real match-log persistence and split-aware views, then enable an explicitly experimental career format.

## Year-driven schedule eras (schema 21)

Studio Format Settings has Add split-count era. Choose a transition year and one, two or three splits. The old era ends the previous year. Same-native-mode changes preserve the graph; changing native mode creates a fresh round-robin graph. Winter appears in Schedule Lab. Continuous non-overlapping eras are selected by year for preview independently of the old game-type lanes. Live career creation rejects Winter and mixed native-mode projects; no annual phase switches have been enabled.

The NA LCS & Challenger Series preset reuses the existing 6/4 division topology and direct annual exchange based on regular-season win percentage, not a historical promotion tournament. Separate tier championships do not determine movement. It is a single-split prototype; clubs retain IDs and players.

## Live one/two-split era routing

Year-driven calendars with complete modular championship replacements and explicit schedules can change between one and two splits using the same base roster type (0 or 6). The selected era controls preseason, regular-season start, simulation completion, autoplay and the split navigation. Future eras are preflighted against the roster at creation and annual rollover. Mixed split counts with tier structures and any Winter-enabled career remain gated. The annual finance model still uses the existing per-game estimates, with the active split count instead of the base type multiplier; full schedule-based finance balancing remains separate. Browser career rollover testing is required.
