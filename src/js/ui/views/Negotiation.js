import Identity from '../../common/playerIdentity.cjs';
import React from 'react';
import {g,helpers} from '../../common';
import {notify,realtimeUpdate,setTitle,toWorker} from '../util';
import {WorkspaceHeader,MarketNav,Metric,Mood,PlayerIdentity} from '../components/ManagementWorkspace';
import Weekly from '../../common/weeklyNegotiations.cjs';
import Model from '../components/managementPresentation.cjs';
class Negotiation extends React.Component {
 constructor(props){super(props);this.state={busy:false,error:'',years:null,customAmount:''};}
 async finish(offer){
  if(this.state.busy)return;this.setState({busy:true,error:''});
  try{
   const pid=this.props.player.pid,weekly=this.props.weekly;
   if(offer){const error=weekly?await toWorker('submitContractOffer',pid,offer.approach,offer.years,offer.approach==='custom'?Math.round(offer.amount*1000):undefined):await toWorker('acceptContractNegotiation',pid,Math.round(offer.amount*1000),offer.exp);if(error)throw Error(error);}
   else {const error=await toWorker('cancelContractNegotiation',pid);if(error)throw Error(error);}
   if(weekly){
    notify(offer?'Advance one week to receive the player’s reply.':'Negotiation ended.',offer?'Offer sent':'Talks closed',{timeOut:8000});
    this.setState({busy:false,error:'',years:null,customAmount:''});
    if(!offer&&weekly.status==='draft')realtimeUpdate(['playerMovement'],helpers.leagueUrl(['negotiation']));
    else realtimeUpdate(['playerMovement'],helpers.leagueUrl(['negotiation',pid]));
   }else{
    notify(offer?'Contract signed.':'Negotiation ended.',offer?'Accepted':'Talks closed',{timeOut:8000});
    this.setState({busy:false,error:''});
    realtimeUpdate([],helpers.leagueUrl(['negotiation']));
   }
  }catch(e){this.setState({busy:false,error:String(e.message||e)});}
 }
 componentWillReceiveProps(next){if(next.player?.pid!==this.props.player?.pid)this.setState({years:null,busy:false,error:'',customAmount:''});}
 render(){
  const {contractOptions=[],errorMessage,payroll,player={},resigning,salaryCap,userTid,negotiationMood,minContract,maxContract,gamesInProgress,weekly,daysLeft,preferredYears,result,ambition}=this.props;
  const profile=player||{};
  setTitle('Contract talks'+(profile.name?' — '+Model.identity(profile):result?' — '+Identity.label(result):''));
  if(!player&&result){const f=Weekly.feedback[result.outcome];return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT · CONTRACT RESULT" title={Identity.label(result)}/><MarketNav active="negotiation"/><section className="rb-panel"><div role="status" className={'alert alert-'+f.tone}><h2>{f.icon} {f.label}</h2><p>{result.detail}</p></div><div className="rb-neg-footer"><a className="btn btn-primary" href={helpers.leagueUrl(['negotiation'])}>All negotiations</a><a className="btn btn-default" href={helpers.leagueUrl(['player',result.pid])}>Player profile</a>{result.mid!=null?<a className="btn btn-default" href={helpers.leagueUrl(['message',result.mid])}>Inbox message</a>:null}</div></section></div>;}
  if(errorMessage||!player)return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT" title="Negotiations" description={errorMessage}/><MarketNav active="negotiation"/><a className="btn btn-default" href={helpers.leagueUrl(['free_agents'])}>Browse free agents</a></div>;
  const selectedYears=this.state.years??weekly?.quoteYears??preferredYears;
  const feedback=Weekly.status(weekly,daysLeft);
  const visibleOptions=weekly?contractOptions.filter(o=>o.years===selectedYears):contractOptions;
  const mood=negotiationMood??player.freeAgentMood?.[userTid],min=Number.isFinite(minContract)?minContract:0;
  const customAmount=this.state.customAmount===''?NaN:Number(this.state.customAmount);
  const customValid=Number.isFinite(customAmount)&&Number.isSafeInteger(Math.round(customAmount*1000))&&customAmount>=min&&customAmount<=maxContract&&(!weekly?.reference||selectedYears===1||customAmount*1000>=weekly.reference*.65);
  const customOffer={approach:'custom',amount:customAmount,years:selectedYears,exp:g.season+selectedYears};
  const customPreview=customValid?Model.offerPreview(customOffer,payroll,salaryCap,min,resigning):null;
  return <div className="rb-management"><WorkspaceHeader kicker={resigning?'RECRUITMENT · RETENTION':'RECRUITMENT · CONTRACT TALKS'} title={Model.identity(player)} description={weekly?'Send an offer and advance one week to receive a reply.':'Compare offers before signing.'}/><MarketNav active="negotiation"/>
  <section className="rb-panel rb-neg-player"><PlayerIdentity p={player}/><Mood value={mood}/>{ambition?<small className="text-muted">Career priority: {ambition}</small>:null}<div className="rb-neg-ratings"><span>{player.ratings?.pos||'—'} · {player.age} years</span><strong>OVR {player.ratings?.ovr??'—'} / POT {player.ratings?.pot??'—'}</strong></div></section>
  <div className="rb-metrics"><Metric label="Current payroll" value={helpers.formatCurrency(payroll,'K')}/><Metric label="Salary cap" value={helpers.formatCurrency(salaryCap,'K')}/><Metric label="Available cap room" value={helpers.formatCurrency(salaryCap-payroll,'K')}/><Metric label="Available offers" value={weekly&&!['draft','counter'].includes(weekly.status)?0:visibleOptions.length}/></div>
  <section className="rb-panel"><div className="rb-section-head"><h2>Contract offers</h2><span className="small text-muted">Annual salaries · existing contract rules</span></div>
  <p className="small text-muted">{resigning?'Extensions can exceed the cap. Ending talks releases the player to free agency.':'Check cap room before signing. Minimum-salary exceptions may apply.'}</p>
  {gamesInProgress?<p className="alert alert-warning">Advancing in-game time…</p>:null}
  {feedback?<div role="status" aria-live="polite" className={'alert alert-'+feedback.tone}><h3>{feedback.icon} {feedback.label}</h3><p>{feedback.instruction}</p>{weekly.offer&&['pending','undecided'].includes(weekly.status)?<p><strong>{helpers.formatCurrency(weekly.offer.amount/1000,'K')}/year · {weekly.offer.years} season(s)</strong></p>:null}{feedback.days!==null?<p><strong>{weekly.status==='counter'?'Respond within ':'Next reply in '}{feedback.days} in-game day(s).</strong></p>:null}{result&&result.year===weekly.season&&result.outcome===weekly.status?<p>{result.detail}</p>:null}<div className="rb-neg-footer">{['pending','undecided'].includes(weekly.status)&&daysLeft>0?<button type="button" className="btn btn-primary" disabled={this.state.busy||gamesInProgress} onClick={()=>toWorker('actions.week')}>Advance one week</button>:null}<a className="btn btn-default" href={helpers.leagueUrl(['negotiation'])}>All negotiations</a><a className="btn btn-default" href={helpers.leagueUrl(['inbox'])}>Recruitment inbox</a></div></div>:null}
  {weekly&&['draft','counter'].includes(weekly.status)?<div className="rb-panel"><h3>1. Select contract length</h3><p className="small text-muted">Preferred term: {preferredYears} season(s). Choose the length before selecting a salary offer.</p><div className="btn-group" role="group" aria-label="Contract length">{[1,2,3].map(y=><button key={y} type="button" className={'btn '+(selectedYears===y?'btn-primary':'btn-default')} aria-pressed={selectedYears===y} disabled={this.state.busy||gamesInProgress} onClick={()=>this.setState({years:y})}>{y} {y===1?'year':'years'}{y===preferredYears?' ★':''}</button>)}</div>{weekly.status==='counter'?<p className="small">Counteroffer: {weekly.quoteYears??preferredYears} season(s) at {helpers.formatCurrency(weekly.quote/1000,'K')}/year.</p>:null}<h3>2. Select a suggested salary or make your own offer</h3>{weekly.reference?<p className="small text-muted">Estimated annual market value: {helpers.formatCurrency(weekly.reference/1000,'K')}. Deep discounts are available only on one-year contracts.</p>:null}{!visibleOptions.length?<p className="text-warning small">No offer is available at this length. Select a shorter contract.</p>:null}</div>:null}
  {weekly?.rivals?.length&&['pending','undecided','counter'].includes(weekly.status)?<section className="rb-panel"><h3>Competing offers</h3><ul>{weekly.rivals.map(b=><li key={b.tid}>{g.teamNamesCache?.[b.tid]||'Club '+b.tid} · {helpers.formatCurrency(b.amount/1000,'K')}/year · {b.years} season(s)</li>)}</ul><p className="small text-muted">Players consider salary, term and club appeal. A rival may sign the player before talks conclude.</p></section>:null}
  <div className="rb-offer-grid">{(!weekly||['draft','counter'].includes(weekly.status)?visibleOptions:[]).map(o=>{const preview=Model.offerPreview(o,payroll,salaryCap,min,resigning);return <article className={'rb-offer'+(o.smallestAmount?' rb-offer-preferred':'')} key={o.approach||o.exp}><span className="rb-kicker">{weekly?o.approach.toUpperCase():o.smallestAmount?'PREFERRED TERM':'ALTERNATIVE TERM'}</span><h3>{o.years} {o.years===1?'season':'seasons'}</h3><strong className="rb-offer-price">{helpers.formatCurrency(o.amount,'K')}<small> / year</small></strong><dl><dt>Through season</dt><dd>{o.exp}</dd><dt>Total salary</dt><dd>{helpers.formatCurrency(preview.total,'K')}</dd><dt>Projected payroll</dt><dd>{helpers.formatCurrency(preview.projected,'K')}</dd><dt>Cap room after signing</dt><dd className={preview.room<0?'text-warning':''}>{helpers.formatCurrency(preview.room,'K')}</dd></dl>{preview.blocked?<p className="text-warning small">Exceeds salary cap</p>:null}<button type="button" className="btn btn-primary" disabled={this.state.busy||gamesInProgress||preview.blocked} onClick={()=>this.finish(o)}>{weekly?'Send offer':'Sign contract'}</button></article>})}</div>
  {weekly&&['draft','counter'].includes(weekly.status)?<section className="rb-panel"><h3>Custom offer</h3><label htmlFor="customSalary">Annual salary ($K)</label><div className="rb-form-strip"><input id="customSalary" className="form-control" type="number" min={min} max={maxContract} step="0.001" placeholder={String(visibleOptions.find(o=>o.approach==='standard')?.amount??weekly.quote/1000)} value={this.state.customAmount} disabled={this.state.busy||gamesInProgress} onChange={e=>this.setState({customAmount:e.target.value})}/><button type="button" className="btn btn-primary" disabled={!customValid||customPreview?.blocked||this.state.busy||gamesInProgress} onClick={()=>this.finish(customOffer)}>Send custom offer</button></div><small>Allowed annual salary: {helpers.formatCurrency(min,'K')}–{helpers.formatCurrency(maxContract,'K')} · {selectedYears} season(s)</small>{customPreview?<dl><dt>Total salary</dt><dd>{helpers.formatCurrency(customPreview.total,'K')}</dd><dt>Cap room after offer</dt><dd>{helpers.formatCurrency(customPreview.room,'K')}</dd></dl>:null}{this.state.customAmount!==''&&!customValid?<p className="text-warning">Salary or term is outside the permitted range.</p>:null}</section>:null}
  {!visibleOptions.length&&!weekly?<p className="rb-market-empty">No current offers.</p>:null}{this.state.error?<p role="alert" className="alert alert-danger">{this.state.error}</p>:null}<div className="rb-neg-footer"><button type="button" className="btn btn-default" disabled={this.state.busy||gamesInProgress||['rejected','withdrawn'].includes(weekly?.status)} onClick={()=>this.finish(null)}>End negotiation</button>{this.state.busy?<span role="status">Saving offer…</span>:null}</div></section></div>;
 }
}
export default Negotiation;
