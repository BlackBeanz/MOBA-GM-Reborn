/* Opt-in Winter execution core. No native phase, finance or database writes.
 * The caller owns scheduling, sim inputs and atomic checkpoint persistence.
 * Each successful action returns a new JSON-serializable checkpoint.
 */
import Studio from '../../../editor/engine.js';
import Live from '../../../editor/live-tournament.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const fail=m=>{throw Error(m);};
const integer=(n,min=0)=>Number.isInteger(n)&&n>=min;
const stages=['regular','regional','invitational','break','ready','complete'];
const sideKey=(a,b)=>JSON.stringify([a,b]);
const telemetry=()=>({games:0,players:[]});
const idOf=t=>t.tid;
function identity(t){return Object.fromEntries(['tid','cid','did','abbrev','region','name','regionCode','conferenceName'].filter(k=>t[k]!==undefined).map(k=>[k,t[k]]));}
// Preserve each club's fixture order while packing disjoint matches into days.
export function packDays(fixtures){
 const days=[],last=new Map();
 for(const [a,b] of fixtures){
  if(!integer(a)||!integer(b)||a===b)fail('Invalid Winter fixture');
  const i=Math.max(last.get(a)??-1,last.get(b)??-1)+1;
  (days[i]??=[]).push([a,b]);last.set(a,i);last.set(b,i);
 }
 return days;
}
function check(state){
 if(!state||state.version!==1||!integer(state.year,1900)||state.year>9999||!integer(state.revision)||!stages.includes(state.stage)||!Array.isArray(state.teams)||!Array.isArray(state.days)||!integer(state.day)||state.day>state.days.length||!integer(state.breakRemaining)||state.breakRemaining>30||!Array.isArray(state.records)||!Array.isArray(state.wave)||!Array.isArray(state.archive)||!Array.isArray(state.ledger))fail('Invalid Winter checkpoint');
 return state;
}
function expect(state,revision,stage){
 check(state);
 if(state.revision!==revision)fail('Stale Winter checkpoint revision');
 if(stage&&!stage.includes(state.stage))fail('Winter action unavailable during '+state.stage);
}
export function createWinter(profile,teams,year){
 if(!integer(year,1900)||year>9999||!integer(profile?.from,1900)||!integer(profile?.to,1900)||year<profile.from||year>profile.to)fail('Winter year is outside the selected calendar');
 const plan=Studio.compileWinter(profile,teams);
 if(!plan)fail('No Winter draft in this calendar');
 const clean=teams.map(identity),days=packDays(plan.schedule.fixtures);
 return {version:1,year,revision:0,stage:'regular',teams:clean,days,day:0,records:clean.map(t=>({tid:t.tid,won:0,lost:0})),regularResults:[],telemetry:telemetry(),regional:copy(plan.regional),international:copy(plan.international),breakDays:plan.breakDays,breakRemaining:plan.breakDays,wave:[],archive:[],ledger:[]};
}
export function standings(state){
 check(state);
 const rec=new Map(state.records.map(r=>[r.tid,r]));
 const rows=state.teams.map(t=>{const r=rec.get(t.tid),games=r.won+r.lost;return {...t,...r,games,winp:games?r.won/games:0};});
 const byRegion=new Map();
 for(const t of rows){if(!byRegion.has(t.cid))byRegion.set(t.cid,[]);byRegion.get(t.cid).push(t);}
 return [...byRegion].sort((a,b)=>a[0]-b[0]).map(([cid,teams])=>({cid,teams:teams.sort((a,b)=>b.winp-a.winp||b.won-a.won||a.tid-b.tid).map((t,i)=>({...t,rank:i+1}))}));
}
function rankedTeams(state){return standings(state).flatMap(r=>r.teams);}
export function pending(state){
 check(state);
 const pairs=state.stage==='regular'?state.days[state.day]||[]:state.stage==='regional'||state.stage==='invitational'?Live.groupFixtures(state.wave):[];
 return {revision:state.revision,year:state.year,split:'Winter',stage:state.stage,fixtures:pairs.map(([homeTid,awayTid])=>({homeTid,awayTid}))};
}
function validateResults(fixtures,results){
 if(!fixtures.length||!Array.isArray(results)||results.length!==fixtures.length)fail('Incomplete Winter matchday');
 const keys=new Set(fixtures.map(m=>sideKey(m.homeTid,m.awayTid)));
 if(keys.size!==fixtures.length)fail('Duplicate Winter fixture');
 for(const r of results){const sides=r?.team;if(!Array.isArray(sides)||sides.length!==2)fail('Invalid Winter result');
  const [a,b]=sides;
  if(!keys.delete(sideKey(a?.id,b?.id))||![a?.stat?.pts,b?.stat?.pts].every(Number.isFinite)||a.stat.pts===b.stat.pts)fail('Unexpected, duplicate or tied Winter result');
 }
}
function launchRegional(state){
 const teams=rankedTeams(state);
 state.wave=state.regional.map((r,i)=>Live.create(r,teams,state.year,'Winter',state.archive,i,'pre'));
 Live.groupFixtures(state.wave);
 state.stage='regional';
}
function launchInternational(state){
 state.wave=[Live.create(state.international,rankedTeams(state),state.year,'Winter',state.archive,state.regional.length,'post')];
 state.stage='invitational';
}
function archiveFinished(state,previous,next){
 for(let i=0;i<next.length;i++)if(next[i].state.finished&&!previous[i].state.finished){
  const c=next[i];state.ledger=Live.careerLedger(state.ledger,state.archive,c,[]);state.archive=Live.storeEdition(state.archive,c);
 }
}
export function recordDay(state,revision,results){
 expect(state,revision,['regular','regional','invitational']);
 validateResults(pending(state).fixtures,results);
 const next=copy(state);
 if(next.stage==='regular'){
  const rows=new Map(next.records.map(r=>[r.tid,r]));
  for(const result of results){
   const [a,b]=result.team,winner=a.stat.pts>b.stat.pts?a.id:b.id,loser=winner===a.id?b.id:a.id;
   rows.get(winner).won++;rows.get(loser).lost++;
   next.regularResults.push({day:next.day,homeTid:a.id,awayTid:b.id,winner});
   Live.captureRegularGame(next,result,winner);
  }
  next.day++;
  if(next.day===next.days.length)launchRegional(next);
 }else{
  const before=next.wave,owners=new Map(),batches=before.map(()=>[]);
  for(const [i,c] of before.entries())if(!c.state.finished)for(const [a,b] of Live.fixtures(c))owners.set(sideKey(a,b),i);
  for(const r of results){const [a,b]=r.team;batches[owners.get(sideKey(a.id,b.id))].push(r);}
  next.wave=before.map((c,i)=>c.state.finished?c:Live.recordBatch(c,batches[i]));
  archiveFinished(next,before,next.wave);
  if(next.wave.every(c=>c.state.finished)){
   if(next.stage==='regional')launchInternational(next);
   else{next.wave=[];next.stage=next.breakRemaining?'break':'ready';}
  }
 }
 next.revision++;
 return next;
}
export function advanceBreak(state,revision,days=1){
 expect(state,revision,['break']);
 if(!integer(days,1)||days>state.breakRemaining)fail('Invalid Winter management break advance');
 const next=copy(state);next.breakRemaining-=days;next.revision++;
 if(!next.breakRemaining)next.stage='ready';
 return next;
}
// Explicit handoff: same calendar year, no annual aging, finance or contract hooks.
export function finishWinter(state,revision){
 expect(state,revision,['ready']);
 const next=copy(state);next.stage='complete';next.revision++;
 return next;
}
export function summary(state){
 check(state);
 return {year:state.year,split:'Winter',stage:state.stage,regularGames:state.regularResults.length,standings:standings(state),telemetry:copy(state.telemetry),competitions:copy(state.ledger),breakRemaining:state.breakRemaining,handoff:state.stage==='complete'?{year:state.year,split:'Spring'}:null};
}
// Worker adapter contract: simulate the pending batch, then persist one checkpoint.
// No checkpoint is committed if simulation or validation fails. The commit
// callback must compare the persisted revision and write atomically.
export async function runDay(state,{simulate,commit}){
 if(typeof simulate!=='function'||typeof commit!=='function')fail('Winter simulation and checkpoint callbacks are required');
 const request=pending(state);
 if(!request.fixtures.length)fail('No Winter matches pending');
 const results=await simulate(request);
 const next=recordDay(state,request.revision,results);
 await commit(next,request.revision);
 return next;
}
