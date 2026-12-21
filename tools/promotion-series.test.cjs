const test=require('node:test'),A=require('node:assert/strict');
const E=require('../src/editor/engine.js'),P=require('../src/editor/presets.js'),L=require('../src/editor/live-tournament.js'),T=require('../src/editor/tournament.js'),Eco=require('../src/editor/ecosystem.js');
const setup=()=>{const project=P.make('na-promotion-playoff'),teams=P.sampleTeams('na-promotion-playoff').map(t=>({...t,winp:1-(t.tid%6)*.15})),rules=E.competitionSchedule(project,2023,0,'Summer');return {project,teams,standings:teams.map(t=>({tid:t.tid,winp:t.winp})),rules};};
test('promotion preset qualifies the bottom incumbent and current challenger champion; rejects a stale champion',()=>{
 const {project,teams,rules}=setup();A.deepEqual(E.validate(project),[]);A.equal(project.version,22);
 const rule=rules.post.find(r=>r.competitionId==='na-promotion-series');A.ok(rule);
 const prior={year:2022,split:'Summer',order:0,competitionId:'challenger-championship',name:'Challenger',summaryOnly:true,placements:[9,8,7,6]};
 A.throws(()=>L.prepare(rule,teams,{year:2023,split:'Summer',order:2,archive:[prior]}),/Missing current-season/);
 const completed={...prior,year:2023,placements:[8,9,6,7]};
 const cup=L.create(rule,teams,2023,'Summer',[prior,completed],2,'post');
 A.deepEqual(cup.state.teams.map(t=>t.tid),[5,8]);A.equal(cup.qualification.length,2);
 const pending=L.preflight(rule,teams,{year:2023,split:'Summer',order:2,archive:[]},new Map([['challenger-championship',{type:'singleElimination',finalEntrants:4}]]));A.equal(pending.teams.length,2);
});
test('actual best-of-five result controls balanced offseason movement and can retain the incumbent',()=>{
 const {project,teams,standings,rules}=setup(),rule=rules.post.find(r=>r.competitionId==='na-promotion-series');
 const source={year:2023,split:'Summer',order:0,competitionId:'challenger-championship',name:'Challenger',summaryOnly:true,placements:[8,9,6,7]};
 for(const winner of [5,8]){
  const cup=L.create(rule,teams,2023,'Summer',[source],2,'post');
  while(!cup.state.finished){for(const m of T.pending(cup.state))T.record(cup.state,m.id,winner);}
  A.equal(cup.state.games,3);
  const ledger=L.careerLedger([],[],cup,[]);
  const tr=E.leagueTransition(project,2024,0,teams,standings,ledger);
  A.equal(tr.teams.filter(t=>t.did===0).length,6);A.equal(tr.teams.filter(t=>t.did===1).length,4);
  A.equal(tr.moves.length,winner===8?2:0);
  A.equal(tr.teams.find(t=>t.tid===winner).did,0);
 }
 A.throws(()=>E.leagueTransition(project,2024,0,teams,standings,[]),/Missing or duplicate completed promotion edition/);
});
test('promotion rejects corrupt placements, wrong division entrants and wrong season',()=>{
 const {project,teams,standings}=setup(),base={year:2023,split:'Summer',competitionId:'na-promotion-series',placements:[8,5]};
 for(const records of [[{...base,placements:[8,8]}],[{...base,placements:[8,9]}],[{...base,year:2022}],[base,base]])A.throws(()=>E.leagueTransition(project,2024,0,teams,standings,records),/Promotion edition|promotion edition/);
 const invalid=structuredClone(project);invalid.profiles[0].leagueDesign.movement[0].competitionId='no-such-event';A.ok(E.validate(invalid).some(e=>e.includes('Promotion event')));
});
test('ranked sources can select second-from-bottom and skip prior placements',()=>{
 const {teams}=setup();const rule={competitionId:'qualification',name:'Qualification',plan:{version:1,stages:[{type:'singleElimination',bestOf:3,advance:1}]},selection:{scope:'pool',limit:2,perConference:0,sources:[{scope:'conference',conference:0,division:0,order:'bottom',skip:1,take:1},{scope:'prior',sourceId:'challenger',currentYear:true,skip:1,take:1}]}};
 const archive=[{year:2023,split:'Summer',order:0,competitionId:'challenger',name:'Challenger',summaryOnly:true,placements:[8,9,6,7]}];
 A.deepEqual(L.prepare(rule,teams,{year:2023,split:'Summer',order:2,archive}).teams.map(t=>t.tid),[4,9]);
});

test('real competition bridge and offseason structure transition preserve promoted membership across two seasons',async()=>{
 const B=await import('../src/js/worker/core/studioCup.mjs'),{nextStructure}=await import('../src/js/worker/core/studioStructure.mjs');
 const {project,teams}=setup();let clubs=teams.map(t=>({...t})),schedule=[];
 const g={season:2023,seasonSplit:'Summer',gameType:0,studioProject:project,studioCompetitionArchive:[],studioCareerLedger:[],studioTournamentHistory:[]};
 const idb={cache:{teams:{getAll:async()=>clubs.map(t=>({...t})),put:async t=>{clubs=clubs.map(x=>x.tid===t.tid?{...t}:x);}},teamSeasons:{put:async()=>{},indexGet:async(_,v)=>{const tid=Number(v.split(',')[0]);return {cash:10000,won:20-tid,lost:tid+1,wonSummer:20-tid,lostSummer:tid+1};}},flush:async()=>{}}};
 const season={setSchedule:async a=>{schedule=a;},newSchedulePlayoffsDay:async()=>{throw Error('Native bracket must not run');}},league={setGameAttributes:async a=>Object.assign(g,structuredClone(a))};
 for(let year=2023;year<=2024;year++){
  g.season=year;await B.preflight(g,idb);await B.startPre(g,idb,season,league);
  let over=false,days=0;
  while(!over){
   A.ok(days++<100);
   const active=B.active(g);
   const results=schedule.map(([a,b])=>{
    const win=active.competitionId==='na-promotion-series'?[a,b].find(id=>clubs.find(t=>t.tid===id).did===1):Math.min(a,b);
    return {team:[{id:a,stat:{pts:Number(win===a)}},{id:b,stat:{pts:Number(win===b)}}]};
   });
   over=await B.saveDay(g,idb,season,league,results);
   // Simulate persisted state reload at every matchday.
   g.studioTournament=structuredClone(g.studioTournament);
  }
  A.equal(g.studioCareerLedger.filter(e=>e.year===year).length,3);
  const last=g.studioCareerLedger.find(e=>e.year===year&&e.competitionId==='na-promotion-series');
  A.ok(last.qualification.length===2);
  const attrs=await nextStructure(g,idb);Object.assign(g,attrs);
  A.equal(attrs.studioMovementHistory.at(-1).moves.length,2);
  A.equal(clubs.find(t=>t.tid===last.placements[0]).did,0);
  A.equal(clubs.filter(t=>t.did===0).length,6);A.equal(clubs.filter(t=>t.did===1).length,4);
  A.equal(E.schedule(project,year+1,0,'Summer',clubs).fixtures.length,42);
 }
 A.equal(g.studioMovementHistory.length,2);
});

test('two contested places resolve zero, one or two balanced exchanges and preserve survival',()=>{
 const {project,teams,standings}=setup(),d=structuredClone(project.profiles[0].leagueDesign);
 d.movement[0].slots=2;
 for(const [placements,n] of [[[4,5,8,9],0],[[8,4,5,9],1],[[8,9,4,5],2]]){
  const edition={year:2023,split:'Summer',competitionId:'na-promotion-series',placements,qualification:[{tids:[4,5]},{tids:[8,9]}]};
  const next=Eco.exchange(d,teams,standings,[edition],2023);
  A.equal(next.moves.length,2*n);A.equal(next.outcomes[0].promoted.length,n);A.equal(next.outcomes[0].retained.length,2-n);
  A.equal(next.teams.filter(t=>t.did===0).length,6);A.equal(next.teams.filter(t=>t.did===1).length,4);
  A.throws(()=>Eco.exchange(d,teams,standings,[{...edition,qualification:[{tids:[4,5]},{tids:[7,9]}]}],2023),/qualification does not reconcile/);
 }
});
test('a new calendar era with unchanged seed membership preserves earned movement and prior-year rules',()=>{
 const {project,teams,standings}=setup(),previous=project.profiles[0],next=structuredClone(previous);
 previous.to=2023;next.from=2024;next.id='renamed-era';next.leagueDesign.divisions[0].name='Premier';next.leagueDesign.movement[0]={upper:0,lower:1,slots:1};
 project.profiles.push(next);
 A.deepEqual(E.validate(project),[]);
 const edition={year:2023,split:'Summer',competitionId:'na-promotion-series',placements:[8,5]};
 const result=E.leagueTransition(project,2024,0,teams,standings,[edition]);
 A.equal(result.teams.find(t=>t.tid===8).did,0);A.equal(result.outcomes[0].mode,'tournament');A.equal(result.divs[0].name,'Premier');
 const invalid=result.teams.map(t=>t.tid===8?{...t,did:1}:t);
 A.throws(()=>Eco.assertMembership(next.leagueDesign,invalid),/division size/);
});
test('standings distinguish live qualification, decided series, and applied movement',()=>{
 const P=require('../src/js/common/promotionPresentation.cjs'),{project,teams,standings}=setup(),d=project.profiles[0].leagueDesign;
 const edition={year:2023,split:'Summer',competitionId:'na-promotion-series',placements:[8,5]};
 const active={...edition,state:{teams:teams.filter(t=>[5,8].includes(t.tid))}};
 A.equal(P.movementView(d,2023,[],[],[],teams).entries[0].status,'pending');
 A.deepEqual(P.movementView(d,2023,[],[],[active],teams).labels[5],['Survival series']);
 A.deepEqual(P.movementView(d,2023,[],[edition],[],teams).labels[8],['Promotion earned']);
 const result=Eco.exchange(d,teams,standings,[edition],2023);
 const history=[{year:2023,moves:result.moves,outcomes:result.outcomes}];
 A.deepEqual(P.movementView(d,2023,history,[edition],[],teams).labels[8],['Promoted']);
});
test('five full seasons of real seeded V3 regular matches and promotion tournaments with serialized restore',async()=>{
 const [B,S,M,F]=await Promise.all([import('../src/js/worker/core/studioCup.mjs'),import('../src/js/worker/core/studioStructure.mjs'),import('../src/js/worker/core/simBatch.mjs'),import('./benchmark-sim.mjs')]);
 const Abilities=require('../src/js/common/esportsAttributes.cjs'),Playstyle=require('../src/js/common/playerPlaystyle.cjs'),Coaching=require('../src/js/common/coachingPlan.cjs'),Tactics=require('../src/js/common/teamTactics.cjs');
 const {project,teams}=setup(),{pool,jobs}=F.fixture(),template=jobs()[0],rows=new Map();let clubs=structuredClone(teams),schedule=[],gid=0,writes=0;
 let g={season:2023,seasonSplit:'Summer',gameType:0,studioProject:project,studioCareerLedger:[],studioCompetitionArchive:[],studioTournamentHistory:[],studioMovementHistory:[]};
 const idb={cache:{teams:{getAll:async()=>structuredClone(clubs),put:async t=>{writes++;clubs=clubs.map(x=>x.tid===t.tid?structuredClone(t):x);}},teamSeasons:{indexGet:async(_,key)=>rows.get(key),put:async row=>{if(Number.isInteger(row.tid)&&Number.isInteger(row.season))rows.set(row.tid+','+row.season,row);}},flush:async()=>{}}};
 const season={setSchedule:async a=>{schedule=a;},newSchedulePlayoffsDay:async()=>{throw Error('Native fallback');}},league={setGameAttributes:async a=>Object.assign(g,structuredClone(a))};
 function match(home,away){
  const make=(id,base)=>({...structuredClone(base),id,coachPlan:{enabled:true,coach:Coaching.presets.pressure.coach,tactics:Tactics.presets.pressure.tactics},player:base.player.map((p,i)=>({...structuredClone(p),id:id*10+i,ovr:50+id%5*4,gameplayAttributes:Object.fromEntries(Abilities.keys.map(k=>[k,50+id%5*4])),...Playstyle.generate(p.pos,M.seededRandom(id*100+i+42))}))});
  const game={...structuredClone(template.game),gid:gid++,homeTid:home,awayTid:away,matchEngineVersion:3};
  for(const d of game.champions.drafted)d.draft.tid=d.draft.tid===template.home.id?home:away;
  const r=M.runMatch(M.makeJob(game,make(home,template.home),make(away,template.away),9812+gid),pool);
  A.equal(r.matchFlow.engineVersion,3);A.equal(r.matchFlow.playerIdentityVersion,1);return r;
 }
 for(let year=2023;year<2028;year++){
  g.season=year;Eco.assertMembership(project.profiles[0].leagueDesign,clubs);
  for(const t of clubs)rows.set(t.tid+','+year,{tid:t.tid,season:year,cash:10000,won:0,lost:0,wonSummer:0,lostSummer:0});
  const fixtures=E.schedule(project,year,0,'Summer',clubs).fixtures;A.equal(fixtures.length,42);
  for(const [a,b] of fixtures){A.equal(clubs[a].did,clubs[b].did);const r=match(a,b),win=r.team[0].stat.pts>r.team[1].stat.pts?a:b,lose=win===a?b:a;for(const [id,k] of [[win,'won'],[lose,'lost']]){const row=rows.get(id+','+year);row[k]++;row[k+'Summer']++;}}
  await B.preflight(g,idb);await B.startPre(g,idb,season,league);let done=false,days=0;
  while(!done){A.ok(days++<100);done=await B.saveDay(g,idb,season,league,schedule.map(([a,b])=>match(a,b)));g=JSON.parse(JSON.stringify(g));}
  const editions=g.studioCareerLedger.filter(e=>e.year===year);A.equal(editions.length,3);
  const e=editions.find(e=>e.competitionId==='na-promotion-series');A.equal(e.placements.length,2);A.ok(e.games>=3&&e.games<=5);A.equal(e.telemetryGames,e.games);
  const before=writes;await S.nextStructure(g,idb,{preview:true});A.equal(writes,before);
  Object.assign(g,await S.nextStructure(g,idb));const entry=g.studioMovementHistory.at(-1);A.equal(entry.effectiveSeason,year+1);A.equal(entry.outcomes.length,1);
  A.equal(clubs.find(t=>t.tid===e.placements[0]).did,0);A.equal(clubs.find(t=>t.tid===e.placements[1]).did,1);
  const applied=writes;Object.assign(g,await S.nextStructure(g,idb));A.equal(writes,applied);
  g=JSON.parse(JSON.stringify(g));clubs=JSON.parse(JSON.stringify(clubs));
 }
 A.equal(g.studioMovementHistory.length,5);A.equal(g.studioCareerLedger.length,15);A.ok(gid>=225);
});

test('restoration rejects a reset to original seed membership after promotion',()=>{
 const {project,teams,standings}=setup(),d=project.profiles[0].leagueDesign;
 const edition={year:2023,split:'Summer',competitionId:'na-promotion-series',placements:[8,5]};
 const r=Eco.exchange(d,teams,standings,[edition],2023),membership=rows=>rows.map(t=>({tid:t.tid,did:t.did}));
 const history=JSON.parse(JSON.stringify([{year:2023,effectiveSeason:2024,previousMembership:membership(teams),membership:membership(r.teams)}]));
 A.deepEqual(Eco.assertRestoredMembership(d,r.teams,history,2024),r.teams);
 A.deepEqual(Eco.recordedMembership(history,2023),membership(teams));
 A.throws(()=>Eco.assertRestoredMembership(d,teams,history,2024),/recorded promotion history/);
 A.doesNotThrow(()=>Eco.assertRestoredMembership(d,teams,[],2024));
});
test('four-club tournament earns both finalists upper-tier places from actual series results',()=>{
 const {project,teams,standings,rules}=setup(),d=structuredClone(project.profiles[0].leagueDesign),rule=structuredClone(rules.post.find(x=>x.competitionId==='na-promotion-series'));
 d.movement[0].slots=2;rule.selection.limit=4;rule.selection.sources.forEach(x=>x.take=2);
 const prior={year:2023,split:'Summer',order:0,competitionId:'challenger-championship',summaryOnly:true,placements:[8,9,6,7],name:'Challenger'};
 for(const preferred of [[4,5],[8,5],[8,9]]){
  const cup=L.create(rule,teams,2023,'Summer',[prior],2,'post');
  let rounds=0;
  while(!cup.state.finished){
   A.ok(rounds++<30);
   for(const m of T.pending(cup.state)){const winner=[m.homeTid,m.awayTid].find(id=>preferred.includes(id))??m.homeTid;T.record(cup.state,m.id,winner);}
  }
  const edition=L.careerLedger([],[],cup,[])[0],next=Eco.exchange(d,teams,standings,[edition],2023);
  A.deepEqual(new Set(edition.placements.slice(0,2)),new Set(preferred));
  A.equal(next.outcomes[0].promoted.length,preferred.filter(id=>id>=6).length);
 }
});
