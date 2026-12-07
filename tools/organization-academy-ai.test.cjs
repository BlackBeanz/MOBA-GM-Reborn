'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/js/common/academyAffiliations.cjs'),F=require('../src/js/common/organizationAcademyAI.cjs');
const P=require('../src/editor/presets.js'),E=require('../src/editor/engine.js'),L=require('../src/editor/live-tournament.js'),D=require('../src/js/common/defaultLeagueTeams.cjs'),S=require('../src/js/ui/components/newLeagueSetup.cjs');
const parent={tid:0,did:0,cid:0,country:'NA',strategy:'rebuilding'},child={tid:1,parentTid:0,did:1,cid:0,country:'NA'},independent={tid:2,did:1,cid:0,country:'NA',strategy:'contending'},clubs=[parent,child,independent],season=2026;
const player=(pid,tid,pos,ovr,pot=ovr,age=24,amount=10)=>({pid,tid,pos,ratings:[{pos,ovr,pot,region:'NA'}],born:{year:season-age,loc:'NA'},contract:{amount,exp:2028}});
const senior=A.roles.map((r,i)=>player(i,0,r,70)),academy=A.roles.map((r,i)=>player(i+10,1,r,60,85,19)),other=A.roles.map((r,i)=>player(i+20,2,r,55));
const ready=p=>p.ratings.at(-1).ovr;
const rosters=new Map([[0,senior],[1,academy],[2,other]]);
const ctx={minimum:5,maximum:10,budget:100,cap:100,deadPayroll:0,region:'NA',localMinimum:3,birthRegion:true};
test('ownership groups ignore tier and preserve independent club authority',()=>{
 assert.deepEqual(F.groups(clubs,[1,2,0]),[[0,1],[2]]);
 assert.equal(F.snapshot(clubs,rosters,2,season,ready),null);
 assert.equal(A.controlled(independent,[0]),false);assert.equal(A.controlled(independent,[2]),true);
 assert.equal(A.linked(child,independent),false);
});
test('academy recruitment values succession potential and senior recruitment values real upgrades',()=>{
 const a={season,family:F.snapshot(clubs,rosters,1,season,ready)},s={season,family:F.snapshot(clubs,rosters,0,season,ready)};
 const young=player(100,-1,'MID',62,90,18),veteran=player(101,-1,'MID',62,62,29),star=player(102,-1,'MID',85,85,25);
 assert.ok(F.recruitAdjustment(young,academy,a,62)>F.recruitAdjustment(veteran,academy,a,62)+10);
 assert.ok(F.recruitAdjustment(veteran,senior,s,62)<0);assert.ok(F.recruitAdjustment(star,senior,s,85)>0);
 assert.equal(F.recruitAdjustment(young,other,{season},62),0);
});
test('valuable academy prospects receive retention priority even without a development slot',()=>{
 const s={season,family:F.snapshot(clubs,rosters,1,season,ready)};
 assert.ok(F.priorityProspect(academy[2],s));assert.ok(F.retainAdjustment(academy[2],s)>10);assert.equal(F.priorityProspect(academy[2],{season}),false);
});
test('parent can promote a genuine starter upgrade with a legal direct assignment',()=>{
 const p=player(33,1,'MID',86,92,20),a=[...academy,p];
 const move=F.bestAssignment(parent,child,senior,a,ctx,ctx,ready,season);
 assert.ok(move);assert.equal(move.pid,33);assert.equal(move.toTid,0);
 assert.ok(move.moves.some(m=>m.pid===33&&m.tid===0));
 assert.ok(!F.bestAssignment(parent,child,senior,a,{...ctx,budget:49},ctx,ready,season));
});
test('development demotion gives a blocked young senior reserve academy match exposure',()=>{
 const p=player(34,0,'MID',66,96,18),s=[...senior,p];
 // A blocked prospect should not displace an equally promising academy starter.
 const a=academy.map(q=>q.pos==='MID'?player(q.pid,1,'MID',60,60,27):q);
 const move=F.bestAssignment(parent,child,s,a,ctx,ctx,ready,season);
 assert.ok(move);assert.equal(move.pid,34);assert.equal(move.toTid,1);
 assert.equal(F.bestAssignment(parent,child,s,a,ctx,ctx,ready,season,new Set([34])),null);
});
test('without feasible moves, preserve existing squads and do not invent contracts',()=>{
 const before=JSON.stringify([senior,academy]);assert.equal(F.bestAssignment(parent,child,senior,academy,ctx,ctx,ready,season),null);
 assert.equal(JSON.stringify([senior,academy]),before);
});
const helpers={getTeamsNADefault:()=>Array.from({length:10},(_,tid)=>({tid,cid:0,did:0,country:'NA',region:'Old '+tid,name:'Old',abbrev:'T'+tid,pop:10-tid})),addPopRank:rows=>rows.map((t,i)=>({...t,popRank:i+1}))};
test('mixed Tier 2 preset contains playable independent organizations and separate tier qualification',()=>{
 const id='na-mixed-tier2',q=P.make(id),teams=D.forProject(helpers,0,0,q);A.index(teams);
 assert.equal(teams.length,20);assert.equal(teams.filter(t=>t.parentTid!=null).length,6);assert.equal(teams.filter(t=>t.did===1&&t.parentTid==null).length,4);assert.equal(new Set(teams.map(t=>t.abbrev)).size,20);
 const schedule=E.schedule(q,season,0,'Summer',teams);assert.equal(schedule.fixtures.length,180);assert.ok(schedule.fixtures.every(([a,b])=>teams[a].did===teams[b].did));
 const state={format:id,typeid:0,yearid:0,startingSeason:season,name:'Mixed test',tid:16,teams,champid:0,patchid:0,GMCoachid:0,difficulty:1,customize:'random',leagueFile:null};
 assert.equal(S.validate(state),null);assert.equal(S.payload(state)[2],16);assert.equal(S.selectedTeam(teams,10),0);
 const ranked=teams.map(t=>({...t,winp:t.did===1&&t.parentTid==null?1:.1})),rules=E.competitionSchedule(q,season,0,'Summer');
 const tier2=L.prepare(rules.pre[0],ranked).teams;assert.equal(tier2.length,6);assert.ok(tier2.every(t=>t.did===1));assert.equal(tier2.filter(t=>t.parentTid==null).length,4);
 const top=L.prepare(rules.post[0],ranked).teams;assert.ok(top.every(t=>t.did===0));
});
