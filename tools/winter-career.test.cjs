'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const E=require('../src/editor/engine.js'),P=require('../src/editor/presets.js');
const PHASE={PRESEASON:0,REGULAR_SEASON:1,AFTER_TRADE_DEADLINE:2,MSI:3,MIDSEASON:4,SECOND_HALF:5,PLAYOFFS:6,BEFORE_DRAFT:7};
test('three-split pilot compiles all splits, exact schedules and annual lifecycle once',async()=>{
 const M=await import('../src/js/worker/core/modularLifecycle.mjs'),project=P.make('winter-circuit'),teams=P.sampleTeams('winter-circuit');
 A.equal(teams.length,57);A.deepEqual(E.validate(project),[]);
 const c=M.compileModularSeason(project,2025,6,teams);
 A.deepEqual(c.splits,['Winter','Spring','Summer']);
 A.deepEqual(c.events.filter(e=>e.kind==='regular-season').map(e=>e.fixtures.length),[250,500,500]);
 A.equal(c.events.filter(e=>e.kind==='annual-preseason').length,1);
 A.equal(c.events.filter(e=>e.kind==='annual-contracts').length,1);
 const g={PHASE,studioProject:project,seasonSplit:'Winter',phase:1};A.equal(M.nextRegularPhase(g),3);
 g.phase=5;g.seasonSplit='Spring';A.equal(M.nextRegularPhase(g),3);
 g.seasonSplit='Summer';A.equal(M.nextRegularPhase(g),6);
 g.phase=4;A.equal(M.nextRegularPhase(g),null);
 const draft=structuredClone(project);delete draft.winterRuntime;A.throws(()=>E.assertPlayable(draft),/preview only/);
});
test('two years of all three splits complete through actual tournament bridge and serialized state',async()=>{
 const B=await import('../src/js/worker/core/studioCup.mjs'),project=P.make('winter-circuit'),teams=P.sampleTeams('winter-circuit');let schedule=[];
 let g={season:2025,seasonSplit:'Winter',gameType:6,studioProject:project,studioCompetitionArchive:[],studioCareerLedger:[],studioTournamentHistory:[]};
 const rows=Object.fromEntries(teams.map(t=>[t.tid,{wonWinter:t.tid+1,lostWinter:1,wonSpring:100-t.tid,lostSpring:1,wonSummer:100-t.tid,lostSummer:1}]));
 const idb={cache:{teams:{getAll:async()=>teams},teamSeasons:{put:async()=>{},indexGet:async(_,k)=>({cash:10000,...rows[Number(k.split(',')[0])]})},flush:async()=>{}}};
 const season={setSchedule:async a=>{schedule=a;},newSchedulePlayoffsDay:async()=>{throw Error('Native fallback');}},league={setGameAttributes:async a=>Object.assign(g,structuredClone(a))};
 for(const year of [2025,2026])for(const split of ['Winter','Spring','Summer']){
  g.season=year;g.seasonSplit=split;
  if(split==='Winter'){const entrants=await B.entrants(g,idb);A.equal(entrants[0].winp,.5);A.equal(entrants[1].winp,2/3);}
  await B.preflight(g,idb);await B.startPre(g,idb,season,league);
  let done=false,days=0;while(!done){A.ok(days++<300);done=await B.saveDay(g,idb,season,league,schedule.map(([a,b])=>({team:[{id:a,stat:{pts:Number(a<b)}},{id:b,stat:{pts:Number(b<a)}}]})));g=JSON.parse(JSON.stringify(g));}
  const editions=g.studioCareerLedger.filter(e=>e.year===year&&e.split===split);A.equal(editions.length,7);
  if(split==='Winter'){const f=editions.find(e=>e.competitionId==='first-stand');A.equal(f.qualification.flatMap(q=>q.tids).length,5);A.equal(f.placements.length,4);for(const q of f.qualification){const src=editions.find(e=>e.competitionId===q.source.sourceId);A.deepEqual(q.tids,src.placements.slice(0,1));}}
  A.equal(schedule.length,0);
 }
 A.equal(g.studioCareerLedger.length,42);
});
test('actual Winter management phase creates Spring stats without aging and launches Spring instead of Summer',async()=>{
 const source=fs.readFileSync('src/js/worker/core/phase.js','utf8'),M=await import('../src/js/worker/core/modularLifecycle.mjs');
 const project=P.make('winter-circuit'),teams=P.sampleTeams('winter-circuit'),g={season:2025,seasonSplit:'Winter',gameType:6,studioProject:project},rows=[],players=[{tid:0,pid:1},{tid:-1,pid:2}];let schedule,signs=0;
 const a=source.indexOf('async function newPhaseMidseason('),b=source.indexOf('    await season.doAwardsMSI(conditions);',a);
 const mid=source.slice(a,b).replace('conditions: Conditions, liveGameSim?: boolean = false','conditions, liveGameSim = false')+'}';
 const c=source.indexOf('async function newPhaseSecondHalf()'),d=source.indexOf('// update standings',c);
 const args={updateChampionTraining:async()=>{},advanceChampionMeta:async()=>{},LegacyChampions:{champion:[]},Talent:require('../src/js/common/playerEcosystem.cjs'),refreshTalent:async()=>{},g,studio:E,PLAYER:{FREE_AGENT:-1},idb:{cache:{teams:{getAll:async()=>teams},players:{indexGetAll:async()=>players,put:async()=>{}}}},freeAgents:{autoSign:async()=>{signs++;}},league:{setGameAttributes:async x=>Object.assign(g,x)},player:{addStatsRow:async p=>rows.push([p.pid,g.season,g.seasonSplit])},local:{autoPlaySeasons:0},helpers:{leagueUrl:x=>x.join('/')},season:{setSchedule:async x=>{schedule=x;}},isModularOnly:M.isModularOnly,regularSchedule:M.regularSchedule};
 const run=new Function(...Object.keys(args),mid+'\n'+source.slice(c,d)+'\nreturn {newPhaseMidseason,newPhaseSecondHalf};')(...Object.values(args));
 await run.newPhaseMidseason({},true);A.equal(g.seasonSplit,'Spring');A.equal(g.season,2025);A.deepEqual(rows,[[1,2025,'Spring']]);A.equal(signs,1);
 await run.newPhaseSecondHalf();A.equal(g.seasonSplit,'Spring');A.equal(schedule.length,500);
 g.seasonSplit='Summer';await run.newPhaseSecondHalf();A.equal(g.seasonSplit,'Summer');A.equal(schedule.length,500);
});
