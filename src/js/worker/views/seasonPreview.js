import Identity from '../../common/playerIdentity.cjs';
import {g} from '../../common';
import {idb} from '../db';
import Pages from '../../common/seasonPages.cjs';
async function update(inputs,events,state){
 const year=inputs.season;
 if(!events.includes('firstRun')&&!events.includes('newPhase')&&!events.includes('playerMovement')&&state.season===year)return;
 const saved=(g.studioSeasonPreviews||[]).find(s=>s.year===year);
 if(saved)return {season:year,preview:await Identity.hydrate(saved,pid=>idb.getCopy.players({pid})),live:false};
 if(year!==g.season||g.phase!==g.PHASE.PRESEASON)return {season:year,preview:null,live:false};
 const [players,clubs]=await Promise.all([idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),idb.cache.teams.getAll()]);
 return {season:year,preview:Pages.preview(players,clubs,year,g.studioSeasonClosingRoster),live:true};
}
export default {runBefore:[update]};
