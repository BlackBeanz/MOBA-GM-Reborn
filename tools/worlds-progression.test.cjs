'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs');
const draw=import('../src/js/worker/core/tournamentDraw.mjs');
const fixture=require('./fixtures/worlds-round10.json');
const source=fs.readFileSync('src/js/worker/core/season.js','utf8');
const game=fs.readFileSync('src/js/worker/core/game.js','utf8');
const body=source.slice(source.indexOf('function seriesStartEndSkip('),source.indexOf('async function getDaysLeftSchedule(')).replace('depth: number = 0): Promise<boolean>','depth = 0)');
const update=game.slice(game.indexOf('async function updatePlayoffSeries('),game.indexOf('\n/**',game.indexOf('async function updatePlayoffSeries('))).replace('results: GameResults, conditions: Conditions','results, conditions');
async function engine(bracket){
 const tools=await draw, g={gameType:'5',yearType:0,seasonSplit:'Summer',playoffWins:3,season:2026,fullLadder:true,confs:[]};let schedule=[];
 const teamSeasons=new Map();const cache={playoffSeries:{get:async()=>bracket,put:async b=>{bracket=b;}},teamSeasons:{indexGet:async(k,key)=>{if(!teamSeasons.has(key))teamSeasons.set(key,{hype:.5,cash:0,revenues:{nationalTv:{amount:0}}});return teamSeasons.get(key);},put:async()=>{}}};
 const args={...tools,g,league:{setGameAttributes:async attrs=>Object.assign(g,attrs)},helpers:{deepCopy:structuredClone,orderByChampPoints:a=>a},idb:{cache,getCopies:{teamsPlus:async()=>[]}},setSchedule:async tids=>{schedule=tids;},console:{log(){},info(){},warn(){}},random:{randInt:(a,b)=>a},Math};
 const season=new Function(...Object.keys(args),body+'\nreturn {newSchedulePlayoffsDay,seriesStartEnd,seriesStartEndSkip,worldsGroups,remainingGamesInSeries};')(...Object.values(args));
 const fn=new Function(...Object.keys(args),'season',update+'\nreturn updatePlayoffSeries;')(...Object.values(args),season);
 return {season,fn,getSchedule:()=>schedule};
}
test('exported broken round is detected before another match can be scheduled',async()=>{const b=structuredClone(fixture);const e=await engine(b);await assert.rejects(()=>e.season.newSchedulePlayoffsDay(),/duplicate team 32/);});
test('actual legacy scheduler resumes from regional finals and completes Worlds, with 16 unique group teams and valid best-of-five scores',async()=>{
 for(let run=0;run<20;run++){
  const b=structuredClone(fixture);b.currentRound=7;for(let i=8;i<b.series.length;i++)b.series[i]=[];
  const e=await engine(b);let over=await e.season.newSchedulePlayoffsDay();assert.equal(b.currentRound,8);const ids=b.series[8].flatMap(m=>[m.home.tid,m.away.tid]);assert.equal(new Set(ids).size,16);assert.ok(ids.includes(32));assert.ok(ids.includes(33));
  let batches=0;let state=run+123;const rng=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2**32;};
  while(!over){assert.ok(++batches<50,'tournament must terminate');const schedule=e.getSchedule();const participants=schedule.flat();assert.equal(participants.length,new Set(participants).size,'no duplicate teams in one batch');assert.ok(schedule.length);const results=schedule.map(([a,b])=>{const win=rng()<.5;return{team:[{id:a,stat:{pts:win?1:0}},{id:b,stat:{pts:win?0:1}}]};});await e.fn(results,{});over=await e.season.newSchedulePlayoffsDay();}
  assert.equal(b.currentRound,11);for(let i=9;i<=11;i++)for(const m of b.series[i]){assert.ok(m);assert.equal(Math.max(m.home.won,m.away.won),3);assert.ok(Math.min(m.home.won,m.away.won)<3);}
 }
});
test('exact pair attribution does not credit the wrong series even when a team appears twice',async()=>{const b=structuredClone(fixture),e=await engine(b);await e.fn([{team:[{id:32,stat:{pts:1}},{id:45,stat:{pts:0}}]}],{});assert.equal(b.series[9][0].home.won,24);assert.equal(b.series[9][1].home.won,1);});
test('bounded group draw returns a finite result even when regional conflicts cannot be avoided',async()=>{const {drawGroups,pickEligible}=await draw;const pools=Array.from({length:4},(_,i)=>Array.from({length:4},(_,j)=>({tid:i*4+j,placement:'NA'+(i+1)})));const d=drawGroups(pools,()=>.5);assert.equal(d.conflicts,24);assert.equal(new Set(d.groups.flat().map(t=>t.tid)).size,16);assert.equal(pickEligible(pools[0],pools[1],()=>0),0);});
