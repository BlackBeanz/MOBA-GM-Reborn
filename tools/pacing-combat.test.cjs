const test=require('node:test'),assert=require('node:assert/strict');
const imports=Promise.all([import('../src/js/worker/core/pacingCombat.mjs'),import('../src/js/worker/core/simBatch.mjs'),import('./benchmark-sim.mjs'),import('./match-calibration.mjs')]);
test('pacing is bounded, deterministic, and permits long games and wins with fewer kills',async()=>{
 const [{pacingCombat},{seededRandom}]=await imports;
 const stages={winner:0,mid:7,late:10};
 const a=seededRandom(77),b=seededRandom(77);
 let long=0,short=0,fewer=0;
 for(let i=0;i<10000;i++){
  const r=pacingCombat(stages,a);assert.deepEqual(r,pacingCombat(stages,b));
  assert.ok(r.minutes>=16&&r.minutes<=65);
  assert.ok(r.kills.every(k=>Number.isInteger(k)&&k>=1));
  assert.ok(r.kills.reduce((s,k)=>s+k,0)<=95);
  long+=Number(r.minutes>40);short+=Number(r.minutes<24);fewer+=Number(r.kills[0]<r.kills[1]);
 }
 assert.ok(long>0&&short>0&&fewer>0);
});
test('legacy remains unchanged when explicitly selected; V2 preserves game and combat integrity',async()=>{
 const [, {runMatch}, {fixture}, {measure}]=await imports;
 const {pool,jobs}=fixture();
 const original=jobs()[0],v1=jobs()[0],v2=jobs()[0];
 v1.game.matchEngineVersion=1;v2.game.matchEngineVersion=2;v2.captureReplay=true;
 const legacy=runMatch(original,pool),explicit=runMatch(v1,pool),result=runMatch(v2,pool);
 assert.deepEqual(legacy,explicit);assert.equal(result.matchFlow.engineVersion,2);
 assert.equal(legacy.matchFlow.engineVersion,undefined);
 assert.equal(result.team.find(t=>t.stat.pts===1).id,legacy.team.find(t=>t.stat.pts===1).id);
 assert.equal(result.team[0].stat.fg,result.team[1].stat.fga);
 assert.equal(result.team[1].stat.fg,result.team[0].stat.fga);
 assert.equal(result.team.reduce((n,t)=>n+t.player.reduce((m,p)=>m+p.stat.firstBlood,0),0),1);
 assert.ok(result.playByPlay.length>0);assert.deepEqual(measure([result]).issues,[]);
});
test('seeded experimental games produce identical serial and worker results',async()=>{
 const [, {createBatchRunner}, {fixture,NodeWorker}]=await imports;
 const {pool,jobs}=fixture(),make=()=>jobs().map(j=>{j.game.matchEngineVersion=2;return j;});
 const serial=createBatchRunner({policy:'serial'}),parallel=createBatchRunner({WorkerClass:NodeWorker,policy:'parallel',limit:2,threshold:8,timeout:15000});
 try{
  const a=await serial.run(make(),pool),b=await parallel.run(make(),pool);
  assert.equal(b.mode,'parallel');assert.deepEqual(a.results,b.results);
 }finally{serial.close();parallel.close();}
});
