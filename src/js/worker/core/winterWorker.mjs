/* Gated adapter for the career worker. No public action or phase transition yet.
 * The owner must hold the league simulation/phase lock throughout every operation.
 * A single attribute is the checkpoint, so there are no partial standings writes.
 */
import * as W from './winterRuntime.mjs';
import {makeJob,runSimulationBatch} from './simBatch.mjs';
const KEY='studioWinterCheckpoint',copy=x=>JSON.parse(JSON.stringify(x));
function seed(year,revision,home,away){let x=(year*2654435761)^revision;for(const n of [home,away])x=Math.imul(x^n,16777619);return x>>>0;}
export function createWinterWorker({g,cache,league,loadTeams,setDraftOrder,ownsLock,runBatch=runSimulationBatch}){
 const lid=g.lid;
 let busy=false,failed=false;
 function scope(){if(failed)throw Error('Winter checkpoint write failed; reload the career before retrying');if(g.lid!==lid||!ownsLock())throw Error('Winter worker requires the current league simulation lock');}
 async function exclusive(fn){scope();if(busy)throw Error('Winter operation already in progress');busy=true;try{return await fn();}finally{busy=false;}}
 async function load(){scope();const row=await cache.gameAttributes.get(KEY);scope();return row?.value?copy(row.value):null;}
 async function commit(next,expected){
  scope();const current=await load();
  if(expected===null?current!==null:!current||current.year!==expected.year||current.revision!==expected.revision||current.stage!==expected.stage)throw Error('Stale persisted Winter checkpoint');
  if(next.year!==g.season)throw Error('Winter checkpoint year does not match career');
  try{await league.setGameAttributes({[KEY]:copy(next)});await cache.flush();}catch(e){failed=true;throw e;}
 }
 async function current(){const s=await load();if(!s||s.year!==g.season)throw Error('No Winter checkpoint for this season');return s;}
 return {
  // A completed prior year can be replaced, but an unfinished year cannot.
  start(profile,teams){return exclusive(async()=>{const old=await load();if(old&&(old.year>=g.season||old.stage!=='complete'))throw Error('Winter checkpoint already exists or previous Winter is unfinished');const s=W.createWinter(profile,teams,g.season);await commit(s,old);return W.summary(s);});},
  read(){return exclusive(async()=>W.summary(await current()));},
  playDay(){return exclusive(async()=>{
   const s=await current();
   return W.summary(await W.runDay(s,{
    simulate:async request=>{
     const fixtures=request.fixtures.map((f,i)=>({...f,gid:request.revision*256+i}));
     const {teams,pool}=await loadTeams(fixtures);scope();
     const jobs=[];
     for(const game of fixtures){
      if(!teams[game.homeTid]||!teams[game.awayTid])throw Error('Missing Winter simulation roster');
      game.champions={drafted:await setDraftOrder([],game)};
      jobs.push(makeJob(game,teams[game.homeTid],teams[game.awayTid],seed(s.year,s.revision,game.homeTid,game.awayTid)));
     }
     const batch=await runBatch(jobs,pool);scope();
     // These are checkpoint-local IDs, not persistent game-log IDs.
     if(!Array.isArray(batch.results)||batch.results.length!==jobs.length||new Set(batch.results.map(r=>r.gid)).size!==jobs.length||batch.results.some(r=>!fixtures.some(f=>f.gid===r.gid&&f.homeTid===r.team?.[0]?.id&&f.awayTid===r.team?.[1]?.id)))throw Error('Winter simulation returned mismatched match IDs');
     return batch.results;
    },
    commit:async(next,rev)=>{if(rev!==s.revision)throw Error('Stale Winter matchday');await commit(next,s);}
   }));
  });},
  advanceManagement(days=1){return exclusive(async()=>{const s=await current(),next=W.advanceBreak(s,s.revision,days);await commit(next,s);return W.summary(next);});},
  finish(){return exclusive(async()=>{const s=await current(),next=W.finishWinter(s,s.revision);await commit(next,s);return W.summary(next);});}
 };
}
