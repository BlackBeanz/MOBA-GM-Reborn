import Academy from '../../common/academyAffiliations.cjs';
import E from '../../../editor/engine.js';
import Eco from '../../../editor/ecosystem.js';
// Validate all next-season membership and schedule before making changes.
// An already staged transition is idempotent, including an incumbent surviving.
export async function nextStructure(g,idb,{preview=false}={}){
 const next=g.studioProject?E.select(g.studioProject,g.season+1,g.gameType):null;
 if(!next?.leagueDesign)return {};
 const clubs=await idb.cache.teams.getAll(),history=g.studioMovementHistory||[];
 const existing=history.find(r=>r.year===g.season&&r.effectiveSeason===g.season+1&&Array.isArray(r.membership));
 const membership=teams=>teams.map(t=>({tid:t.tid,did:t.did})).sort((a,b)=>a.tid-b.tid);
 if(existing){
  Eco.assertMembership(next.leagueDesign,clubs);
  if(JSON.stringify(existing.membership)!==JSON.stringify(membership(clubs)))throw Error('Saved promotion transition conflicts with current club membership');
  return {...Eco.definitions(next.leagueDesign),studioMovementHistory:history};
 }
 const standings=await Promise.all(clubs.map(async t=>{const r=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',`${t.tid},${g.season}`);const games=(r?.won||0)+(r?.lost||0);const summerGames=(r?.wonSummer||0)+(r?.lostSummer||0);return {tid:t.tid,winp:games>0?r.won/games:NaN,...(summerGames>0?{summerWinp:r.wonSummer/summerGames}:{})};}));
 const transition=E.leagueTransition(g.studioProject,g.season+1,g.gameType,clubs,standings,g.studioCareerLedger||[]);
 Academy.index(transition.teams);
 const entry={version:2,year:g.season,effectiveSeason:g.season+1,structuralReset:!!transition.structuralReset,moves:transition.moves,outcomes:transition.outcomes||[],previousMembership:membership(clubs),membership:membership(transition.teams)};
 const attrs={confs:transition.confs,divs:transition.divs,studioMovementHistory:[...history.filter(r=>r.year!==g.season),entry]};
 if(preview)return attrs;
 const byId=new Map(clubs.map(c=>[c.tid,c]));
 for(const t of transition.teams)if(t.did!==byId.get(t.tid).did)await idb.cache.teams.put(t);
 return attrs;
}
