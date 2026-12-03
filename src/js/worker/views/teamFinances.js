import {budgetProjection} from '../core/sustainableFinance.mjs';
import {g} from '../../common';
import {team} from '../core';
import {idb} from '../db';
import {lock} from '../util';
import Finance from '../../common/financePresentation.cjs';
async function updateTeamFinances(inputs,updateEvents,state){
 if(updateEvents.some(e=>['firstRun','gameSim','playerMovement','teamFinances','newPhase'].includes(e))||inputs.tid!==state.tid||inputs.show!==state.show){
  const [t,seasons,result]=await Promise.all([idb.getCopy.teamsPlus({attrs:['tid','region','name','abbrev','country','budget'],seasonAttrs:['expenses'],season:g.season,tid:inputs.tid}),idb.getCopies.teamSeasons({tid:inputs.tid}),team.getPayroll(inputs.tid)]);
  const ordered=seasons.slice().sort((a,b)=>b.season-a.season),current=Finance.seasonRow(ordered.find(s=>s.season===g.season)),history=(inputs.show==='all'?ordered:ordered.slice(0,10)).map(Finance.seasonRow);
  const start=g.season+(g.phase>=g.PHASE.DRAFT?1:0);
  const projection=budgetProjection(g,await idb.cache.teams.get(inputs.tid),ordered.find(s=>s.season===g.season));
  return {projection,abbrev:inputs.abbrev,tid:inputs.tid,show:inputs.show,t,current,history,payroll:Finance.k(result[0]),salaryCap:Finance.k(g.salaryCap),commitments:Finance.commitments(result[1],start),gamesInProgress:lock.get('gameSim')};
 }
}
function updateGamesInProgress(inputs,updateEvents,state){if(updateEvents.includes('lock.gameSim')||inputs.tid!==state.tid||inputs.show!==state.show)return {gamesInProgress:lock.get('gameSim')};}
export default {runBefore:[updateTeamFinances,updateGamesInProgress]};
