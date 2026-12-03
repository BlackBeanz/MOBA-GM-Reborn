import React from 'react';
import Weekly from '../../common/weeklyNegotiations.cjs';
import {g,helpers} from '../../common';
import {DataTable} from '../components';
import {getCols,setTitle,toWorker} from '../util';
import {WorkspaceHeader,MarketNav,Mood,playerIdentityCell,moodCell} from '../components/ManagementWorkspace';
const NegotiationList=({players})=>{
 setTitle('Retention & negotiations');
 const cols=getCols('Name','Pos','Age','Region','Ovr','Pot','Asking For','Mood','Negotiate');cols[8]={...cols[8],sortSequence:[]};
 const rows=players.map(p=>{const mood=p.negotiationMood??p.freeAgentMood?.[g.userTid],refuses=!p.weekly&&g.refuseToLeave&&helpers.refuseToNegotiate(p.contract.amount,mood);return {key:p.pid,data:[playerIdentityCell({p,region:g.teamCountryCache?.[g.userTid]}),p.ratings.pos,p.age,p.born?.loc||'—',p.ratings.ovr,p.ratings.pot,helpers.formatCurrency(p.contract.amount,'K')+'/yr',moodCell(mood),refuses?<span className="text-warning">Declines talks</span>:<button className="btn btn-default btn-sm" onClick={()=>toWorker('actions.negotiate',p.pid)}>{p.weekly?Weekly.statusLabels[p.weekly.status]:'Negotiate'}</button>]};});
 return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT · RETENTION" title="Retention & negotiations" description="Review offers, player responses and contract renewals."/><MarketNav active="negotiation"/><section className="rb-panel"><div className="rb-section-head"><h2>Contract talks</h2><span>{players.length}</span></div>{rows.length?<DataTable name="RetentionV1" cols={cols} rows={rows} defaultSort={[4,'desc']} pagination/>:<p className="rb-market-empty">No players awaiting negotiations.</p>}</section></div>;
};export default NegotiationList;
