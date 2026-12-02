import React from 'react';
import {helpers} from '../../common';
import {setTitle,toWorker,realtimeUpdate} from '../util';
import {WorkspaceHeader,Metric} from '../components/ManagementWorkspace';
import Coaching from '../../common/coachingPlan.cjs';
import Tactics from '../../common/teamTactics.cjs';
const names={TOP:'Top lane',JGL:'Jungle',MID:'Middle lane',ADC:'Carry',SUP:'Support'};
const style=(v,focus=false)=>v===5?(focus?'Opportunistic':'Balanced'):v<5?(focus?'Lower priority':'Cautious'):(focus?'Higher priority':'Aggressive');
const Instruction=({id,label,value,disabled,focus,onChange})=><label className="rb-coach-control" htmlFor={id}><span>{label}<strong>{value}/10</strong></span><input id={id} type="range" min="1" max="10" step="1" value={value} disabled={disabled} onChange={e=>onChange(Number(e.target.value))}/><small>{style(value,focus)}</small></label>;
const dimensions=[
 ['tempo','Tempo','Slow buildup','Fast pressure','Trade late strength for early pressure.'],
 ['aggression','Combat frequency','Avoid fights','Seek fights','Balance fighting and objective control.'],
 ['objectives','Objective priority','Combat first','Objectives first','Prioritize objectives with a strong jungle and support.'],
 ['carry','Carry resources','Distributed farm','ADC priority','Give your ADC a larger share of farm.'],
 ['risk','Risk tolerance','Protect leads','Volatile games','Trade stable leads for greater volatility.'],
 ['scaling','Scaling preference','Early power','Late power','Favor champions suited to the late game.']
];
class CoachingWorkspace extends React.Component{
 constructor(p){super(p);this.state={draft:p.plan||Coaching.readPlan(null),dirty:false,saving:false,error:'',saved:false};}
 componentWillReceiveProps(p){if(p.tid!==this.props.tid||(!this.state.dirty&&!this.state.saving))this.setState({draft:p.plan||Coaching.readPlan(null),dirty:false,error:'',saved:false});}
 change(p){this.setState(s=>({draft:{...s.draft,...p},dirty:true,error:'',saved:false}));}
 field(k,v){this.setState(s=>({draft:{...s.draft,coach:{...s.draft.coach,[k]:v}},dirty:true,error:'',saved:false}));}
 async save(e){e.preventDefault();const {tid,busy,editable}=this.props;if(busy||!editable||this.state.saving)return;const plan=this.state.draft;this.setState({saving:true,error:'',saved:false});try{const saved=await toWorker('saveTeamCoachPlan',{tid,plan});if(this.props.tid===tid)this.setState({draft:saved||plan,dirty:false,saved:true});realtimeUpdate(['playerMovement']);}catch(err){if(this.props.tid===tid)this.setState({error:String(err.message||err)});}finally{this.setState({saving:false});}}
 render(){setTitle('Coaching & tactics');const {tid,club,starters=[],busy,editable}=this.props,{draft,dirty,saving,error,saved}=this.state,disabled=busy||!editable||saving;
 const {coach,enabled}=draft,tactics=Tactics.normalize(draft.tactics),avg=Coaching.keys.reduce((sum,k)=>sum+coach[k],0)/5;
 const max=Math.max(...Coaching.keys.map(k=>coach[k+'JGL'])),min=Math.min(...Coaching.keys.map(k=>coach[k+'JGL'])),priority=max===min?'Even':Coaching.roles.filter(r=>coach[r.toLowerCase()+'JGL']===max).join(' / ');
 return <div className="rb-management rb-coaching"><WorkspaceHeader kicker="ORGANIZATION · COACHING" title="Coaching & tactics" description={club?[club.region,club.name].filter(Boolean).join(' ')||'Club game plan':'Club game plan'} tid={tid} abbrev={club?.abbrev} actions={<a className="btn btn-default" href={helpers.leagueUrl(['roster'])}>Manage lineup</a>}/>
 <nav className="rb-market-nav" aria-label="Club coaching"><a href={helpers.leagueUrl([])}>Overview</a><a href={helpers.leagueUrl(['roster'])}>Roster</a><a className="active" aria-current="page" href={helpers.leagueUrl(['god_mode2'])}>Coaching</a><a href={helpers.leagueUrl(['game_log'])}>Match reports</a></nav>
 <div className="rb-metrics"><Metric label="Saved tactical status" value={this.props.plan?.enabled?'Active':'Standard engine'} detail={dirty?'Unsaved changes':undefined}/><Metric label="Plan aggression" value={avg.toFixed(1)+'/10'}/><Metric label="Plan jungle focus" value={priority}/><Metric label="Starting slots" value={starters.length+'/5'}/></div>
 {busy?<p className="alert alert-warning">Pause simulation before changing instructions.</p>:null}{!editable?<p className="alert alert-warning">This club cannot be edited right now.</p>:null}
 <form onSubmit={e=>this.save(e)}><section className="rb-panel rb-coach-intro"><div className="rb-section-head"><h2>Match plan</h2><span className="small text-muted">Experimental tactics</span></div>
 <label className="rb-coach-enable"><input type="checkbox" checked={enabled} disabled={disabled} onChange={e=>this.change({enabled:e.target.checked})}/> Enable tactical game plan</label>
 <p className="small text-muted">Choose a strategy that suits your lineup. Enable your plan to apply it in upcoming matches.</p>
 <div className="rb-coach-presets" aria-label="Role instruction presets">{Object.entries(Coaching.presets).map(([id,p])=><button type="button" key={id} className="btn btn-default" disabled={disabled} onClick={()=>this.change({coach:{...p.coach}})}>{p.label}</button>)}</div>
 <p className="small text-muted">Try a preset, then adjust and save your plan.</p></section>
 <section className="rb-panel rb-coach-intro"><div className="rb-section-head"><h2>Team tactical identity</h2><span>1 low · 5 neutral · 10 high</span></div>
 <p className="small text-muted">Tip: Match your strategy to your players and champion composition.</p>
 <div className="rb-coach-presets" aria-label="Team strategy presets">{Object.entries(Tactics.presets).map(([id,p])=><button type="button" key={id} className="btn btn-default" disabled={disabled} onClick={()=>this.change({tactics:{...p.tactics}})}>{p.label}</button>)}</div>
 <div className="rb-strategy-grid">{dimensions.map(([key,label,low,high,detail])=><article className="rb-coach-role" key={key}><label className="rb-coach-control" htmlFor={'tactical-'+key}><span>{label}<strong>{tactics[key]}/10</strong></span><input id={'tactical-'+key} type="range" min="1" max="10" step="1" value={tactics[key]} disabled={disabled} onChange={e=>this.change({tactics:{...tactics,[key]:Number(e.target.value)}})}/><span><small>{low}</small><small>{high}</small></span></label><p className="small text-muted">{detail}</p></article>)}</div>
 </section>
 <section className="rb-panel rb-lineup"><div className="rb-section-head"><h2>Role instructions</h2><span>1 low · 5 neutral · 10 high</span></div><div className="rb-coach-grid">{Coaching.roles.map((r,i)=>{const k=r.toLowerCase(),p=starters[i];return <article className="rb-coach-role" key={r}><div className="rb-coach-role-title"><strong>{r}</strong><span>{names[r]}</span></div><div className="rb-coach-player">{p?<a href={helpers.leagueUrl(['player',p.pid])}>{p.name||'#'+p.pid}</a>:'Vacant slot'}{p&&p.pos&&p.pos!==r?<small className="text-warning">Natural role: {p.pos}</small>:null}</div><Instruction id={'aggression-'+r} label="Aggression" value={coach[k]} disabled={disabled} onChange={v=>this.field(k,v)}/><Instruction id={'focus-'+r} label="Jungle focus" value={coach[k+'JGL']} disabled={disabled} focus onChange={v=>this.field(k+'JGL',v)}/></article>})}</div><p className="small text-muted">Instructions follow the starting slot, not the player.</p></section>
 <section className="rb-panel"><div className="rb-section-head"><h2>Save match plan</h2><span>{dirty?'Unsaved changes':saved?'Saved':'No pending changes'}</span></div><div className="rb-neg-footer"><button className="btn btn-primary" type="submit" disabled={disabled||!dirty}>{saving?'Saving…':'Save coaching plan'}</button><button type="button" className="btn btn-default" disabled={disabled||!dirty} onClick={()=>this.setState({draft:this.props.plan||Coaching.readPlan(null),dirty:false,error:'',saved:false})}>Discard changes</button></div>{saved?<p role="status" className="text-success">Coaching plan saved.</p>:null}{error?<p role="alert" className="alert alert-danger">{error}</p>:null}</section></form></div>;
 }}
export default CoachingWorkspace;
