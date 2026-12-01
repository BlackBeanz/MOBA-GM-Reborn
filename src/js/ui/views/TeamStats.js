import React from 'react';
import CompetitionStatistics from '../components/CompetitionStatistics';
import {g,helpers} from '../../common';
import {Dropdown} from '../components';
import {setTitle} from '../util';
import {WorkspaceHeader,Metric} from '../components/ManagementWorkspace';
import {AnalyticsNav,AnalyticsTable,statCol,statCell} from '../components/AnalyticsWorkspace';
import Model from '../../common/statisticsPresentation.cjs';
const TeamStats=({season,teams=[]})=>{
 setTitle('Club statistics — '+season);const recorded=teams.filter(t=>t.seasonAttrs&&t.stats),mine=recorded.find(t=>t.tid===g.userTid),build=group=>{
 const fields=Model.fields('teams',group),cols=[{title:'Organization'},statCol('Games'),statCol('Wins'),statCol('Losses'),...fields.map(([title])=>statCol(title))];
 const rows=recorded.map(t=>({key:t.tid,classNames:{info:t.tid===g.userTid},data:[<a href={helpers.leagueUrl(['roster',t.abbrev,season])}>{t.abbrev}</a>,statCell(t.stats.gp,0),statCell(t.seasonAttrs.won,0),statCell(t.seasonAttrs.lost,0),...fields.map(([title,key])=>statCell(Model.value(t.stats,key),key==='firstBlood'?2:1))]}));
 return {cols,rows,defaultSort:[2,'desc']};};
 return <div className="rb-management"><WorkspaceHeader kicker="ANALYTICS · ORGANIZATIONS" title="Club statistics" description={'Season '+season+' · recorded regular season results'} actions={<Dropdown view="team_stats" fields={['seasons']} values={[season]}/>}/><AnalyticsNav active="team_stats"/><div className="rb-metrics"><Metric label="Organizations" value={recorded.length}/><Metric label="Your record" value={mine?mine.seasonAttrs.won+'–'+mine.seasonAttrs.lost:'—'}/><Metric label="Your tower differential" value={Number.isFinite(Model.value(mine?.stats,'towerDiff'))?Model.value(mine.stats,'towerDiff').toFixed(1):'—'}/></div><CompetitionStatistics mode="teams"/><AnalyticsTable name="ClubPerformanceV2" build={build}/></div>;
};export default TeamStats;
