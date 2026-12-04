import React from 'react';
import {g,helpers} from '../../common';
import {setTitle} from '../util';
import {Dropdown,SafeHtml} from '../components';
import {WorkspaceHeader,Metric} from '../components/ManagementWorkspace';
import {ClubLogo} from '../components/CompetitionTeamLink';
const labels={draft:['Draft','education'],freeAgent:['Signing','plus'],reSigned:['Renewal','repeat'],release:['Release','minus'],trade:['Transfer','transfer']};
class Transactions extends React.Component {
 constructor(p){super(p);this.state={limit:50};}
 componentWillReceiveProps(p){if(p.abbrev!==this.props.abbrev||p.season!==this.props.season||p.eventType!==this.props.eventType)this.setState({limit:50});}
 render(){const {abbrev,eventType,events=[],season}=this.props;setTitle('Transactions — '+season);
 return <div className="rb-management"><WorkspaceHeader kicker="COMPETITION · MARKET ACTIVITY" title="Transactions" description={'Season '+season+' · Recorded player movement'} actions={<Dropdown view="transactions" fields={['teamsAndAll','seasonsAndAll','eventType']} values={[abbrev,season,eventType]}/>}/><div className="rb-metrics"><Metric label="Recorded moves" value={events.length}/><Metric label="Signings & renewals" value={events.filter(e=>['freeAgent','reSigned'].includes(e.type)).length}/><Metric label="Transfers" value={events.filter(e=>e.type==='trade').length}/><Metric label="Releases" value={events.filter(e=>e.type==='release').length}/></div><section className="rb-panel"><div className="rb-section-head"><h2>Activity feed</h2><span>Newest first</span></div>{events.length?events.slice(0,this.state.limit).map((e,i)=>{const label=labels[e.type]||[e.type||'Transaction','list'];const year=e.season??season;const tids=Array.isArray(e.tids)?e.tids:[];return <div key={e.eid} style={{borderTop:'1px solid rgba(128,160,160,.2)',padding:'10px 0'}}>{i===0||events[i-1].season!==e.season?<div className="rb-kicker" style={{marginBottom:6}}>{year}</div>:null}<div style={{display:'flex',alignItems:'center',gap:10}}><span className="rb-role"><span className={'glyphicon glyphicon-'+label[1]} aria-hidden="true"/> {label[0]}</span>{tids.slice(0,3).map(tid=><ClubLogo key={tid} tid={tid} size={28}/>)}<div style={{flex:1}}><SafeHtml dirty={e.text}/></div></div></div>;}):<p className="text-muted">No transactions match these filters.</p>}{events.length>this.state.limit?<button className="btn btn-default" onClick={()=>this.setState({limit:this.state.limit+50})}>Show more transactions</button>:null}</section></div>;
 }}
export default Transactions;
