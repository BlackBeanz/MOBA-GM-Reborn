'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),R=require('../src/js/common/liveMatchReplay.cjs'),M=require('../src/js/common/matchAnalysis.cjs');
function box(result){const teams=result.team.map(t=>({...t.stat,tid:t.id,ban:t.ban,players:t.player.map(p=>({...p.stat,pid:p.id,name:p.name,pos:p.posPlayed||p.pos}))}));const w=teams[0].pts>teams[1].pts?0:1;return {gid:result.gid,teams,won:{tid:teams[w].tid},lost:{tid:teams[1-w].tid},matchFlow:result.matchFlow};}
const close=(a,b,label='')=>A.ok(Math.abs(a-b)<1e-7,label+': expected '+a+' to equal '+b);
test('watched aggregate matches replay exact draft, combat, objectives and economy, without changing seeded outcomes',async()=>{
 const {fixture}=await import('./benchmark-sim.mjs'),{runMatch}=await import('../src/js/worker/core/simBatch.mjs'),{pool,jobs}=fixture();
 for(let i=0;i<80;i++){
  const job=jobs()[i%27];job.seed=9000+i;const normal=runMatch(structuredClone(job),pool);
  A.equal(normal.playByPlay,undefined);const watched=runMatch({...structuredClone(job),captureReplay:true},pool);
  A.deepEqual({...watched,playByPlay:undefined},normal);
  const events=watched.playByPlay;A.ok(events.length>40&&events.length<2000);const final=box(watched),b=R.initialize(final,events),telemetry=M.createTelemetry();let cursor=0,feed=[];
  while(cursor<events.length){const step=R.advance(b,events,cursor,{maxEvents:37,stopAtText:false,telemetry});A.ok(step.cursor>cursor);cursor=step.cursor;feed.push(...step.feed);}
  const combat=feed.filter(e=>e.kind==='combat');A.match(combat[0].text,/First blood/);A.equal(combat.length,final.teams[0].fg+final.teams[1].fg);
  const times=feed.map(e=>M.seconds(e.time));A.ok(times.every((v,i)=>i===0||v>=times[i-1]));
  for(let t=0;t<2;t++){const a=b.teams[t],z=final.teams[t];A.equal(z.oppTw,final.teams[1-t].pf);A.deepEqual(a.ban,z.ban);A.deepEqual(a.ptsQtrs,z.ptsQtrs);for(const key of ['fg','fga','fgp','pf','oppTw','drb','tov','riftKills','tp','trb','min','firstBlood'])close(a[key],z[key],'team '+t+' '+key+' seed '+job.seed);for(let p=0;p<5;p++){A.equal(a.players[p].champPicked,z.players[p].champPicked);for(const key of ['fg','fga','fgp','pf','oppTw','drb','tov','riftKills','tp','trb','min','firstBlood'])close(a.players[p][key],z.players[p][key],'team '+t+' player '+p+' '+key+' seed '+job.seed);}}
  A.ok(telemetry.gold.length>1);close(telemetry.gold.at(-1).value,final.teams[0].trb-final.teams[1].trb);A.deepEqual(telemetry.lanes,[{},{}]);A.equal(b.won,undefined);A.deepEqual(R.finalize(b,final).won,final.won);
 }
});
test('capture streams survive real worker transport and only requested match is captured',async()=>{
 const {fixture,NodeWorker}=await import('./benchmark-sim.mjs'),{createBatchRunner}=await import('../src/js/worker/core/simBatch.mjs'),{pool,jobs}=fixture();
 const make=()=>jobs().map((j,i)=>({...j,...(i===3?{captureReplay:true}:{})}));
 const s=createBatchRunner({policy:'serial'}),p=createBatchRunner({policy:'parallel',WorkerClass:NodeWorker,limit:3});try{const a=await s.run(make(),pool),b=await p.run(make(),pool);A.equal(b.mode,'parallel');A.deepEqual(a.results,b.results);A.deepEqual(b.results.filter(r=>r.playByPlay).map(r=>r.gid),[3]);}finally{s.close();p.close();}
});
test('watch routing occurs after common save path, carries mode, and does not fabricate lane tracking',()=>{
 const read=p=>fs.readFileSync(p,'utf8'),g=read('src/js/worker/core/game.js'),a=g.indexOf('await cbSaveResults(results);'),r=g.indexOf("helpers.leagueUrl(['live_game'])");
 A.ok(a>=0&&r>a);A.match(g,/if\(game.gid===gidPlayByPlay\)job.captureReplay=true/);A.match(g,/fromAction:true,gidPlayByPlay:watched.gid/);A.match(g,/studioCup.saveDay/);A.match(read('src/js/ui/processInputs.js'),/obj.replayMode = ctx.bbgm.replayMode/);A.match(read('src/js/worker/views/liveGame.js'),/replayMode:inputs.replayMode/);A.ok(read('src/js/ui/components/MatchWorkspace.js').includes('telemetry&&!estimated?<ObjectiveMap'));
});
