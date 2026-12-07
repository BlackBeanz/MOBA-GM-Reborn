'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/editor/presets.js'),E=require('../src/editor/engine.js'),L=require('../src/editor/live-tournament.js'),T=require('../src/editor/tournament.js'),Eco=require('../src/editor/ecosystem.js');
const D=require('../src/js/common/defaultLeagueTeams.cjs'),A=require('../src/js/common/academyAffiliations.cjs'),Setup=require('../src/js/ui/components/newLeagueSetup.cjs');
const countries=['NA','EU','KR','CN','TW','VNM','SEA','BR','CIS','JP','LatAm','OCE','TR'];
const helpers={getTeamsWorlds2019:()=>P.sampleTeams('worlds-2019').map(t=>({...t,country:countries[t.cid],region:'Base '+t.tid,name:'Base',pop:100-t.tid/2})),addPopRank:rows=>{const sorted=rows.slice().sort((a,b)=>b.pop-a.pop);return rows.map(t=>({...t,popRank:sorted.indexOf(t)+1}));}};
const variants={'worlds-2019-academy':[138,22],'worlds-2019-msi-academy':[138,22],'worlds-2023-rebuilt-academy':[128,37],'worlds-2025-rebuilt-academy':[86,26]};
const key=rows=>rows.map(x=>x.join(':')).sort();
for(const [id,[total,children]] of Object.entries(variants)){
 test(id+' preserves senior identity, fixtures, and all qualification dependencies',()=>{
  const p=P.presets.find(p=>p.id===id),q=P.make(id),year=p.startYear,teams=D.forProject(helpers,p.typeid,p.yearid||0,q),base=P.make(p.academyBaseId),senior=teams.filter(t=>t.parentTid==null);
  assert.equal(teams.length,total);assert.equal(teams.length-senior.length,children);A.index(teams);
  assert.deepEqual(senior.map(t=>[t.tid,t.abbrev,t.cid,t.did]),D.forProject(helpers,p.typeid,p.yearid||0,base).map(t=>[t.tid,t.abbrev,t.cid,t.did]));
  assert.equal(new Set(teams.map(t=>t.abbrev)).size,total);
  const profile=E.select(q,year,6);
  const wrong=teams.map(t=>t.parentTid!=null?{...t,parentTid:null}:t);assert.throws(()=>Eco.projectTeams(profile.leagueDesign,wrong),/affiliations/);
  const state={format:id,typeid:6,yearid:p.yearid||0,startingSeason:year,name:'Test',tid:teams.find(t=>t.parentTid!=null).tid,teams,champid:0,patchid:0,GMCoachid:0,difficulty:1,customize:'random',leagueFile:null};
  assert.equal(Setup.validate(state),null);assert.equal(Setup.payload(state)[2],teams[state.tid].parentTid);
  const splits=p.splits===3?['Winter','Spring','Summer']:['Spring','Summer'],archive=[];
  let rng=1234;const draw=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
  for(const split of splits){
   const schedule=E.schedule(q,year,6,split,teams),original=E.schedule(base,year,6,split,senior),rules=E.competitionSchedule(q,year,6,split);
   assert.ok(Object.values(schedule.counts).every(n=>n>0));assert.ok(schedule.fixtures.every(([a,b])=>teams[a].did===teams[b].did));
   assert.deepEqual(key(schedule.fixtures.filter(([a,b])=>teams[a].parentTid==null&&teams[b].parentTid==null)),key(original.fixtures));
   const ranked=teams.map(t=>({...t,winp:t.parentTid!=null?1:draw()*.9}));
   for(const [order,r] of [...rules.pre,...rules.post].entries()){
    const cup=L.create(r,ranked,year,split,archive,order),academy=r.competitionId.includes('academy');
    assert.ok(cup.state.teams.every(t=>(teams[t.tid].parentTid!=null)===academy),r.competitionId+' has wrong-tier entrant');
    let steps=0;while(!cup.state.finished){const match=T.pending(cup.state)[0];assert.ok(match&&++steps<=20000,'Tournament stalled');T.record(cup.state,match.id,draw()<.5?match.homeTid:match.awayTid);}
    archive.push(cup);
   }
  }
 });
}
test('pre-academy and original modern historical starts remain unchanged',()=>{
 for(const id of ['worlds-2013','worlds-2014','global-circuit','regional-gauntlets','worlds-2017','worlds-2019','worlds-2023-rebuilt','worlds-2025-rebuilt'])assert.ok(P.sampleTeams(id).every(t=>t.parentTid==null));
});
