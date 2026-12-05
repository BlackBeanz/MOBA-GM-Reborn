import Model from '../../common/powerRankingModel.cjs';
// Only calculate on the rankings page or at a season checkpoint; no per-game writes.
export async function currentRankings(g,idb){
 const [teams,players,games]=await Promise.all([
  idb.getCopies.teamsPlus({attrs:['tid','abbrev','region','name','did','cid','country'],seasonAttrs:['won','lost','lastTen'],stats:['gp','pf','oppTw'],season:g.season}),
  idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),
  idb.getCopies.games({season:g.season})
 ]);
 return Model.calculateV2(teams,players,g.confs||[],{year:g.season,games,ledger:g.studioCareerLedger,history:g.studioPowerRankingHistory});
}
export async function recordRankings(g,idb,league){
 if((g.studioPowerRankingHistory||[]).some(s=>s.version===Model.VERSION&&s.year===g.season))return;
 const result=await currentRankings(g,idb);
 if(!result.teams.length)return;
 await league.setGameAttributes({studioPowerRankingHistory:Model.snapshot(g.studioPowerRankingHistory,g.season,result)});
}
