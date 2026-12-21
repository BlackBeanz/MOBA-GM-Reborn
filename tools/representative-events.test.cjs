'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const E=require('../src/js/common/representativeEvents.cjs'),R=require('../src/js/common/representativeSelection.cjs');
function fixture(n=4){
 const clubs=[],players=[],champions=[],patch=[];
 for(let i=0;i<n;i++)for(let j=0;j<5;j++){
  const tid=i*5+j;clubs.push({tid,cid:i,region:'Club '+tid});
  players.push({pid:tid,tid,userID:'P'+tid,born:{country:'Nation '+i},ratings:[{season:2030,pos:R.roles[j],ovr:65+i+j,pot:80}],contract:{amount:70000,exp:2032},injury:{type:'Healthy',gamesRemaining:0},championAverage:65});
 }
 for(let i=0;i<40;i++){const name='Champion '+i,role=R.roles[i%5];champions.push({name,nameReal:name,hid:i,role,lane:role,ratings:{early:0,mid:0,late:0,counter:{},synergy:{}}});patch.push({champion:name,cpid:i,rank:.5,role});}
 return {year:2030,mode:'national',count:n,clubs,players,champions,patch};
}
function draftOrder(){
 const s=fs.readFileSync('src/js/worker/core/draft.js','utf8'),start=s.indexOf('async function setDraftOrder('),end=s.indexOf('return drafted;',start);
 return {setDraftOrder:new Function(s.slice(start,end+'return drafted;'.length).replace('conditions: Conditions','conditions')+'}\nreturn setDraftOrder;')()};
}
test('locked selections and champion patch remain separate from live club objects, and reject incomplete fields',()=>{
 const f=fixture(),before=JSON.stringify(f),e=E.create(f);
 A.equal(e.squads.length,4);A.equal(new Set(e.squads.flatMap(s=>s.players.map(p=>p.pid))).size,20);
 A.equal(JSON.stringify(f),before);f.players[0].tid=999;f.champions[0].name='Changed';A.equal(e.squads.flatMap(s=>s.players).find(p=>p.pid===0).clubTid,0);A.equal(e.champions[0].name,'Champion 0');
 A.equal(E.publicView(e).lineup,undefined);A.equal(E.publicView(e).patch,undefined);A.equal(E.publicView(e).champions,undefined);
 A.throws(()=>E.create({...f,count:8}),/complete representative teams/);
});
test('reject invalid wave atomically, preserve deterministic resume and reject duplicate results',()=>{
 const e=E.create(fixture()),before=JSON.stringify(e),fixtures=E.pending(e);
 const results=fixtures.map(m=>({gid:m.gid,matchFlow:{engineVersion:3,goldDiff10:0,goldDiff15:0,goldDiffEnd:0},team:[m.homeTid,m.awayTid].map((tid,i)=>({id:tid,stat:{pts:1-i},player:e.squads.find(s=>s.tid===tid).players.map(p=>({id:p.pid,posPlayed:p.role,stat:{gs:1,fg:1,fga:1,fgp:1}}))}))}));
 A.throws(()=>E.recordWave(e,results.slice(1)),/Incomplete/);
 const invalid=JSON.parse(JSON.stringify(results));invalid[0].team[0].player[0].id=999;A.throws(()=>E.recordWave(e,invalid),/lineup mismatch/);A.equal(JSON.stringify(e),before);
 const next=E.recordWave(e,results);A.equal(next.matches.length,fixtures.length);A.equal(JSON.stringify(e),before);
 A.deepEqual(E.pending(JSON.parse(JSON.stringify(next))),E.pending(next));A.throws(()=>E.recordWave(next,results),/Invalid representative match result/);
});
test('real V3 representative matches run a complete Nations Cup and reload deterministically',async()=>{
 const {advanceRepresentative}=await import('../src/js/worker/core/representativeMatches.mjs');
 const f=fixture(8),before=JSON.stringify(f),draft=draftOrder(),first=E.create(f);
 let e=await advanceRepresentative(first,draft);
 A.deepEqual(await advanceRepresentative(JSON.parse(JSON.stringify(first)),draft),e);
 A.equal(first.matches.length,0);
 let waves=1;while(!e.state.finished){A.ok(++waves<100);e=await advanceRepresentative(JSON.parse(JSON.stringify(e)),draft);}
 A.equal(e.state.qualified.length,1);A.ok(e.matches.length>=18);A.equal(new Set(e.matches.map(m=>m.gid)).size,e.matches.length);
 A.ok(e.matches.every(m=>m.sides.every(s=>s.players.length===5&&s.players.every(p=>p.champion&&Number.isFinite(p.kills)))));
 A.equal(e.lineup,undefined);A.equal(e.patch,undefined);A.equal(E.publicView(e).champion,e.state.qualified[0]);A.equal(JSON.stringify(f),before);
});
test('representative API writes only its separate edition attribute, and normal league defaults reset it',()=>{
 const src=fs.readFileSync('src/js/worker/api/index.js','utf8'),raw=src.slice(src.indexOf('const representativeAction='),src.indexOf('const saveTeamCoachPlan ='));
 A.match(raw,/lock.set\('newPhase',true\)/);A.match(raw,/setGameAttributes\(\{studioRepresentativeEvents:next\}\)/);A.match(raw,/cache.flush\(\)/);A.doesNotMatch(raw,/players\.put|teams\.put|teamSeasons\.put|games\.put|schedule\.put/);
 A.match(fs.readFileSync('src/js/worker/util/defaultGameAttributes.js','utf8'),/studioRepresentativeEvents: \[\]/);
});

function relayFixture(){
 const f=fixture(8);
 f.clubs=Array.from({length:8},(_,tid)=>({tid,cid:tid<4?10:20,did:tid<4?1:2,region:'Club '+tid,winp:1-(tid%4)*.1}));
 for(const p of f.players)p.tid=Math.floor(p.pid/5);
 return {...f,mode:'relay',regions:[10,20],divisions:[{did:1,studioTier:1},{did:2,studioTier:1}],conferences:[{cid:10,name:'Region A'},{cid:20,name:'Region B'}]};
}
function fakeWave(e,winningSides){
 return E.pending(e).map((m,i)=>({gid:m.gid,matchFlow:{engineVersion:3,goldDiff10:0,goldDiff15:0,goldDiffEnd:0},team:[m.homeTid,m.awayTid].map(tid=>({id:tid,stat:{pts:Number((tid<4?0:1)===winningSides[i])},player:e.squads.find(s=>s.tid===tid).players.map(p=>({id:p.pid,posPlayed:p.role,stat:{gs:1,fg:1,fga:1,fgp:1}}))}))}));
}
test('relay gives all eight clubs one game, schedules a decider only at 2–2 and crowns a region',()=>{
 const e=E.create(relayFixture()),before=JSON.stringify(e),wave=E.pending(e);
 A.equal(wave.length,4);A.equal(new Set(wave.flatMap(m=>[m.homeTid,m.awayTid])).size,8);
 const tied=E.recordWave(e,fakeWave(e,[0,1,0,1]));
 A.deepEqual(tied.state.score,[2,2]);A.equal(tied.state.finished,false);A.equal(E.pending(tied).length,1);
 A.deepEqual([E.pending(tied)[0].homeTid,E.pending(tied)[0].awayTid],[4,0]);
 const final=E.recordWave(JSON.parse(JSON.stringify(tied)),fakeWave(tied,[1]));
 A.equal(final.state.finished,true);A.equal(E.publicView(final).winningRegion,'Region B');A.equal(E.publicView(final).champion,null);A.deepEqual(final.state.score,[2,3]);A.equal(final.matches.length,5);A.equal(final.lineup,undefined);A.equal(JSON.stringify(e),before);
 const sweep=E.recordWave(e,fakeWave(e,[0,0,0,0]));A.equal(sweep.state.finished,true);A.equal(sweep.matches.length,4);A.deepEqual(sweep.state.score,[4,0]);
});
test('regional relay qualification excludes academy and lower-tier clubs and rejects invalid regions',()=>{
 const Relay=require('../src/js/common/regionalRelay.cjs'),f=relayFixture();
 A.deepEqual(Relay.options(f.players,f.clubs,f.divisions,f.conferences).map(r=>[r.cid,r.count,r.eligible]),[[10,4,true],[20,4,true]]);
 A.deepEqual(E.create(f).squads.map(s=>s.clubTid),[0,1,2,3,4,5,6,7]);
 A.throws(()=>E.create({...f,regions:[10,10]}),/distinct regions/);
 f.clubs[3].parentTid=0;A.throws(()=>E.create(f),/fewer than four eligible premier clubs/);
 delete f.clubs[3].parentTid;f.divisions[0].studioTier=2;A.throws(()=>E.create(f),/fewer than four eligible premier clubs/);
});
test('real V3 regional relay completes with separate club player attribution',async()=>{
 const {advanceRepresentative}=await import('../src/js/worker/core/representativeMatches.mjs'),f=relayFixture(),before=JSON.stringify(f);
 let e=E.create(f),draft=draftOrder();e=await advanceRepresentative(e,draft);if(!e.state.finished)e=await advanceRepresentative(JSON.parse(JSON.stringify(e)),draft);
 A.equal(e.state.finished,true);A.ok([4,5].includes(e.matches.length));A.ok(E.publicView(e).winningRegion);A.equal(JSON.stringify(f),before);
 A.ok(e.matches.every(m=>m.sides.every(s=>s.players.every(p=>e.squads.find(q=>q.tid===s.tid).players.some(q=>q.pid===p.pid)))));
});

const Honors=require('../src/js/common/representativeHonors.cjs');
function completeNational(){
 let e=E.create(fixture(4));
 while(!e.state.finished){const fixtures=E.pending(e);const wave=fixtures.map(m=>({gid:m.gid,matchFlow:{engineVersion:3,goldDiff10:0,goldDiff15:0,goldDiffEnd:0},team:[m.homeTid,m.awayTid].map(tid=>({id:tid,stat:{pts:Number(tid===Math.min(m.homeTid,m.awayTid))},player:e.squads.find(s=>s.tid===tid).players.map(p=>({id:p.pid,posPlayed:p.role,stat:{gs:1,fg:2,fga:1,fgp:3}}))}))}));e=E.recordWave(e,wave);}
 return e;
}
test('representative career distinguishes selection, appearances and earned final medals',()=>{
 const e=completeNational(),before=JSON.stringify(e),winner=e.state.qualified[0],pid=e.squads.find(s=>s.tid===winner).players[0].pid;
 const summary=Honors.summarize(e),row=Honors.career([e],pid);
 A.equal(summary.podium[0].honor,'Gold');A.equal(summary.podium[1].honor,'Silver');
 A.equal(row.totals.national.gold,1);A.equal(row.totals.national.selections,1);A.equal(row.rows[0].kills,row.rows[0].games*2);
 A.equal(row.rows[0].wins,row.rows[0].games);A.equal(Honors.career([e,e],pid).totals.national.gold,1);
 A.deepEqual(Honors.career([JSON.parse(JSON.stringify(e))],pid),row);A.equal(JSON.stringify(e),before);
 const start=E.create(fixture(4)),chosen=start.squads[0].players[0].pid,t=Honors.career([start],chosen).totals.national;
 A.equal(t.selections,1);A.equal(t.games,0);A.equal(t.gold,0);A.equal(Honors.notablePlayerIds([start]).size,0);
});
test('relay honors belong to all participating players on the winning region, not only decider club',()=>{
 let e=E.create(relayFixture());e=E.recordWave(e,fakeWave(e,[0,1,0,1]));
 A.deepEqual(Honors.summarize(e).podium,[]);
 e=E.recordWave(e,fakeWave(e,[1]));
 const p=e.squads.find(s=>s.tid===7).players[0].pid,career=Honors.career([e],p);
 A.equal(career.totals.relay.regionalTitles,1);A.equal(career.totals.relay.games,1);A.equal(career.totals.national.gold,0);
 A.equal(Honors.medalTable([e])[0].name,'Region B');A.equal(Honors.notablePlayerIds([e]).size,40);
});
test('invalid or duplicated match evidence does not create extra appearances or medals',()=>{
 const e=completeNational(),p=e.squads[0].players[0].pid,base=Honors.career([e],p);
 const duplicate={...e,matches:[...e.matches,e.matches[0]]};
 A.equal(Honors.career([duplicate],p).totals.national.games,base.totals.national.games);A.deepEqual(Honors.summarize(duplicate).podium,[]);
 const bad=JSON.parse(JSON.stringify(e));bad.matches[0].sides[0].players[0].pid=999999;
 A.deepEqual(Honors.summarize(bad).podium,[]);
 A.deepEqual(Honors.career(undefined,p).rows,[]);
});
test('player and competition workspaces expose representative honors, and optional cleanup retains participants',()=>{
 const worker=fs.readFileSync('src/js/worker/views/player.js','utf8'),ui=fs.readFileSync('src/js/ui/views/Player.js','utf8'),hub=fs.readFileSync('src/js/ui/views/StudioCompetitions.js','utf8'),api=fs.readFileSync('src/js/worker/api/index.js','utf8');
 A.match(worker,/RepresentativeHonors.career\(g.studioRepresentativeEvents,inputs.pid\)/);
 A.match(ui,/International representative career/);A.match(hub,/Representative honors history/);
 A.equal((api.match(/!representativeNotable.has\(p.pid\)&&!Live.preservePlayer/g)||[]).length,2);
});

function historicalWave(e,choose){return E.pending(e).map(m=>({gid:m.gid,matchFlow:{engineVersion:3,goldDiff10:0,goldDiff15:0,goldDiffEnd:0},team:[m.homeTid,m.awayTid].map(tid=>({id:tid,stat:{pts:Number(tid===choose(m))},player:e.squads.find(s=>s.tid===tid).players.map(p=>({id:p.pid,posPlayed:p.role,stat:{gs:1,fg:1,fga:1,fgp:1}}))}))}));}
test('2017 NA-EU rules play 18 cross-region matches then a best-of-five final with independent score',()=>{
 let e=E.create({...relayFixture(),mode:'relay2017'});const pairs=new Map();
 for(let w=0;w<6;w++){
  const fixtures=E.pending(e);A.equal(fixtures.length,3);A.equal(new Set(fixtures.flatMap(m=>[m.homeTid,m.awayTid])).size,6);
  for(const m of fixtures){const key=[m.homeTid,m.awayTid].sort((a,b)=>a-b).join(':');pairs.set(key,(pairs.get(key)||0)+1);}
  e=E.recordWave(e,historicalWave(e,m=>Math.min(m.homeTid,m.awayTid)));
 }
 A.equal(pairs.size,9);A.ok([...pairs.values()].every(n=>n===2));A.equal(e.matches.length,18);A.deepEqual(e.state.finalTids,[0,3]);A.deepEqual(e.state.finalScore,[0,0]);A.equal(E.pending(e)[0].bestOf,5);
 while(!e.state.finished)e=E.recordWave(e,historicalWave(e,m=>Math.max(m.homeTid,m.awayTid)));
 A.equal(e.matches.length,21);A.deepEqual(e.state.score,[18,3]);A.equal(E.publicView(e).winningRegion,'Region B');A.equal(Honors.medalTable([e])[0].name,'Region B');
 const finalist=e.squads[3].players[0].pid,other=e.squads[4].players[0].pid;
 A.equal(Honors.career([e],finalist).totals.relay.regionalTitles,1);A.equal(Honors.career([e],other).totals.relay.regionalTitles,0);
});
test('2013 Shanghai region order and SEA bye are preserved without changing club rosters',()=>{
 const f=fixture(5),regions=[4,0,3,1,2],e=E.create({...f,mode:'allstar2013',regions});
 A.deepEqual(e.squads.map(s=>Number(s.key)),regions);A.equal(E.pending(e).length,2);A.ok(E.pending(e).every(m=>m.homeTid!==4&&m.awayTid!==4));
 let next=e;while(!next.state.finished)next=E.recordWave(next,historicalWave(next,m=>Math.min(m.homeTid,m.awayTid)));
 A.equal(next.state.history[0].rounds.flatMap(r=>r.matches).length,6);A.equal(E.publicView(next).champion,0);
 A.throws(()=>E.create({...f,mode:'allstar2013',regions:[0,1,2,3,3]}),/five distinct regions/);
});

test('scheduled fictional World Cup runs actual V3 games, chooses explicit smaller field, and is idempotent',async()=>{
 const {runScheduledWorldCup}=await import('../src/js/worker/core/representativeMatches.mjs'),f=fixture(4),before=JSON.stringify(f);
 const g={season:2030,seasonSplit:'Winter',studioProject:{matchEngineVersion:3},studioRepresentativeEvents:[]};
 const idb={cache:{teams:{getAll:async()=>f.clubs},players:{indexGetAll:async()=>f.players},champions:{getAll:async()=>f.champions},championPatch:{getAll:async()=>f.patch}}};
 let writes=0;const league={setGameAttributes:async a=>{writes++;A.deepEqual(Object.keys(a),['studioRepresentativeEvents']);Object.assign(g,a);}};
 const e=await runScheduledWorldCup(g,idb,league,draftOrder(),{count:16,fallbackCounts:[8,4]});
 A.equal(e.state.finished,true);A.equal(e.scheduled,true);A.equal(e.id,'world-cup-2030');A.equal(e.squads.length,4);A.equal(e.requestedCount,16);A.equal(writes,1);
 A.deepEqual(await runScheduledWorldCup(g,idb,league,draftOrder(),{count:16,fallbackCounts:[8,4]}),e);A.equal(writes,1);A.equal(JSON.stringify(f),before);
 g.season=2031;const skipped=await runScheduledWorldCup(g,idb,league,draftOrder(),{count:16,fallbackCounts:[]});
 A.ok(skipped.skippedReason);A.equal(E.publicView(skipped).finished,true);A.equal(E.publicView(skipped).champion,null);A.equal(Honors.summarize(skipped).podium.length,0);
});
test('fictional World Cup option replaces only Winter club invitational and preserves domestic calendar',async()=>{
 const Engine=require('../src/editor/engine.js'),P=require('../src/editor/presets.js'),{compileModularSeason}=await import('../src/js/worker/core/modularLifecycle.mjs');
 const p=P.make('worlds-2019'),teams=P.sampleTeams('worlds-2019');p.version=22;p.yearDriven=true;p.winterRuntime=true;p.modularOnly=true;p.matchEngineVersion=3;p.profiles[0].winterDraft=Engine.makeWinterDraft(teams);
 const normal=Engine.competitionSchedule(p,2026,6,'Winter'),spring=Engine.competitionSchedule(p,2026,6,'Spring');
 p.profiles[0].winterDraft.nationsCup={count:16,fallbackCounts:[8,4]};
 Engine.assertPlayable(p);
 const changed=Engine.competitionSchedule(p,2026,6,'Winter');A.deepEqual(changed.post,normal.pre);A.deepEqual(changed.pre,[]);A.deepEqual(Engine.competitionSchedule(p,2026,6,'Spring'),spring);
 const compiled=compileModularSeason(p,2026,6,teams);A.equal(compiled.events.filter(e=>e.kind==='representative-competition').length,1);
 A.ok(compiled.events.findIndex(e=>e.id==='nations-world-cup')<compiled.events.findIndex(e=>e.id==='winter-break'));
 p.profiles[0].winterDraft.nationsCup.fallbackCounts=[16];A.throws(()=>Engine.assertPlayable(p),/smaller fallback/);
});

test('unified history includes scheduled and manual representative editions without native club IDs',()=>{
 const H=require('../src/js/ui/components/unifiedHistory.cjs'),e=completeNational(),relay=E.create(relayFixture());
 const world={...e,id:'world-cup-2030',name:'Nations World Cup',scheduled:true};
 const skipped={version:1,id:'scheduled-relay2017-2030',year:2030,split:'Spring',mode:'relay',name:'Rift Rivals',scheduled:true,skippedReason:'Insufficient clubs',squads:[],matches:[],state:{finished:true}};
 const rows=Honors.eventRows([world,world,relay,skipped]);
 A.equal(rows.length,3);const w=rows.find(r=>r.editionId===world.id);A.equal(w.split,'Winter');A.equal(w.entrants,4);A.ok(w.championName);A.equal(w.champion,undefined);A.equal(w.prizes,undefined);
 A.equal(rows.find(r=>r.editionId===relay.id).split,'Unscheduled');A.equal(rows.find(r=>r.editionId===skipped.id).status,'Not held');
 const medals=Honors.medalTable([e,world]);A.equal(medals.length,4);A.equal(medals.filter(r=>r.scope==='scheduled').length,2);A.equal(medals.filter(r=>r.scope==='exhibition').length,2);
 A.equal(H.eventRows([],[],[],rows).length,3);A.equal(H.eventRows([],[],[],rows).filter(r=>r.kind==='representative').length,3);
});
test('historical presets schedule one representative edition only in starting year',async()=>{
 const Engine=require('../src/editor/engine.js'),P=require('../src/editor/presets.js'),{compileModularSeason}=await import('../src/js/worker/core/modularLifecycle.mjs');
 for(const [id,year,mode] of [['circuit-2013',2013,'allstar2013'],['circuit-2017',2017,'relay2017']]){
  const p=P.make(id),teams=P.sampleTeams(id),events=compileModularSeason(p,year,6,teams).events;
  const representative=events.filter(e=>e.kind==='representative-competition');A.equal(representative.length,1);A.equal(representative[0].id,mode);
  A.ok(events.indexOf(representative[0])<events.findIndex(e=>e.id==='midseason'));
  A.equal(compileModularSeason(p,year+1,6,teams).events.filter(e=>e.kind==='representative-competition').length,0);
  p.profiles[0].representativeSchedule[0].regions[1]=p.profiles[0].representativeSchedule[0].regions[0];A.throws(()=>Engine.assertPlayable(p),/Invalid scheduled historical/);
 }
});
test('scheduled historical representative events run real V3 matches exactly once and record eligibility cancellations',async()=>{
 const {runScheduledRepresentative}=await import('../src/js/worker/core/representativeMatches.mjs');
 const f=fixture(5),before=JSON.stringify(f);
 const g={season:2013,seasonSplit:'Spring',studioProject:{matchEngineVersion:3},studioRepresentativeEvents:[],confs:[]};
 const idb={cache:{teams:{getAll:async()=>f.clubs},players:{indexGetAll:async()=>f.players},champions:{getAll:async()=>f.champions},championPatch:{getAll:async()=>f.patch}}};
 let writes=0;const league={setGameAttributes:async a=>{writes++;Object.assign(g,a);}};
 const rule={mode:'allstar2013',split:'Spring',regions:[0,3,1,2,4]};
 const e=await runScheduledRepresentative(g,idb,league,draftOrder(),rule);
 A.equal(e.id,'scheduled-allstar2013-2013');A.equal(e.split,'Spring');A.equal(e.state.finished,true);A.ok(e.matches.length>=12);A.equal(writes,1);A.equal(JSON.stringify(f),before);
 A.deepEqual(await runScheduledRepresentative(g,idb,league,draftOrder(),rule),e);A.equal(writes,1);
 g.season=2014;const skipped=await runScheduledRepresentative(g,idb,league,draftOrder(),{...rule,regions:[0,3,1,2,999]});
 A.ok(skipped.skippedReason);A.equal(E.publicView(skipped).finished,true);A.equal(Honors.eventRows([skipped])[0].status,'Not held');
});
test('representative navigation and winter history accept real edition links',()=>{
 const nav=fs.readFileSync('src/js/ui/components/CompetitionNavigation.js','utf8'),routes=fs.readFileSync('src/js/ui/index.js','utf8'),view=fs.readFileSync('src/js/ui/views/StudioCompetitions.js','utf8'),history=fs.readFileSync('src/js/worker/views/eventHistory.js','utf8');
 A.match(nav,/representative_competitions/);A.match(routes,/representative_competitions\/:edition/);A.match(view,/requestedRepresentative/);A.match(history,/\['Winter','Spring','Summer','Unscheduled'\]/);A.doesNotMatch(view,/<React.Fragment>/);
});

test('national flag identities are stable, saved with squads, and never use edition-local club IDs',()=>{
 const I=require('../src/js/common/representativeIdentity.cjs');
 const f=fixture(4),countries=['Korea','China','United States','Denmark'];
 for(const p of f.players)p.born.country=countries[Math.floor(p.pid/5)];
 const e=E.create(f),view=E.publicView(e);
 for(const s of view.squads){A.deepEqual(s.identity,I.identity('national',s.name));A.match(s.identity.color,/^#[0-9A-F]{6}$/i);A.ok(s.identity.flag);}
 A.equal(I.identity('national','Korea').flag,'kr');A.equal(I.identity('national','South Korea').flag,'kr');
 A.equal(I.identity('regional','Europe').flag,null);A.equal(I.identity('national','Unmapped territory').flag,null);
 A.deepEqual(I.resolve('national',{name:'Korea'}),I.identity('national','Korea'));
 A.deepEqual(E.publicView(JSON.parse(JSON.stringify(e))).squads,view.squads);
 A.equal(view.series.length,2);A.ok(view.series.every(m=>m.aWins===0&&m.bWins===0&&m.bestOf===3));
});
test('modular World Cup begins after last regional cup, resumes V3 matchdays, and gates Spring transition',async()=>{
 const Studio=require('../src/editor/engine.js'),P=require('../src/editor/presets.js'),cup=await import('../src/js/worker/core/studioCup.mjs');
 const {advanceModularWorldCup}=await import('../src/js/worker/core/representativeMatches.mjs'),Target=await import('../src/js/worker/core/simulationTarget.mjs');
 const project=P.make('nations-circuit'),f=fixture(4),year=2026,PHASE={MSI:2,PLAYOFFS:4};
 const rules=Studio.competitionSchedule(project,year,6,'Winter');
 const g={season:year,seasonSplit:'Winter',gameType:6,phase:PHASE.MSI,PHASE,lid:1,userTid:0,studioProject:project,studioRepresentativeEvents:[],studioTournament:{year,split:'Winter',position:'post',order:rules.post.length-1,state:{finished:false,teams:[{tid:0}],stage:{current:[]}}}};
 let writes=0,flushes=0;const idb={cache:{teams:{getAll:async()=>f.clubs},players:{indexGetAll:async()=>f.players},champions:{getAll:async()=>f.champions},championPatch:{getAll:async()=>f.patch},flush:async()=>{flushes++;}}};
 const league={setGameAttributes:async a=>{writes++;Object.assign(g,a);}},season={setSchedule:async()=>{throw Error('Unexpected club fixture write');}};
 const until=await Target.createTarget(g,idb,'mainEvent');A.equal(until.competitionId,'nations-world-cup');A.equal(await Target.targetReached(g,idb,until),false);
 g.studioTournament.state.finished=true;
 A.equal(await cup.scheduleDay(g,idb,season,league),false);A.equal(writes,1);A.equal(flushes,1);
 A.equal(await Target.targetReached(g,idb,until),true);A.equal(E.activeModular(g).matches.length,0);
 const finish=await Target.createTarget(g,idb,'competition');A.equal(finish.kind,'representative');A.equal(await cup.scheduleDay(g,idb,season,league),false);A.equal(writes,1);
 let days=0;while(E.activeModular(g)){A.ok(++days<30);await advanceModularWorldCup(g,idb,league,draftOrder());g.studioRepresentativeEvents=JSON.parse(JSON.stringify(g.studioRepresentativeEvents));}
 A.ok(days>1);A.equal(g.studioRepresentativeEvents.length,1);A.equal(g.studioRepresentativeEvents[0].state.finished,true);A.equal(await Target.targetReached(g,idb,finish),true);A.equal(await cup.scheduleDay(g,idb,season,league),true);A.equal(writes,days+1);A.equal(flushes,writes);
});
test('world cup stage uses normal simulation controls and flag assets, not phase-transition auto-completion',()=>{
 const game=fs.readFileSync('src/js/worker/core/game.js','utf8'),phase=fs.readFileSync('src/js/worker/core/phase.js','utf8'),menu=fs.readFileSync('src/js/worker/util/updatePlayMenu.js','utf8'),ui=fs.readFileSync('src/js/ui/components/RepresentativeTeam.js','utf8'),build=fs.readFileSync('tools/build-reborn.cjs','utf8');
 A.match(game,/advanceModularWorldCup\(g,idb,league,draft\)/);A.doesNotMatch(phase,/await runScheduledWorldCup\(/);A.match(phase,/Finish the scheduled modular Nations World Cup/);A.match(menu,/Next World Cup matchday/);A.match(ui,/\/img\/flags\//);A.match(build,/flagPackage,'flags','4x3'/);
});

test('normal Play loop advances World Cup only, pauses and resumes before Spring',async()=>{
 const M=await import('../src/js/worker/core/representativeMatches.mjs'),Target=await import('../src/js/worker/core/simulationTarget.mjs'),P=require('../src/editor/presets.js'),f=fixture(4);
 const g={lid:1,season:2026,seasonSplit:'Winter',gameType:6,phase:3,PHASE:{MSI:3,PLAYOFFS:6,MIDSEASON:4},studioProject:P.make('nations-circuit'),studioRepresentativeEvents:[]};
 const idb={cache:{teams:{getAll:async()=>f.clubs},players:{indexGetAll:async()=>f.players},champions:{getAll:async()=>f.champions},championPatch:{getAll:async()=>f.patch},flush:async()=>{}}};
 const league={setGameAttributes:async a=>Object.assign(g,JSON.parse(JSON.stringify(a)))};
 A.equal(await M.beginModularWorldCup(g,idb,league),false);
 let locked=false,stopped=false,status='',errors=[],transitions=0;
 const bad=()=>{throw Error('Club result or roster path entered');};
 const args={...Target,RepresentativeEvents:E,advanceModularWorldCup:M.advanceModularWorldCup,nextRegularPhase:()=>null,g,idb,league,draft:draftOrder(),season:{getSchedule:async()=>[]},phase:{newPhase:async p=>{transitions++;g.phase=p;}},local:{autoPlaySeasons:0},lock:{get:k=>k==='gameSim'?locked:k==='stopGameSim'?stopped:false,set:(k,v)=>{if(k==='gameSim')locked=v;if(k==='stopGameSim')stopped=v;},canStartGames:async()=>{locked=true;return true;}},team:{checkRosterSizes:async()=>undefined},updateStatus:async s=>{status=s;},updatePlayMenu:async()=>{},updatePhase:async()=>{},toUI:async()=>{},logEvent:e=>errors.push(e),loadTeams:bad,writeGameStats:bad,writePlayerStats:bad,writeTeamStats:bad,performance,console:{error:(...e)=>errors.push(e.map(String).join(' ')),info:()=>{}},setTimeout:fn=>setImmediate(fn)};
 const src=fs.readFileSync('src/js/worker/core/game.js','utf8'),body=src.slice(src.indexOf('async function play(numDays:'),src.lastIndexOf('export default')).replace('numDays: number, conditions: Conditions, start?: boolean = true, gidPlayByPlay?: number, target?: any','numDays, conditions, start = true, gidPlayByPlay, target');
 const play=new Function(...Object.keys(args),body+'\nreturn play;')(...Object.values(args));
 async function run(n,target){await play(n,{},true,undefined,target);for(let i=0;locked&&i<2000;i++)await new Promise(r=>setImmediate(r));A.equal(locked,false);A.deepEqual(errors,[]);A.equal(status,'Idle');}
 await run(1);A.equal(g.phase,3);A.equal(transitions,0);A.equal(E.activeModular(g).matches.length,2);
 g.studioRepresentativeEvents=JSON.parse(JSON.stringify(g.studioRepresentativeEvents));
 await run(200,'competition');A.equal(g.phase,4);A.equal(transitions,1);A.equal(g.studioRepresentativeEvents[0].state.finished,true);A.equal(g.studioRepresentativeEvents.length,1);
});
