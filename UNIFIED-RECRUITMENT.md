# Unified recruitment — initial market clearing

This milestone builds on the existing V3 club-appeal and sustainable economy systems. All new behavior is confined to V3 careers. No change to revenue multipliers, player generation, save codec, existing presets or regional tournament formats.

## AI contract market
During free agency (days remaining > 0), AI clubs collect simultaneous bids within a daily clearing round. Each candidate bid reserves payroll, minimum-roster salary room and a roster position in that club's planning snapshot. Salaries are at least the accepted existing club-adjusted quote; clubs may offer up to 8% more for natural vacancies or 3% for other recruits, within the budget and salary bounds. Players evaluate annual pay, preferred term, ambition, club appeal, reputation and mood via the shared weekly-negotiation attraction model. One ranked bid per organization per player; the highest ranked eligible bidder signs, otherwise try the next bidder. Ownership, roster maximum, residency and payroll are rechecked at settlement. Existing pending human negotiations and AI rival bids are preserved. Human-controlled clubs do not automatically enter the AI auction unless autoplay is enabled. Emergency roster repair and the final-day fallback retain the direct signing path.

Daily AI bids are transient and settle within the simulation tick; no multi-week AI bidding state or AI counteroffer persistence yet. Competing signings record how many distinct organization offers were received. A rejected or failed bidder can recruit again on later days.

## Club transfers
The targeted tier scouting pass negotiates a cash-only acquisition for the exact scouted player. Existing roster assessments determine seller minimum and buyer ceiling; buyer treasury fee limits and positive utility on both sides remain mandatory. A seller opening ask and buyer opening offer generate a bounded negotiated fee. If there is no viable price, the existing mutually beneficial exchange search remains available. Scouting records fee-gap, buyer/seller roster rejections, unavailable target, personal-terms rejection and accepted fee details, alongside the existing search outcomes.

V3 non-forced external transfers also require the player's consent to the destination on the existing contract. Compare current club and proposed destination on post-transfer roster opportunity, ambition, Hype, Pop, reputation, tier and continuity; decline if utility falls more than 0.12. Existing contracted salary/expiration are preserved. This is a bounded, deterministic consent rule, not a new personal contract negotiation. Rejection occurs before atomic ownership/finance/statistic writes. God Mode force retains the existing exception.

## Academy recruitment
Youth with a plausible development pathway (age <= 24, and age <= 21 or at least eight points of potential upside) receive bounded appeal from a higher-tier parent organization's reputation, market size and Hype. Bonus is strongest for development ambition and reduced for a projected bench role. Separate salaries, finances and competitive eligibility remain unchanged. No promise of promotion.

## Validation
Six focused committed tests passed in an isolated JavaScript harness, including the actual free-agent worker with mocked dependencies and competing bidders. Three additional checks of the actual fee-bargaining function with mocked roster assessments passed (exact target, seller roster coverage, fee gap). The seventh committed test exercises actual roster valuations in the full Node suite. Previous affordability regression is updated to verify the exact club-appeal-adjusted quote rather than the obsolete undiscounted calculation. Full CI/browser and long-term simulation validation remain required.

Next: personal contract counteroffers and fee renegotiation as part of a persistent transfer transaction, a player-facing scouting interface, and amateur/free-agent career lifecycle. Do not treat initial offer/consent weights as final balance.
