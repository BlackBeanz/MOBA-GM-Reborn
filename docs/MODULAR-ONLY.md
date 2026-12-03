# Modular-only experimental branch

Baseline: Develop 940e645, promoted separately to the public test and main branches. This experiment is isolated on feature/modular-only.

## Goal
Use Studio's configured calendar, schedule and tournament rules as the authoritative competition lifecycle. Retain the common player, team, match, finance, contract and database services; these are not synonymous with native competition formats. Preserve club IDs and annual career data.

## First milestone: strict season contract
modularLifecycle.mjs rejects missing eras, native scheduling blocks, native championship fallback and unimplemented Winter activation. It compiles the year's selected profile into an ordered event list with explicit fixtures, competition rules, management break and exactly one annual awards/contracts/offseason sequence. No native phase runner is replaced by this milestone. Tests cover all built-in presets and fail-closed admission.

## Migration sequence
1. Make the contract authoritative for opted-in new careers; keep existing saves on compatibility paths until an explicit migration is available.
2. Introduce a persisted event cursor, atomic matchday checkpoints, stable game-log IDs, and consistent manual/autoplay controls. Replace native competition routing rather than deleting shared match services.
3. Integrate Winter and year-driven split counts, including split-specific records and cross-split qualification.
4. Replace native standings/awards/financial dependencies with modular records. Add an annual promotion/relegation event and configurable management windows.
5. Validate long-run and save/resume behavior, including 116-team careers, both NA tiers and legacy save conversion. Only then remove unused native schedule/bracket code.

The branch intentionally does not alter normal career creation, native saves, or financial and player development systems yet.
