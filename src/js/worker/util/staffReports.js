import {g,helpers} from '../../common';
import {idb} from '../db';
import {local} from '../util';
import Reports from '../../common/staffReports.cjs';
import Finance from '../../common/financePresentation.cjs';
import Identity from '../../../editor/identity.js';
export async function sendStaffReport(phase){
 if(!Reports.shouldReport(phase,g.PHASE)||local.autoPlaySeasons>0||g.userTids?.length!==1||g.gameOver)return;
 const key=[g.season,g.seasonSplit,g.userTid,phase].join(':');
 const recent=await idb.getCopies.messages({limit:20});if(recent.some(m=>m.reportKey===key))return;
 const [roster,record]=await Promise.all([idb.cache.players.indexGetAll('playersByTid',g.userTid),idb.cache.teamSeasons.indexGet('teamSeasonsBySeasonTid',g.season+','+g.userTid)]);
 const region=g.teamCountryCache?.[g.userTid],minimum=g.regionalRestrictions?(Identity.regionalStarterOverride(g.studioRegionalPolicyEras,region,g.season)??g.importRestriction):undefined;
 const message=Reports.build({phase,phases:g.PHASE,year:g.season,split:g.seasonSplit,tid:g.userTid,roster,record,finance:Finance.seasonRow(record),region,minimum,maxRosterSize:g.maxRosterSize});
 if(message){const dest=message.category==='finance'?'team_finances':message.category==='recruitment'?'free_agents':'roster';message.text+='<p><a href="'+helpers.leagueUrl([dest])+'">Open workspace</a></p>';await idb.cache.messages.add(message);}
}
