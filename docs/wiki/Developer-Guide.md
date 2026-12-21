# Developer Guide

## Workflow
Main is the validated integration baseline. Create feature or fix branches from current develop/main and use pull requests with tests. Preserve independent experimental tracks until validated. Never force-push shared branches.

## Architecture
- `src/js/ui`: React views, components and presentation.
- `src/js/worker`: simulation, league lifecycle, persistence and worker views.
- `src/js/common`: shared models and utilities.
- `src/editor`: Studio competition and roster project tooling.
- `tools`: build, local server, test and audit utilities.

## Validation
```sh
npm test
npm run build
node tools/check-setup.cjs build
npm run verify:engine
```

Use the audit scripts listed in package.json to inspect relevant exported saves. Include a focused regression test when modifying the engine, economy, negotiations or saved data structure. Real browser smoke tests remain required for phase transitions, IndexedDB saves and UI behavior.

Release-candidate packages must pass automated tests, game compilation, Studio compatibility, package validation and ZIP checksum generation. Publishing is a separate decision after browser tests and rights review.
