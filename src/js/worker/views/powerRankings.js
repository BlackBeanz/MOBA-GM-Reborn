import {g} from '../../common';
import {idb} from '../db';
import E from '../../../editor/engine.js';
import L from '../../../editor/live-tournament.js';
import {currentRankings} from '../core/powerRankings.mjs';
async function updatePowerRankings(inputs,updateEvents,state){
 if(updateEvents.some(e=>['firstRun','gameSim','playerMovement','teamFinances','newPhase'].includes(e))||inputs.teamsConferences!==state.teamsConferences){
  const result=await currentRankings(g,idb);let worldsAllocation=null;
  const rule=E.cups(g.studioProject,g.season,g.gameType,'Summer').find(r=>r.regionalSeeding);
  if(rule){
   const archive=L.catalog(g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory);
   const edition=archive.find(e=>e.year===g.season&&L.identity(e)===L.identity(rule)&&e.regionalAllocation);
   if(edition)worldsAllocation=edition.regionalAllocation;
   else if(archive.some(e=>e.year===g.season&&L.identity(e)===rule.regionalSeeding.sourceId&&(e.state?.finished||e.summaryOnly))){
    try{worldsAllocation=L.regionalAllocation(rule,result.teams,{year:g.season,split:'Summer',order:999,archive});}catch(error){console.warn('[Worlds allocation]',error.message);}
   }
  }
  return {...result,worldsAllocation,worldsAllocationPending:!!rule&&!worldsAllocation,history:g.studioPowerRankingHistory||[],teamsConferences:inputs.teamsConferences};
 }
}
export default {runBefore:[updatePowerRankings]};
