import {g} from '../../common';
import {idb} from '../db';
import History from '../../ui/components/unifiedHistory.cjs';
async function update(inputs,events,state){
 const requestedYear=Number.isInteger(Number(inputs.year))&&Number(inputs.year)>=1900&&Number(inputs.year)<=9999?Number(inputs.year):null,requestedSplit=['Spring','Summer'].includes(inputs.split)?inputs.split:null;
 if(events.includes('firstRun')||events.includes('newPhase')||!state?.nativeEvents){
 const [teams,awards]=await Promise.all([idb.getCopies.teamsPlus({attrs:['tid','abbrev','region','name'],seasonAttrs:['season','won','lost','wonSpring','lostSpring','wonSummer','lostSummer','playoffRoundsWon','playoffRoundsWonMSI','playoffRoundsWonWorlds']}),idb.getCopies.awards()]);
 return {requestedYear,requestedSplit,nativeEvents:History.nativeEvents(teams,awards,g.gameType,g.yearType)};
 }
 return {requestedYear,requestedSplit};
}
export default {runBefore:[update]};
