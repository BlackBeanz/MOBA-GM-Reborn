import React from 'react';
import {helpers} from '../../common';
import {setTitle} from '../util';
import {WorkspaceHeader,Metric} from '../components/ManagementWorkspace';
import Model from '../../common/inboxPresentation.cjs';
class Inbox extends React.Component{
 constructor(p){super(p);this.state={query:'',status:'all',year:'all',page:1};}
 change(p){this.setState({...p,page:1});}
 render(){setTitle('Inbox');const {messages=[],anyUnread}=this.props,{query,status,year,page}=this.state,unread=messages.filter(m=>!m.read).length,years=Array.from(new Set(messages.map(m=>m.year))).sort((a,b)=>b-a),filtered=Model.filter(messages,this.state),pages=Math.max(1,Math.ceil(filtered.length/25)),active=Math.min(page,pages);
 return <div className="rb-management"><WorkspaceHeader kicker="CLUB · COMMUNICATIONS" title="Manager inbox" description="Review club messages and keep track of important updates."/>
 <div className="rb-metrics"><Metric label="Unread" value={unread}/><Metric label="Read" value={messages.length-unread}/><Metric label="Messages" value={messages.length}/><Metric label="Latest season" value={years[0]??'—'}/></div>
 {anyUnread?<p className="alert alert-warning">Unread messages may need your attention before continuing. Open a message to read it.</p>:null}
 <section className="rb-panel"><div className="rb-section-head"><h2>Message archive</h2><span>{filtered.length} messages</span></div><div className="rb-market-filters"><label>Search sender or message<input type="search" className="form-control" value={query} onChange={e=>this.change({query:e.target.value})}/></label><label>Status<select className="form-control" value={status} onChange={e=>this.change({status:e.target.value})}><option value="all">All messages</option><option value="unread">Unread</option><option value="read">Read</option></select></label><label>Season<select className="form-control" value={year} onChange={e=>this.change({year:e.target.value})}><option value="all">All seasons</option>{years.map(y=><option key={y} value={y}>{y}</option>)}</select></label></div>
 <div className="rb-inbox-list">{filtered.slice((active-1)*25,active*25).map(m=><a key={m.mid} className={'rb-inbox-item'+(!m.read?' is-unread':'')} href={helpers.leagueUrl(['message',m.mid])}><span className="rb-inbox-status">{m.read?'Read':'Unread'}</span><div><strong>{m.from}</strong><p>{m.text.length>240?m.text.slice(0,240)+'…':m.text||'Open message'}</p></div><span className="rb-inbox-year">{m.year} ›</span></a>)}</div>{!filtered.length?<p className="rb-market-empty">No messages match this view.</p>:null}
 <div className="rb-neg-footer"><button className="btn btn-default" disabled={active<=1} onClick={()=>this.setState({page:active-1})}>Previous</button><span>Page {active} of {pages}</span><button className="btn btn-default" disabled={active>=pages} onClick={()=>this.setState({page:active+1})}>Next</button></div></section></div>;
 }}
export default Inbox;
