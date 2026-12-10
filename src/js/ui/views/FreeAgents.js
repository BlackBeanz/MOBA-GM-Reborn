import React from 'react';
import {reputationScore} from '../../common/competitiveEconomy.mjs';
import {g,helpers} from '../../common';
import {DataTable} from '../components';
import {getCols,setTitle,toWorker,logEvent} from '../util';
import {WorkspaceHeader,MarketNav,Metric,Mood,playerIdentityCell,moodCell} from '../components/ManagementWorkspace';
import Weekly from '../../common/weeklyNegotiations.cjs';
import Model from '../components/managementPresentation.cjs';
class FreeAgents extends React.Component {
 constructor(props){super(props);this.state={role:'All',eligibility:'All',query:'',needsOnly:false,affordableOnly:false,detail:false,busy:null};}
 async negotiate(pid){if(this.state.busy!==null)return;this.setState({busy:pid});try{await toWorker('actions.negotiate',pid);}catch(e){logEvent({type:'error',text:String(e.message||e),saveToDb:false});}finally{this.setState({busy:null});}}
 render(){
 const {capSpace,sustainableRoom,gamesInProgress,minContract,numRosterSpots,phase,players,daysLeft,missing=[],uncertainty=5,teamRegion}=this.props;
 const region=teamRegion||g.teamCountryCache?.[g.userTid],reputation=reputationScore(g,g.userTid);
 const closed=phase>=g.PHASE.AFTER_TRADE_DEADLINE&&phase<=g.PHASE.RESIGN_PLAYERS;
 const filtered=Model.filterMarket(players,this.state,region,capSpace,minContract/1000);
 setTitle('Free agents');
 const cols=getCols('Name','Pos','Age','Region','Ovr','Pot','Asking For','Mood','Ovr','Negotiate');
 cols[0]={...cols[0],title:'Player',sortType:'string'};cols[3]={...cols[3],title:'Eligibility'};cols[8]={...cols[8],title:'Fit',desc:'Estimated role need, ability, upside and salary value'};cols[9]={...cols[9],sortSequence:[]};
 if(this.state.detail)cols.splice(6,0,...getCols('MMR','KDA','Languages'));
 const rows=filtered.map(p=>{
 const f=Weekly.status(p.weekly,daysLeft);
 const mood=p.negotiationMood??p.freeAgentMood?.[g.userTid],refuses=phase!==g.PHASE.FREE_AGENCY&&g.refuseToSign&&helpers.refuseToNegotiate(p.contract.amount,mood);
 const data=[playerIdentityCell({p,region,subtitle:p.studioProspect?.releasedYear!=null?(p.studioProspect.source||'Amateur')+' prospect':undefined}),p.ratings.pos,p.age,p.born?.loc||'—',p.ratings.ovr,p.ratings.pot,<span>{helpers.formatCurrency(p.contract.amount,'K')}/yr <small className="text-muted">· {p.contract.exp}</small></span>,moodCell(mood),p.fitScore,f?<a className={'btn btn-sm btn-'+(f.tone==='danger'?'danger':f.tone==='warning'?'warning':'default')} href={helpers.leagueUrl(['negotiation',p.pid])}>{f.icon} {f.label}{f.days!==null?' · '+f.days+'d':''}</a>:refuses?<span className="text-warning">Declines talks</span>:<button type="button" className="btn btn-default btn-sm" disabled={closed||gamesInProgress||numRosterSpots<=0||this.state.busy!==null} onClick={()=>this.negotiate(p.pid)}>{this.state.busy===p.pid?'Opening…':'Negotiate'}</button>];
 if(this.state.detail)data.splice(6,0,p.ratings.MMR,Number.isFinite(p.stats?.kda)?p.stats.kda.toFixed(1):'—',p.ratings.languagesGrouped||'—');
 return {key:p.pid,data};
 });
 return <div className="rb-management rb-market">
 <WorkspaceHeader kicker="RECRUITMENT · PLAYER MARKET" title="Free agents" description="Find players by role, salary and eligibility." tid={g.userTid} abbrev={g.teamAbbrevsCache?.[g.userTid]}/>
 <MarketNav active="free_agents"/>
 <div className="rb-metrics"><Metric label="Roster spaces" value={Math.max(0,numRosterSpots)} detail={numRosterSpots<=0?'Roster full':'Available places'}/><Metric label="Missing roles" value={missing.length} detail={missing.join(', ')||'All natural roles covered'}/><Metric label="Cap room" value={helpers.formatCurrency(capSpace,'K')}/>{Number.isFinite(sustainableRoom)?<Metric label="Sustainable wage room" value={helpers.formatCurrency(sustainableRoom,'K')} detail="Recommended budget, not a hard cap"/>:null}<Metric label="Club reputation" value={reputation.toFixed(1)} detail={'Scouting uncertainty ±'+uncertainty+' rating points'}/></div>
 {closed?<p className="alert alert-warning">The signing window is closed. Browse the market now and negotiate when it reopens.</p>:gamesInProgress?<p className="alert alert-warning">Pause simulation to negotiate.</p>:numRosterSpots<=0?<p className="alert alert-warning">Your roster is full. Release or transfer a player before signing.</p>:null}
 <section className="rb-panel rb-market-panel"><div className="rb-section-head"><h2>Player directory</h2><span className="text-muted">{filtered.length} of {players.length} available</span></div>
 <div className="rb-market-filters"><label>Search<input className="form-control" type="search" placeholder="Handle, name, country…" value={this.state.query} onChange={e=>this.setState({query:e.target.value})}/></label><label>Role<select className="form-control" value={this.state.role} onChange={e=>this.setState({role:e.target.value})}>{['All',...Model.roles].map(x=><option key={x}>{x}</option>)}</select></label><label>Eligibility<select className="form-control" value={this.state.eligibility} onChange={e=>this.setState({eligibility:e.target.value})}>{['All','Local','Import','Unknown'].map(x=><option key={x}>{x}</option>)}</select></label></div>
 <div className="rb-market-toggles"><label><input type="checkbox" checked={this.state.needsOnly} onChange={e=>this.setState({needsOnly:e.target.checked})}/> Missing roles only</label><label><input type="checkbox" checked={this.state.affordableOnly} onChange={e=>this.setState({affordableOnly:e.target.checked})}/> Within cap or minimum salary</label><label><input type="checkbox" checked={this.state.detail} onChange={e=>this.setState({detail:e.target.checked})}/> Additional scouting detail</label><button className="btn btn-default btn-sm" onClick={()=>this.setState({query:'',role:'All',eligibility:'All',needsOnly:false,affordableOnly:false})}>Reset filters</button></div>
 <p className="small text-muted">Tip: Check role fit and local-player eligibility before making an offer.</p>
 {rows.length?<DataTable key={JSON.stringify([this.state.role,this.state.eligibility,this.state.query,this.state.needsOnly,this.state.affordableOnly,this.state.detail])} cols={cols} defaultSort={[this.state.detail?11:8,'desc']} name={this.state.detail?'MarketScoutingV1':'MarketCompactV1'} pagination rows={rows}/>:<div className="rb-market-empty">No players match these filters.</div>}
 </section></div>;
 }
}
export default FreeAgents;
