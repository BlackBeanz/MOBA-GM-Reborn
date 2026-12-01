import {g} from '../../common';
import {idb} from '../db';
import Finance from '../../common/financePresentation.cjs';
async function updateTeams(inputs,updateEvents,state){
 if(updateEvents.includes('firstRun')||inputs.season!==state.season||(inputs.season===g.season&&updateEvents.some(e=>['gameSim','playerMovement','teamFinances'].includes(e)))){
  const current=inputs.season===g.season;
  const [teams,seasons,players,released]=await Promise.all([idb.cache.teams.getAll(),idb.getCopies.teamSeasons({season:inputs.season}),current?idb.cache.players.indexGetAll('playersByTid',[0,Infinity]):[],current?idb.cache.releasedPlayers.getAll():[]]);
  return {season:inputs.season,teams:Finance.leagueRows(teams,seasons,Finance.payrollMap(players,released),current),current};
 }
}
export default {runBefore:[updateTeams]};
