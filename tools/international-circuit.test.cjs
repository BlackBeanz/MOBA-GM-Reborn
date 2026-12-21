'use strict';
const test=require('node:test'),A=require('node:assert/strict'),E=require('../src/editor/engine.js'),L=require('../src/editor/live-tournament.js'),T=require('../src/editor/tournament.js'),C=require('../src/editor/international-circuit.js'),R=require('../src/js/common/representativeSelection.cjs');
const clubs=Array.from({length:32},(_,tid)=>({tid,cid:Math.floor(tid/8),did:Math.floor(tid/8)*2+(tid%8>=4?1:0),winp:(tid%4)/4}));
const sources=n=>Array.from({length:4},(_,i)=>({scope:'conference',conference:i,division:i*2,take:n/4}));
function finish(state){let ticks=0;while(!state.finished){if(++ticks>3000)throw Error('Bracket did not finish');const pending=T.pending(state);A.ok(pending.length);for(const m of pending){if(!T.pending(state).some(q=>q.id===m.id))continue;T.record(state,m.id,m.homeTid);}}return state;}
test('IPL-style 16-team and IEM-style 8-team and EWC-style 8-team templates complete on the actual runtime',()=>{
 for(const [kind,n] of [['ipl',16],['iem',8],['ewc',8]]){
 const config=C.make(kind,{sources:sources(n)}),cup=L.create(config,clubs,2030,'Summer',[],0,'post');
 A.equal(cup.state.teams.length,n);A.ok(cup.state.teams.every(c=>c.did%2===0));
 finish(cup.state);A.equal(cup.state.qualified.length,1);
 A.equal(new Set(L.placements(cup)).size,L.placements(cup).length);
 A.ok(cup.state.games<=L.estimate(config.plan,n));
 if(kind==='iem'){A.equal(cup.state.history[0].qualified.length,4);A.equal(cup.state.history[0].type,'graph');}
 if(kind==='ewc')A.equal(cup.state.history[0].rounds.at(-1).matches.at(-1).bestOf,5);
 }
});
test('calendar insertion preserves original project and compiles after existing championships',()=>{
 const p=E.makeProfile('double',2020,9999,'Circuit','circuit'),project={version:22,name:'Circuit',profiles:[p]},before=JSON.stringify(project),config=C.make('ewc',{sources:sources(8)});
 const out=C.insert(project,'circuit','springPlayoffs',config);
 A.equal(JSON.stringify(project),before);A.deepEqual(E.validate(out),[]);
 A.equal(E.competitionSchedule(out,2030,6,'Spring').post[0].competitionId,config.competitionId);
 A.throws(()=>C.insert(out,'circuit','springPlayoffs',config),/Duplicate/);
 A.throws(()=>C.make('ewc',{sources:[{scope:'conference',conference:0,take:8}]}),/division-specific/);
 A.throws(()=>C.make('iem',{sources:sources(16)}),/exactly 8/);
});
const p=(pid,tid,pos,ovr,country='Canada',loc='EU')=>({pid,tid,born:{country,loc},ratings:[{pos,ovr}],injury:{type:'Healthy',gamesRemaining:0}});
test('national selection uses recorded country rather than league region; regional uses current club conference',()=>{
 const clubs=[{tid:0,cid:3},{tid:1,cid:4}];
 const players=R.roles.map((r,i)=>p(i,i%2,r,75));
 players.push(p(10,0,'MID',99,'France','EU'),p(11,-1,'TOP',100),{...p(12,0,'TOP',99),injury:{type:'Broken Wrist',gamesRemaining:3}});
 const before=JSON.stringify(players),n=R.select(players,clubs,{mode:'national',keys:['Canada','France']});
 A.equal(n[0].eligible,true);A.deepEqual(n[0].starters.map(s=>s.pid),[0,1,2,3,4]);A.equal(n[1].eligible,false);
 A.equal(R.select(players,clubs,{mode:'regional',keys:[3]})[0].eligible,false);
 A.equal(JSON.stringify(players),before);
});
test('role feasibility prevents star picks blocking club cap; incomplete countries are explicit',()=>{
 const clubs=[{tid:0,cid:0},{tid:1,cid:0},{tid:2,cid:0}],players=[p(0,0,'TOP',99),p(1,1,'TOP',70),p(2,0,'JGL',85),p(3,0,'MID',85),p(4,1,'ADC',80),p(5,2,'SUP',80)];
 const [entry]=R.select(players,clubs,{mode:'regional',keys:[0],perClub:2});
 A.equal(entry.eligible,true);A.deepEqual(entry.starters.map(s=>s.pid),[1,2,3,4,5]);
 A.equal(R.select(players,clubs,{mode:'regional',keys:[0],perClub:1})[0].eligible,false);
 A.throws(()=>R.select([...players,players[0]],clubs,{mode:'national'}),/Duplicate player/);
});

test('representative preview is read-only and strips internal strength before reaching UI',async()=>{
 const fs=require('node:fs'),src=fs.readFileSync('src/js/worker/views/studioCompetitions.js','utf8').replace(/^import .*;$/gm,'').replace(/export default[\s\S]*$/,'');
 const players=R.roles.map((r,i)=>p(i,i%3,r,75)),clubs=[{tid:0,cid:1,region:'A'},{tid:1,cid:1,region:'B'},{tid:2,cid:1,region:'C'}];
 let reads=0;const g={studioProject:{matchEngineVersion:3},confs:[{cid:1,name:'Region A'}]};
 const idb={cache:{teams:{getAll:async()=>{reads++;return clubs;}},players:{indexGetAll:async()=>{reads++;return players;}}}};
 const run=new Function('g','idb','Representatives','Relay','Identity',src+'\nreturn representativePreview;')(g,idb,R,require('../src/js/common/regionalRelay.cjs'),require('../src/js/common/representativeIdentity.cjs'));
 const out=await run({},['firstRun'],{});A.equal(out.representativePreview.regional[0].label,'Region A');A.equal(out.representativePreview.regional[0].eligible,true);A.equal(out.representativePreview.regional[0].strength,undefined);A.equal(out.representativePreview.national[0].starters[0].club,'A');
 A.equal(await run({},[],out),undefined);A.deepEqual(await run({split:'Winter'},['firstRun'],{}),{representativePreview:null});A.equal(reads,2);
});
