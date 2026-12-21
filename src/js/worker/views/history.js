import Identity from '../../common/playerIdentity.cjs';
import {g} from '../../common';
import {idb} from '../db';
import Live from '../../../editor/live-tournament.js';
import H from '../../ui/components/unifiedHistory.cjs';
import Honors from '../../common/representativeHonors.cjs';
import Pages from '../../common/seasonPages.cjs';
async function updateHistory(inputs,events,state){
 const season=inputs.season;
 if(!events.includes('firstRun')&&!events.includes('newPhase')&&state.season===season)return;
 if(!Number.isInteger(season)||season<g.startingSeason||season>g.season)return {season,invalidSeason:true,awards:null,events:[],retiredPlayers:[],feats:[]};
 const [awards,teams,retired,feats]=await Promise.all([idb.getCopy.awards({season}),idb.getCopies.teamsPlus({attrs:['tid','abbrev','region','name'],seasonAttrs:['season','won','lost','wonSpring','lostSpring','wonSummer','lostSummer','playoffRoundsWon','playoffRoundsWonMSI','playoffRoundsWonWorlds'],season}),idb.getCopies.players({retired:true}),idb.getCopies.playerFeats()]);
 const native=H.nativeEvents(teams.map(t=>({...t,seasonAttrs:Array.isArray(t.seasonAttrs)?t.seasonAttrs:t.seasonAttrs?[{...t.seasonAttrs,season}]:[]})),awards?[awards]:[],g.gameType,g.yearType);
 const ledger=Live.careerLedger(g.studioCareerLedger,g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory).filter(e=>e.year===season);
 const catalog=Live.catalog(g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory,g.studioTournamentPeers).filter(e=>e.year===season);
 const completed=H.eventRows(native,ledger,catalog,Honors.eventRows(g.studioRepresentativeEvents)).filter(e=>e.year===season&&e.kind!=='regular'&&e.champion&&e.status!=='In progress').map(e=>({key:e.key,event:e.event,split:e.split,champion:e.champion,runner:e.runner,games:e.games,prizes:e.prizes}));
 const saved=(g.studioSeasonRecaps||[]).find(r=>r.year===season);
 const byPid=new Map((saved?.retired||[]).map(p=>[p.pid,{...p,archived:true}]));
 for(const p of (retired||[]).filter(p=>p.retiredYear===season||(p.awards||[]).some(a=>a.season===season&&a.type==='Inducted into the Hall of Fame'))){
  const entry=Pages.retiredPlayer(p,season,p.statsTids?.at(-1));const old=byPid.get(p.pid);byPid.set(p.pid,{...entry,...old,inducted:entry.inducted||old?.inducted,retired:p.retiredYear===season,archived:false});
 }
 const rows=[...byPid.values()].sort((a,b)=>Number(b.hof)-Number(a.hof)||(b.age||0)-(a.age||0)||a.pid-b.pid);
 return {season,invalidSeason:false,awards:await Identity.hydrate(awards||null,pid=>idb.getCopy.players({pid})),events:completed,retiredPlayers:await Identity.hydrate(rows.filter(p=>p.retired!==false),pid=>idb.getCopy.players({pid})),inductees:await Identity.hydrate(rows.filter(p=>p.inducted),pid=>idb.getCopy.players({pid})),feats:await Identity.hydrate((feats||[]).filter(f=>f.season===season).sort((a,b)=>(b.stats?.fg||0)-(a.stats?.fg||0)).slice(0,10),pid=>idb.getCopy.players({pid})),completed:!!awards||!!saved};
}
export default {runBefore:[updateHistory]};
