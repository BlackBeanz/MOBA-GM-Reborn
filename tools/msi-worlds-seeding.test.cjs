'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const E=require('../src/editor/engine.js'),P=require('../src/editor/presets.js'),T=require('../src/editor/tournament.js'),L=require('../src/editor/live-tournament.js');
const project=P.make('worlds-2019-msi'),teams=P.sampleTeams('worlds-2019-msi');
const rules=split=>E.cups(project,2019,6,split);
const world=rules('Summer').at(-1),msi=rules('Spring').at(-1);
function domestic(split){return rules(split).slice(0,-1).map((r,order)=>({year:2019,split,order,name:r.name,competitionId:r.competitionId,summaryOnly:true,placements:teams.filter(t=>t.cid===r.selection.sources[0].conference).slice(0,r.selection.limit).map(t=>t.tid)}));}
function finish(s,seed){let days=0;const roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};while(!s.finished){A.ok(++days<300);for(const p of T.pending(s))T.record(s,p.id,roll()<.5?p.homeTid:p.awayTid);}return s;}
test('100 randomized MSI to Worlds tournaments preserve 24 slots and regional seed rights',()=>{
 const bonuses=new Set();
 for(let seed=1;seed<=100;seed++){
  const spring=domestic('Spring'),m=L.create(msi,teams,2019,'Spring',spring,13);
  finish(m.state,seed);A.equal(L.overallPlacements(m).length,13);
  const summer=domestic('Summer'),archive=[...spring,m,...summer],context={year:2019,split:'Summer',order:13,archive};
  const earlier=new Map(summer.map(e=>[e.competitionId,{type:'singleElimination',finalEntrants:e.placements.length}]));
  L.preflight(world,teams,context,earlier);
  const c=L.create(world,teams,2019,'Summer',archive,13),a=c.regionalAllocation;
  bonuses.add(a.bonusConference);
  A.equal(a.regions.reduce((n,r)=>n+r.total,0),24);
  A.equal(a.regions.reduce((n,r)=>n+r.direct,0),12);
  A.equal(a.regions.reduce((n,r)=>n+r.playIn,0),12);
  A.equal(new Set(c.state.teams.map(t=>t.tid)).size,24);
  A.deepEqual(c.state.teams.slice(0,4).map(t=>t.cid),a.topSeeds);
  A.equal(a.regions.find(r=>r.cid===a.bonusConference).total,2);
  for(const q of c.qualification){const e=summer.find(e=>e.competitionId===q.source.sourceId);A.equal(q.tids[0],e.placements[q.source.skip]);}
  finish(c.state,seed+1000);A.ok(c.state.history[1].groups.every(g=>new Set(g.map(id=>teams.find(t=>t.tid===id).cid)).size===4));
  A.equal(L.careerLedger([],[],c,[])[0].regionalAllocation.bonusConference,a.bonusConference);
 }
 A.ok(bonuses.size>1);
});
test('missing current MSI blocks launch; compact MSI summary can resolve the same slots',()=>{
 const spring=domestic('Spring'),m=L.create(msi,teams,2019,'Spring',spring,13);finish(m.state,2019);
 const context={year:2019,split:'Summer',order:13,archive:[...spring,...domestic('Summer')]};
 A.throws(()=>L.regionalAllocation(world,teams,context),/Complete/);
 const a=L.regionalAllocation(world,teams,{...context,archive:[...context.archive,m]});
 const summary={year:2019,split:'Spring',order:13,name:m.name,competitionId:'msi',summaryOnly:true,overallPlacements:L.overallPlacements(m),placements:L.placements(m)};
 const b=L.regionalAllocation(world,teams,{...context,archive:[...context.archive,summary]});
 A.deepEqual(a,b);
});
test('original static 2019 and later era presets retain existing policies',()=>{
 for(const id of ['worlds-2019','worlds-2017','worlds-2023','worlds-2025-rebuilt'])A.ok(E.cups(P.make(id),2025,6,'Summer').every(r=>!r.regionalSeeding));
});
