import React from 'react';
import {g,helpers} from '../../common';
import {realtimeUpdate,setTitle,toWorker} from '../util';
import {WorkspaceHeader,MarketNav,Metric,Mood,PlayerIdentity} from '../components/ManagementWorkspace';
import Weekly from '../../common/weeklyNegotiations.cjs';
import Model from '../components/managementPresentation.cjs';
class Negotiation extends React.Component {
 constructor(props){super(props);this.state={busy:false,error:'',years:null};}
 async finish(offer){
  if(this.state.busy)return;this.setState({busy:true,error:''});
  try{
   const pid=this.props.player.pid;
   if(offer){const error=this.props.weekly?await toWorker('submitContractOffer',pid,offer.approach,offer.years):await toWorker('acceptContractNegotiation',pid,Math.round(offer.amount*1000),offer.exp);if(error)throw Error(error);}
   else {const error=await toWorker('cancelContractNegotiation',pid);if(error)throw Error(error);}
   const count=await toWorker('countNegotiations');
   realtimeUpdate([],helpers.leagueUrl([this.props.weekly?'negotiation':count>0?'negotiation':offer?'roster':'free_agents']));
  }catch(e){this.setState({busy:false,error:String(e.message||e)});}
 }
 render(){
  const {contractOptions=[],errorMessage,payroll,player={},resigning,salaryCap,userTid,negotiationMood,minContract,gamesInProgress,weekly,daysLeft,preferredYears}=this.props;
  setTitle('Contract talks'+(player.name?' — '+Model.identity(player):''));
  if(errorMessage)return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT" title="Negotiations" description={errorMessage}/><MarketNav active="negotiation"/><a className="btn btn-default" href={helpers.leagueUrl(['free_agents'])}>Browse free agents</a></div>;
  const selectedYears=this.state.years??weekly?.quoteYears??preferredYears;
  const visibleOptions=weekly?contractOptions.filter(o=>o.years===selectedYears):contractOptions;
  const mood=negotiationMood??player.freeAgentMood?.[userTid],min=Number.isFinite(minContract)?minContract:0;
  return <div className="rb-management"><WorkspaceHeader kicker={resigning?'RECRUITMENT · RETENTION':'RECRUITMENT · CONTRACT TALKS'} title={Model.identity(player)} description={weekly?'Send an offer and advance one week to receive a reply.':'Compare offers before signing.'}/><MarketNav active="negotiation"/>
  <section className="rb-panel rb-neg-player"><PlayerIdentity p={player}/><Mood value={mood}/><div className="rb-neg-ratings"><span>{player.ratings?.pos||'—'} · {player.age} years</span><strong>OVR {player.ratings?.ovr??'—'} / POT {player.ratings?.pot??'—'}</strong></div></section>
  <div className="rb-metrics"><Metric label="Current payroll" value={helpers.formatCurrency(payroll,'K')}/><Metric label="Salary cap" value={helpers.formatCurrency(salaryCap,'K')}/><Metric label="Available cap room" value={helpers.formatCurrency(salaryCap-payroll,'K')}/><Metric label="Available offers" value={weekly&&!['draft','counter'].includes(weekly.status)?0:visibleOptions.length}/></div>
  <section className="rb-panel"><div className="rb-section-head"><h2>Contract offers</h2><span className="small text-muted">Annual salaries · existing contract rules</span></div>
  <p className="small text-muted">{resigning?'Extensions can exceed the cap. Ending talks releases the player to free agency.':'Check cap room before signing. Minimum-salary exceptions may apply.'}</p>
  {gamesInProgress?<p className="alert alert-warning">Pause simulation before signing.</p>:null}
  {weekly?<div className="alert alert-info"><strong>{Weekly.statusLabels[weekly.status]||weekly.status}</strong>{weekly.offer&&['pending','undecided'].includes(weekly.status)?' · '+helpers.formatCurrency(weekly.offer.amount/1000,'K')+'/year · '+weekly.offer.years+' season(s)':''}{['pending','undecided'].includes(weekly.status)?' · Reply within '+Math.max(0,daysLeft-weekly.due)+' days.':weekly.status==='counter'?' · Respond within '+Math.max(0,daysLeft-weekly.expires)+' days.':''}<div><a href={helpers.leagueUrl(['inbox'])}>Recruitment inbox</a></div></div>:null}
  {weekly&&['draft','counter'].includes(weekly.status)?<div className="rb-market-filters"><label>Contract length<select className="form-control" value={selectedYears} disabled={this.state.busy||gamesInProgress} onChange={e=>this.setState({years:Number(e.target.value)})}>{[1,2,3].map(y=><option key={y} value={y}>{y} {y===1?'season':'seasons'}{y===preferredYears?' · Player preferred':''}{weekly.status==='counter'&&y===weekly.quoteYears?' · Counteroffer term':''}</option>)}</select></label></div>:null}
  {weekly?.rivals?.length&&['pending','undecided','counter'].includes(weekly.status)?<section className="rb-panel"><h3>Competing offers</h3><ul>{weekly.rivals.map(b=><li key={b.tid}>{g.teamNamesCache?.[b.tid]||'Club '+b.tid} · {helpers.formatCurrency(b.amount/1000,'K')}/year · {b.years} season(s)</li>)}</ul><p className="small text-muted">Players consider salary, term and club appeal. A rival may sign the player before talks conclude.</p></section>:null}
  <div className="rb-offer-grid">{(!weekly||['draft','counter'].includes(weekly.status)?visibleOptions:[]).map(o=>{const preview=Model.offerPreview(o,payroll,salaryCap,min,resigning);return <article className={'rb-offer'+(o.smallestAmount?' rb-offer-preferred':'')} key={o.approach||o.exp}><span className="rb-kicker">{weekly?o.approach.toUpperCase():o.smallestAmount?'PREFERRED TERM':'ALTERNATIVE TERM'}</span><h3>{o.years} {o.years===1?'season':'seasons'}</h3><strong className="rb-offer-price">{helpers.formatCurrency(o.amount,'K')}<small> / year</small></strong><dl><dt>Through season</dt><dd>{o.exp}</dd><dt>Total salary</dt><dd>{helpers.formatCurrency(preview.total,'K')}</dd><dt>Projected payroll</dt><dd>{helpers.formatCurrency(preview.projected,'K')}</dd><dt>Cap room after signing</dt><dd className={preview.room<0?'text-warning':''}>{helpers.formatCurrency(preview.room,'K')}</dd></dl>{preview.blocked?<p className="text-warning small">Exceeds salary cap</p>:null}<button type="button" className="btn btn-primary" disabled={this.state.busy||gamesInProgress||preview.blocked} onClick={()=>this.finish(o)}>{weekly?'Send offer':'Sign contract'}</button></article>})}</div>
  {!contractOptions.length?<p className="rb-market-empty">No current offers.</p>:null}{this.state.error?<p role="alert" className="alert alert-danger">{this.state.error}</p>:null}<div className="rb-neg-footer"><button type="button" className="btn btn-default" disabled={this.state.busy||gamesInProgress||['rejected','withdrawn'].includes(weekly?.status)} onClick={()=>this.finish(null)}>End negotiation</button>{this.state.busy?<span role="status">Processing…</span>:null}</div></section></div>;
 }
}
export default Negotiation;
