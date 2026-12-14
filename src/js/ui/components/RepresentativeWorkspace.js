import React from 'react';
import {g,helpers} from '../../common';
import {RepresentativeMark} from './RepresentativeTeam';
import {CupResults} from './StudioCupPanel';
import {representativeUrl,representativeTeamUrl,representativeDirectoryUrl} from './CompetitionNavigation';
import Model from '../../common/representativePresentation.cjs';
import Identity from '../../common/representativeIdentity.cjs';
const teamMark=(e,t)=>e.mode==='relay'?{...e.regions[t.regionIndex],name:t.name}:t;
const modeOf=e=>e.mode==='national'?'national':'regional';
const playerLink=p=><a href={helpers.leagueUrl(['player',p.pid])}>{p.name}</a>;
const clubLink=p=><a href={helpers.leagueUrl(['roster_by_id',p.clubTid])}>{p.club}</a>;
function adapter(e){
 const teams=new Map(e.squads.map(t=>[t.tid,t]));
 const mark=tid=>{const t=teams.get(tid);return t?teamMark(e,t):null;};
 return {name:tid=>teams.get(tid)?.name||'TBD',color:tid=>mark(tid)?Identity.resolve(modeOf(e),mark(tid)).color:undefined,managed:tid=>teams.get(tid)?.players.some(p=>(g.userTids||[g.userTid]).includes(p.clubTid)),link:tid=>mark(tid)?<a href={representativeTeamUrl(e.id,tid)}><RepresentativeMark team={mark(tid)} mode={modeOf(e)}/></a>:<span>–</span>,watermark:tid=>{const t=mark(tid),flag=t&&Identity.resolve(modeOf(e),t).flag;return flag?<img className="rb-standing-watermark" alt="" src={'/img/flags/'+flag+'.svg'}/>:null;}};
}
const Tabs=({tabs,active,onChange})=><div className="rb-competition-nav" aria-label="Representative results views">{tabs.map(([id,label])=><button type="button" key={id} className={active===id?'active':''} aria-pressed={active===id} onClick={()=>onChange(id)}>{label}</button>)}</div>;
function RosterTable({players,stats=false}){
 return <div className="table-responsive"><table className="table table-hover table-striped"><thead><tr><th>Role</th><th>Player</th><th>Club at selection</th>{stats?<th>Games</th>:null}{stats?<th>Wins</th>:null}{stats?<th>K / D / A</th>:null}</tr></thead><tbody>{players.map(p=><tr key={p.pid}><td>{p.role}</td><td>{playerLink(p)}</td><td>{clubLink(p)}</td>{stats?<td>{p.games}</td>:null}{stats?<td>{p.wins}</td>:null}{stats?<td>{p.kills} / {p.deaths} / {p.assists}</td>:null}</tr>)}</tbody></table></div>;
}
function GameList({edition,rows,participant}){
 return rows.length?<div className="table-responsive"><table className="table table-condensed"><thead><tr><th>Game</th><th>Team A</th><th>Team B</th><th>Winner</th><th>Details</th></tr></thead><tbody>{rows.slice().reverse().map(m=><tr key={m.gid}><td>{m.gid}</td><td>{participant.link(m.homeTid)}</td><td>{participant.link(m.awayTid)}</td><td>{participant.link(m.winner)}</td><td><details><summary>Box score{m.minutes?' · '+m.minutes+' min':''}</summary>{m.sides.map(s=><div key={s.tid}><strong>{participant.name(s.tid)}</strong><table className="table table-condensed"><thead><tr><th>Player</th><th>Champion</th><th>K/D/A</th></tr></thead><tbody>{s.players.map(p=><tr key={p.pid}><td>{playerLink({...p,name:edition.squads.find(t=>t.tid===s.tid)?.players.find(q=>q.pid===p.pid)?.name||'#'+p.pid})}</td><td>{p.champion||'–'}</td><td>{p.kills}/{p.deaths}/{p.assists}</td></tr>)}</tbody></table></div>)}</details></td></tr>)}</tbody></table></div>:<p className="text-muted">No recorded games yet.</p>;
}
export function RepresentativeRoster({edition,tid}){
 const r=Model.teamRecord(edition,tid);
 if(!r)return <section className="rb-panel"><p>This representative squad is not retained in the requested edition.</p><a href={representativeUrl()}>Return to representative events</a></section>;
 const {team}=r,p=adapter(edition);
 return <div><header className="rb-club-hero"><div><div className="rb-kicker">{edition.year} · {edition.name}</div><h2>{p.link(tid)}</h2><p>Locked tournament roster · {r.champion?'Champion':edition.finished?'Completed edition':'Active edition'}</p></div><a href={representativeUrl(edition.id)}>Return to competition ↗</a></header><div className="rb-metrics">{[['Games',r.games],['Wins',r.wins],['Losses',r.losses]].map(([k,v])=><div key={k} className="rb-metric"><span>{k}</span><strong>{v}</strong></div>)}</div><section className="rb-panel"><h3>Starting lineup</h3><RosterTable players={r.players} stats/><p className="small text-muted">Historical club and lineup at selection, not the player's current employer.</p></section><section className="rb-panel"><h3>Upcoming fixtures</h3>{r.upcoming.length?r.upcoming.map(m=><p key={m.id}>{p.link(m.homeTid)} vs {p.link(m.awayTid)} · BO{m.bestOf}</p>):<p>No pending games.</p>}<h3>Match log</h3><GameList edition={edition} rows={r.matches} participant={p}/></section></div>;
}
export class RepresentativeDirectory extends React.Component{
 constructor(p){super(p);this.state={mode:'national',query:''};}
 render(){const {preview,editions=[]}=this.props,{mode,query}=this.state,rows=(preview?.[mode]||[]).filter(t=>t.label.toLowerCase().includes(query.trim().toLowerCase()));
 return <section className="rb-panel"><div className="rb-section-head"><h2>Representative teams</h2><small>Current selection pools · not locked squads</small></div><div className="rb-market-filters"><label>Team type<select className="form-control" value={mode} onChange={e=>this.setState({mode:e.target.value})}><option value="national">National teams</option><option value="regional">Regional All-Stars</option></select></label><label>Search<input className="form-control" value={query} onChange={e=>this.setState({query:e.target.value})}/></label></div><div className="table-responsive"><table className="table table-hover rb-standing-table"><thead><tr><th>Team</th><th>Eligibility</th><th>Selected roles</th><th>Latest edition</th></tr></thead><tbody>{rows.map(t=>{const latest=editions.slice().reverse().find(e=>e.mode===mode&&e.squads.some(s=>s.key===t.key)),s=latest?.squads.find(s=>s.key===t.key);return <tr key={t.key}><td><a href={representativeDirectoryUrl(mode,t.key)}><RepresentativeMark team={t} mode={mode}/></a></td><td>{t.eligible?'Eligible':'Incomplete'}</td><td>{t.starters?.length||0} / 5</td><td>{s?<a href={representativeTeamUrl(latest.id,s.tid)}>{latest.year} · {latest.name}</a>:'–'}</td></tr>;})}</tbody></table></div>{!rows.length?<p>No matching teams.</p>:null}</section>;}
}
export function RepresentativeCurrentRoster({preview,mode,teamKey,editions=[]}){
 const t=Model.currentTeam(preview,mode,teamKey);
 if(!t)return <section className="rb-panel"><p>Representative team unavailable.</p><a href={representativeDirectoryUrl()}>Return to team directory</a></section>;
 return <section className="rb-panel"><header className="rb-club-hero"><div><div className="rb-kicker">Current representative selection</div><h2><RepresentativeMark team={t} mode={mode}/></h2><p>{t.eligible?'Eligible starting five':'Incomplete selection pool'}</p></div><a href={representativeDirectoryUrl()}>All teams ↗</a></header><h3>Provisional starting lineup</h3>{t.eligible?<RosterTable players={t.starters}/>:<p>{t.missing?.length?'Missing roles: '+t.missing.join(', '):'Club selection limits prevent a legal lineup.'}</p>}<h3>Past editions</h3>{editions.filter(e=>e.mode===mode&&e.squads.some(s=>s.key===t.key)).map(e=><p key={e.id}><a href={representativeTeamUrl(e.id,e.squads.find(s=>s.key===t.key).tid)}>{e.year} · {e.name}</a></p>)}<p className="small text-muted">Current candidates can change until the event starts.</p></section>;
}
export class RepresentativeResults extends React.Component{
 constructor(p){super(p);this.state={tab:'bracket'};}
 render(){const {edition:e}=this.props,{tab}=this.state,p=adapter(e),tabs=[['overview','Overview'],['bracket','Bracket / standings'],['matches','Matches'],['teams','Teams'],['statistics','Statistics'],['honors','Honors']];
 if(e.skippedReason)return <p className="text-muted">Not held: {e.skippedReason}</p>;
 const cup=e.bracketState?{name:e.name,year:e.year,split:e.split||'Exhibition',state:e.bracketState}:null;
 return <div><Tabs tabs={tabs} active={tab} onChange={tab=>this.setState({tab})}/>
 {cup&&['overview','bracket','matches'].includes(tab)?<CupResults key={e.id} cup={cup} mode={tab} participant={p}/>:null}
 {!cup&&['overview','bracket'].includes(tab)?<div><h3>Regional relay</h3><p>{e.regions.map((r,i)=><span key={r.cid}><RepresentativeMark team={r} mode="regional"/> {e.relayScore[i]} {i===0?' – ':''}</span>)}</p>{(e.groups||[]).map(group=><div key={group.name}><h4>{group.name}</h4><table className="table table-hover rb-standing-table"><thead><tr><th>Team</th><th>W</th><th>L</th></tr></thead><tbody>{group.rows.map(r=><tr key={r.tid}><td>{p.link(r.tid)}</td><td>{r.w}</td><td>{r.l}</td></tr>)}</tbody></table></div>)}{e.finished?<p>Winner: {e.winningRegion}</p>:null}</div>:null}
 {tab==='matches'?<section><h4>Individual games</h4><GameList edition={e} rows={e.matches} participant={p}/></section>:null}
 {tab==='teams'||tab==='overview'?<section><h4>Entrants</h4><div className="table-responsive"><table className="table table-hover rb-standing-table"><thead><tr><th>Team</th><th>Games</th><th>Record</th><th>Roster</th></tr></thead><tbody>{e.squads.map(t=>{const r=Model.teamRecord(e,t.tid);return <tr key={t.tid}><td>{p.link(t.tid)}</td><td>{r.games}</td><td>{r.wins}–{r.losses}</td><td><a href={representativeTeamUrl(e.id,t.tid)}>View lineup ↗</a></td></tr>;})}</tbody></table></div></section>:null}
 {tab==='honors'?<section><h4>Edition honors</h4>{e.podium?.length?<table className="table table-condensed"><thead><tr><th>Placement</th><th>Team / region</th></tr></thead><tbody>{e.podium.map((row,i)=><tr key={i}><td>{row.honor}</td><td><RepresentativeMark team={row} mode={modeOf(e)}/></td></tr>)}</tbody></table>:<p>No completed honors for this edition.</p>}</section>:null}
 {tab==='statistics'?<div>{e.squads.map(t=><section key={t.tid}><h4>{p.link(t.tid)}</h4><RosterTable players={Model.teamRecord(e,t.tid).players} stats/></section>)}</div>:null}
 </div>;
 }
}
