const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/editor/engine.js');
const imports=Promise.all([import('../src/js/worker/core/matchAttributes.mjs'),import('../src/js/worker/core/matchEngine.mjs'),import('../src/js/worker/core/simBatch.mjs'),import('./benchmark-sim.mjs'),import('./match-calibration.mjs')]);
test('competition tuning validates identifiers, bounds and inheritance',()=>{
 const p=E.makeProject();p.matchEngineVersion=3;p.matchTuning={default:{statScale:.9,killRate:1},tiers:{2:{killRate:1.2,farmRate:.85},1000000:{statScale:1}},divisions:{3:{farmRate:.92}},competitions:{'academy-cup':{killRate:1.4}}};
 assert.deepEqual(E.validate(p),[]);
 const a={tier:2,did:3},b={tier:2,did:4},premier={tier:1,did:1};
 assert.equal(E.resolveMatchTuning(p.matchTuning,a,b).farmRate,.85);
 assert.equal(E.resolveMatchTuning(p.matchTuning,a,a).farmRate,.92);
 assert.equal(E.resolveMatchTuning(p.matchTuning,a,premier).killRate,1);
 assert.equal(E.resolveMatchTuning(p.matchTuning,a,premier,'academy-cup').killRate,1.4);
 assert.equal(E.resolveMatchTuning(p.matchTuning,a,a,'academy-cup').statScale,.9);
 assert.equal(E.resolveMatchTuning(null,a,b).statScale,1);
 for(const bad of [{default:{statScale:0}},{tiers:{2:{killRate:'1'}}},{default:{foo:1}},{divisions:{1000:{farmRate:1}}},{tiers:{'02':{farmRate:1}}},{competitions:{'bad id':{killRate:1}}}])assert.throws(()=>E.validateMatchTuning(bad),/Invalid/);
});
test('attribute projection uses OVR for missing fields without mutating input',async()=>{
 const [{playerAttributes,stagePower}]=await imports;
 const p={ovr:55,gameplayAttributes:{laning:90,farming:70}};
 const a=playerAttributes(p);
 assert.equal(a.mechanics,55);assert.equal(a.laning,90);assert.equal(a.farming,70);
 assert.ok(stagePower(a,0)>stagePower(a,2));
 assert.deepEqual(p,{ovr:55,gameplayAttributes:{laning:90,farming:70}});
});
test('V3 stages reconcile gold, farm, combat, objectives and tower path',async()=>{
 const [, {teamGold}, {runMatch}, {fixture}, {measure}]=await imports;
 const {pool,jobs}=fixture(),rows=[];
 for(let i=0;i<270;i++){
  const job=jobs()[i%27];job.seed=123456+i*104729;job.game.gid=i;job.game.matchEngineVersion=3;
  job.captureReplay=i===0;
  const r=runMatch(job,pool),s=r.team.map(t=>t.stat),m=r.matchFlow.minutes;
  assert.equal(r.matchFlow.engineVersion,3);
  assert.ok(m>=16&&m<=65);
  assert.equal(s[0].fg,s[1].fga);assert.equal(s[1].fg,s[0].fga);
  assert.equal(s[0].pts+s[1].pts,1);
  assert.ok(s[0].drb+s[1].drb<=Math.floor(m/5));
  assert.ok(s[0].tov+s[1].tov<=(m<20?0:Math.floor((m-20)/6)+1));
  assert.ok(s[0].riftKills+s[1].riftKills<=2);
  assert.equal(s[0].firstBlood+s[1].firstBlood,Number(s[0].fg+s[1].fg>0));
  for(let t=0;t<2;t++){
   const a=s[t],q=a.ptsQtrs,cs=r.team[t].player.slice(0,5).map(p=>p.stat.tp);
   assert.equal(q[0]+q[1]+q[2]+q[4],a.pf);
   assert.ok(a.pf>=0&&a.pf<=11);assert.equal(q[4],a.pts*2);if(a.pts)assert.ok(a.pf>=5);
   assert.equal(a.oppTw,s[1-t].pf);
   assert.ok(Math.abs(a.trb*1000-teamGold(m,cs,a.fg,a.pf,a.drb,a.tov,a.riftKills))<.02);
  }
  rows.push(r);
 }
 const report=measure(rows);
 assert.deepEqual(report.issues,[]);assert.equal(report.engineVersions[3],270);
 assert.equal(report.winner_behind_at_15.n,270);assert.equal(report.team_metrics.golddiffat15.n,540);
 assert.equal(report.team_metrics.totalgold.n,540);assert.ok(rows[0].playByPlay.length);
});
test('stat scale changes generated kill and farm volume and explicit attributes affect wins',async()=>{
 const [{attributeNames},, {runMatch}, {fixture}]=await imports;
 const {pool,jobs}=fixture();
 function sample(scale,boost=false){let kills=0,cs=0,wins=0;
  for(let i=0;i<135;i++){
   const j=jobs()[i%27];j.seed=76543+i*104729;j.game.matchEngineVersion=3;j.game.matchTuning={statScale:scale};
   if(boost)for(const t of [j.home,j.away])for(const p of t.player)p.gameplayAttributes=Object.fromEntries(attributeNames.map(k=>[k,t===j.home?80:35]));
   const r=runMatch(j,pool);kills+=r.team[0].stat.fg+r.team[1].stat.fg;cs+=r.team[0].stat.tp+r.team[1].stat.tp;wins+=r.team[0].stat.pts;
  }return {kills,cs,wins};
 }
 const low=sample(.8),high=sample(1.2);
 assert.ok(high.kills>low.kills*1.25);assert.ok(high.cs>low.cs*1.25);
 assert.ok(sample(1,true).wins>108);
});
test('V3 uses the same results in serial, parallel and replay mode',async()=>{
 const [,,{createBatchRunner,runMatch},{fixture,NodeWorker}]=await imports;
 const {pool,jobs}=fixture(),make=()=>jobs().map(j=>{j.game.matchEngineVersion=3;j.game.matchTuning={statScale:.9,killRate:1.2};return j;});
 const serial=createBatchRunner({policy:'serial'}),parallel=createBatchRunner({WorkerClass:NodeWorker,policy:'parallel',limit:2,threshold:8,timeout:15000});
 try{
  const a=await serial.run(make(),pool),b=await parallel.run(make(),pool);assert.equal(b.mode,'parallel');assert.deepEqual(a.results,b.results);
  const job=make()[0];job.captureReplay=true;const replay=runMatch(job,pool);delete replay.playByPlay;const baseline={...a.results[0]};delete baseline.playByPlay;assert.deepEqual(replay,baseline);
 }finally{serial.close();parallel.close();}
});
