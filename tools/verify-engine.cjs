'use strict';
const fs=require('node:fs');
const A=require('../src/js/common/esportsAttributes.cjs');
function inspect(save,seasonArg){
 const g=Array.isArray(save.gameAttributes)?Object.fromEntries(save.gameAttributes.map(r=>[r.key,r.value])):save.gameAttributes||{};
 const expected=g.studioProject?.matchEngineVersion??1;
 if(![1,2,3].includes(expected))throw Error('Unsupported configured engine version');
 const season=seasonArg===undefined?g.season:Number(seasonArg);
 if(!Number.isInteger(season))throw Error('Invalid season');
 const games=(save.games||[]).filter(m=>m.season===season),versions={},builds={};
 for(const m of games){const v=m.matchFlow?.engineVersion??1;versions[v]=(versions[v]||0)+1;const b=m.matchFlow?.buildId||'unrecorded';builds[b]=(builds[b]||0)+1;}
 const players=(save.players||[]).filter(p=>p.tid>=0),rows=players.map(p=>p.ratings?.filter(r=>r.season===season).at(-1)).filter(Boolean);
 const native=rows.filter(r=>r.gameplayAttributeVersion===A.version&&A.validate(r.gameplayAttributes)).length;
 const wrong=games.filter(m=>(m.matchFlow?.engineVersion??1)!==expected).length;
 const missingGold=expected===3?games.filter(m=>!['goldDiff10','goldDiff15','goldDiffEnd'].every(k=>Number.isFinite(m.matchFlow?.[k]))).length:0;
 return {season,requestedEngine:expected,retainedGames:games.length,versions,builds,incorrectEngineGames:wrong,missingGoldTelemetry:missingGold,signedPlayers:players.length,signedPlayersWithSeasonRatings:rows.length,nativeRatingRows:native,storedRuntime:g.studioEngineStatus??null,matchEngineVerified:games.length>0&&!wrong&&!missingGold,attributesVerified:expected!==3||(rows.length>0&&rows.length===players.length&&native===rows.length)};
}
if(require.main===module){try{const [path,season]=process.argv.slice(2);if(!path)throw Error('Usage: npm run verify:engine -- league.json [season]');const report=inspect(JSON.parse(fs.readFileSync(path,'utf8').replace(/^\uFEFF/,'')),season);console.log(JSON.stringify(report,null,2));if(!report.matchEngineVerified||!report.attributesVerified)process.exitCode=1;}catch(err){console.error(err.message);process.exitCode=1;}}
module.exports={inspect};
