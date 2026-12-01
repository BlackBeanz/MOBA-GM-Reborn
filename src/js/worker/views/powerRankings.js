import {g} from '../../common';
import {idb} from '../db';
import Model from '../../common/powerRankingModel.cjs';
async function updatePowerRankings(inputs,updateEvents,state){
 if(updateEvents.some(e=>['firstRun','gameSim','playerMovement','teamFinances'].includes(e))||inputs.teamsConferences!==state.teamsConferences){
  const [teams,players]=await Promise.all([idb.getCopies.teamsPlus({attrs:['tid','abbrev','region','name','did','cid','country'],seasonAttrs:['won','lost','lastTen'],stats:['gp','pf','oppTw'],season:g.season}),idb.cache.players.indexGetAll('playersByTid',[0,Infinity])]);
  return {...Model.calculate(teams,players,g.confs||[]),teamsConferences:inputs.teamsConferences};
 }
}
export default {runBefore:[updatePowerRankings]};
