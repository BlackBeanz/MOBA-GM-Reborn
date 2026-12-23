import Talent from '../../common/playerEcosystem.cjs';
import Abilities from '../../common/esportsAttributes.cjs';
import {trainingChampionIds} from './management.mjs';
// Existing prospect IDs, watch flags, ratings and names survive the transition.
export async function refreshTalent(g,idb,player,league,PLAYER,window,{release=true}={}){
 if(!Talent.active(g))return null;
 const year=g.season,marketYear=window==='offseason'||window.startsWith('week')?year+1:year;
 const ids=[PLAYER.UNDRAFTED,PLAYER.UNDRAFTED_2,PLAYER.UNDRAFTED_3];
 const pool=(await Promise.all(ids.map(tid=>idb.cache.players.indexGetAll('playersByTid',tid)))).flat();
 const token=Talent.key(year,window),previous=g.studioTalentPipeline?.version===1?g.studioTalentPipeline:{version:1,windows:[],last:null};
 if(previous.windows.includes(token))return previous.last;
 const [champions,patch]=await Promise.all([idb.cache.champions.getAll(),idb.cache.championPatch.getAll()]);
 const {ADC,MID,JGL,TOP,SUP}=trainingChampionIds(champions,patch);
 const rank=(g.numTeams+1)/2,stats={year,window,intake:0,released:0,remaining:0};
 for(const p of pool){
  const migration=!p.studioProspect;const entry=Talent.prospect(p,year);p.studioProspect=entry;
  if(migration&&p.ratings?.length===1&&p.ratings[0].season>year)p.ratings[0].season=year;
  if(entry.developedYear<year&&p.ratings?.length){
   player.addRatingsRow(p,rank);player.develop(p,1,false,rank,ADC,MID,JGL,TOP,SUP,{games:0,champions:new Map(),roles:{},training:{rate:.45}});
   entry.developedYear=year;await player.updateValues(p,[]);
  }
  p.studioAmbition=Talent.ambition(p);await idb.cache.players.put(p);
 }
 // Bound intake by the existing amateur pool; imported legacy cohorts supply the early years.
 const freeAgents=await idb.cache.players.indexGetAll('playersByTid',PLAYER.FREE_AGENT);
 const scale=Talent.supplyScale(g.numTeams,g.minRosterSize,freeAgents,marketYear);
 const supply=Talent.intakeCount(g.numTeams,(g.prospectSupply??1)*scale,window),ceiling=Math.max(0,Math.round(g.numTeams*3.5*Math.max(0,g.prospectSupply??1)));
 const count=Math.min(supply,Math.max(0,ceiling-pool.length));
 const profiles=['Point','Wing','Big','Big',''];
 const roles=['TOP','JGL','MID','ADC','SUP'];
 const roleCounts=Object.fromEntries(roles.map(role=>[role,0]));
 for(const p of [...pool,...freeAgents]){if(roles.includes(p.pos))roleCounts[p.pos]++;}
 stats.roleSupplyBefore={...roleCounts};stats.intakeByRole=Object.fromEntries(roles.map(role=>[role,0]));
 for(let i=0;i<count;i++){
  const d=Talent.generated(marketYear),age=d.age-(marketYear-year);
  const min=Math.min(...Object.values(roleCounts));
  const candidates=roles.filter(role=>roleCounts[role]===min);
  const role=candidates[Math.floor(Math.random()*candidates.length)];
  const p=player.generate(PLAYER.UNDRAFTED,age,profiles[i%profiles.length],d.base,d.pot,year,false,rank,champions,ADC,MID,JGL,TOP,SUP,undefined,role);
  roleCounts[role]++;stats.intakeByRole[role]++;
  const row=p.ratings.at(-1);row.pot=d.pot;
  Abilities.apply(row,Abilities.centerOnOverall(Abilities.read(row,p.pos),p.pos,d.entryOverall),p.pos,{mirrorDelta:true});
  player.develop(p,0,true,null,ADC,MID,JGL,TOP,SUP);
  p.studioProspect={version:1,source:d.source,discoveredYear:year,availableYear:d.availableYear,developedYear:year};
  p.studioAmbition=Talent.ambition(p);await player.updateValues(p,[]);
  // Cache.add assigns PID internally; read persisted row back for release.
  await idb.cache.players.add(p);stats.intake++;
 }
 idb.cache.markDirtyIndexes('players');
 const current=(await Promise.all(ids.map(tid=>idb.cache.players.indexGetAll('playersByTid',tid)))).flat();
 const moods=release&&current.some(p=>Talent.ready(p,marketYear))?await player.genBaseMoods():null;
 for(const p of current){
  if(release&&Talent.ready(p,marketYear)){
   p.studioProspect={...Talent.prospect(p,year),releasedYear:year,releasedWindow:window};
   p.studioAmbition=Talent.ambition(p);
   await player.addToFreeAgents(p,window==='offseason'||window.startsWith('week')?g.PHASE.FREE_AGENCY:g.PHASE.REGULAR_SEASON,moods);
   stats.released++;
  }else stats.remaining++;
 }
 const next={version:1,windows:[...previous.windows.filter(k=>Number(k.split(':')[0])>=year-1),token],last:stats};
 await league.setGameAttributes({studioTalentPipeline:next});return stats;
}
