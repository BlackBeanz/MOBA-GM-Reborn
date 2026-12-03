# Winter split foundation (schema 20)

This is a design-only milestone. In Studio, load an international preset and add a Winter draft under Format Settings. Export/import retains the draft. Remove it before creating a live career. Existing schema 1–19 projects retain their existing lifecycle.

## Calendar contract
Preseason → Winter round robin → regional championships → winter invitational → management break → Spring → MSI → Summer → Worlds → offseason. Regional playoff fields are configurable by conference. The invitational takes one champion from each selected conference; the default five conference IDs are illustrative, not an official First Stand roster. Best-of lengths, advancement and break days are editable. Preview compiles the actual fixtures and preflights qualification. Competition edition ordering recognizes Winter before Spring before Summer.

## Runtime implementation gates
1. Introduce opt-in season phase/state transitions and distinguish Winter standings, games and player statistics without rewriting old split records.
2. Connect fixtures and competition results to the live worker with save/reload, autoplay and season rollover coverage.
3. Define management break rules: contract/transfer windows, lineup changes, eligibility and staff changes. Do not renew contracts, advance ages, generate prospects, or pay annual awards twice.
4. Extend season dashboards, history, reputation, awards, finances, and league export/import; test against one- and two-split careers.
5. Add a modern starting topology and First Stand rules as a separately validated historical preset.

No live Winter matches, extra finances, transfer changes or additional offseason processes are enabled by this milestone.
