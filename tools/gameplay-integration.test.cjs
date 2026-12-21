'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const Adapter=require('../src/editor/roster-adapter.js'),E=require('../src/editor/engine.js');
test('fitted career connects V3 games, winter era, competition receipts, coach reviews and ranking history',async()=>{
 const [Cup,Finance,Coach,Ranking,Org,Sim,Bench,Lifecycle]=await Promise.all([
  import('../src/js/worker/core/studioCup.mjs'),import('../src/js/worker/core/sustainableFinance.mjs'),
  import('../src/js/worker/core/headCoachCareer.mjs'),import('../src/js/worker/core/powerRankings.mjs'),
  import('../src/js/worker/core/organizationStrategy.mjs'),import('../src/js/worker/core/simBatch.mjs'),
  import('./benchmark-sim.mjs'),import('../src/js/worker/core/modularLifecycle.mjs')
 ]);
 const roles=['TOP','JGL','MID','ADC','SUP'],clubs=Array.from({length:6},(_,tid)=>({tid,cid:Math.floor(tid/3),did:Math.floor(tid/3),country:tid<3?'NA':'EU',region:'Club '+tid,abbrev:'C'+tid,strategy:'contending',budget:{coaching:{amount:10000,rank:1}}}));
 const players=clubs.flatMap(t=>[...roles,'TOP'].map((pos,i)=>({pid:t.tid*10+i,tid:t.tid,pos,firstName:'Player',lastName:String(t.tid*10+i),born:{year:2003,loc:t.country},ratings:[{season:2024,pos,ovr:50+t.tid*3,pot:75}],valueNoPot:50+t.tid*3,championAverage:55,contract:{amount:15000,exp:2026},injury:{type:'Healthy',gamesRemaining:0}})));
 const fitted=Adapter.adapt({startingSeason:2024,teams:clubs,players},{splits:2});
 const project=E.addSplitEra(fitted.project,fitted.project.profiles[0].id,2025,3,clubs);project.winterRuntime=true;
 E.assertPlayable(project);
 const g={season:2024,seasonSplit:'Spring',gameType:fitted.typeid,studioProject:project,studioCoachCareerEnabled:true,userTid:0,userTids:[0],numTeams:6,maxRosterSize:10,minRosterSize:6,minContract:15000,salaryCap:1000000,regionalRestrictions:false,confs:[{cid:0,name:'NA'},{cid:1,name:'EU'}],divs:[{did:0,cid:0,name:'NA'},{did:1,cid:1,name:'EU'}],studioCompetitionArchive:[],studioCareerLedger:[],studioTournamentHistory:[],studioPowerRankingHistory:[]};
 const rows=new Map(),games=new Map();let schedule=[],gid=0;
 const key=(tid,year=g.season)=>tid+','+year;
 const cp=x=>structuredClone(x);
 const idb={getCopies:{
  players:async()=>[],games:async({season})=>[...games.values()].filter(r=>r.season===season).map(cp),
  teamsPlus:async()=>clubs.map(t=>({...cp(t),seasonAttrs:cp(rows.get(key(t.tid))),stats:{gp:rows.get(key(t.tid)).gp}}))
 },cache:{
  teams:{getAll:async()=>cp(clubs),put:async t=>{clubs[t.tid]=cp(t);}},
  players:{indexGetAll:async()=>cp(players)},releasedPlayers:{getAll:async()=>[]},
  teamSeasons:{indexGet:async(_,k)=>cp(rows.get(k)),put:async r=>{rows.set(key(r.tid,r.season),cp(r));},indexGetAll:async()=>[...rows.values()].filter(r=>r.season===g.season).map(cp)},
  schedule:{getAll:async()=>cp(schedule)},
  games:{get:async id=>games.get(id),add:async r=>{A.ok(!games.has(r.gid));games.set(r.gid,cp(r));}},
  flush:async()=>{}
 }};
 const league={setGameAttributes:async a=>Object.assign(g,cp(a))},team={getPayroll:async tid=>[players.filter(p=>p.tid===tid).reduce((n,p)=>n+p.contract.amount,0)]};
 const season={setSchedule:async pairs=>{schedule=pairs.map(([homeTid,awayTid])=>({gid:gid++,homeTid,awayTid}));},newSchedulePlayoffsDay:async()=>{throw Error('Unexpected native fallback');}};
 const fixture=Bench.fixture(),base=fixture.jobs()[0];
 const play=({gid,homeTid,awayTid})=>{
  const job=cp(base);job.seed=1001+gid*104729;Object.assign(job.game,{gid,homeTid,awayTid,matchEngineVersion:3});
  for(const entry of job.game.champions.drafted)entry.draft.tid=entry.draft.tid===0?homeTid:awayTid;
  for(const [side,tid] of [[job.home,homeTid],[job.away,awayTid]]){
   side.id=tid;
   const settings=Org.organizationSettings(clubs[tid],g),lineup=Org.projectRoster(players.filter(p=>p.tid===tid),settings).starters;
   A.equal(lineup.length,5);
   side.player.forEach((p,i)=>{const actual=lineup[i],profile=Org.profile(actual);Object.assign(p,{id:actual.pid,ovr:profile.ovr,gameplayAttributes:profile.attributes,championAverage:actual.championAverage});});
  }
  const result=Sim.runMatch(job,fixture.pool);A.equal(result.matchFlow.engineVersion,3);return result;
 };
 for(const year of [2024,2025]){
  g.season=year;
  for(const c of clubs)rows.set(key(c.tid),{tid:c.tid,season:year,cash:year===2024?500000:rows.get(key(c.tid,year-1)).cash,gp:0,won:0,lost:0,wonWinter:0,lostWinter:0,wonSpring:0,lostSpring:0,wonSummer:0,lostSummer:0,revenue:0,revenues:{},expenses:{},hype:.5});
  await Coach.startCoachSeason(g,idb,league,-3);
  A.equal(g.studioCoachCareer.coaches.filter(c=>c.tid!=null).length,5);
  await Finance.openFinance(g,idb,team);
  for(const c of clubs){const row=rows.get(key(c.tid));A.ok(row.studioFinance);if(c.tid!==0){const coach=g.studioCoachCareer.coaches.find(x=>x.tid===c.tid);A.ok(row.expenses.coaching.amount>=coach.contract.salary);}}
  const plan=Lifecycle.compileModularSeason(project,year,g.gameType,clubs);
  A.deepEqual(plan.splits,year===2024?['Spring','Summer']:['Winter','Spring','Summer']);
  for(const split of plan.splits){
   g.seasonSplit=split;
   await season.setSchedule(E.schedule(project,year,g.gameType,split,clubs).fixtures);
   for(const match of schedule){
    const result=play(match),winner=result.team.find(t=>t.stat.pts===1).id,loser=result.team.find(t=>t.stat.pts===0).id;
    const w=rows.get(key(winner)),l=rows.get(key(loser));w.won++;w['won'+split]++;w.gp++;l.lost++;l['lost'+split]++;l.gp++;
    await idb.cache.games.add({gid:match.gid,season:year,seasonSplit:split,won:{tid:winner},lost:{tid:loser},playoffs:false});
    await Finance.sampleFinance(g,idb,team,[result]);
   }
   await Cup.preflight(g,idb);await Cup.startPre(g,idb,season,league);
   let done=false,days=0;
   while(!done){A.ok(++days<150);const results=schedule.map(play);done=await Cup.saveDay(g,idb,season,league,results,true);Object.assign(g,cp(g));}
   A.equal(schedule.length,0);
  }
  await Finance.closeFinance(g,idb,team);
  for(const c of clubs){const row=rows.get(key(c.tid));A.ok(row.studioFinance.settled);A.ok(Number.isFinite(row.cash));}
  const ledger=g.studioCareerLedger.filter(e=>e.year===year);
  A.equal(ledger.length,plan.splits.length*3);A.ok(ledger.some(e=>e.prestige>=4));
  const prizes=ledger.flatMap(e=>[...(e.payments||[]),...(e.revenueSharePayments||[])]).reduce((n,p)=>n+p.amount,0);
  const shares=ledger.flatMap(e=>e.revenueSharePayments||[]).reduce((n,p)=>n+p.amount,0);
  A.ok(shares>0);A.equal(clubs.reduce((n,c)=>n+(rows.get(key(c.tid)).studioRevenueShare||0),0),shares);
  for(const c of clubs){const expected=ledger.flatMap(e=>[...(e.payments||[]),...(e.revenueSharePayments||[])]).filter(p=>p.tid===c.tid).reduce((n,p)=>n+p.amount,0);A.equal(rows.get(key(c.tid)).studioPrizeMoney||0,expected);}
  A.ok(prizes>0);A.equal(clubs.reduce((n,c)=>n+(rows.get(key(c.tid)).studioPrizeMoney||0),0),prizes);
  await Coach.reviewCoachSeason(g,idb,league);
  A.equal(g.studioCoachCareer.coaches.flatMap(c=>c.reviews).filter(r=>r.year===year).length,5);
  const ranking=await Ranking.currentRankings(g,idb);
  A.equal(ranking.teams.length,6);A.ok(ranking.observedMatches>0);A.ok(ranking.teams.every(t=>Number.isFinite(t.powerScore)));
  if(year===2025)A.equal(ranking.comparisonYear,2024);
  await Ranking.recordRankings(g,idb,league);await Ranking.recordRankings(g,idb,league);
  A.equal(g.studioPowerRankingHistory.length,year-2023);
 }
 A.ok([...games.values()].some(g=>g.competition));
 console.log('Integrated career:',games.size,'recorded maps,',g.studioCareerLedger.length,'events,',g.studioPowerRankingHistory.length,'ranking snapshots');
});
