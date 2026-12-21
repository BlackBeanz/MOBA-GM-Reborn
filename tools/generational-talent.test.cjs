'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/js/common/esportsAttributes.cjs'),T=require('../src/js/common/playerEcosystem.cjs'),M=require('../src/js/common/transferCalibration.cjs');
const rngFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const flat=n=>Object.fromEntries(A.keys.map(k=>[k,n]));
function career(potential,rate,growthRate=1){
 const rng=rngFor(2031),out=[];
 for(let i=0;i<500;i++){let a=flat(42);for(let age=18;age<=23;age++)a=A.develop(a,{age,potential,role:'MID',trainingRate:rate,growthRate,professionalTraining:growthRate===1},rng);out.push(A.overall(a,'MID'));}
 return out.reduce((a,b)=>a+b,0)/out.length;
}
test('high potential can become elite through professional exposure, not unemployment',()=>{
 const starter=career(90,1),development=career(90,.65),reserve=career(90,.35),unsigned=career(90,0,.25);
 assert.ok(starter>=80&&starter<=91);assert.ok(development>=72&&development<starter);assert.ok(reserve<development);assert.ok(unsigned<60);
 assert.ok(career(65,1)<75);
});
test('entry distribution is bounded and exceptional recruits remain rare',()=>{
 const rng=rngFor(301);let exceptional=0,high=0;
 for(let i=0;i<10000;i++){const d=T.generated(2031,rng);assert.ok(d.entryOverall<=d.pot&&d.entryOverall<65);assert.ok(d.availableYear>=2031+Math.max(0,17-d.age));if(d.pot>=87)exceptional++;else if(d.pot>=75)high++;const a=A.centerOnOverall(flat(23),'MID',d.entryOverall);assert.equal(A.overall(a,'MID'),d.entryOverall);}
 assert.ok(exceptional>150&&exceptional<350);assert.ok(high>900&&high<1400);
});
test('intake contracts when the unsigned young player pool is excessive',()=>{
 const rows=Array.from({length:2672},()=>({born:{year:2012}}));assert.equal(T.supplyScale(244,6,[],2031),1);assert.ok(T.supplyScale(244,6,rows,2031)<.5);assert.equal(T.supplyScale(244,6,rows.concat(rows,rows),2031),0);assert.ok(T.supplyScale(244,6,rows.slice(0,200),2031)>0);
});
test('potential is not systematically eroded in the main development years',()=>{
 assert.equal(T.potentialDrift(19,0),0);assert.equal(T.potentialDrift(23,0),0);assert.equal(T.potentialDrift(25,0),-1);assert.equal(T.potentialDrift(28,0),-2);
});
test('elite contract preferences do not inherit stale free agent expiration dates',()=>{
 const p={born:{year:2005},ratings:[{ovr:82,pot:85}],contract:{amount:250000,exp:2030},studioAmbition:'security'};
 assert.equal(T.preferredEliteTerm(p,2031),3);assert.equal(T.preferredEliteTerm({...p,studioAmbition:'earnings'},2031),2);assert.equal(T.preferredEliteTerm({...p,born:{year:1996}},2031),1);
 const g={season:2031,minContract:15000,maxContract:999000};assert.equal(M.marketTerm(p,30000,3,g),1);assert.equal(M.marketTerm(p,300000,3,g),3);
});
