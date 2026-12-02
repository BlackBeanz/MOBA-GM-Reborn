'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),T=require('../src/js/common/teamTactics.cjs'),C=require('../src/js/common/coachingPlan.cjs');
const plan=tactics=>({enabled:true,coach:C.neutral(),tactics});
const power=[[60,60,60,60,60],[60,60,60,60,60]],composition=(early,late)=>Array.from({length:5},()=>({ratings:{early,late}}));
test('team strategy validation, imports and legacy save compatibility',async()=>{
 const neutral=T.neutral(),p=plan({...neutral,tempo:9});A.deepEqual(C.validatePlan(p),p);
 A.deepEqual(C.readPlan({}).tactics,neutral);A.equal(T.normalize({tempo:99,risk:8}).tempo,5);
 for(const tactics of [{tempo:5},{...neutral,carry:11},{...neutral,risk:'5'},{...neutral,extra:5},null])A.throws(()=>C.validatePlan(plan(tactics)));
 const source={tid:0,studioTeamTactics:p.tactics,coach:C.neutral()},g={userTid:0,userTids:[0]},lock={get:()=>false};let saved;
 const teams={get:async()=>source,put:async x=>{saved=x;}};
 await C.persist({g,lock,teams},0,{enabled:true,coach:C.neutral()});A.deepEqual(saved.studioTeamTactics,p.tactics);
 await C.persist({g,lock,teams},0,plan(neutral));A.deepEqual(saved.studioTeamTactics,neutral);A.equal(source.studioTeamTactics.tempo,9);
});
test('pressure fits early compositions but trades late power; opposing sides are symmetric',()=>{
 const early=composition(.15,-.15),late=composition(-.15,.15),a=plan({...T.neutral(),tempo:10,scaling:1});
 const x=T.build([a,null],power,[early,late]),y=T.build([a,null],power,[late,early]),z=T.build([null,a],power,[late,early]);
 A.ok(x.early>y.early);A.ok(x.late<0&&y.late<0);A.ok(x.duration<0);A.equal(x.early,-z.early);A.equal(x.late,-z.late);
 A.equal(T.build([plan(T.neutral()),null],power,[early,late]),null);
 const obj=plan({...T.neutral(),objectives:10}),strong=[[60,85,60,60,85],power[1]],weak=[[60,35,60,60,35],power[1]];
 A.ok(T.build([obj,null],strong,[early,late]).mid>T.build([obj,null],weak,[early,late]).mid);
 const r=T.build([plan({...T.neutral(),risk:10}),null],power,[early,late]);A.ok(r.noise>1&&r.persistence<1);
});
test('ADC farm allocation preserves integer team supply and support, including small pools',()=>{
 for(const values of [[250,180,270,300,40],[0,0,7,8,0],[1,1,1,0,0],[0,0,0,0,0]])for(const carry of [-1,-.8,0,.5,1]){
  const a=T.redistributeFarm(values,carry);A.equal(a.reduce((x,y)=>x+y,0),values.reduce((x,y)=>x+y,0));A.equal(a[4],values[4]);A.ok(a.every(v=>Number.isInteger(v)&&v>=0));if(carry>0)A.ok(a[3]>=values[3]);if(carry<0)A.ok(a[3]<=values[3]);
 }
});
test('paired seeded matches show tactical tradeoffs and preserve neutral outcomes, capture and combat invariants',async()=>{
 const {fixture}=await import('./benchmark-sim.mjs'),{runMatch}=await import('../src/js/worker/core/simBatch.mjs'),{pool,jobs}=fixture();
 let baseTime=0,fastTime=0,baseFarm=0,carryFarm=0,baseDragons=0,objectiveDragons=0,changed=0,baseWins=0,pressureWins=0;
 for(let i=0;i<180;i++){
  const j=jobs()[i%27];j.seed=15000+i*97;
  const run=(tactics,enabled=true,captureReplay=false)=>runMatch({...structuredClone(j),captureReplay,home:{...structuredClone(j.home),coachPlan:{...plan(tactics),enabled}}},pool);
  const base=runMatch(structuredClone(j),pool);A.deepEqual(run(T.neutral()),base);A.deepEqual(run(T.presets.pressure.tactics,false),base);
  const fast=run({...T.neutral(),tempo:10}),carry=run({...T.neutral(),carry:10}),objective=run({...T.neutral(),objectives:10}),pressure=run(T.presets.pressure.tactics);
  baseTime+=base.matchFlow.minutes;fastTime+=fast.matchFlow.minutes;baseFarm+=base.team[0].player[3].stat.tp;carryFarm+=carry.team[0].player[3].stat.tp;
  baseDragons+=base.team[0].stat.drb;objectiveDragons+=objective.team[0].stat.drb;baseWins+=base.team[0].stat.pts;pressureWins+=pressure.team[0].stat.pts;changed+=Number(pressure.team[0].stat.pts!==base.team[0].stat.pts);
  A.equal(carry.team[0].stat.tp,base.team[0].stat.tp);
  for(const r of [fast,carry,objective,pressure]){A.equal(r.team[0].stat.fg,r.team[1].stat.fga);A.equal(r.team[1].stat.fg,r.team[0].stat.fga);A.equal(r.team[0].stat.oppTw,r.team[1].stat.pf);A.equal(r.team[0].stat.pts+r.team[1].stat.pts,1);A.ok(r.matchFlow.minutes>=18&&r.matchFlow.minutes<=43);A.equal(r.team[0].stat.drb+r.team[1].stat.drb,Math.max(2,Math.min(6,Math.floor(r.matchFlow.minutes/6)-1)));}
  if(i<12){const captured=run(T.presets.pressure.tactics,true,true);A.ok(captured.playByPlay.length);A.deepEqual({...captured,playByPlay:undefined},pressure);}
 }
 A.ok(fastTime<baseTime);A.ok(carryFarm>baseFarm);A.ok(objectiveDragons>baseDragons);A.ok(changed>0);
 console.log('Tactical paired sample (180): mean minutes',baseTime/180,'->',fastTime/180,'ADC CS',baseFarm,'->',carryFarm,'dragons',baseDragons,'->',objectiveDragons,'pressure wins',baseWins,'->',pressureWins,'changed winners',changed);
});
test('team strategy remains deterministic across real worker batches',async()=>{
 const {fixture,NodeWorker}=await import('./benchmark-sim.mjs'),{createBatchRunner}=await import('../src/js/worker/core/simBatch.mjs'),{pool,jobs}=fixture();const make=()=>jobs().map((j,i)=>({...j,home:{...j.home,coachPlan:plan(i%2?T.presets.pressure.tactics:T.presets.control.tactics)},captureReplay:i===0}));
 const a=createBatchRunner({policy:'serial'}),b=createBatchRunner({policy:'parallel',WorkerClass:NodeWorker,limit:3});try{const x=await a.run(make(),pool),y=await b.run(make(),pool);A.equal(y.mode,'parallel');A.deepEqual(x.results,y.results);}finally{a.close();b.close();}
});
