const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/js/common/playerPlaystyle.cjs');
const seedRandom=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const flat=v=>Object.fromEntries(P.keys.map(k=>[k,v]));
test('identity is independent of ratings, bounded and deterministic',()=>{
 const rng=seedRandom(42),rng2=seedRandom(42);
 for(let i=0;i<1000;i++){const role=P.roles[i%5],a=P.generate(role,rng);assert.deepEqual(a,P.generate(role,rng2));assert.ok(P.validateTendencies(a.playerTendencies));assert.ok(P.validateRoles(a.roleProficiency));assert.equal(a.roleProficiency[role],100);}
 const row={ovr:78,pos:'MID'};assert.deepEqual(P.initialize(row).playerTendencies,P.neutral());assert.deepEqual(row,{ovr:78,pos:'MID'});
});
test('role familiarity replaces binary penalty and learns only practiced roles',()=>{
 const a=P.readRoles({pos:'MID'});assert.equal(P.rolePenalty(a,'MID','MID'),0);
 const b=P.advanceRoles(a,'MID',{ADC:36},1.1);
 assert.ok(b.ADC>a.ADC);assert.equal(b.SUP,a.SUP);assert.equal(b.MID,100);
 assert.ok(P.rolePenalty(b,'MID','ADC')<P.rolePenalty(a,'MID','ADC'));
 assert.equal(a.ADC,60);assert.ok(P.validateRoles(b));
});
test('farm preferences conserve supply and respect caps even at extreme preferences',()=>{
 const rng=seedRandom(86);
 for(let i=0;i<10000;i++){const v=P.roles.map(()=>Math.floor(rng()*200)),caps=v.map(x=>x+Math.floor(rng()*30)),rows=v.map(()=>({playerTendencies:{...flat(50),resourcePriority:Math.floor(rng()*101)}}));
 const out=P.distributeFarm(v,rows,caps);
 assert.equal(out.reduce((s,x)=>s+x,0),v.reduce((s,x)=>s+x,0));
 assert.ok(out.every((x,i)=>Number.isInteger(x)&&x>=0&&x<=caps[i]));}
});
test('aggression increases participation and risk increases deaths, not underlying rating',()=>{
 const weights={kill:[1,1,1,1,1],death:[1,1,1,1,1],assist:[.5,.5,.5,.5,.5]};
 const neutral=P.roles.map(()=>({playerTendencies:flat(50)}));
 assert.deepEqual(P.combatPreferences(weights,neutral),weights);
 const rows=neutral.map((x,i)=>i===0?{playerTendencies:{...flat(50),aggression:100,riskTolerance:100,roaming:100}}:x);
 const w=P.combatPreferences(weights,rows);assert.ok(w.kill[0]>1);assert.ok(w.death[0]>1);assert.ok(w.assist[0]>.5);
});
test('strict modular experience excludes other seasons, incomplete editions and duplicate records',()=>{
 const e={year:2023,split:'Summer',competitionId:'worlds',detail:true,players:[{pid:2,games:8,breakdown:[{role:'MID',champion:'Ahri',games:5},{role:'ADC',champion:'Xayah',games:3}]}],finals:{players:[{pid:2,games:2}]}};
 const m=P.competitionExperience([e,e,{...e,year:2022},{...e,competitionId:'msi',detail:false},{...e,competitionId:'regional'}],2023);
 assert.equal(m.get(2).games,16);assert.deepEqual(m.get(2).roles,{MID:10,ADC:6});assert.equal(m.get(2).champions.get('Ahri'),10);
});
test('seeded match state responds to contrasting styles without losing conservation',async()=>{
 const [{simulateMatchState},{seededRandom}]=await Promise.all([import('../src/js/worker/core/matchEngine.mjs'),import('../src/js/worker/core/simBatch.mjs')]);
 const A=require('../src/js/common/esportsAttributes.cjs');
 const make=v=>Array.from({length:2},()=>({player:P.roles.map(pos=>({pos,ovr:55,gameplayAttributes:Object.fromEntries(A.keys.map(k=>[k,55])),playerTendencies:{...flat(50),aggression:v}}))}));
 const base={power:[Array(5).fill(55),Array(5).fill(55)],picks:[Array(5).fill({}),Array(5).fill({})],tactics:null};
 let high=0,low=0;
 for(let i=0;i<1500;i++){
  const a=simulateMatchState({...base,teams:make(90)},seededRandom(i+432)),b=simulateMatchState({...base,teams:make(10)},seededRandom(i+432));
  high+=a.kills[0]+a.kills[1];low+=b.kills[0]+b.kills[1];assert.ok(a.minutes>=16&&a.minutes<=65);assert.ok(a.gold.every(Number.isFinite));
 }
 assert.ok(high>low*1.15);
});

test('coaching steers tendencies according to teamwork without modifying player ability',()=>{
 const C=require('../src/js/common/coachingPlan.cjs');
 const rows=P.roles.map(()=>({playerTendencies:flat(50)}));
 const abilities=P.roles.map(()=>({teamwork:80,laning:65}));
 const original=JSON.stringify(rows),plan={enabled:true,coach:{...C.neutral(),mid:9,midJGL:10,topJGL:2}};
 const coached=P.coachedRows(rows,plan,abilities);
 assert.ok(coached[2].playerTendencies.aggression>50);
 assert.ok(coached[2].playerTendencies.resourcePriority>50);
 assert.ok(coached[0].playerTendencies.resourcePriority<50);
 assert.equal(JSON.stringify(rows),original);
 assert.deepEqual(P.coachedRows(rows,{enabled:false,coach:plan.coach},abilities),rows);
 assert.deepEqual(P.coachedRows(rows,{enabled:true,coach:C.neutral()},abilities),rows);
 assert.deepEqual(P.coachingControl(rows,{enabled:true,coach:C.neutral()},abilities),[0,0,0]);
 const high=rows.map(()=>({playerTendencies:{...flat(50),aggression:90}}));
 const low=rows.map(()=>({playerTendencies:{...flat(50),aggression:10}}));
 assert.ok(P.coachingControl(high,plan,abilities)[0]>P.coachingControl(low,plan,abilities)[0]);
});
