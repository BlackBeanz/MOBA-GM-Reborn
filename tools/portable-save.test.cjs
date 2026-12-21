'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {encodeLeague, decodeLeague} = require('../src/js/common/portableSave');
const fixture = {meta: {name: 'League Ω', phaseText: '2026 preseason'}, players: [{pid: 1, userID: '선수', champions: [{name: 'Aatrox', skill: 90, masteryCarry: -0.1234}], freeAgentMood: [0,0,0.1], ratings: [{season: 2026, ovr: 90}], stats: [{season: 2025, championStats: [{gp: 2, won: 1}]}]}], teams: [{tid: 0}], gameAttributes: [{key: 'studioCareerLedger', value: {2025: [{winner: 0}]}}], games: [{gid: 1, matchFlow: {events: [1,2,3]}}], playerFeats: [{fid: 0, stats: {fg: 9}}]};
test('compressed career round trip preserves complete fixture', async () => {
    const file = await encodeLeague(fixture);
    const magic = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    assert.deepEqual([...magic], [31,139]);
    assert.deepEqual(await decodeLeague(file), fixture);
    assert.equal(file.type, 'application/gzip');
});
test('ordinary JSON is compact and compatible with older BOM exports', async () => {
    const file = await encodeLeague(fixture, false);
    assert.equal(await file.text(), JSON.stringify(fixture));
    assert.deepEqual(await decodeLeague(file), fixture);
    assert.deepEqual(await decodeLeague(new Blob(['\ufeff', JSON.stringify(fixture)])), fixture);
});
test('rejects corrupt gzip, invalid JSON and oversize inflated data', async () => {
    await assert.rejects(decodeLeague(new Blob([Uint8Array.of(31,139,0,0)])), /decompress/);
    await assert.rejects(decodeLeague(new Blob(['{broken'])), /Invalid league JSON/);
    await assert.rejects(decodeLeague(await encodeLeague(fixture), 8), /size limit/);
});
test('experimental packed file receives explicit conversion guidance', async () => {
    await assert.rejects(decodeLeague(await encodeLeague({format:'mobagm-packed-json-v1',data:{}})), /Unpack/);
});
