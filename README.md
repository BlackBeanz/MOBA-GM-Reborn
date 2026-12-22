# MOBA GM Reborn — Public Test 1

Version **0.24.0-alpha.3** · Studio 0.17.3

Single-player esports management simulator. Recruit talent, manage a starting five, build coaching plans, compete across seasons and design competitions in Studio.

## Playing the test

Use an approved release or browser link supplied by the test organizer. A current Chrome, Edge or Firefox browser is recommended. No account is required. Careers are stored on the browser and origin you play on; use **Commissioner → Export league** to back up your progress. See the in-game Test guide.

## Documentation and community

- [Documentation home](docs/wiki/Home.md) — installation, player handbook, competitions, Studio and developer guides.
- [Wiki](https://github.com/BlackBeanz/MOBA-GM-Reborn/wiki) — community-facing documentation.
- [Releases](https://github.com/BlackBeanz/MOBA-GM-Reborn/releases) — approved versioned packages, when available.
- [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md) — reporting guidance.

## Source development

Node.js 20+ is required; CI uses Node 22. From the source directory:

```sh
npm install
npm test
npm run build
npm start
```

The local server opens http://127.0.0.1:3040/ by default. Keep the terminal open. Windows source builds may also use PLAY-MOBA-GM.bat. A compiled browser build does not need npm dependencies to be served.

## Test release

This is an early test, not a production-ready release. Start fresh careers and retain backups. Experimental coaching, estimated match playback and custom calendars need real-browser validation. See PUBLIC-TEST.md for release instructions, known limitations and feedback guidance. Source development notes remain in ROADMAP.md.

## Credits

Based on [ZenGM legacy games](https://github.com/zengm-games/zengm-legacy), whose original code is Apache-2.0 licensed. See LICENSE and third-party notices. Reborn is an independent modified version, not an official ZenGM release. Third-party assets and dependencies retain their own licensing terms.
