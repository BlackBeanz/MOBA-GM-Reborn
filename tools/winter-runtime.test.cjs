'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),P=require('../src/editor/presets.js'),E=require('../src/editor/engine.js'),L=require('../src/editor/live-tournament.js');
const runtime=import('../src/js/worker/core/winterRuntime.mjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const teams=P.sampleTeams('worlds-2019');
function profile(roster=teams){const p=P.make('worlds-2019').profiles[0];p.winterDraft=E.makeWinterDraft(roster);return p;}
const result=({homeTid,awayTid},revision=0,players=false)=>{const winner=(homeTid*31+awayTid*17+revision)%3?homeTid:awayTid;return {team:[homeTid,awayTid].map(id=>({id,stat:{pts:Number(id===winner)},...(players?{player:Array.from({length:5},(_,i)=>({id:id*10+i,userID:'P'+id+'-'+i,pos:['TOP','JGL','MID','ADC','SUP'][i],stat:{gs:1,fg:1,fga:1,fgp:2,min:30,tp:100,champPicked:'C'+i}}))}:{})}))};};
test('Winter runs all 116 clubs, resumes through every phase, and hands off without a year change',async()=>{
 const W=await runtime,p=profile(),start=W.createWinter(p,teams,2026);
 let s=start,steps=0,seen=new Set(),regional=0,international=0;
 while(['regular','regional','invitational'].includes(s.stage)){
  A.ok(++steps<500);seen.add(s.stage);
  const q=W.pending(s),ids=q.fixtures.flatMap(m=>[m.homeTid,m.awayTid]);
  A.equal(new Set(ids).size,ids.length);
  const results=q.fixtures.map(m=>result(m,q.revision,true));
  const next=W.recordDay(s,q.revision,results);
  if(s.stage==='regional')regional+=results.length;
  if(s.stage==='invitational')international+=results.length;
  if(steps%3===0)A.deepEqual(W.recordDay(copy(s),q.revision,results),next);
  s=copy(next);
 }
 A.deepEqual([...seen],['regular','regional','invitational']);
 A.equal(s.stage,'break');A.equal(s.regularResults.length,470);A.equal(s.records.reduce((n,r)=>n+r.won,0),470);A.equal(s.records.reduce((n,r)=>n+r.lost,0),470);
 A.equal(s.telemetry.games,470);A.equal(s.telemetry.players.reduce((n,r)=>n+r.games,0),4700);
 A.equal(s.ledger.length,14);A.equal(s.ledger.reduce((n,r)=>n+r.games,0),regional+international);
 const invitational=s.archive.find(e=>L.identity(e)===s.international.competitionId);
 A.equal(invitational.state.teams.length,5);
 for(const q of invitational.qualification){const src=s.archive.find(e=>L.identity(e)===q.source.sourceId);A.deepEqual(q.tids,L.placements(src).slice(0,1));}
 A.equal(start.regularResults.length,0);A.equal(start.revision,0);
 s=W.advanceBreak(s,s.revision,3);A.equal(s.breakRemaining,4);s=W.advanceBreak(copy(s),s.revision,4);A.equal(s.stage,'ready');
 s=W.finishWinter(s,s.revision);A.deepEqual(W.summary(s).handoff,{year:2026,split:'Spring'});
 A.throws(()=>W.finishWinter(s,s.revision),/unavailable/);
 A.equal(W.createWinter(p,teams,2027).records.reduce((n,r)=>n+r.won+r.lost,0),0);
});
test('rejected and stale matchdays do not mutate checkpoints; incomplete telemetry is not fabricated',async()=>{
 const W=await runtime,s=W.createWinter(profile(),teams,2026),q=W.pending(s),results=q.fixtures.map(m=>result(m));
 const before=copy(s);
 A.throws(()=>W.recordDay(s,q.revision,results.slice(1)),/Incomplete/);
 A.throws(()=>W.recordDay(s,q.revision,[results[0],...results.slice(0,-1)]),/duplicate/);
 const tied=copy(results);tied[0].team.forEach(t=>t.stat.pts=1);A.throws(()=>W.recordDay(s,q.revision,tied),/tied/);
 A.deepEqual(s,before);
 const next=W.recordDay(s,q.revision,results);A.throws(()=>W.recordDay(next,q.revision,results),/Stale/);
 A.equal(next.telemetry.games,0);A.equal(next.telemetry.players.length,0);
 A.throws(()=>W.advanceBreak(next,next.revision),/unavailable/);
});
test('worker adapter persists only valid batches and carries the expected revision',async()=>{
 const W=await runtime,s=W.createWinter(profile(),teams,2026);let saved=copy(s),writes=0;
 const commit=async(next,rev)=>{A.equal(saved.revision,rev);saved=copy(next);writes++;};
 await A.rejects(W.runDay(s,{simulate:async()=>{throw Error('sim failed');},commit}),/sim failed/);
 await A.rejects(W.runDay(s,{simulate:async()=>[],commit}),/Incomplete/);
 A.equal(writes,0);
 const next=await W.runDay(s,{simulate:async q=>q.fixtures.map(m=>result(m,q.revision)),commit});
 A.deepEqual(saved,next);A.equal(writes,1);
 await A.rejects(W.runDay(s,{simulate:async q=>q.fixtures.map(m=>result(m)),commit}));
 A.equal(writes,1);
});
test('Winter accepts actual aggregate simulator output and retains observed starter statistics',async()=>{
 const W=await runtime,{createFastPool,simulateFast}=await import('../src/js/worker/core/fastSim.mjs');
 const fs=require('node:fs'),source=fs.readFileSync('src/js/worker/core/draft.js','utf8').replace(/\r\n/g,'\n');
 const order=new Function(source.slice(source.indexOf('async function setDraftOrder('),source.indexOf('/**\n * Simulate draft picks until')).replace('conditions: Conditions','conditions')+'\nreturn setDraftOrder;')();
 const roles=['TOP','JGL','MID','ADC','SUP'],stats=()=>Object.fromEntries('gs min fg fga fgp tp trb pf pts oppTw drb tov riftKills firstBlood stl ft fta courtTime'.split(' ').map(k=>[k,0]));
 const champions=Array.from({length:140},(_,i)=>({name:'C'+i,nameReal:'Champion '+i,hid:i,ratings:{early:.5,synergy:{},counter:{}}}));
 const pool=createFastPool(champions,champions.map((c,i)=>({champion:c.name,cpid:i,rank:.5,role:roles[i%5]})));
 const club=id=>({id,stat:{...stats(),ptsQtrs:[]},player:Array.from({length:5},(_,i)=>({id:id*10+i,pos:roles[i],ovr:60,injury:{type:'Healthy'},stat:stats(),champions:champions.map(c=>({name:c.name,skill:50}))}))});
 const roster=[{tid:0,cid:0,did:0},{tid:1,cid:0,did:0},{tid:2,cid:1,did:1},{tid:3,cid:1,did:1}];
 let s=W.createWinter(profile(roster),roster,2026),seed=123,gid=0;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 s=await W.runDay(s,{simulate:async q=>Promise.all(q.fixtures.map(async f=>{const game={gid:gid++,...f};game.champions={drafted:await order([],game)};return simulateFast(game,club(f.homeTid),club(f.awayTid),pool,rng);})),commit:async()=>{}});
 A.equal(s.stage,'regional');A.equal(s.telemetry.games,2);A.equal(s.telemetry.players.length,20);
 A.equal(s.telemetry.players.reduce((n,r)=>n+r.kills-r.deaths,0),0);
});
