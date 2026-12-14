import Events from '../../common/representativeEvents.cjs';
import Studio from '../../../editor/engine.js';
import {createFastPool} from './fastSim.mjs';
import {makeJob,runMatch} from './simBatch.mjs';

// All inputs come from the edition snapshot. Never call the club result writer.
export async function advanceRepresentative(event,draft){
 const pool=createFastPool(event.champions||[],event.patch||[]),teams=new Map((event.lineup||[]).map(t=>[t.id,t]));
 const results=[];
 for(const m of Events.pending(event)){
  const home=teams.get(m.homeTid),away=teams.get(m.awayTid);
  if(!home||!away)throw Error('Missing locked representative lineup.');
  const fixture={gid:m.gid,homeTid:m.homeTid,awayTid:m.awayTid};
  const game={...fixture,matchEngineVersion:3,champions:{drafted:await draft.setDraftOrder([],fixture)},matchTuning:Studio.resolveMatchTuning(event.tuning,{}, {},event.mode+'-exhibition')};
  // Fast simulation mutates team inputs. Clone for each game and leave the snapshot intact.
  const clone=t=>JSON.parse(JSON.stringify(t));
  results.push(runMatch(makeJob(game,clone(home),clone(away),Events.seed(event,m.gid)),pool));
 }
 return Events.recordWave(event,results);
}
export async function startRepresentative(g,idb,mode,count,regions){
 const [clubs,players,champions,patch]=await Promise.all([idb.cache.teams.getAll(),idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),idb.cache.champions.getAll(),idb.cache.championPatch.getAll()]);
 let entrants=clubs;
 if(['relay','relay2017'].includes(mode)){
  const suffix=['Winter','Spring','Summer'].includes(g.seasonSplit)?g.seasonSplit:'Summer';
  entrants=await Promise.all(clubs.map(async c=>{if(!regions?.includes(c.cid))return c;const row=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',c.tid+','+g.season);const w=row?.['won'+suffix]??row?.won??0,l=row?.['lost'+suffix]??row?.lost??0;return {...c,winp:w+l?w/(w+l):0};}));
 }
 return Events.create({year:g.season,mode,count,players,clubs:entrants,conferences:g.confs,divisions:g.divs,regions,champions,patch,tuning:g.studioProject?.matchTuning});
}
