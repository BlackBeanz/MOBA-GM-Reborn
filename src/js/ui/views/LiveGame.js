import React from 'react';
import {helpers} from '../../common';
import {setTitle} from '../util';
import {WorkspaceHeader} from '../components/ManagementWorkspace';
import {MatchScoreboard,MatchDraft,MatchPlayers,MatchGoldHistory,MatchObjectives,MatchSummary} from '../components/MatchWorkspace';
import Replay from '../../common/liveMatchReplay.cjs';
import Analysis from '../../common/matchAnalysis.cjs';
const kinds=[['all','All events'],['draft','Draft'],['combat','Combat'],['objective','Objectives'],['finish','Finish']];
class LiveGame extends React.Component{
 constructor(props){super(props);this.state={box:props.initialBoxScore||null,cursor:0,total:0,feed:[],speed:5,paused:false,finishing:false,filter:'all',error:null};this.events=[];this.cursor=0;this.timer=null;this.mounted=false;this.loaded=null;this.telemetry=Analysis.createTelemetry();}
 componentDidMount(){this.mounted=true;this.load(this.props);}
 componentWillReceiveProps(next){this.load(next);}
 componentWillUnmount(){this.mounted=false;this.clearTimer();}
 clearTimer(){if(this.timer!==null){clearTimeout(this.timer);this.timer=null;}}
 load(props){if(!this.mounted||!Array.isArray(props.events)||props.events===this.loaded)return;this.clearTimer();this.loaded=props.events;this.telemetry=Analysis.createTelemetry();this.events=props.events;this.cursor=0;this.final=props.finalBoxScore;this.box=props.initialBoxScore?JSON.parse(JSON.stringify(props.initialBoxScore)):null;
 this.setState({box:this.box,cursor:0,total:this.events.length,feed:[],paused:false,finishing:false,error:props.replayError||null},()=>this.schedule(0));}
 schedule(delay){this.clearTimer();if(!this.mounted||!this.box||this.box.gameOver||this.state.paused)return;this.timer=setTimeout(()=>{this.timer=null;this.tick();},delay??Math.max(12,4000/(1.2**this.state.speed)));}
 tick(){if(!this.mounted||!this.box||this.box.gameOver)return;try{const batch=Replay.advance(this.box,this.events,this.cursor,{maxEvents:this.state.finishing?4000:1200,stopAtText:!this.state.finishing,telemetry:this.telemetry});this.cursor=batch.cursor;if(batch.done)this.box=Replay.finalize(this.box,this.final);this.setState(prev=>({box:this.box,cursor:this.cursor,feed:[...batch.feed.reverse(),...prev.feed].slice(0,150),finishing:!batch.done&&prev.finishing}),()=>{if(!batch.done)this.schedule(this.state.finishing?0:undefined);});}catch(e){this.clearTimer();this.setState({paused:true,finishing:false,error:String(e.message||e)});}}
 toggle(){this.clearTimer();this.setState(s=>({paused:!s.paused,finishing:false}),()=>{if(!this.state.paused)this.schedule(0);});}
 step(){if(this.state.paused){this.clearTimer();this.tick();}}
 finish(){this.clearTimer();this.setState({paused:false,finishing:true,error:null},()=>this.schedule(0));}
 render(){setTitle('Live match');const {box,cursor,total,feed,speed,paused,finishing,filter,error}=this.state,visible=feed.filter(e=>filter==='all'||e.kind===filter);
 return <div className="rb-management rb-match-workspace"><WorkspaceHeader kicker="MATCH CENTER · REPLAY" title="Live match" description="Follow the recorded match event by event. The result is already simulated and saved."/>
 {error?<p className="alert alert-warning" role="alert">{error} {box?.gid>=0?<a href={helpers.leagueUrl(['game_log',box.teams?.[0]?.abbrev,box.season,box.gid])}>Open saved match report</a>:null}</p>:null}
 {!box&&!error?<p className="rb-market-empty">Preparing match replay…</p>:null}
 {box?<div className="rb-match-layout"><div className="rb-match-main"><MatchScoreboard box={box}/><MatchGoldHistory box={box} telemetry={this.telemetry}/><MatchObjectives box={box} telemetry={this.telemetry}/><MatchDraft teams={box.teams} draft={box.gameOver?box.draft:[]}/>{box.gameOver?<MatchSummary box={box}/>:null}<MatchPlayers box={box} live={!box.gameOver}/>{box.gameOver?<section className="rb-panel"><div className="rb-section-head"><h2>Replay complete</h2><a className="btn btn-primary" href={helpers.leagueUrl(['game_log',box.teams?.[0]?.abbrev,box.season,box.gid])}>Open match report</a></div><p className="small text-muted">Final values come from the saved result.</p></section>:null}</div>
 <aside className="rb-panel rb-match-feed"><div className="rb-section-head"><h2>Match timeline</h2><span>{box.gameOver?'Complete':paused?'Paused':finishing?'Finishing':'Playing'}</span></div><div className="rb-match-progress"><div style={{width:Replay.progress(cursor,total)+'%'}}/></div><p className="small text-muted">{Math.round(Replay.progress(cursor,total))}% of event stream</p><div className="rb-match-controls"><button type="button" className="btn btn-primary" disabled={box.gameOver||finishing} onClick={()=>this.toggle()}>{paused?'Resume':'Pause'}</button><button type="button" className="btn btn-default" disabled={!paused||box.gameOver} onClick={()=>this.step()}>Step</button><button type="button" className="btn btn-default" disabled={box.gameOver||finishing} onClick={()=>this.finish()}>Skip to result</button></div><label className="rb-match-speed">Replay speed <span>{speed}/33</span><input type="range" min="1" max="33" step="1" value={speed} onChange={e=>this.setState({speed:Number(e.target.value)})} disabled={box.gameOver||finishing}/></label><label>Event filter<select className="form-control" value={filter} onChange={e=>this.setState({filter:e.target.value})}>{kinds.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <div className="rb-match-events">{visible.map(e=><article key={e.id} className={'rb-match-event rb-event-'+e.kind}><div><span>{e.time}</span><strong>{e.abbrev||'Match'}</strong><small>{e.kind}</small></div><p>{e.text}</p></article>)}{!visible.length?<p className="small text-muted">No matching recent events.</p>:null}</div><p className="small text-muted">Latest 150 visible timeline entries. The replay itself is not saved; leaving this page ends playback.</p></aside></div>:null}</div>;
 }}
export default LiveGame;
