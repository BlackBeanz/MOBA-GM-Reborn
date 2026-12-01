'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {performance} = require('node:perf_hooks');
const modulePromise = import('../src/js/worker/core/draftPerformance.mjs');

// Reference loops mirror the 0.2 source, including SAFE randomness on unrelated rows.
function legacyCandidates(players, used, undrafted, patch, rng) {
    players = structuredClone(players);
    const out = [];
    for (let iv = 0; iv < 5; iv++) {
        if (used.includes(iv)) continue;
        for (const entry of players[iv].champions) {
            for (let vi = 0; vi < undrafted.length; vi++) {
                const champ = undrafted[vi];
                if (champ.name != entry.name) continue;
                for (const row of patch) {
                    let role = row.role;
                    if (role == 'SAFE') role = rng() < .5 ? 'SUP' : 'ADC';
                    else if (role == 'OFF') role = 'TOP';
                    else if (role == 'ROAM') role = 'JGL';
                    if (champ.name == row.champion && players[iv].pos == role) {
                        Object.assign(entry, {player: iv, rosterOrder: players[iv].rosterOrder,
                            posPlayer: players[iv].pos, hid: champ.hid, cpid: row.cpid, name: champ.name,
                            nameReal: champ.nameReal, synergy: champ.ratings.synergy, counter: champ.ratings.counter,
                            undraftedLocation: vi});
                        out.push(entry);
                    }
                }
            }
        }
    }
    return out;
}
function legacyValue(entry, name, ideal, pos, adj, impact, patch) {
    let top = 0;
    for (let r = 0; r < patch.length; r++) {
        const row = patch[r];
        if (name == row.champion && ideal == row.role && row.rank > top) {
            top = row.rank;
            entry.draftValue *= impact;
            entry.draftValue += Number(top);
            entry.draftValue *= adj;
            entry.cpid = r;
            entry.role = pos;
        }
    }
    if (top == 0) { entry.draftValue *= impact; entry.cpid = ''; return false; }
    return true;
}
function fixture(count = 140, dota = false) {
    const roles = ['TOP','JGL','MID','ADC','SUP'];
    const champions = Array.from({length:count}, (_, i) => ({name:`Champ${i}`, nameReal:`Champion ${i}`, hid:i,
        ratings:{early:.5,mid:.4,late:.3,synergy:{0:.02},counter:{1:-.03}}}));
    const patch = champions.flatMap((c,i) => [0,1].map(j => ({champion:c.name, role:dota ? ['OFF','ROAM','MID','SAFE','SUP'][(i+j)%5] : roles[(i+j)%5], cpid:i*2+j, rank:.4+(i%20)/100})));
    // Repeated rows and increasing ranks exercise legacy duplicate behavior.
    patch.push({...patch[0],cpid:patch.length,rank:.61});
    const players = roles.map((pos,i) => ({pos,rosterOrder:i,champions:champions.map(c=>({name:c.name,draftValue:.45+i/100+c.hid/10000}))}));
    return {players,champions,patch};
}
function seeded() {let x=1234567; let calls=0; return {rng:()=>{calls++; x=(Math.imul(x,1664525)+1013904223)>>>0; return x/4294967296;},calls:()=>calls};}

test('indexed candidate order, values, aliasing and RNG match legacy LoL and Dota', async () => {
    const {indexPatch,draftCandidates} = await modulePromise;
    for (const dota of [false,true]) {
        const {players,champions,patch}=fixture(40,dota);
        const a=seeded(), b=seeded();
        const before=structuredClone(players);
        const indexed=indexPatch(patch);
        for (const used of [[],[1],[0,2,4]]) {
            const available=champions.filter(c=>c.hid%7!==3);
            const expected=legacyCandidates(players,used,available,patch,a.rng);
            const actual=draftCandidates(players,used,available,indexed,b.rng);
            assert.deepEqual(actual,expected);
            for (let i=0;i<actual.length;i++) {
                assert.equal(actual.indexOf(actual[i]),expected.indexOf(expected[i]));
            }
        }
        assert.equal(a.calls(),b.calls());
        assert.deepEqual(players,before,'draft candidate generation must not mutate roster');
    }
});

test('indexed patch ratings match every legacy calculation including duplicate/missing rows', async () => {
    const {indexPatch,applyPatchValue}=await modulePromise;
    const {patch,champions}=fixture(); const index=indexPatch(patch);
    for (const champ of [...champions,{name:'Missing'}]) for (const role of ['TOP','JGL','MID','ADC','SUP']) {
        const expected={draftValue:.49}; const actual={...expected};
        const ok=legacyValue(expected,champ.name,role,'TOP',.1,.15,patch);
        assert.equal(applyPatchValue(actual,champ.name,role,'TOP',.1,.15,index),ok);
        assert.deepEqual(actual,expected);
    }
});

test('champion metadata preparation is immutable and uses actual matching lanes', async () => {
    const {indexPatch,prepareChampions}=await modulePromise;
    const {champions,patch}=fixture(10);
    const old=structuredClone(champions);
    const prepared=prepareChampions(champions,indexPatch(patch));
    assert.equal(prepared[0].lane,'TOP JGL TOP');
    assert.equal(prepared[0].ratings.earlyMidLate,'Early');
    assert.deepEqual(champions,old);
    assert.notEqual(prepared[0].ratings,champions[0].ratings);
});

test('benchmark: legacy vs indexed draft preparation (synthetic 140 champions, 20 draft rounds)', async (t) => {
    const {indexPatch,draftCandidates,applyPatchValue}=await modulePromise;
    const {players,champions,patch}=fixture(); const index=indexPatch(patch);
    const old=()=>{for(let round=0;round<20;round++) legacyCandidates(players,[],champions.slice(round),patch,Math.random);};
    const fast=()=>{for(let round=0;round<20;round++) draftCandidates(players,[],champions.slice(round),index);};
    old(); fast();
    function measure(fn) {const times=[]; for(let i=0;i<5;i++){const start=performance.now();fn();times.push(performance.now()-start);} return times.sort((a,b)=>a-b)[2];}
    const original=measure(old), updated=measure(fast);
    t.diagnostic(`Candidate generation: ${original.toFixed(2)} ms -> ${updated.toFixed(2)} ms (${(original/updated).toFixed(1)}x), median of 5; not a whole-match benchmark.`);
    const oldRank=()=>{for(let i=0;i<50;i++)for(const p of players)for(const c of p.champions) legacyValue({draftValue:.5},c.name,p.pos,p.pos,1,.15,patch);};
    const newRank=()=>{for(let i=0;i<50;i++)for(const p of players)for(const c of p.champions) applyPatchValue({draftValue:.5},c.name,p.pos,p.pos,1,.15,index);};
    oldRank();newRank(); const r0=measure(oldRank),r1=measure(newRank);
    t.diagnostic(`Roster patch ratings (50 five-player rosters): ${r0.toFixed(2)} ms -> ${r1.toFixed(2)} ms (${(r0/r1).toFixed(1)}x), median of 5.`);
});
