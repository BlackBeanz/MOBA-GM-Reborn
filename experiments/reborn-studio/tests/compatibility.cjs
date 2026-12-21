const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const dist=path.join(__dirname,'../dist');
const runtime=process.env.REBORN_STUDIO_RUNTIME||path.join(dist,'runtime');
const ctx=vm.createContext({structuredClone});
ctx.window=ctx;
for(const name of ['runtime/tournament','runtime/suite-model','runtime/ecosystem','runtime/live-tournament','runtime/engine','runtime/international-circuit','runtime/historical-international','runtime/presets','runtime/identity','runtime/roster-data','runtime/roster-model','runtime/database-compiler','model']){
  vm.runInContext(fs.readFileSync(name.startsWith('runtime/')?path.join(runtime,name.slice(8)+'.js'):path.join(dist,name+'.js'),'utf8'),ctx,{filename:name});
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
