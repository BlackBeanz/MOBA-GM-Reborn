import Health from '../../common/playerHealth.cjs';
import {seededRandom} from './simBatch.mjs';
export async function applyMatchdayHealth(g,cache,results,{notice=()=>{},sort=async()=>{}}={}){
 if(g.studioProject?.matchEngineVersion!==3)return [];
 const seen=new Set(),changes=[];
 for(const result of results)for(const side of result.team||[]){
  if(seen.has(side.id))throw Error('Repeated club in health matchday');seen.add(side.id);
  const roster=await cache.players.indexGetAll('playersByTid',side.id);
  const club=await cache.teams?.get(side.id),user=(g.userTids||[g.userTid]).includes(side.id);
  const plan=Health.choosePlan(club,roster,user);
  const starters=new Set((side.player||[]).filter(p=>p.stat?.gs===1&&p.stat.min>0).map(p=>p.id));
  let changedAvailability=false;
  for(const p of roster){
   const rng=seededRandom((Math.imul(g.season||0,2654435761)^Math.imul(result.gid||0,16777619)^Math.imul(p.pid,2246822519))>>>0);
   const started=starters.has(p.pid),old=p.studioHealth;
   const state=Health.workload(old,{started,plan,rank:side.healthRank,numTeams:g.numTeams,season:g.season,injury:p.injury});
   const next=Health.transition(p.injury,{started,disabled:g.disableInjuries===true,rank:side.healthRank,numTeams:g.numTeams,rate:.003*Health.risk(state)},rng);
   if(Math.abs(Health.fatiguePenalty(state)-Health.fatiguePenalty(old))>=2||Health.status(state)!==Health.status(old))changedAvailability=true;
   p.studioHealth=state;p.injury=next.injury;await cache.players.put(p);
   if(next.event){changedAvailability=true;const change={pid:p.pid,tid:p.tid,name:p.userID||[p.firstName,p.lastName].join(' '),event:next.event,injury:p.injury};changes.push(change);notice(change);}
  }
  if(changedAvailability&&!user)await sort(side.id);
 }
 return changes;
}
