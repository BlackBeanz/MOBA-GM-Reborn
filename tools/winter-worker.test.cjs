'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),E=require('../src/editor/engine.js'),P=require('../src/editor/presets.js');
const mod=import('../src/js/worker/core/winterWorker.mjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const teams=[{tid:0,cid:0,did:0},{tid:1,cid:0,did:0},{tid:2,cid:1,did:1},{tid:3,cid:1,did:1}];
const profile=P.make('worlds-2019').profiles[0];profile.winterDraft=E.makeWinterDraft(teams);
async function fixture(){
 const {createWinterWorker}=await mod,g={lid:1,season:2026},store=new Map();let flushes=0,locked=true,failFlush=false,failSim=false;
 const cache={gameAttributes:{get:async key=>store.has(key)?copy(store.get(key)):undefined},flush:async()=>{if(failFlush)throw Error('disk failed');flushes++;}};
 const league={setGameAttributes:async attrs=>{for(const [key,value] of Object.entries(attrs)){store.set(key,{key,value:copy(value)});g[key]=copy(value);}}};
 const args={g,cache,league,ownsLock:()=>locked,loadTeams:async fixtures=>({teams:Object.fromEntries(teams.map(t=>[t.tid,{id:t.tid}])),pool:{}}),setDraftOrder:async()=>[],runBatch:async jobs=>{if(failSim)throw Error('sim failed');return {results:jobs.map(({game,seed})=>({gid:game.gid,team:[game.homeTid,game.awayTid].map((id,i)=>({id,stat:{pts:Number(i===seed%2)}}))}))};}};
 return {g,store,create:()=>createWinterWorker(args),get flushes(){return flushes;},lock:v=>locked=v,failFlush:v=>failFlush=v,failSim:v=>failSim=v};
}
test('career adapter persists and resumes each Winter stage without invoking native annual actions',async()=>{
 const h=await fixture();let w=h.create(),s=await w.start(profile,teams);A.equal(s.stage,'regular');A.equal(h.flushes,1);
 await A.rejects(w.start(profile,teams),/already exists/);
 h.failSim(true);await A.rejects(w.playDay(),/sim failed/);A.equal(h.flushes,1);h.failSim(false);
 for(let i=0;i<100&&['regular','regional','invitational'].includes(s.stage);i++){w=h.create();s=await w.playDay();}
 A.equal(s.stage,'break');A.equal(s.regularGames,2);A.equal(s.competitions.length,3);
 s=await h.create().advanceManagement(7);A.equal(s.stage,'ready');s=await h.create().finish();A.deepEqual(s.handoff,{year:2026,split:'Spring'});A.equal(h.g.season,2026);
 A.deepEqual([...h.store.keys()],['studioWinterCheckpoint']);
 h.g.season=2027;A.equal((await h.create().start(profile,teams)).regularGames,0);
});
test('adapter requires lock and rejects concurrent operations, stale league and failed checkpoint writes',async()=>{
 const h=await fixture(),w=h.create();h.lock(false);await A.rejects(w.start(profile,teams),/lock/);h.lock(true);
 await w.start(profile,teams);
 const first=w.playDay();await A.rejects(w.playDay(),/already in progress/);await first;
 h.failFlush(true);await A.rejects(w.playDay(),/disk failed/);await A.rejects(w.read(),/reload/);
 h.g.lid=2;const old=h.create();h.g.lid=3;await A.rejects(old.read(),/lock/);
});
