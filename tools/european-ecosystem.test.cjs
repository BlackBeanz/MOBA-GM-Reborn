'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/editor/presets.js'),E=require('../src/editor/engine.js'),L=require('../src/editor/live-tournament.js'),T=require('../src/editor/tournament.js'),Eco=require('../src/editor/ecosystem.js');
const D=require('../src/js/common/defaultLeagueTeams.cjs'),A=require('../src/js/common/academyAffiliations.cjs'),Setup=require('../src/js/ui/components/newLeagueSetup.cjs'),Market=require('../src/js/common/transferCalibration.cjs');
const helpers={getTeamsEUDefault:()=>Array.from({length:10},(_,tid)=>({tid,cid:0,did:0,country:'EU',region:'Base '+tid,name:'Base',abbrev:'EU'+tid,pop:10-tid})),addPopRank:rows=>{const sorted=rows.slice().sort((a,b)=>b.pop-a.pop);return rows.map(t=>({...t,popRank:sorted.indexOf(t)+1}));}};
const id='eu-regional-ecosystem',q=P.make(id),teams=D.forProject(helpers,-1,0,q),year=2026;
test('European roster and preview share topology; independent ERL clubs are selectable',()=>{
 assert.equal(teams.length,34);assert.equal(teams.filter(t=>t.parentTid==null).length,26);assert.equal(teams.filter(t=>t.parentTid!=null).length,8);assert.equal(new Set(teams.map(t=>t.abbrev)).size,34);A.index(teams);
 assert.deepEqual(teams.map(t=>[t.tid,t.did,t.parentTid]),P.sampleTeams(id).map(t=>[t.tid,t.did,t.parentTid]));
 assert.equal(teams.filter(t=>t.did===0).length,10);
 for(let did=1;did<=4;did++){const rows=teams.filter(t=>t.did===did);assert.equal(rows.length,6);assert.equal(rows.filter(t=>t.parentTid!=null).length,2);assert.ok(rows.every(t=>t.country==='EU'));}
 const state={format:id,typeid:-1,yearid:0,startingSeason:year,name:'European test',tid:12,teams,champid:0,patchid:0,GMCoachid:0,difficulty:1,customize:'random',leagueFile:null};
 assert.equal(Setup.validate(state),null);assert.equal(Setup.payload(state)[2],12);assert.equal(Setup.selectedTeam(teams,10),0);
 assert.throws(()=>Eco.projectTeams(q.profiles[0].leagueDesign,teams.map(t=>t.tid===10?{...t,parentTid:null}:t)),/affiliations/);
});
test('210 domestic fixtures and six championships complete; Masters takes exactly four sets of finalists',()=>{
 const schedule=E.schedule(q,year,0,'Summer',teams),rules=E.competitionSchedule(q,year,0,'Summer');
 assert.equal(schedule.fixtures.length,210);assert.ok(schedule.fixtures.every(([a,b])=>teams[a].did===teams[b].did));
 const archive=[],ranked=teams.map(t=>({...t,winp:t.did===0?.1:(t.tid%6)/6}));let seed=12345;
 const draw=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(const [order,r] of [...rules.pre,...rules.post].entries()){
  const cup=L.create(r,ranked,year,'Summer',archive,order);
  const ids=cup.state.teams.map(t=>t.tid);
  if(r.competitionId==='summer-european-masters'){
   assert.equal(ids.length,8);
   assert.deepEqual(ids.slice().sort((a,b)=>a-b),archive.flatMap(c=>L.overallPlacements(c).slice(0,2)).sort((a,b)=>a-b));
   for(let did=1;did<=4;did++)assert.equal(ids.filter(t=>teams[t].did===did).length,2);
  }else if(r.competitionId==='senior-championship'){assert.equal(ids.length,6);assert.ok(ids.every(t=>teams[t].did===0));}
  else{assert.equal(ids.length,4);assert.equal(new Set(ids.map(t=>teams[t].did)).size,1);assert.ok(ids.every(t=>teams[t].did>0));}
  let steps=0;while(!cup.state.finished){const m=T.pending(cup.state)[0];assert.ok(m&&++steps<10000);T.record(cup.state,m.id,draw()<.5?m.homeTid:m.awayTid);}
  archive.push(cup);
 }
 assert.equal(archive.length,6);
});
const player=(pid,pos,ovr)=>({pid,pos,ratings:[{pos,ovr}]});
test('scouting ranks genuine lower-tier upgrades without selecting affiliates or locked players',()=>{
 const buyer={tid:0,tier:1,roster:[player(1,'MID',50),player(2,'TOP',60)]};
 const targets=Market.tierTargets(buyer,[{tid:10,tier:2,affiliate:true,roster:[player(3,'MID',99)]},{tid:12,tier:2,roster:[player(4,'MID',70),player(5,'TOP',62),player(6,'MID',95)]},{tid:1,tier:1,roster:[player(7,'MID',90)]}],p=>p.pid===6);
 assert.deepEqual(targets,[{tid:12,pid:4,role:'MID',gain:20}]);assert.deepEqual(Market.tierTargets({...buyer,tier:2},[]),[]);
});
test('credible higher-tier starting opportunity increases contract mobility without forcing a departure',()=>{
 const input={ambition:'competition',starter:true,winRate:.5,incumbentSalary:30000,alternativeSalary:30000,alternativeStarter:true};
 const old=Market.exitChance(input),higher=Market.exitChance({...input,incumbentTier:2,alternativeTier:1});
 assert.ok(higher>old&&higher<=.4);
 assert.equal(Market.exitChance({...input,incumbentTier:2,alternativeTier:1,alternativeStarter:false}),old);
 assert.equal(Market.exitChance({...input,incumbentTier:2,alternativeTier:2}),old);
});
