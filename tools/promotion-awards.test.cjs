'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const P=require('../src/editor/presets.js'),E=require('../src/editor/engine.js');
async function awardsFor(players,modular=true){
 const project=P.make('na-promotion-playoff'),clubs=P.sampleTeams('na-promotion-playoff');
 const fixtures=E.schedule(project,2023,0,'Summer',clubs).fixtures;
 const teams=clubs.map(t=>{const games=fixtures.filter(pair=>pair.includes(t.tid)).length;return {...t,seasonAttrs:{won:Math.floor(games/2),lost:Math.ceil(games/2)}};});
 const g={season:2023,gameType:0,confs:[{cid:0,name:'NA'}],studioProject:modular?project:null,teamAbbrevsCache:clubs.map(t=>t.abbrev),userTid:0,numGames:10};
 let awards,assigned;
 const source=fs.readFileSync('src/js/worker/core/season.js','utf8');
 const start=source.indexOf('async function doAwards(conditions'),end=source.indexOf('async function getSchedule',start);
 const body=source.slice(start,end).replace('conditions: Conditions','conditions').replace('const awards: any','const awards').replace('let players: any','let players');
 const args={g,Studio:E,EsportsAwards:require('../src/js/common/esportsAwards.cjs'),PLAYER:{FREE_AGENT:-1},helpers:{orderByWinp:t=>t,leagueUrl:()=>'/test'},_:{last:a=>a.at(-1)},idb:{getCopies:{teamsPlus:async()=>teams,playersPlus:async()=>structuredClone(players)},cache:{players:{indexGetAll:async()=>players},awards:{put:async a=>{awards=a;}}}},saveAwardsByPlayer:async a=>{assigned=a;},logEvent:()=>{}};
 const run=new Function(...Object.keys(args),body+'\nreturn doAwards;')(...Object.values(args));await run({});
 return {awards,assigned,teams};
}
function p(pid,tid,gp){return {pid,tid,name:'Player '+pid,abbrev:'T'+tid,draft:{year:2022},stats:{gp,gs:gp,kda:3,fg:4,fga:2,fgp:6,stl:5,trb:10,blk:0,pts:0,ast:0}};}
test('real annual awards handler completes promotion preset with ten and six game schedules',async()=>{
 const players=Array.from({length:50},(_,i)=>p(i,Math.floor(i/5),i<30?10:6));
 const {awards,assigned,teams}=await awardsFor(players);
 A.equal(teams[0].seasonAttrs.won+teams[0].seasonAttrs.lost,10);
 A.equal(teams[6].seasonAttrs.won+teams[6].seasonAttrs.lost,6);
 A.ok(awards.mvp);A.equal(awards.allLeague.flatMap(t=>t.players).length,15);
 A.ok(assigned.every(a=>Number.isInteger(a.pid)));
});
test('short or sparse awards pools do not invent appearances or dereference missing candidates',async()=>{
 const {awards,assigned}=await awardsFor([p(1,0,6),p(2,6,4),p(3,7,0),{pid:4,tid:8}]);
 A.equal(awards.allLeague.flatMap(t=>t.players).length,2);
 A.ok(assigned.every(a=>[1,2].includes(a.pid)));
 const empty=await awardsFor([]);A.equal(empty.awards.mvp,undefined);A.equal(empty.assigned.length,0);
 const legacy=await awardsFor([p(1,0,10)],false);A.equal(legacy.awards.mvp,undefined);A.equal(legacy.awards.allLeague.flatMap(t=>t.players).length,0);
});
