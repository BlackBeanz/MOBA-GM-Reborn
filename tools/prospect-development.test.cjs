'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/js/common/esportsAttributes.cjs');
const all=n=>Object.fromEntries(A.keys.map(k=>[k,n]));
test('new prospect baseline lowers every ability while retaining latent potential and role',()=>{
 for(const role of Object.keys(A.weights)){
  const row={pos:role,pot:85,ovr:50,gameplayAttributes:all(50)};
  A.apply(row,A.prospectBaseline(A.read(row,role)),role,{mirrorDelta:true});
  assert.equal(row.ovr,30);assert.equal(row.pot,85);assert.equal(row.pos,role);assert.ok(A.validate(row.gameplayAttributes));
 }
});
test('unsigned growth is reduced without suppressing negative aging or bad seasons',()=>{
 const young=all(30),s={age:19,potential:85,role:'MID',trainingRate:1};
 const signed=A.develop(young,s,()=>.5),unsigned=A.develop(young,{...s,growthRate:.25},()=>.5);
 assert.ok(A.overall(signed,'MID')>A.overall(unsigned,'MID'));
 assert.ok(A.overall(unsigned,'MID')-30<=Math.ceil((A.overall(signed,'MID')-30)*.25));
 const old=all(85),t={age:35,potential:85,role:'MID',trainingRate:1};
 assert.deepEqual(A.develop(old,t,()=>0),A.develop(old,{...t,growthRate:.25},()=>0));
});
test('ordinary signed development is unchanged by explicit full rate',()=>{
 const a=all(42),s={age:21,potential:74,role:'JGL',trainingRate:.65};
 assert.deepEqual(A.develop(a,s,()=>.63),A.develop(a,{...s,growthRate:1},()=>.63));
});
test('baseline does not mutate input',()=>{const a=all(40);A.prospectBaseline(a);assert.deepEqual(a,all(40));});
