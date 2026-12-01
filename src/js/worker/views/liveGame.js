import {g,helpers} from '../../common';
import {idb} from '../db';
import Replay from '../../common/liveMatchReplay.cjs';
async function updatePlayByPlay(inputs,updateEvents){
 if(updateEvents.includes('firstRun')&&!inputs.fromAction)return {redirectUrl:helpers.leagueUrl(['live'])};
 if(Array.isArray(inputs.playByPlay)&&inputs.playByPlay.length){
  const raw=await idb.cache.games.get(inputs.gidPlayByPlay);
  if(!raw||!Array.isArray(raw.teams)||raw.teams.length!==2)return {initialBoxScore:null,finalBoxScore:null,events:[],replayError:'The saved box score could not be loaded.'};
  const finalBoxScore=helpers.deepCopy(raw);
  for(const t of finalBoxScore.teams){t.abbrev=g.teamAbbrevsCache?.[t.tid]||t.abbrev;t.region=g.teamRegionsCache?.[t.tid]||t.region;t.name=g.teamNamesCache?.[t.tid]||t.name;}
  return {initialBoxScore:Replay.initialize(finalBoxScore,inputs.playByPlay),finalBoxScore,events:inputs.playByPlay,replayError:null};
 }
}
export default {runBefore:[updatePlayByPlay]};
