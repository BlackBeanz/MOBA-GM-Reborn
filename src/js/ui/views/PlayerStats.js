import React from 'react';
import CompetitionStatistics from '../components/CompetitionStatistics';
import {g,helpers} from '../../common';
import {Dropdown} from '../components';
import {setTitle} from '../util';
import {WorkspaceHeader,Metric,playerIdentityCell} from '../components/ManagementWorkspace';
import {AnalyticsNav,AnalyticsTable,statCol,statCell} from '../components/AnalyticsWorkspace';
import Model from '../../common/statisticsPresentation.cjs';
const PlayerStats=({abbrev,players=[],playoffs,season,statType})=>{
 const label=season===undefined?'Career totals':String(season);setTitle('Player statistics — '+label);
 const recorded=players.filter(p=>Model.playerStats(p,season,playoffs)),build=group=>{
 const fields=Model.fields('players',group),cols=[{title:'Player'},{title:'Role'},{title:'Organization'},statCol('Games'),statCol('Minutes'),...fields.map(([title])=>statCol(title))];
 const rows=recorded.map(p=>{const s=Model.playerStats(p,season,playoffs),r=Array.isArray(p.ratings)?p.ratings[p.ratings.length-1]:p.ratings,teamAbbrev=season===undefined?helpers.getAbbrev(p.tid):s.abbrev,tid=season===undefined?p.tid:s.tid;return {key:p.pid,classNames:{info:tid===g.userTid,danger:p.hof},data:[playerIdentityCell({p:{...p,ratings:r}}),r?.pos||'—',teamAbbrev?<a href={helpers.leagueUrl(season===undefined?['roster',teamAbbrev]:['roster',teamAbbrev,season])}>{teamAbbrev}</a>:'—',statCell(s.gp,0),statCell(s.min),...fields.map(([title,key])=>statCell(Model.value(s,key),key==='firstBlood'?2:1))]};});
 return {cols,rows,defaultSort:[group==='overview'?8:5,'desc']};};
 return <div className="rb-management"><WorkspaceHeader kicker="ANALYTICS · PLAYERS" title="Player statistics" description={label+' · '+(playoffs==='playoffs'?'Playoffs':'Regular season')} actions={<Dropdown view="player_stats" fields={['teamsAndAllWatch','seasonsAndCareer','statTypes','playoffs']} values={[abbrev,season===undefined?'career':season,statType,playoffs]}/>}/><AnalyticsNav active="player_stats"/><div className="rb-metrics"><Metric label="Recorded players" value={recorded.length}/><Metric label="View" value={season===undefined?'Career':season}/><Metric label="Stat mode" value={statType==='totals'?'Totals':statType==='per36'?'Per 36 min':'Per game'}/></div><CompetitionStatistics mode="players"/><AnalyticsTable name="PlayerPerformanceV2" build={build}/></div>;
};export default PlayerStats;
