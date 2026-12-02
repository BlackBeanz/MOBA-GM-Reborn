import {g,helpers} from '../../common';
import {idb} from '../db';
import Replay from '../../common/liveMatchReplay.cjs';
async function updatePlayByPlay(inputs,updateEvents){
 if(updateEvents.includes('firstRun')&&!inputs.fromAction)return {redirectUrl:helpers.leagueUrl(['live'])};
 if(Array.isArray(inputs.playByPlay)&&inputs.playByPlay.length){
  const raw=await idb.cache.games.get(inputs.gidPlayByPlay);
  if(!raw||!Array.isArray(raw.teams)||raw.teams.length!==2)return {initialBoxScore:null,finalBoxScore:null,events:[],replayError:'The saved box score could not be loaded.'};
  const finalBoxScore=helpers.deepCopy(raw);
  for(const t of finalBoxScore.teams){t.abbrev=t.abbrev||g.teamAbbrevsCache?.[t.tid];t.region=t.region||g.teamRegionsCache?.[t.tid];t.name=t.name||g.teamNamesCache?.[t.tid];}
  return {initialBoxScore:Replay.initialize(finalBoxScore,inputs.playByPlay),finalBoxScore,events:inputs.playByPlay,replayMode:inputs.replayMode==='aggregate'?'aggregate':'recorded',replayError:null};
 }
}
export default {runBefore:[updatePlayByPlay]};
