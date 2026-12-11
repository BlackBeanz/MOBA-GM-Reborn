'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const E=require('../src/editor/engine.js'),T=require('../src/editor/tournament.js'),L=require('../src/editor/live-tournament.js'),P=require('../src/editor/presets.js'),S=require('../src/js/ui/components/newLeagueSetup.cjs'),R=require('../src/js/ui/components/studioCupResults.cjs');
const src=fs.readFileSync('src/js/common/helpers.js','utf8');
// Evaluate the actual static roster definitions (not the Flow imports or runtime globals).
function rosterFn(name){const all=[...src.matchAll(new RegExp(`function ${name}\\(\\) \\{`,'g'))];const start=all.at(-1).index,end=src.indexOf('return teams;',start)+'return teams;'.length;return new Function('addPopRank',src.slice(start,end)+'}\nreturn '+name)(teams=>teams.map((t,i)=>({...t,popRank:i+1})));}
const helpers=Object.fromEntries(['getTeamsNADefault','getTeamsEUDefault','getTeamsDefault','getTeamsDefaultEU','getTeamsLCKDefault','getTeamsLPLDefault','getTeamsLMSDefault','getTeamsWorldsDefault','getTeamsWorlds2019','getTeamsWorldsLadderDefault'].map(n=>[n,rosterFn(n)]));helpers.addPopRank=teams=>teams.map((t,i)=>({...t,popRank:i+1}));
const roster=(id,year=0)=>S.defaultTeams(helpers,id,year);
const state=(format='na-classic',typeid=0)=>({format,typeid,yearid:0,startingSeason:2026,name:'League test',tid:0,teams:[{tid:-1},...roster(typeid)],customize:'random',leagueFile:null,champid:0,patchid:0,GMCoachid:0,difficulty:1});
function finish(s,choose=p=>Math.min(p.homeTid,p.awayTid)){while(!s.finished)for(const p of T.pending(s))T.record(s,p.id,choose(p));return s;}
const historicalGames={
 'worlds-2014-challengers':[560,560],'global-circuit-challengers':[560,560],'regional-gauntlets-challengers':[560,560],
 'worlds-2017-challengers':[1000,1000],'worlds-2019-academy':[1738,1738],'worlds-2019-msi-academy':[1738,1738],
 'worlds-2020':[922,922],'worlds-2020-tier2':[1782,1782],'worlds-2023-rebuilt-academy':[1892,1892],
 'worlds-2025-rebuilt-academy':[448,1306,1306],'na-academy':[180],'na-mixed-tier2':[180],'eu-regional-ecosystem':[210]
};
test('all built-in presets compile for their actual rosters, with exact regular-season game counts and independent graph instances',()=>{for(const preset of P.presets){const p=P.make(preset.id),teams=require('../src/editor/ecosystem.js').projectTeams(p.profiles[0].leagueDesign,S.presetTeams(helpers,preset.id,preset.typeid,preset.yearid));A.equal(teams.length,preset.teams);A.deepEqual(E.validate(p),[]);const type=S.runtimeType(preset.typeid);for(const split of preset.splits===3?['Winter','Spring','Summer']:preset.splits===2?['Spring','Summer']:['Summer']){const sch=E.schedule(p,2026,type,split,teams);A.equal(sch.fixtures.length,historicalGames[preset.id]?.[split==='Winter'?0:split==='Spring'?Number(preset.splits===3):preset.splits-1]??(preset.rosterRegions?preset.counts.reduce((n,c)=>n+c*(c-1),0)/(split==='Winter'?2:1):preset.tiers?42:preset.yearid===2019?940:split==='Winter'?250:preset.splits>=2?500:90),preset.id+' '+split);A.equal(E.replacesNative(p,2099,type,split),true);A.ok(sch.fixtures.every(([a,b])=>teams[a].cid===teams[b].cid));}A.equal(S.validate({...state(preset.id,preset.typeid),yearid:preset.yearid||0,teams:[{tid:-1},...teams]}),null);p.name='Changed';A.notEqual(P.make(preset.id).name,'Changed');}});
test('classic six-team bracket reproduces top-two byes, original seed paths, BO5 bronze series, and unique actual placements',()=>{const c=E.cup(P.make('na-classic'),2026,0,'Summer'),teams=roster(0).map(t=>({...t,winp:1-t.tid/10}));const s=L.prepare(c,teams);A.deepEqual(s.stage.byes,[0,1]);A.deepEqual(T.pending(s).map(p=>[p.homeTid,p.awayTid]),[[3,4],[2,5]]);A.equal(L.estimate(c.plan,6),30);let rounds=0;while(!s.finished){const ps=T.pending(s);A.equal(new Set(ps.flatMap(p=>[p.homeTid,p.awayTid])).size,ps.length*2);for(const p of ps){const m=s.stage.current.find(m=>m.id===p.id);T.record(s,p.id,m.placement===3?Math.max(p.homeTid,p.awayTid):Math.min(p.homeTid,p.awayTid));}rounds++;}const h=s.history[0];A.equal(h.rounds.flatMap(r=>r.matches).length,6);A.equal(s.games,18);const bronze=h.rounds.at(-1).matches[1];A.equal(bronze.placement,3);A.equal(bronze.winner,3);A.deepEqual(L.placements({state:s}),[0,1,3,2,4,5]);A.deepEqual(L.honors({state:s}).map(x=>x.tid),[0,1]);const view=R.stages(s)[0];A.equal(R.bracket(view).at(-1).cards[1].placement,3);A.equal(R.summary(s).finalMatch.winner,0);A.equal(JSON.parse(JSON.stringify(s)).finished,true);});
test('third-place validation and ordering work for all supported field sizes without changing older formats',()=>{for(const n of [4,5,6,8,16,32,64,128,256]){const teams=Array.from({length:n},(_,tid)=>({tid})),plan={version:1,stages:[{type:'singleElimination',bestOf:1,advance:1,thirdPlace:true}]};const s=finish(T.start(plan,teams));A.equal(s.games,n);const placements=L.placements({state:s});A.equal(placements.length,n);A.equal(new Set(placements).size,n);A.equal(s.history[0].rounds.at(-1).matches[1].placement,3);}A.throws(()=>T.start({version:1,stages:[{type:'singleElimination',bestOf:1,advance:1,thirdPlace:true}]},[{tid:0},{tid:1},{tid:2}]),/four entrants/);const p=P.make('na-classic');p.version=9;A.match(E.validate(p).join(' '),/version 10/);const old=E.makeProject();old.version=9;A.deepEqual(E.validate(old),[]);});
test('setup payload preserves imported career and rules, blocks incompatible templates, fixes stale team and historical roster selection',()=>{const s=state();A.equal(S.payload(s).length,12);A.equal(S.payload(s)[10].studioProject.version,10);A.equal(S.payload({...s,tid:999})[2],-1);A.equal(S.payload({...s,format:'legacy'})[10].studioProject,null);A.match(S.validate({...s,format:'custom'}),/Import/);A.match(S.validate({...s,format:'custom',studioProject:P.make('global-circuit')}),/No calendar/);A.match(S.validate({...s,teams:s.teams.slice(0,8)}),/roster does not match/);A.equal(roster(-1)[0].country,'EU');A.ok(S.defaultTeams(helpers,5,2019).length>100);const saved={gameAttributes:[{key:'gameType',value:'6'},{key:'phase',value:7},{key:'season',value:2027},{key:'studioProject',value:P.make('global-circuit')}],teams:roster(6),players:[]};const restore={...state('global-circuit',6),format:'restore',customize:'custom-rosters',leagueFile:saved,randomizeRosters:true};const args=S.payload(restore);A.equal(args[0],2027);A.equal(args[4],6);A.equal(args[10].studioProject,undefined);A.deepEqual(args[10].gameAttributes,saved.gameAttributes);A.equal(args[11],false);A.deepEqual(S.projectFor(restore),saved.gameAttributes[3].value);});
test('worker creation RPC forwards all twelve setup arguments plus conditions in the actual order',async()=>{const source=fs.readFileSync('src/js/worker/api/index.js','utf8'),body=source.slice(source.indexOf('const createLeague = async ('),source.indexOf('\nconst deleteOldData'));const clean=body.replace(/:\s*(?:number|string|boolean|Object \| void|Conditions)(?=,)/g,'').replace(/: Promise<number>/,'');let received;const fn=new Function('league',clean+'\nreturn createLeague;')({create:(...args)=>{received=args;return 42;}}),args=S.payload(state());const conditions={hostID:123};A.equal(await fn(...args,conditions),42);A.deepEqual(received,[...args,conditions]);});
test('actual worker bridge executes the international preset for two seasons, with all regional qualifiers and no native bracket calls',async()=>{const B=await import('../src/js/worker/core/studioCup.mjs'),p=P.make('global-circuit'),teams=roster(6);let schedule=[],native=0;const g={season:2026,seasonSplit:'Spring',gameType:6,studioProject:p,studioCompetitionArchive:[],studioCareerLedger:[],studioTournamentHistory:[]};const idb={cache:{teams:{getAll:async()=>teams},teamSeasons:{put:async()=>{},indexGet:async(_,v)=>({cash:10000,wonSpring:100-Number(v.split(',')[0]),lostSpring:1,wonSummer:100-Number(v.split(',')[0]),lostSummer:1})},flush:async()=>{}}};const season={setSchedule:async a=>{schedule=a;},newSchedulePlayoffsDay:async()=>{native++;throw Error('Native bracket invoked');}},league={setGameAttributes:async a=>Object.assign(g,JSON.parse(JSON.stringify(a)))};
 for(const year of [2026,2027])for(const split of ['Spring','Summer']){g.season=year;g.seasonSplit=split;await B.preflight(g,idb);await B.startPre(g,idb,season,league);let days=0,over=false;while(!over){A.ok(days++<300);g.studioTournament=JSON.parse(JSON.stringify(g.studioTournament));over=await B.saveDay(g,idb,season,league,schedule.map(([a,b])=>({team:[{id:a,stat:{pts:Number(a<b)}},{id:b,stat:{pts:Number(b<a)}}]})));}A.equal(await B.scheduleDay(g,idb,season,league),true);const editions=g.studioCompetitionArchive.filter(e=>e.year===year&&e.split===split);A.equal(editions.length,7);const final=editions.at(-1);A.equal(final.replacesNative,true);A.equal(final.state.teams.length,split==='Spring'?6:16);A.equal(new Set(final.state.teams.map(t=>t.tid)).size,final.state.teams.length);for(const q of final.qualification){const source=editions.find(e=>e.competitionId===q.source.sourceId);A.deepEqual(q.tids,L.placements(source).slice(0,q.source.take));}A.equal(schedule.length,0);}
 A.equal(native,0);A.equal(g.studioCareerLedger.length,28);A.equal(g.studioCompetitionArchive.length,28);A.ok(g.studioCareerLedger.every(e=>e.detail));});

test('actual league creation roster selection matches New Career payload and validates every historical regional quota',()=>{
 const source=fs.readFileSync('src/js/worker/core/league.js','utf8');
 const binding=source.match(/import defaultTeams from '([^']+)'/);A.ok(binding);
 const resolver=require(require('node:path').resolve('src/js/worker/core',binding[1]));
 A.equal(resolver,S.defaultTeams);
 // Execute the actual worker roster assignment rather than substituting a sample field.
 const assignment=source.match(/^    const teamsDefault = [^;]+;/m)[0];
 const workerRoster=new Function('defaultTeams','helpers','typeid','yearid',assignment+'return teamsDefault;');
 for(const id of S.types)for(const era of [0,2019])A.deepEqual(workerRoster(resolver,helpers,id,era),S.defaultTeams(helpers,id,era));
 const s={...state('worlds-2019',6),yearid:2019,startingSeason:2019,teams:[{tid:-1},...roster(6,2019)]};
 const args=S.payload(s),teams=workerRoster(resolver,helpers,args[4],args[7]),project=args[10].studioProject,profile=E.select(project,args[0],args[4]);
 A.equal(teams.length,116);A.equal(new Set(teams.map(t=>t.cid)).size,13);
 const oldTeams=helpers.getTeamsWorldsDefault();
 const independent=profile.nodes.filter(n=>n.extraTournament&&L.dependencies(n.extraTournament).length===0);
 A.throws(()=>independent.forEach(n=>L.prepare(n.extraTournament,oldTeams)),/could not fill quota 4; only 0 unique eligible teams available/);
 for(const n of independent){const prepared=L.prepare(n.extraTournament,teams);A.equal(prepared.teams.length,n.extraTournament.selection.limit);}
 for(const nodes of Object.values(E.compileProfile(profile).stages))A.equal(E.generate(nodes,teams).fixtures.length,940);
});

// Historical variants are actual editable calendar projects, not just changed dates.
test('historical era international formats complete with unique qualifiers and expected stages',()=>{
 for(const id of ['worlds-2013','worlds-2014','worlds-2017','worlds-2023']){
   const preset=P.presets.find(p=>p.id===id),p=P.make(id),teams=roster(preset.typeid,preset.yearid);
   A.equal(S.validate({...state(id,6),yearid:preset.yearid,startingSeason:preset.startYear,teams:[{tid:-1},...teams]}),null);
   for(const split of ['Spring','Summer']){
     const config=E.cups(p,preset.startYear,6,split).at(-1);
     if(split==='Spring'&&preset.startYear<2015){A.notEqual(config.competitionId,'msi');continue;}
     const used=new Set(),entrants=config.selection.sources.flatMap(src=>{
       const regions=preset.yearid===2019?P.historicalRegions:P.regions,cid=regions.find(r=>split.toLowerCase()+'-'+r.id===src.sourceId).cid;
       const selected=teams.filter(t=>t.cid===cid&&!used.has(t.tid)).slice(0,src.take);A.equal(selected.length,src.take);selected.forEach(t=>used.add(t.tid));return selected;
     });
     A.equal(entrants.length,config.selection.limit);
     const s=finish(T.start(config.plan,entrants));A.equal(s.qualified.length,1);A.equal(new Set(s.teams.map(t=>t.tid)).size,entrants.length);
     if(id==='worlds-2023'&&split==='Summer'){A.equal(entrants.length,22);A.equal(s.history[0].qualified.length,16);A.equal(s.history[1].qualified.length,8);A.equal(s.history[1].rounds.length,5);}
     if(id==='worlds-2013'&&split==='Summer'){A.equal(entrants.length,14);A.equal(s.history[0].qualified.length,8);}
   }
 }
});

test('NA promotion preset is selectable, awards both tiers, and exchanges current clubs annually',()=>{const id='na-promotion',p=P.make(id),Eco=require('../src/editor/ecosystem.js'),base=roster(0);let clubs=Eco.projectTeams(p.profiles[0].leagueDesign,base);A.equal(S.validate({...state(id),teams:[{tid:-1},...base]}),null);A.equal(S.payload(state(id))[10].studioProject.profiles[0].leagueDesign.movement[0].slots,1);for(let year=2026;year<2029;year++){const sch=E.schedule(p,year,0,'Summer',clubs);A.equal(sch.fixtures.length,42);A.ok(sch.fixtures.every(([a,b])=>clubs[a].did===clubs[b].did));const ranked=clubs.map(t=>({...t,winp:t.tid/10}));const cups=E.cups(p,year,0,'Summer');A.equal(cups.length,2);for(const [i,c] of cups.entries()){const s=L.prepare(c,ranked);A.equal(s.teams.length,i===0?4:6);A.ok(s.teams.every(t=>clubs.find(x=>x.tid===t.tid).did===1-i));A.equal(finish(s).qualified.length,1);}const next=E.leagueTransition(p,year+1,0,clubs,ranked);A.equal(next.moves.length,2);A.equal(next.teams.filter(t=>t.did===0).length,6);A.equal(next.teams.filter(t=>t.did===1).length,4);A.deepEqual(next.teams.map(t=>t.tid),clubs.map(t=>t.tid));clubs=next.teams;}});

test('rebuilt 2023 and 2025 starts share actual worker roster selection, preserve imported rosters and admit all splits',()=>{
 const source=fs.readFileSync('src/js/worker/core/league.js','utf8');
 const code=source.slice(source.indexOf('    const teamsDefault = defaultTeams('),source.indexOf('    let teams: any;',source.indexOf('    const teamsDefault = defaultTeams(')));
 const workerRoster=new Function('defaultTeams','helpers','typeid','yearid','leagueFile','studioProject',code+'return teamsDefault;');
 for(const id of ['worlds-2023-rebuilt','worlds-2025-rebuilt']){
  const preset=P.presets.find(p=>p.id===id),p=P.make(id),teams=S.presetTeams(helpers,id,6,0);
  const a=S.payload({...state(id,6),startingSeason:preset.startYear,teams:[{tid:-1},...teams]});
  A.deepEqual(workerRoster(S.defaultTeams,helpers,6,0,a[10],p),teams);
  A.deepEqual(teams.map(t=>t.tid),Array.from({length:preset.teams},(_,i)=>i));
  A.equal(new Set(teams.map(t=>t.abbrev)).size,teams.length);
  A.deepEqual(preset.rosterRegions.map(r=>teams.filter(t=>t.cid===r.cid).length),preset.counts);
  for(const r of preset.rosterRegions)if(r.countryCounts)for(const [country,n] of Object.entries(r.countryCounts))A.equal(teams.filter(t=>t.cid===r.cid&&t.country===country).length,n);
  E.validateEraRoster(p,preset.startYear,6,teams);
  const saved={teams,gameAttributes:[{key:'phase',value:0},{key:'gameType',value:6},{key:'season',value:preset.startYear+1},{key:'studioProject',value:p}]};
  const restored=S.payload({...state(id,6),format:'restore',customize:'custom-rosters',leagueFile:saved,teams:[{tid:-1},...teams]});
  A.deepEqual(restored[10].teams,teams);A.deepEqual(S.projectFor({...state(id,6),leagueFile:saved}),p);
 }
});
test('rebuilt 2023 and 2025 calendars execute through actual modular bridge for two years with same-year qualification',async()=>{
 const B=await import('../src/js/worker/core/studioCup.mjs'),M=await import('../src/js/worker/core/modularLifecycle.mjs'),S2=await import('../src/js/worker/core/studioStructure.mjs');
 for(const id of ['worlds-2023-rebuilt','worlds-2025-rebuilt']){
  const preset=P.presets.find(p=>p.id===id),p=P.make(id),teams=S.presetTeams(helpers,id,6,0);let schedule=[];
  const g={season:preset.startYear,seasonSplit:'Spring',gameType:6,studioProject:p,studioCompetitionArchive:[],studioCareerLedger:[],studioTournamentHistory:[],studioMovementHistory:[]};
  const idb={cache:{teams:{getAll:async()=>teams,put:async()=>{throw Error('Fixed topology must not move clubs');}},teamSeasons:{put:async()=>{},indexGet:async(_,k)=>({cash:10000,won:10,lost:5,wonWinter:100-Number(k.split(',')[0]),lostWinter:1,wonSpring:100-Number(k.split(',')[0]),lostSpring:1,wonSummer:100-Number(k.split(',')[0]),lostSummer:1})},flush:async()=>{}}};
  const season={setSchedule:async a=>{schedule=a;},newSchedulePlayoffsDay:async()=>{throw Error('Native fallback');}},league={setGameAttributes:async a=>Object.assign(g,structuredClone(a))};
  for(const year of [preset.startYear,preset.startYear+1]){
   g.season=year;const plan=M.compileModularSeason(p,year,6,teams);
   A.deepEqual(plan.events.filter(e=>e.kind==='regular-season').map(e=>e.fixtures.length),id.includes('2023')?[890,890]:[358,716,716]);
   for(const split of plan.splits){
    g.seasonSplit=split;await B.preflight(g,idb);await B.startPre(g,idb,season,league);
    let days=0,done=false;while(!done){A.ok(days++<300);done=await B.saveDay(g,idb,season,league,schedule.map(([a,b])=>({team:[{id:a,stat:{pts:Number(a<b)}},{id:b,stat:{pts:Number(b<a)}}]})));g.studioTournament=structuredClone(g.studioTournament);}
    const editions=g.studioCompetitionArchive.filter(e=>e.year===year&&e.split===split),final=editions.at(-1);
    const expected=split==='Winter'?5:split==='Spring'?(id.includes('2023')?13:10):id.includes('2023')?22:17;
    A.equal(final.state.teams.length,expected);A.equal(new Set(final.state.teams.map(t=>t.tid)).size,expected);
    for(const q of final.qualification){const src=editions.find(e=>e.competitionId===q.source.sourceId);A.ok(src);A.deepEqual(q.tids,L.placements(src).slice(q.source.skip||0,(q.source.skip||0)+q.source.take));}
    if(id.includes('2023')&&split==='Summer'){const q=editions.find(e=>e.competitionId==='worlds-qualifying-series');A.equal(q.state.teams.length,2);A.equal(final.state.history[0].qualified.length,16);}
   }
   const update=await S2.nextStructure(g,idb);Object.assign(g,update);A.equal(g.studioMovementHistory.at(-1).moves.length,0);A.equal(g.divs.length,preset.counts.length);
  }
 }
});
