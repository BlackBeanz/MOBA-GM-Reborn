# Getting Started

## Play a release

Use an approved release from the repository's Releases page. A web ZIP contains static files for a web host; a portable ZIP includes a local server. Extract the archive first. For portable builds, install Node.js 20 or later, run START-MOBA-GM.bat on Windows or invoke `node tools/server-reborn.cjs --open` in a terminal. The default URL is http://127.0.0.1:3040/. Keep the terminal open.

## Build from source

Clone the repository, use Node.js 22 (the CI version), and run:

```sh
npm install --legacy-peer-deps
npm test
npm run build
npm start
```

Use `npm ci` when a compatible lockfile is present. No npm installation is required once a compiled web archive is deployed. Do not open index.html via file://; serve through HTTP.

## Begin your career

Choose a supported starting preset or import a compatible roster/project. Pick your organization and inspect the calendar, roster, finances, and contract expiry dates. Make lineup and coaching decisions, advance through the season, and follow the competition screens.

Careers are saved in the browser and specific website origin. Export a full league backup through Commissioner before switching browsers, sites, or versions. Avoid testing a new version with your only copy.

See [PUBLIC-TEST.md](../../PUBLIC-TEST.md) for hosting and smoke-test instructions.
