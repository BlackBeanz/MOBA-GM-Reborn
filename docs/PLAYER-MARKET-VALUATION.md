# Player market valuation — experimental calibration

## Model

Native esports leagues (match engine version 3) use a reference wage independent of previous salary or current free-agent asking price. Reference wage uses overall, potential and age, bounded by league contract settings. For 75+ overall players, a fresh ask retains a percentage of reference wage: 78% initially, 62% after 7 days, 48% after 14, 35% after 21, 22% after 35, and 18% after a full idle year. These are adjustable experimental thresholds, not universal wage guarantees. Actual signed salaries are not retroactively rewritten. The existing affordability-based demand reduction remains in place, bounded by the applicable floor.

A new 75+ player contract below 65% of reference wage is restricted to one season. AI signings and renewals apply this term automatically; manual contract offers exclude incompatible terms. Outstanding pre-update manual offers and rival bids without reference metadata keep their original terms. Higher-tier starting opportunities gain a modest relative attraction advantage for elite players.

## Competitive AI recruitment

During native offseason free agency before the final four days, AI teams not controlled by the user can defer an elite signing until all clubs in the current recruitment batch have considered bids. Each club can submit at most one such bid per batch. Candidate payroll and roster space are reserved in that batch. Bids compare annual salary, preferred term, mood, reputation, ambition and club appeal. Settlement rechecks current player availability, roster limit, budget, cap and import rules. The last four days retain direct recruitment as a fallback. Existing manual weekly negotiations and rival bids continue using their persisted workflow. AI auctions are same-batch comparisons, not a multi-week persisted auction or ascending bid war.

Manual negotiation replies now include initial/current quote, reference, submitted offer, competing bid summaries and attempt number. Auction signing events include salary, duration, reference and bid count. Direct elite signings include reference wage. No new database store is introduced.

## Benchmark and acceptance

Use MOBAGM_League_102_2025_preseason.json.gz unchanged and simulate through 2028 preseason. Baseline: 244 clubs, 1,520 signed players, 116 signed 75+ players; no unsigned 75+ players; median salary $26,750 for 75–79 and $61,547 for 80–84. At 80+, 21 of 48 players earned less than $40k. Preserve existing contracts and track new deals separately.

- Elite free agents should not accumulate full-year unemployment at a materially greater rate than the baseline.
- Median newly signed salaries should generally increase with rating, rather than be inverted.
- New deeply discounted elite deals must be one season; legitimate pre-update contracts are exempt.
- Inspect multiple AI bids, settlement eligibility, payroll and roster completion; compare tier movement and negative-cash counts.
- Compare simulation wall time and saved data size. Do not merge based solely on the model regression tests.

Outstanding work: incorporate reliable recent role-adjusted performance, positional scarcity and tournament history into reference estimates; expand structured logging to every AI bid and failed settlement; consider a freely editable manager salary offer after browser validation. Competitive match-engine variance is deliberately out of scope.
