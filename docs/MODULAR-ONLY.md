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

## Second milestone: strict career admission and routing
New built-in preset selections on this experimental branch carry `studioProject.modularOnly: true`. Custom calendar authors can opt in by setting `modularOnly: true` at the root of the Studio project JSON. Existing saves without the flag use the original compatibility behavior. The flag travels with the existing Studio project on export/import; no database schema change is required.

League creation compiles the active season against the actual roster before allocating a save. Annual rollover validates the remaining era coverage before advancing. The regular-season phase handlers take their fixtures from the compiled contract, and the competition bridge rejects attempts to fall through to native playoffs. Competition events now identify pre/replacement/post position; the existing bridge still executes parallel groups and qualification dependencies.

This is not a full event-cursor runtime: native phase IDs, phase handlers, awards, contracts, finance, player progression and match simulation remain. Winter still fails admission. Existing saves are not automatically migrated. The next milestone is a persisted event cursor and checkpoint/resume integration, followed by Winter activation. Test both imported and newly created strict careers before merging.

