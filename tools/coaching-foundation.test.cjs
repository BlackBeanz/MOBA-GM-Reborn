'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),C=require('../src/js/common/coachingPlan.cjs');
test('legacy import normalizes invalid settings and preserves independent support values',()=>{
 const c=C.normalizeCoach({adc:8,sup:2,adcJGL:9,supJGL:1,top:Infinity,jgl:0,mid:'5'});
 A.equal(c.adc,8);A.equal(c.sup,2);A.equal(c.adcJGL,9);A.equal(c.supJGL,1);A.equal(c.top,5);A.equal(c.jgl,5);A.equal(c.mid,5);A.equal(C.readPlan({coach:c}).enabled,false);
 const legacy=Object.fromEntries(C.roles.flatMap((r,i)=>[['coach'+r,i+1],['coach'+r+'jgl',10-i]]));
 const x=C.legacyCoach(legacy);A.equal(x.adc,4);A.equal(x.sup,5);A.equal(x.adcJGL,7);A.equal(x.supJGL,6);
});
test('strict coaching validation rejects unknown missing and out-of-range fields',()=>{
 const good={enabled:true,coach:C.neutral()};A.deepEqual(C.validatePlan(good),good);
 for(const input of [null,{...good,enabled:'true'},{...good,globalSettings:{}},{...good,coach:{top:5}},{...good,coach:{...good.coach,sup:11}},{...good,coach:{...good.coach,sup:2.5}},{...good,coach:{...good.coach,sup:'5'}},{...good,coach:{...good.coach,extra:5}}])A.throws(()=>C.validatePlan(input));
});
test('worker save checks ownership and phase locks again after read, writes only team record',async()=>{
 const source={tid:3,budget:{scouting:{amount:100}},coach:C.neutral(),other:123},original=structuredClone(source),g={userTid:3,userTids:[3],gameOver:false,salaryCap:99};
 let locked=false,flip=false,writes=[];const teams={get:async()=>{if(flip)locked=true;return source;},put:async x=>writes.push(x)},lock={get:()=>locked},ctx={g,lock,teams},plan={enabled:true,coach:{...C.neutral(),adc:8,sup:2}};
 await A.rejects(C.persist(ctx,4,plan),/controlled/);locked=true;await A.rejects(C.persist(ctx,3,plan),/Pause/);locked=false;flip=true;await A.rejects(C.persist(ctx,3,plan),/Pause/);locked=false;flip=false;
 A.equal(writes.length,0);await C.persist(ctx,3,plan);A.equal(writes.length,1);A.equal(writes[0].coach.adc,8);A.equal(writes[0].coach.sup,2);A.equal(writes[0].studioCoachEnabled,true);A.deepEqual(writes[0].budget,source.budget);A.deepEqual(source,original);A.equal(g.salaryCap,99);
});
test('combat plan changes relative risk and focus, disabled and neutral plans are exact no-ops',()=>{
 const base={kill:[1,1,1,1,1],death:[1,1,1,1,1],assist:[.5,.5,.5,.5,.5]},p={enabled:true,coach:{...C.neutral(),adc:10,sup:1,adcJGL:9}},w=C.applyCombatPlan(base,p);
 A.ok(w.kill[3]>1&&w.death[3]>1);A.ok(w.kill[4]<1&&w.death[4]<1);A.ok(w.assist[3]>.5);A.equal(C.applyCombatPlan(base,{...p,enabled:false}),base);A.equal(C.applyCombatPlan(base,{enabled:true,coach:C.neutral()}),base);
 const equal=C.neutral();for(const k of C.keys)equal[k+'JGL']=10;A.deepEqual(C.applyCombatPlan(base,{enabled:true,coach:equal}),base);A.deepEqual(base,{kill:[1,1,1,1,1],death:[1,1,1,1,1],assist:[.5,.5,.5,.5,.5]});
});
test('seeded neutral and disabled plans match baseline; opt-in shifts participation without changing winners or objectives',async()=>{
 const {fixture}=await import('./benchmark-sim.mjs'),{runMatch}=await import('../src/js/worker/core/simBatch.mjs'),{pool,jobs}=fixture();let baseKills=0,planKills=0,baseDeaths=0,planDeaths=0;
 for(let i=0;i<120;i++){
  const raw=jobs()[i%27];raw.seed=3000+i;const baseline=runMatch(structuredClone(raw),pool);
  const neutral=structuredClone(raw);neutral.home.coachPlan={enabled:true,coach:C.neutral()};A.deepEqual(runMatch(neutral,pool),baseline);
  const disabled=structuredClone(raw);disabled.home.coachPlan={enabled:false,coach:{...C.neutral(),adc:10}};A.deepEqual(runMatch(disabled,pool),baseline);
  const active=structuredClone(raw);active.home.coachPlan={enabled:true,coach:{...C.neutral(),adc:10,sup:1,adcJGL:10,supJGL:1}};const result=runMatch(active,pool);A.deepEqual(result.matchFlow,baseline.matchFlow);
  for(let t=0;t<2;t++){for(const key of ['pts','fg','fga','pf','drb','tov','riftKills'])A.equal(result.team[t].stat[key],baseline.team[t].stat[key]);A.deepEqual(result.team[t].stat.ptsQtrs,baseline.team[t].stat.ptsQtrs);}
  baseKills+=baseline.team[0].player[3].stat.fg;planKills+=result.team[0].player[3].stat.fg;baseDeaths+=baseline.team[0].player[3].stat.fga;planDeaths+=result.team[0].player[3].stat.fga;
 }
 A.ok(planKills>baseKills);A.ok(planDeaths>baseDeaths);console.log('Coaching sample: carry kills',baseKills,'->',planKills,'deaths',baseDeaths,'->',planDeaths);
});
test('coaching plans produce identical serial and actual worker thread results',async()=>{
 const {fixture,NodeWorker}=await import('./benchmark-sim.mjs'),{createBatchRunner}=await import('../src/js/worker/core/simBatch.mjs'),{pool,jobs}=fixture();
 const make=()=>Array.from({length:12},(_,i)=>{const j=jobs()[i%27],h=j.home.id;j.home.id=i*2;j.away.id=i*2+1;j.game.gid=i;j.game.homeTid=j.home.id;j.game.awayTid=j.away.id;for(const d of j.game.champions.drafted)d.draft.tid=d.draft.tid===h?j.home.id:j.away.id;j.seed=500+i;j.home.coachPlan={enabled:true,coach:{...C.neutral(),mid:8,midJGL:9}};return j;});
 const serial=createBatchRunner({policy:'serial'}),parallel=createBatchRunner({policy:'parallel',WorkerClass:NodeWorker,limit:3});try{const a=await serial.run(make(),pool),b=await parallel.run(make(),pool);A.equal(b.mode,'parallel');A.deepEqual(a.results,b.results);}finally{serial.close();parallel.close();}
});
test('coaching UI save never writes global attributes; loader carries enabled plan and imports preserve coach',()=>{
 const read=p=>fs.readFileSync(p,'utf8'),ui=read('src/js/ui/views/GodMode2.js');A.match(ui,/saveTeamCoachPlan/);A.doesNotMatch(ui,/updateGameAttributes/);A.match(read('src/js/worker/core/game.js'),/coachPlan:Coaching.readPlan/);A.ok(read('src/js/worker/core/team.js').includes('coach: Coaching.normalizeCoach(tm.coach)'));A.match(read('src/js/worker/api/index.js'),/Coaching.persist/);const nav=require('../src/js/ui/components/renaissance.cjs');A.ok(nav.groups.find(g=>g[0]==='Club')[1].some(e=>e[0]==='godMode2'));A.ok(!nav.groups.find(g=>g[0]==='Commissioner')[1].some(e=>e[0]==='godMode2'));
});
