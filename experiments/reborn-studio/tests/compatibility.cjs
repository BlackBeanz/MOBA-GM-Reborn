const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const dist=path.join(__dirname,'../dist');
const ctx=vm.createContext({structuredClone});
ctx.window=ctx;
for(const name of ['runtime/tournament','runtime/suite-model','runtime/ecosystem','runtime/live-tournament','runtime/engine','runtime/presets','runtime/identity','runtime/roster-data','runtime/roster-model','runtime/database-compiler','model','database','academy-preset','academy']){
  vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx,{filename:name});
}
const run=s=>vm.runInContext(s,ctx);
const game=process.argv[2]?require(path.resolve(process.argv[2],'src/js/ui/components/newLeagueSetup.cjs')):null;
function newCareer(data){
 const parsed=game.compileImport(data);
 const state={name:'Compatibility test',format:'custom',customize:'custom-rosters',leagueFile:parsed,studioProject:parsed.studioProject,typeid:parsed.typeid,yearid:parsed.yearid,startingSeason:parsed.startingSeason,teams:parsed.teams,tid:0,champid:0,patchid:0,difficulty:0,GMCoachid:0,randomizeRosters:false};
 assert.equal(game.validate(state),null);
 assert.equal(game.payload(state)[10].studioProject.name,data.studioProject.name);
}
const presets=run('Presets.presets.map(p=>p.id)');
let compiled=0;
for(const id of ['starter',...presets]){
 ctx.workspaceId=id;const w=run('loadPreset(workspaceId)');ctx.candidate=w;
 const result=run('checkWorkspace(candidate)');
 assert(result.every(x=>x.ok),id+' '+JSON.stringify(result));
 assert.equal(run("exportGame(candidate,'calendar').name"),w.calendar.name);
 if(w.database){const spec=run("exportGame(candidate,'start')");if(game)newCareer(spec);const restored=ctx.importStudio(spec,w);assert.equal(restored.database.teams.length,w.database.teams.length);compiled++;}
 console.log(id,result.map(x=>x.detail).join(' | '));
}
const w=ctx.starter();ctx.candidate=w;
const stage=w.calendar.profiles[0].nodes.find(n=>n.extraTournament).extraTournament.plan.stages[0];
assert.equal(stage.graph.matches.length,4);
stage.graph.matches[0].a='';
assert.throws(()=>run("exportGame(candidate,'calendar')"));
assert.equal(ctx.importStudio(w).calendar.name,w.calendar.name);
console.log('Passed '+(presets.length+1)+' calendars, '+compiled+' compiled starts, invalid-bracket rejection and workspace draft recovery.');

for (const layout of ['na','eu','classic','worlds']) {
  const custom=ctx.newDatabase('Custom circuit',layout,{},true,2028);
  assert.equal(custom.calendar.name,'Custom circuit');
  assert.equal(custom.database.players.length,custom.database.teams.length*5);
  const spec=ctx.exportGame(custom,'start');
  if(game)newCareer(spec);
}
const empty=ctx.newDatabase('Pacific league','custom',{NA:6,EU:8},false,2028);
assert.equal(empty.database.teams.length,14);
assert.equal(empty.database.players.length,0);
assert.equal(ctx.exportGame(empty,'calendar').profiles[0].mode,'double');
assert.throws(()=>ctx.exportGame(empty,'start'),/compiler supports/);
assert.throws(()=>ctx.newDatabase('Big','custom',{NA:257},false,2027));
const single=ctx.newDatabase('Seattle circuit','na',{},false,2028);
const withPlayer=run("StudioRoster.addPlayer")(single.database,{country:'Canada',role:'MID',tid:2});
const authored=JSON.stringify(withPlayer.players[0]);
const filledClub=ctx.fillLineups(withPlayer,222,2);
assert.equal(filledClub.players.length,5);
assert.equal(JSON.stringify(filledClub.players[0]),authored);
assert.equal(ctx.fillLineups(filledClub,222,2).players.length,5);
single.database=ctx.fillLineups(filledClub,222);
assert.equal(single.database.players.length,50);
if(game)newCareer(ctx.exportGame(single,'start'));
const sample={startingSeason:2020,teams:[
  {tid:20,cid:1,region:'Cascade',abbrev:'CC',country:'NA'},
  {tid:3,cid:1,region:'Evergreen',abbrev:'CC'}
],players:[
  {tid:20,pid:41,pos:'TOP',userID:'Ace',born:{year:2000,country:'USA'},ratings:[{ovr:52,pot:70}]},
  {tid:3,pid:55,pos:'JUNGLE',userID:'ace',born:{year:1999,country:'Canada'}},
  {tid:-2,pid:0,pos:'MID'}
]};
const imported=ctx.convertLegacyRoster(sample,'Pacific',2028,{'1':'NA'});
assert.equal(imported.project.database.players.length,2);
assert.equal(imported.project.database.players[0].tid,1);
assert.equal(imported.project.database.players[0].age,20);
assert.equal(imported.project.database.players[0].pid,41);
assert.equal(imported.changes.handles,1);
assert.equal(imported.changes.abbreviations,1);
assert.equal(imported.changes.inactive,1);
assert.equal(ctx.exportGame(imported.project,'calendar').name,'Pacific');
assert.throws(()=>ctx.convertLegacyRoster(sample,'Pacific',2028,{}),/Assign a region/);
assert.equal(sample.players[1].userID,'ace');
console.log('Passed custom database creation, role filling, roster conversion and all four career layouts.');
if(process.argv[3]){
  const legacy=JSON.parse(fs.readFileSync(process.argv[3],'utf8').replace(/^\uFEFF/,''));
  for(const region of ['','NA']){
    const {project,changes}=ctx.convertLegacyRoster(legacy,'Historical league',2020,{},region);
    const calendar=ctx.exportGame(project,'calendar');
    const restored=ctx.importStudio(JSON.parse(JSON.stringify(project)));
    assert.equal(restored.database.players.length,project.database.players.length);
    if(!region)assert.equal(project.database.teams.length,legacy.teams.length);
    if(region)assert(ctx.databaseShape(project.database));
    console.log('Legacy roster',region||'all regions',project.database.teams.length,'clubs',project.database.players.length,'players',calendar.profiles[0].mode,JSON.stringify(changes));
  }
}
const two=ctx.newDatabase('Rivals','custom',{EU:2},true,2028).database;
const renamed=ctx.renameClubList(two,'EU','Seattle Sound\tSEA\nPortland Pines\tPDX');
assert.equal(renamed.teams[0].region,'Seattle Sound');
assert.deepEqual(renamed.players,two.players);
assert.throws(()=>ctx.renameClubList(two,'EU','Seattle Sound\tSEA\nPortland Pines\tsea'),/appears more than once/);
assert.throws(()=>ctx.renameClubList(two,'EU','One row\tONE'),/one row for each/);

// The raw editor must produce the same files as the visual editor.
ctx.addEventListener=()=>{};
vm.runInContext(fs.readFileSync(path.join(dist,'builder.js'),'utf8'),ctx,{filename:'builder.js'});
const baseline=ctx.starter();
const changed=ctx.withRawSection(baseline,'options',JSON.stringify({...baseline.options,startingSeason:2030}));
assert.equal(baseline.options.startingSeason,2026);
assert.equal(ctx.outputFor(changed,'start').startingSeason,2030);
if(game)newCareer(ctx.outputFor(changed,'start'));
for(const key of ['teams','players','database','calendar','options']){
  const data=ctx.jsonFor(baseline,key);
  const roundTrip=ctx.withRawSection(baseline,key,JSON.stringify(data));
  assert.deepEqual(ctx.jsonFor(roundTrip,key),data);
}
assert.throws(()=>ctx.withRawSection(baseline,'options','{"seed":'),/JSON|Unexpected|position/i);
assert.throws(()=>ctx.withRawSection(baseline,'options',JSON.stringify({...baseline.options,startingSeason:0})),/startingSeason/);
assert.throws(()=>ctx.withRawSection(baseline,'options',JSON.stringify({...baseline.options,database:{}})),/Unknown career setting/);
assert.throws(()=>ctx.withRawSection(baseline,'teams','[]'),/organization|player/i);
assert.throws(()=>ctx.withRawSection(baseline,'calendar','null'),/calendar object/);
const calendarOnly=ctx.workspace(baseline.calendar);
assert.equal(ctx.outputFor(calendarOnly,'calendar').name,baseline.calendar.name);
assert.throws(()=>ctx.outputFor(calendarOnly,'database'),/roster/);
assert.throws(()=>ctx.outputFor(empty,'start'),/separately/);
const sources=run('Object.values(engineExcerpts).map(x=>typeof x.code)');
assert(sources.length>=4&&sources.every(t=>t==='function'));
console.log('Passed raw JSON round trips, invalid edit rejection, output validation and edited New Career import.');

vm.runInContext(fs.readFileSync(path.join(dist,'league-graph.js'),'utf8'),ctx,{filename:'league-graph.js'});
const original=ctx.starter();
const removed=ctx.deleteClubFromProject(original,2,true,false);
assert.equal(removed.database.teams.length,9);
assert.equal(removed.database.players.filter(p=>p.tid===2).length,0);
assert.equal(removed.database.players.length,original.database.players.length);
assert.equal(original.database.teams.length,10);
const rebuilt=ctx.deleteClubFromProject(original,2,false,true);
assert.equal(rebuilt.database.players.length,45);
assert.equal(rebuilt.database.teams.at(-1).tid,8);
ctx.exportGame(rebuilt,'calendar');
const structure=run('Suite.topology(Presets.sampleTeams("na-modern"))');
structure.tiers.push({id:2,level:2,name:'Challenger'});
structure.divisions.push({did:1,cid:0,tier:1,name:'Academy'});
structure.teams.slice(-4).forEach(t=>t.did=1);
ctx.setStructureLink(structure,'division',1,2);
ctx.setStructureLink(structure,'club',0,1);
assert.equal(structure.teams[0].did,1);
assert.equal(structure.divisions[1].tier,2);
console.log('Passed club deletion, free agency, calendar rebuild and graph membership checks.');
const linkedStart=ctx.academyStart();
assert.equal(linkedStart.database.teams.filter(t=>t.parentTid!=null).length,10);
assert.equal(linkedStart.database.teams[10].parentTid,0);
assert(ctx.checkWorkspace(linkedStart,false).every(r=>r.ok));
assert.equal(ctx.outputFor(linkedStart,'calendar').profiles[0].leagueDesign.teams[10].parentTid,0);
assert.throws(()=>ctx.outputFor(linkedStart,'start'),/academy links/);
linkedStart.database.teams[10].parentTid=11;
assert.throws(()=>ctx.syncAcademies(linkedStart),/independent parent/);
console.log('Passed academy preset, affiliation validation and export checks.');
const family=ctx.academyStart();
const detached=ctx.deleteClubFromProject(family,0,true,false);
ctx.syncAcademies(detached);
assert.equal(detached.database.teams.find(t=>t.tid===10).parentTid,undefined);
assert.equal(detached.calendar.profiles[0].leagueDesign.teams.find(t=>t.tid===10).parentTid,undefined);
assert.equal(JSON.stringify(detached.database.players.filter(p=>p.tid===10)),JSON.stringify(family.database.players.filter(p=>p.tid===10)));
const teams=family.database.teams.map(t=>({...t,cid:0,did:t.tid<10?0:1,budget:t.tid}));
ctx.career={save:{teams,studioProject:family.calendar},attrs:{clubPresentation:{colors:{1:'#123456'}}}};
ctx.commitCareerLinks(teams.map(t=>t.tid===10?{...t,parentTid:1}:t));
assert.equal(ctx.career.save.teams[10].budget,10);
assert.equal(ctx.career.attrs.clubPresentation.colors[10],'#123456');
assert.equal(family.calendar.profiles[0].leagueDesign.teams.find(t=>t.tid===10).parentTid,1);
console.log('Passed parent deletion, academy roster preservation and career reassignment.');
