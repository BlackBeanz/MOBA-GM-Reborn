'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const P=require('../src/editor/presets.js'),E=require('../src/editor/engine.js');
async function awardsFor(players,modular=true,v3=false,{history={},previous=null}={}){
 const project=P.make('na-promotion-playoff'),clubs=P.sampleTeams('na-promotion-playoff');
 const fixtures=E.schedule(project,2023,0,'Summer',clubs).fixtures;
 const teams=clubs.map(t=>{const games=fixtures.filter(pair=>pair.includes(t.tid)).length;return {...t,seasonAttrs:{won:Math.floor(games/2),lost:Math.ceil(games/2)}};});
 if(v3)project.matchEngineVersion=3;
 const g={season:2023,startingSeason:2022,gameType:0,confs:[{cid:0,name:'NA'}],studioProject:modular?project:null,teamAbbrevsCache:clubs.map(t=>t.abbrev),userTid:0,numGames:10};
 let awards,assigned;
 const source=fs.readFileSync('src/js/worker/core/season.js','utf8');
 const start=source.indexOf('async function doAwards(conditions'),end=source.indexOf('async function getSchedule',start);
 const body=source.slice(start,end).replace('conditions: Conditions','conditions').replace('const awards: any','const awards').replace('let players: any','let players');
 const raw=pid=>{const p=players.find(x=>x.pid===pid);if(!p?.stats)return [];return [{season:2023,tid:p.tid,gp:p.stats.gp,gs:p.stats.gs,fg:p.stats.fg*p.stats.gp,fga:p.stats.fga*p.stats.gp,fgp:p.stats.fgp*p.stats.gp,tp:(p.stats.tp||0)*p.stats.gp},...(history[pid]||[])];};
 const args={g,Studio:E,EsportsAwards:require('../src/js/common/esportsAwards.cjs'),PLAYER:{FREE_AGENT:-1},helpers:{orderByWinp:t=>t,leagueUrl:()=>'/test'},_:{last:a=>a.at(-1)},idb:{getCopies:{teamsPlus:async()=>teams,playersPlus:async()=>structuredClone(players),playerStats:async({pid})=>raw(pid)},getCopy:{awards:async()=>previous},cache:{playerStats:{indexGetAll:async(_,pid)=>raw(pid)},players:{indexGetAll:async()=>players},awards:{put:async a=>{awards=a;}}}},saveAwardsByPlayer:async a=>{assigned=a;},logEvent:()=>{}};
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

test('V3 annual awards have one player per role and correct assists/CS leader columns',async()=>{const roles=['TOP','JGL','MID','ADC','SUP'];const players=Array.from({length:50},(_,i)=>({...p(i,Math.floor(i/5),i<30?10:6),ratings:{pos:roles[i%5]},stats:{...p(i,0,10).stats,gp:i<30?10:6,fgp:i===4?18:6,fga:i===7?15:2,tp:i===3?300:100}}));const {awards,assigned}=await awardsFor(players,true,true);A.ok(awards.allLeague.every(t=>t.players.length===5&&new Set(t.players.map(p=>p.pos)).size===5));A.equal(assigned.find(a=>a.type==='League Assists Leader').pid,4);A.equal(assigned.find(a=>a.type==='League CS Leader').pid,3);});

test('career awards distinguish actual debut from draft year and require comparable previous season performance',async()=>{const roles=['TOP','JGL','MID','ADC','SUP'];const players=Array.from({length:50},(_,i)=>({...p(i,Math.floor(i/5),i<30?10:6),ratings:{pos:roles[i%5]},stats:{...p(i,0,10).stats,gp:i<30?10:6,fg:i===0?20:4,fgp:i===0?18:6,fga:2,tp:100}}));const history=Object.fromEntries(players.filter(p=>p.pid!==1).map(p=>[p.pid,[{season:2022,gp:5,fg:10,fga:10,fgp:20}]]));const previous={performanceVersion:2,performance:players.filter(p=>p.pid!==1).map(p=>({pid:p.pid,role:p.ratings.pos,games:10,score:p.pid===0?35:70}))};const {awards,assigned}=await awardsFor(players,true,true,{history,previous});A.equal(awards.roy.pid,1);A.equal(awards.mip.pid,0);A.equal(awards.allRookie.length,1);A.ok(assigned.some(a=>a.type==='Most Improved Player'&&a.pid===0));A.ok(awards.performance.length>0);});
