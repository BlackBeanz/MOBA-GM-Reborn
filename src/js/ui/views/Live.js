import React from 'react';
import {g,helpers} from '../../common';
import {setTitle,toWorker} from '../util';
import {WorkspaceHeader,Metric} from '../components/ManagementWorkspace';
import {ClubLink} from '../components/CompetitionTeamLink';
class Live extends React.Component{
 constructor(p){super(p);this.state={selected:null,error:''};}
 componentWillReceiveProps(p){if(!p.games?.some(m=>m.gid===this.state.selected)&&this.state.selected!==null)this.setState({selected:null});}
 async watch(gid){if(this.state.selected!==null||this.props.gamesInProgress)return;this.setState({selected:gid,error:''});try{await toWorker('actions.liveGame',gid);}catch(e){this.setState({error:String(e.message||e)});}finally{this.setState({selected:null});}}
 render(){setTitle('Watch a match');const {games=[],gamesInProgress}=this.props,{selected,error}=this.state,own=games.filter(g=>g.highlight);
 return <div className="rb-management"><WorkspaceHeader kicker="MATCH CENTER · MATCHDAY" title="Watch a match" description="Choose a match to watch. The entire matchday will advance."/><div className="rb-metrics"><Metric label="Scheduled matches" value={games.length}/><Metric label="Your club" value={own.length?'Playing':'Not scheduled'}/><Metric label="Broadcast mode" value="Match replay"/></div><p className="small text-muted">Tip: Watch a replay or skip straight to the result. Timing and economy are estimated.</p>{gamesInProgress?<p className="alert alert-warning">Stop simulation before selecting a match.</p>:null}{error?<p role="alert" className="alert alert-danger">{error}</p>:null}<section className="rb-panel"><div className="rb-section-head"><h2>Next matchday</h2><span>{games.length} fixtures</span></div><div className="rb-watch-fixtures">{games.slice().sort((a,b)=>Number(b.highlight)-Number(a.highlight)).map(m=><article className={'rb-watch-fixture'+(m.highlight?' rb-watch-own':'')} key={m.gid}><div><ClubLink tid={m.homeTid} plain/><small>vs</small><ClubLink tid={m.awayTid} plain/></div>{m.competitionName?<small className="text-muted">{m.competitionName}</small>:null}<button className="btn btn-primary" disabled={gamesInProgress||selected!==null} onClick={()=>this.watch(m.gid)}>{selected===m.gid?'Preparing…':'Watch match'}</button></article>)}</div>{!games.length?<p className="rb-market-empty">No matches are currently scheduled. Advance the competition to the next matchday.</p>:null}</section><p><a href={helpers.leagueUrl(['schedule'])}>Back to schedule</a>{' · '}<a href={helpers.leagueUrl(['game_log'])}>Match reports</a></p></div>;
 }}
export default Live;
