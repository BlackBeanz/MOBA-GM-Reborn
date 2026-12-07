import React from 'react';
import {g,helpers} from '../../common';
import {notify,realtimeUpdate,setTitle,toWorker} from '../util';
import {WorkspaceHeader,MarketNav,Metric,Mood,PlayerIdentity} from '../components/ManagementWorkspace';
import Weekly from '../../common/weeklyNegotiations.cjs';
import Model from '../components/managementPresentation.cjs';
class Negotiation extends React.Component {
 constructor(props){super(props);this.state={busy:false,error:'',years:null,salary:null};}
 async finish(offer){
  if(this.state.busy)return;this.setState({busy:true,error:''});
  try{
   const pid=this.props.player.pid,weekly=this.props.weekly;
   if(offer){const error=weekly?await toWorker('submitContractOffer',pid,offer.approach,offer.years,Math.round(offer.amount*1000)):await toWorker('acceptContractNegotiation',pid,Math.round(offer.amount*1000),offer.exp);if(error)throw Error(error);}
   else {const error=await toWorker('cancelContractNegotiation',pid);if(error)throw Error(error);}
   if(weekly){
    notify(offer?'Advance one week to receive the player’s reply.':'Negotiation ended.',offer?'Offer sent':'Talks closed',{timeOut:8000});
    this.setState({busy:false,error:'',years:null,salary:null});
    if(!offer&&weekly.status==='draft')realtimeUpdate(['playerMovement'],helpers.leagueUrl(['negotiation']));
    else realtimeUpdate(['playerMovement'],helpers.leagueUrl(['negotiation',pid]));
   }else{
    notify(offer?'Contract signed.':'Negotiation ended.',offer?'Accepted':'Talks closed',{timeOut:8000});
    this.setState({busy:false,error:''});
    realtimeUpdate([],helpers.leagueUrl(['negotiation']));
   }
  }catch(e){this.setState({busy:false,error:String(e.message||e)});}
 }
 componentWillReceiveProps(next){if(next.player?.pid!==this.props.player?.pid)this.setState({years:null,salary:null,busy:false,error:''});}
 render(){
  const {contractOptions=[],errorMessage,payroll,player={},resigning,salaryCap,userTid,negotiationMood,minContract,gamesInProgress,weekly,daysLeft,preferredYears,result,ambition,openMarket,marketForecast,previousSalary,annualQuote,contractStart,maxContract,sustainableBudget}=this.props;
  const profile=player||{};
  setTitle('Contract talks'+(profile.name?' — '+Model.identity(profile):result?' — '+result.name:''));
  if(!player&&result){const f=Weekly.feedback[result.outcome];return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT · CONTRACT RESULT" title={result.name}/><MarketNav active="negotiation"/><section className="rb-panel"><div role="status" className={'alert alert-'+f.tone}><h2>{f.icon} {f.label}</h2><p>{result.detail}</p></div><div className="rb-neg-footer"><a className="btn btn-primary" href={helpers.leagueUrl(['negotiation'])}>All negotiations</a><a className="btn btn-default" href={helpers.leagueUrl(['player',result.pid])}>Player profile</a>{result.mid!=null?<a className="btn btn-default" href={helpers.leagueUrl(['message',result.mid])}>Inbox message</a>:null}</div></section></div>;}
  if(errorMessage||!player)return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT" title="Negotiations" description={errorMessage}/><MarketNav active="negotiation"/><a className="btn btn-default" href={helpers.leagueUrl(['free_agents'])}>Browse free agents</a></div>;
  const selectedYears=this.state.years??weekly?.quoteYears??preferredYears;
  const feedback=Weekly.status(weekly,daysLeft);
  const canEdit=!weekly||['draft','counter'].includes(weekly.status);
  const salary=this.state.salary??String(annualQuote??Math.round((contractOptions[0]?.amount||0)*1000));
  const dollars=Number(salary),validSalary=Number.isSafeInteger(dollars)&&dollars>=Math.round((minContract||0)*1000)&&dollars<=maxContract;
  const custom=validSalary?{approach:'custom',amount:dollars/1000,years:selectedYears,exp:contractStart+selectedYears-1}:null;
  const visibleOptions=weekly?contractOptions.filter(o=>o.years===selectedYears):contractOptions;
  const mood=negotiationMood??player.freeAgentMood?.[userTid],min=Number.isFinite(minContract)?minContract:0;
  return <div className="rb-management"><WorkspaceHeader kicker={resigning?'RECRUITMENT · RETENTION':'RECRUITMENT · CONTRACT TALKS'} title={Model.identity(player)} description={weekly?'Send an offer and advance one week to receive a reply.':openMarket?'Propose any valid salary and term.':'Compare offers before signing.'}/><MarketNav active="negotiation"/>
  <section className="rb-panel rb-neg-player"><PlayerIdentity p={player}/><Mood value={mood}/>{ambition?<small className="text-muted">Career priority: {ambition}</small>:null}<div className="rb-neg-ratings"><span>{player.ratings?.pos||'—'} · {player.age} years</span><strong>OVR {player.ratings?.ovr??'—'} / POT {player.ratings?.pot??'—'}</strong></div></section>
  <div className="rb-metrics"><Metric label="Current payroll" value={helpers.formatCurrency(payroll,'K')}/><Metric label="Salary cap" value={helpers.formatCurrency(salaryCap,'K')}/><Metric label="Available cap room" value={helpers.formatCurrency(salaryCap-payroll,'K')}/><Metric label={openMarket?'Annual asking salary':'Available offers'} value={openMarket?helpers.formatCurrency(annualQuote/1000,'K'):weekly&&!['draft','counter'].includes(weekly.status)?0:visibleOptions.length}/></div>
  <section className="rb-panel"><div className="rb-section-head"><h2>Contract offers</h2><span className="small text-muted">Annual salaries · existing contract rules</span></div>
  <p className="small text-muted">{resigning?'Extensions can exceed the cap. Ending talks releases the player to free agency.':'Check cap room before signing. Minimum-salary exceptions may apply.'}</p>
  {gamesInProgress?<p className="alert alert-warning">Advancing in-game time…</p>:null}
  {feedback?<div role="status" aria-live="polite" className={'alert alert-'+feedback.tone}><h3>{feedback.icon} {feedback.label}</h3><p>{feedback.instruction}</p>{weekly.offer&&['pending','undecided'].includes(weekly.status)?<p><strong>{helpers.formatCurrency(weekly.offer.amount/1000,'K')}/year · {weekly.offer.years} season(s)</strong></p>:null}{feedback.days!==null?<p><strong>{weekly?.status==='counter'?'Respond within ':'Next reply in '}{feedback.days} in-game day(s).</strong></p>:null}{result&&result.year===weekly.season&&result.outcome===weekly.status?<p>{result.detail}</p>:null}<div className="rb-neg-footer">{['pending','undecided'].includes(weekly.status)&&daysLeft>0?<button type="button" className="btn btn-primary" disabled={this.state.busy||gamesInProgress} onClick={()=>toWorker('actions.week')}>Advance one week</button>:null}<a className="btn btn-default" href={helpers.leagueUrl(['negotiation'])}>All negotiations</a><a className="btn btn-default" href={helpers.leagueUrl(['inbox'])}>Recruitment inbox</a></div></div>:null}
  {(weekly||openMarket)&&canEdit?<div className="rb-panel"><h3>1. Select contract length</h3><p className="small text-muted">Preferred term: {preferredYears} season(s). Choose the length before selecting a salary offer.</p><div className="btn-group" role="group" aria-label="Contract length">{[1,2,3].map(y=><button key={y} type="button" className={'btn '+(selectedYears===y?'btn-primary':'btn-default')} aria-pressed={selectedYears===y} disabled={this.state.busy||gamesInProgress} onClick={()=>this.setState({years:y})}>{y} {y===1?'year':'years'}{y===preferredYears?' ★':''}</button>)}</div>{weekly?.status==='counter'?<p className="small">Counteroffer: {weekly.quoteYears??preferredYears} season(s) at {helpers.formatCurrency(weekly.quote/1000,'K')}/year.</p>:null}<h3>2. {openMarket?'Set annual salary':'Select salary approach'}</h3></div>:null}
  {weekly?.rivals?.length&&['pending','undecided','counter'].includes(weekly.status)?<section className="rb-panel"><h3>Competing offers</h3><ul>{weekly.rivals.map(b=><li key={b.tid}>{g.teamNamesCache?.[b.tid]||'Club '+b.tid} · {helpers.formatCurrency(b.amount/1000,'K')}/year · {b.years} season(s)</li>)}</ul><p className="small text-muted">Players consider salary, term and club appeal. A rival may sign the player before talks conclude.</p></section>:null}
  {openMarket?<section className="rb-panel">
    <h3>Market assessment</h3><div className="rb-metrics"><Metric label="Estimated external salary" value={marketForecast?.expected==null?'No credible opening':helpers.formatCurrency(marketForecast.expected/1000,'K')}/><Metric label="Potential organizations" value={marketForecast?.clubs??0}/>{previousSalary!=null?<Metric label="Previous annual salary" value={helpers.formatCurrency(previousSalary/1000,'K')}/>:null}</div>
    <p className="small text-muted">Estimates reflect eligible roster openings and available payroll when talks begin, not confirmed rival offers. A player may decline a lower extension to test free agency.</p>
    {canEdit?<div><label htmlFor="open-contract-salary">Annual salary (USD)</label><input id="open-contract-salary" className="form-control" type="number" min={Math.round(min*1000)} max={maxContract} step="1" value={salary} onChange={e=>this.setState({salary:e.target.value})} disabled={gamesInProgress||this.state.busy}/>
    <div className="rb-neg-footer">{[.75,1,1.25,1.5,2].map(f=><button type="button" key={f} className="btn btn-default" disabled={gamesInProgress||this.state.busy} onClick={()=>this.setState({salary:String(Math.max(Math.round(min*1000),Math.min(maxContract,Math.round(annualQuote*f))))})}>{Math.round(f*100)}% of ask</button>)}</div>
    {custom?<div className="rb-metrics"><Metric label="Total contract" value={helpers.formatCurrency(custom.amount*custom.years,'K')}/><Metric label="Projected payroll" value={helpers.formatCurrency(payroll+custom.amount,'K')}/><Metric label="Cap room after signing" value={helpers.formatCurrency(salaryCap-payroll-custom.amount,'K')}/></div>:null}
    {custom&&sustainableBudget!=null?<div><Metric label="Estimated sustainable payroll" value={helpers.formatCurrency(sustainableBudget,'K')}/>{payroll+custom.amount>sustainableBudget?<p className="text-warning">This offer exceeds the projected payroll budget by {helpers.formatCurrency(payroll+custom.amount-sustainableBudget,'K')}/year. It may require cash reserves or future income.</p>:null}</div>:null}
    {!validSalary?<p className="text-warning">Enter a whole-dollar salary within the league's contract limits.</p>:null}
    <button type="button" className="btn btn-primary" disabled={!custom||this.state.busy||gamesInProgress||Model.offerPreview(custom,payroll,salaryCap,min,resigning).blocked} onClick={()=>this.finish(custom)}>{weekly?'Send custom offer':resigning?'Propose extension':'Propose contract'}</button>
    </div>:null}
    </section>:null}
  <div className="rb-offer-grid">{(!openMarket&&(!weekly||['draft','counter'].includes(weekly.status))?visibleOptions:[]).map(o=>{const preview=Model.offerPreview(o,payroll,salaryCap,min,resigning);return <article className={'rb-offer'+(o.smallestAmount?' rb-offer-preferred':'')} key={o.approach||o.exp}><span className="rb-kicker">{weekly?o.approach.toUpperCase():o.smallestAmount?'PREFERRED TERM':'ALTERNATIVE TERM'}</span><h3>{o.years} {o.years===1?'season':'seasons'}</h3><strong className="rb-offer-price">{helpers.formatCurrency(o.amount,'K')}<small> / year</small></strong><dl><dt>Through season</dt><dd>{o.exp}</dd><dt>Total salary</dt><dd>{helpers.formatCurrency(preview.total,'K')}</dd><dt>Projected payroll</dt><dd>{helpers.formatCurrency(preview.projected,'K')}</dd><dt>Cap room after signing</dt><dd className={preview.room<0?'text-warning':''}>{helpers.formatCurrency(preview.room,'K')}</dd></dl>{preview.blocked?<p className="text-warning small">Exceeds salary cap</p>:null}<button type="button" className="btn btn-primary" disabled={this.state.busy||gamesInProgress||preview.blocked} onClick={()=>this.finish(o)}>{weekly?'Send offer':'Sign contract'}</button></article>})}</div>
  {!openMarket&&!visibleOptions.length&&!weekly?<p className="rb-market-empty">No current offers.</p>:null}{this.state.error?<p role="alert" className="alert alert-danger">{this.state.error}</p>:null}<div className="rb-neg-footer"><button type="button" className="btn btn-default" disabled={this.state.busy||gamesInProgress||['rejected','withdrawn'].includes(weekly?.status)} onClick={()=>this.finish(null)}>End negotiation</button>{this.state.busy?<span role="status">Saving offer…</span>:null}</div></section></div>;
 }
}
export default Negotiation;
