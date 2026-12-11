'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('../src/editor/presets.js'),E=require('../src/editor/engine.js');
const L=require('../src/editor/live-tournament.js'),T=require('../src/editor/tournament.js');
const Eco=require('../src/editor/ecosystem.js'),Academy=require('../src/js/common/academyAffiliations.cjs');
const Setup=require('../src/js/ui/components/newLeagueSetup.cjs');

const source=fs.readFileSync('src/js/common/helpers.js','utf8');
const helpers={addPopRank:teams=>teams.map((t,i)=>({...t,popRank:i+1}))};
for(const name of ['getTeamsNADefault','getTeamsEUDefault','getTeamsWorldsDefault','getTeamsWorlds2019']){
 const start=source.lastIndexOf('function '+name+'() {');
 const end=source.indexOf('return teams;',start)+'return teams;'.length;
 helpers[name]=new Function('addPopRank',source.slice(start,end)+'}\nreturn '+name)(helpers.addPopRank);
}

const variants={
 'worlds-2014-challengers':[69,12,0,16],'global-circuit-challengers':[69,12,0,16],
 'regional-gauntlets-challengers':[69,12,0,16],'worlds-2017-challengers':[128,12,3,24],
 'worlds-2019-academy':[179,59,29,24],'worlds-2019-msi-academy':[179,59,29,24],
 'worlds-2020-tier2':[175,60,30,22],'worlds-2023-rebuilt-academy':[165,74,40,22],
 'worlds-2025-rebuilt-academy':[153,93,25,17]
};
const tier2=design=>new Set(design.divisions.filter(d=>d.tier===2).map(d=>d.did));
const complete=(cup,draw)=>{
 let steps=0;
 while(!cup.state.finished){
  const match=T.pending(cup.state)[0];
  assert.ok(match&&++steps<=20000,'Tournament stalled');
  T.record(cup.state,match.id,draw()<.5?match.homeTid:match.awayTid);
 }
};

for(const [id,[total,development,affiliates,worlds]] of Object.entries(variants)){
 test(id+' creates valid starts, completes every event and validates offseason membership',async()=>{
  const {compileModularSeason}=await import('../src/js/worker/core/modularLifecycle.mjs');
  const p=P.presets.find(p=>p.id===id),q=P.make(id),year=p.startYear,profile=q.profiles[0];
  let teams=Setup.presetTeams(helpers,id,p.typeid,p.yearid||0);
  const isDevelopment=t=>tier2(profile.leagueDesign).has(t.did);
  const lower=teams.filter(isDevelopment),child=lower.find(t=>t.parentTid!=null),independent=lower.find(t=>t.parentTid==null);
  assert.equal(teams.length,total);assert.equal(lower.length,development);
  assert.equal(lower.filter(t=>t.parentTid!=null).length,affiliates);
  assert.equal(teams.length-affiliates,p.organizations);
  assert.equal(new Set(teams.map(t=>t.abbrev.toLowerCase())).size,total);
  assert.equal(new Set(lower.map(t=>t.imgURL)).size,development);
  const inherited=Academy.inherit(teams);
  for(const t of lower){
   assert.match(t.imgURL,/^\/img\/clubs\/development\/[a-z0-9-]+\.png$/);
   assert.ok(fs.existsSync('src'+t.imgURL),t.imgURL);
   assert.equal(inherited[t.tid].imgURL,t.imgURL);
  }
  const state={format:id,typeid:6,yearid:p.yearid||0,startingSeason:year,name:'Test',tid:(child||independent).tid,teams,champid:0,patchid:0,GMCoachid:0,difficulty:1,customize:'random',leagueFile:null};
  assert.equal(Setup.validate(state),null);
  assert.equal(Setup.payload(state)[2],child?child.parentTid:independent.tid);
  if(independent)assert.equal(Setup.payload({...state,tid:independent.tid})[2],independent.tid);
  if(child){
   const wrong=teams.map(t=>t.tid===child.tid?{...t,parentTid:null}:t);
   assert.throws(()=>Eco.projectTeams(profile.leagueDesign,wrong),/affiliations/);
  }

  let rng=1234;
  const draw=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/4294967296);
  for(const season of [year,year+1]){
   const plan=compileModularSeason(q,season,6,teams),archive=[];
   const ranked=teams.map(t=>({...t,winp:isDevelopment(t)?0.8+draw()*.2:draw()*.8}));
   for(const split of plan.splits){
    const schedule=plan.events.find(e=>e.split===split&&e.kind==='regular-season');
    const inactive=split==='Winter'?profile.winterDraft.skipDivisions:[];
    assert.equal(Object.keys(schedule.counts).length,teams.filter(t=>!inactive.includes(t.did)).length);
    assert.ok(schedule.fixtures.every(([a,b])=>teams[a].did===teams[b].did&&!inactive.includes(teams[a].did)));
    const events=plan.events.filter(e=>e.split===split&&e.kind==='competition');
    for(const event of events){
     const r=event.rule,cup=L.create(r,ranked,season,split,archive,event.order,event.position);
     const competitionTeams=cup.state.teams.map(t=>teams[t.tid]);
     if(r.competitionId.startsWith('promotion-')){
      assert.equal(competitionTeams.filter(isDevelopment).length,1);
     }else{
      const lowerOnly=/tier2|winter-academy|masters/.test(r.competitionId);
      assert.ok(competitionTeams.every(t=>isDevelopment(t)===lowerOnly),r.competitionId+' has wrong-tier entrant');
     }
     assert.equal(new Set(competitionTeams.map(t=>t.tid)).size,competitionTeams.length);
     complete(cup,draw);
     if(r.competitionId==='worlds')assert.equal(cup.state.teams.length,worlds);
     if(p.startYear===2020){
      assert.notEqual(r.competitionId,'msi');
      if(r.competitionId==='worlds'){
       assert.deepEqual(cup.state.history.map(s=>s.qualified.length),[20,16,8,1]);
       assert.ok(competitionTeams.every(t=>t.country!=='VNM'));
      }
     }
     archive.push(cup);
    }
   }
   const editions=archive.map(cup=>({...cup,placements:L.placements(cup)}));
   const next=E.leagueTransition(q,season+1,6,teams,ranked,editions);
   if(p.startYear===2015){
    assert.equal(next.moves.length,4);
    for(const r of profile.leagueDesign.movement){
     const champion=editions.find(c=>c.competitionId===r.promoteFrom).placements[0];
     assert.ok(next.moves.some(t=>t.tid===champion&&t.to===r.upper));
    }
   }else if(p.startYear===2016){
    assert.equal(next.outcomes.length,2);
    for(const outcome of next.outcomes){
     assert.equal(outcome.mode,'tournament');
     assert.equal(outcome.retained.length+outcome.promoted.length,1);
    }
   }else assert.equal(next.moves.length,0);
   Academy.index(next.teams);
   teams=next.teams;
  }
 });
}

test('all generic academy sandboxes and ERL pilot resolve packaged crests',()=>{
 for(const id of ['na-academy','na-mixed-tier2','eu-regional-ecosystem']){
  const p=P.presets.find(p=>p.id===id),q=P.make(id);
  const teams=Setup.presetTeams(helpers,id,p.typeid,0),lower=tier2(q.profiles[0].leagueDesign);
  const crests=teams.filter(t=>lower.has(t.did)).map(t=>t.imgURL);
  assert.equal(new Set(crests).size,crests.length);
  assert.ok(crests.every(url=>url.startsWith('/img/clubs/development/')&&fs.existsSync('src'+url)));
 }
});

test('senior-only historical starts remain available with their original membership',()=>{
 for(const id of ['worlds-2013','worlds-2014','global-circuit','regional-gauntlets','worlds-2017','worlds-2019','worlds-2023-rebuilt','worlds-2025-rebuilt']){
  assert.ok(P.sampleTeams(id).every(t=>t.parentTid==null));
 }
});
