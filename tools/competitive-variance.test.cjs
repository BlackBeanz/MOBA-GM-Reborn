'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const Patch=require('../src/js/common/championPatchModel.cjs');
const rngFor=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const inputs=gap=>({teams:[0,1].map(t=>({player:Array.from({length:5},()=>({ovr:t?55:55+gap}))})),power:[Array(5).fill(55+gap),Array(5).fill(55)],picks:[Array(5).fill(null),Array(5).fill(null)]});
test('V3 map favorites remain strong without making modest advantages nearly deterministic',async()=>{
 const {simulateMatchState}=await import('../src/js/worker/core/matchEngine.mjs');
 const sample=gap=>{let wins=0,behind=0;for(let i=0;i<1200;i++){const r=simulateMatchState(inputs(gap),rngFor(12345+i*104729));wins+=1-r.winner;behind+=Number(r.goldDiff15*(r.winner?-1:1)<0);A.ok(r.minutes>=16&&r.minutes<=65);}return {rate:wins/1200,comebacks:behind/1200};};
 const even=sample(0),medium=sample(5),strong=sample(8),large=sample(12),elite=sample(15),extreme=sample(35);
 A.ok(even.rate>.46&&even.rate<.60);
 A.ok(medium.rate>.66&&medium.rate<.85);
 A.ok(strong.rate>medium.rate&&strong.rate<.90);
 A.ok(large.rate>strong.rate&&large.rate>.84&&large.rate<.96);
 A.ok(large.comebacks>.06);
 A.ok(extreme.rate>elite.rate&&extreme.rate<1&&extreme.rate>.97);
 A.ok(elite.rate>large.rate&&elite.rate>.90&&elite.rate<.99);
 A.ok(medium.comebacks>.15);
 console.log('V3 calibrated favorite rates:',even.rate,medium.rate,strong.rate,large.rate,elite.rate,extreme.rate);
});
test('patch evolution preserves decimal ratings, identity and accumulated statistics',()=>{
 const rows=[{cpid:0,champion:'Alpha',role:'TOP',rank:'0.57',gp:34,won:20},{cpid:1,champion:'Alpha',role:'MID',rank:.53,gp:12},{cpid:2,champion:'Beta',role:'SUP',rank:.43,gp:22},{cpid:3,champion:'Gamma',role:'ADC',rank:.51,gp:5}];
 const before=JSON.stringify(rows);
 const next=Patch.advancePatch(rows,0,()=>.5);
 A.equal(JSON.stringify(rows),before);A.ok(next[0].rank<.57);A.ok(next[2].rank>.43);
 A.deepEqual(next.map(({rank,...r})=>r),rows.map(({rank,...r})=>r));
 A.deepEqual(Patch.advancePatch(rows,1,()=>{throw Error('Fixed patch must not roll RNG');}),rows);
 const mild=Patch.advancePatch(rows,2,()=>.5);A.ok(Math.abs(mild[0].rank-.57)<Math.abs(next[0].rank-.57));
 let state=rows;for(let i=0;i<50;i++){state=Patch.advancePatch(state,0,rngFor(i+100));A.ok(state.every(r=>Number.isFinite(r.rank)&&r.rank>=.40&&r.rank<=.60));}
 A.ok(new Set(state.map(r=>r.rank)).size>1);
});
test('seeded V3 draft choices vary across maps and retain unique picks and bans',async()=>{
 const [{fixture},{runMatch}]=await Promise.all([import('./benchmark-sim.mjs'),import('../src/js/worker/core/simBatch.mjs')]);
 const {pool,jobs}=fixture(),drafts=new Set();
 for(let i=0;i<30;i++){const j=jobs()[0];j.game.matchEngineVersion=3;j.seed=12345+i*104729;const result=runMatch(j,pool);const rows=result.team[0].draft.champions.drafted;A.equal(new Set(rows.map(r=>r.draft.name)).size,20);drafts.add(rows.filter(r=>r.draft.pick==='PICK').map(r=>r.draft.name).join(','));}
 A.ok(drafts.size>=10);
});
