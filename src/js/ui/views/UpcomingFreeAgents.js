import React from 'react';
import {helpers} from '../../common';
import {getCols,setTitle} from '../util';
import {DataTable,Dropdown} from '../components';
import {WorkspaceHeader,MarketNav,playerIdentityCell,moodCell} from '../components/ManagementWorkspace';
const UpcomingFreeAgents=({players,season})=>{
 setTitle('Upcoming free agents');
 const cols=getCols('Name','Pos','Team','Age','Region','Ovr','Pot','Current Contract','Desired Contract');
 const rows=players.map(p=>({key:p.pid,data:[playerIdentityCell({p}),p.ratings.pos,<a href={helpers.leagueUrl(['roster',p.abbrev])}>{p.abbrev}</a>,p.age,p.born?.loc||'—',p.ratings.ovr,p.ratings.pot,helpers.formatCurrency(p.contract.amount,'K')+' through '+p.contract.exp,helpers.formatCurrency(p.contractDesired.amount,'K')+' through '+p.contractDesired.exp]}));
 return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT · FUTURE MARKET" title="Upcoming free agents" description="Scout expiring contracts. Players may renew with their current organization."/><MarketNav active="upcoming_free_agents"/><section className="rb-panel"><div className="rb-section-head"><h2>Expiring contracts · {season}</h2><Dropdown view="upcoming_free_agents" fields={['seasonsUpcoming']} values={[season]}/></div><DataTable cols={cols} rows={rows} defaultSort={[5,'desc']} name="UpcomingMarketV1" pagination/></section></div>;
};export default UpcomingFreeAgents;
