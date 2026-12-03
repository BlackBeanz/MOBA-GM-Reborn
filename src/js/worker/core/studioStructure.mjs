import E from '../../../editor/engine.js';
// Validate an entire transition before writing any team row. The phase finalizer flushes
// membership, season rows and game attributes together through the existing cache.
export async function nextStructure(g,idb){
 const next=g.studioProject?E.select(g.studioProject,g.season+1,g.gameType):null;
 if(!next?.leagueDesign)return {};
 const clubs=await idb.cache.teams.getAll();
 const standings=await Promise.all(clubs.map(async t=>{const r=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',`${t.tid},${g.season}`);const games=(r?.won||0)+(r?.lost||0);return {tid:t.tid,winp:games>0?r.won/games:NaN};}));
 const transition=E.leagueTransition(g.studioProject,g.season+1,g.gameType,clubs,standings,g.studioCareerLedger||[]);
 const byId=new Map(clubs.map(c=>[c.tid,c]));
 for(const t of transition.teams)if(t.did!==byId.get(t.tid).did)await idb.cache.teams.put(t);
 return {confs:transition.confs,divs:transition.divs,studioMovementHistory:[...(g.studioMovementHistory||[]).filter(r=>r.year!==g.season),{year:g.season,moves:transition.moves}]};
}
