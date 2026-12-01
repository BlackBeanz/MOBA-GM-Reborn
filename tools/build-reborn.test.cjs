'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const manifest = require('../package.json');
const {flowPlugin} = require('./build-reborn.cjs');

test('active manifest excludes retired build tools and unnecessary browser shims', () => {
    const all = {...manifest.dependencies, ...manifest.devDependencies};
    for (const retired of ['browserify', 'babelify', 'blacklistify', 'envify', 'babel-preset-react', 'object.entries', 'object.values', 'whatwg-fetch', 'url-search-params-polyfill', 'indexeddb-getall-shim']) {
        assert.equal(all[retired], undefined, retired);
    }
    assert.ok(all.esbuild && all['@babel/core']);
    assert.equal(all.react, all['react-dom']);
    assert.equal(all.backboard, '1.0.7');
});

test('Flow loader covers UI, worker, common and typed data but not vendor or dependencies', async () => {
    let load;
    let count = 0;
    const fakeBabel = {transformAsync: async (source, options) => {
        count++;
        assert.equal(options.babelrc, false);
        assert.equal(options.configFile, false);
        assert.ok(options.plugins[0][1].all);
        assert.ok(source.length > 0);
        return {code: '/* test fixture only */'};
    }};
    flowPlugin(fakeBabel, () => {}).setup({onLoad: (opts, fn) => {load = fn;}});
    const file = relative => path.resolve(__dirname, '../src/js', relative);
    for (const name of ['ui/index.js', 'worker/index.js', 'common/helpers.js', 'data/names.js']) {
        const result = await load({path: file(name)});
        assert.equal(result.loader, 'jsx');
        assert.equal(result.resolveDir, path.dirname(file(name)));
    }
    await load({path: file('data/names.js')});
    assert.equal(count, 4, 'cache avoids repeated transforms');
    assert.equal(await load({path: file('vendor/faces.js')}), undefined);
    assert.equal(await load({path: path.resolve(__dirname, '../node_modules/other/index.js')}), undefined);
});

// If dependencies are installed, exercise the actual Flow and JSX compilation.
let babel, stripFlow, esbuild;
try {babel = require('@babel/core'); stripFlow = require('@babel/plugin-transform-flow-strip-types'); esbuild = require('esbuild');} catch {}
test('real Flow/JSX transform on representative game source', {skip: !(babel && stripFlow && esbuild)}, async () => {
    let load;
    flowPlugin(babel, stripFlow).setup({onLoad: (opts, fn) => {load = fn;}});
    for (const name of ['ui/components/Controller.js', 'ui/components/NavBar.js', 'ui/components/LeagueWrapper.js', 'ui/components/DataTable.js', 'ui/components/StudioCupPanel.js', 'ui/views/LeagueDashboard.js', 'ui/views/StudioCompetitions.js', 'ui/views/Player.js', 'ui/views/Roster.js', 'ui/views/NewLeague.js', 'ui/views/Dashboard.js', 'ui/views/GameLog.js', 'ui/views/FreeAgents.js', 'ui/views/Negotiation.js', 'worker/core/player.js', 'worker/core/freeAgents.js', 'worker/core/contractNegotiation.js', 'worker/core/phase.js', 'worker/views/freeAgents.js', 'worker/views/negotiation.js', 'worker/core/team.js', 'worker/core/GameSim.js', 'worker/core/game.js', 'worker/core/draft.js', 'common/helpers.js', 'data/names.js']) {
        const result = await load({path: path.resolve(__dirname, '../src/js', name)});
        const compiled = await esbuild.transform(result.contents, {loader: 'jsx', target: 'es2020'});
        assert.ok(compiled.code.length > 0);
    }
});
