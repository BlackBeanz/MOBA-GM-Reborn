import {g} from '../../common';
import {idb} from '../db';
import {currentRankings} from '../core/powerRankings.mjs';
async function updatePowerRankings(inputs,updateEvents,state){
 if(updateEvents.some(e=>['firstRun','gameSim','playerMovement','teamFinances','newPhase'].includes(e))||inputs.teamsConferences!==state.teamsConferences){
  return {...await currentRankings(g,idb),history:g.studioPowerRankingHistory||[],teamsConferences:inputs.teamsConferences};
 }
}
export default {runBefore:[updatePowerRankings]};
