import fs from 'node:fs';
import {measure,compare} from './match-calibration.mjs';
import {fixture} from './benchmark-sim.mjs';
import {runMatch} from '../src/js/worker/core/simBatch.mjs';
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
try{
 const [mode,file,yearArg,countArg='3000',versionArg='1']=process.argv.slice(2);
 const engineVersion=Number(versionArg);
 if(![1,2,3].includes(engineVersion))throw Error('Engine version must be 1, 2 or 3');
 if(!['save','seeded'].includes(mode)||!file||!/^\d{4}$/.test(yearArg||''))throw Error('Usage: node tools/calibrate-matches.mjs <save|seeded> <benchmark.json> <year> [save.json|game count] [engine version 1|2|3]');
 const target=read(file).years?.[yearArg];
 if(!target)throw Error('No observed benchmark for '+yearArg+'; do not silently substitute another year');
 let records,description;
 if(mode==='save'){
  if(!process.argv[5])throw Error('Provide an exported save with box scores');
  const save=read(process.argv[5]);
  if(!Array.isArray(save.games))throw Error('Export must include box scores');
  records=save.games.filter(g=>String(g.season)===yearArg&&(process.argv[6]===undefined||(g.matchFlow?.engineVersion??1)===engineVersion));
  description='Retained save box scores; not necessarily all games played';
 }else{
  const count=Number(countArg);
  if(!Number.isSafeInteger(count)||count<1||count>50000)throw Error('Game count must be 1–50000');
  const {pool,jobs}=fixture();records=[];
  while(records.length<count){
   for(const job of jobs()){
    if(records.length===count)break;
    const i=records.length;job.seed=(1234+i)>>>0;job.game.gid=i;job.game.matchEngineVersion=engineVersion;
    records.push(runMatch(job,pool));
   }
  }
  description='Synthetic repeated roster fixture; not representative of league strength or draft diversity';
 }
 const actual=measure(records);
 if(!actual.games)throw Error('No valid games for requested year');
 console.log(JSON.stringify({version:1,mode,...(mode==='seeded'?{engineVersion}:{}),year:Number(yearArg),description,sourceGames:records.length,targetGames:target.games,actual,comparison:compare(actual,target)},null,2));
 if(actual.issues.length)process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=1;}
