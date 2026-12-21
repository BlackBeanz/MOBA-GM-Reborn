// @flow
import Studio from '../../../editor/engine.js';
import Eco from '../../../editor/ecosystem.js';
import Presentation from '../../common/standingsPresentation.cjs';
import Promotion from '../../common/promotionPresentation.cjs';
import {g} from '../../common';
import {idb} from '../db';
async function updateStandings(inputs,updateEvents,state){
    if(inputs.season===state.season&&inputs.conference===state.conference&&!updateEvents.includes('firstRun')&&!updateEvents.includes('gameSim')&&!updateEvents.includes('newPhase'))return;
    const teams=await idb.getCopies.teamsPlus({attrs:['tid','cid','did','abbrev','region','name','imgURL','imgURLCountry'],seasonAttrs:['won','lost','wonWinter','lostWinter','wonSpring','lostSpring','wonSummer','lostSummer','pointsSpring','pointsSummer','wonHome','lostHome','wonAway','lostAway','lastTen','streak','cidStart','cidMid','studioDivision','imgURLCountry','region','name','abbrev'],season:inputs.season});
    const design=g.studioProject?Studio.select(g.studioProject,inputs.season,g.gameType)?.leagueDesign:null;
    const defs=design?Eco.definitions(design):{confs:g.confs,divs:g.divs};
    const plan=Studio.seasonPlan(g.studioProject,inputs.season,g.gameType);
    const splits=plan.count===3?['Winter','Spring','Summer']:plan.bothSplits?['Spring','Summer']:['Summer'];
    const bySplit=Object.fromEntries(splits.map(split=>[split,Presentation.groups(teams.filter(t=>t.seasonAttrs).map(t=>({...t,region:t.seasonAttrs.region||t.region,name:t.seasonAttrs.name||t.name,abbrev:t.seasonAttrs.abbrev||t.abbrev})),defs.confs,defs.divs,split,!!design)]));
    const movement=Promotion.movementView(design,inputs.season,g.studioMovementHistory,g.studioCareerLedger,[g.studioTournament,...(g.studioTournamentPeers||[])],teams);
    return {movement,bySplit,splits,defaultSplit:inputs.season===g.season&&splits.includes(g.seasonSplit)?g.seasonSplit:'Summer',season:inputs.season,conference:inputs.conference,modular:!!g.studioProject};
}
export default {runBefore:[updateStandings]};
