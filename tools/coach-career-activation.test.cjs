'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
function harness({version=3,enabled=false,pool=null,busy=false,fail=false}={}){
 const g={studioProject:{matchEngineVersion:version},studioCoachCareerEnabled:enabled,studioCoachCareer:pool};
 const locks={gameSim:busy,newPhase:false};let calls=0;
 const lock={get:k=>locks[k],set:(k,v)=>{locks[k]=v;}};
 const league={setGameAttributes:async a=>Object.assign(g,a)};
 const startCoachSeason=async (g,idb,league,tid,opts)=>{calls++;A.equal(locks.newPhase,true);A.equal(opts.partial,true);A.equal(g.studioCoachCareerEnabled,true);if(fail)throw Error('initialization failed');g.studioCoachCareer={version:1,coaches:[{id:'coach'}]};};
 const src=fs.readFileSync('src/js/worker/api/index.js','utf8');
 const raw=src.slice(src.indexOf('const enableCoachCareers='),src.indexOf('const saveTeamCoachPlan ='));
 const run=new Function('g','lock','league','idb','PLAYER','startCoachSeason',raw+'\nreturn enableCoachCareers;')(g,lock,league,{}, {RETIRED:-3},startCoachSeason);
 return {run,g,locks,calls:()=>calls};
}
test('existing V3 save can enable and initialize coaches only once',async()=>{
 const h=harness();A.equal(await h.run(),true);A.equal(h.g.studioCoachCareerEnabled,true);A.equal(h.calls(),1);A.equal(h.locks.newPhase,false);A.equal(await h.run(),true);A.equal(h.calls(),1);
});
test('unsupported engines and busy simulation reject activation without mutations',async()=>{
 for(const opts of [{version:2},{busy:true}]){const h=harness(opts);await A.rejects(h.run());A.equal(h.calls(),0);A.equal(h.g.studioCoachCareerEnabled,false);}
});
test('failure restores enable flag and releases lock; empty coach pool may be repaired',async()=>{
 const h=harness({fail:true});await A.rejects(h.run(),/initialization failed/);A.equal(h.g.studioCoachCareerEnabled,false);A.equal(h.locks.newPhase,false);
 const repair=harness({enabled:true,pool:{version:1,coaches:[]}});await repair.run();A.equal(repair.calls(),1);
});
test('roster and coaching market expose activation even when coach careers are disabled',()=>{
 const roster=fs.readFileSync('src/js/ui/views/Roster.js','utf8'),market=fs.readFileSync('src/js/ui/views/CoachingMarket.js','utf8');
 A.match(roster,/Named coach careers are disabled/);A.match(market,/toWorker\('enableCoachCareers'\)/);A.match(market,/enabled&&initialized/);
});
