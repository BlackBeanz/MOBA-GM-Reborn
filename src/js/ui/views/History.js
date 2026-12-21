import Identity from '../../common/playerIdentity.cjs';
import React from 'react';
import {g,helpers} from '../../common';
import {setTitle} from '../util';
import {Dropdown,JumpTo,NewWindowLink} from '../components';
const Player=({p})=>p?.archived?<span>{Identity.label(p)}</span>:p&&Number.isInteger(p.pid)&&p.pid>=0?<a href={helpers.leagueUrl(['player',p.pid])}>{Identity.label(p)}</a>:null;
const Team=({t,season})=>!t?<span>—</span>:Number.isInteger(t.tid)&&t.tid>=0?<a href={helpers.leagueUrl(['roster_by_id',t.tid,season])}>{t.name||t.abbrev||g.teamNamesCache?.[t.tid]||'Club'}</a>:<span>{t.name||t.abbrev||'Team'}</span>;
const Panel=({title,children})=><section className="rb-panel"><div className="rb-section-head"><h2>{title}</h2></div>{children}</section>;
const valid=p=>p&&Number.isInteger(p.pid)&&p.name&&p.name!=='N/A';
const Awards=({awards})=>{const rows=[['Most valuable player',awards?.mvp],['Finals MVP',awards?.finalsMvp],['Rookie of the year',awards?.roy],['Most improved',awards?.mip],['Defensive player of the year',awards?.dpoy],['Sixth player award',awards?.smoy]].filter(([,p])=>valid(p));return rows.length?<div>{rows.map(([title,p])=><p key={title}><strong>{title}</strong><br/><Player p={p}/> {p.abbrev?' · '+p.abbrev:''}</p>)}</div>:<p className="text-muted">No individual awards recorded.</p>;};
const HonorTeams=({groups})=>groups.length?<div>{groups.map((t,i)=><div key={i}><h4>{t.title||'All-league team'}</h4>{(t.players||[]).filter(valid).map(p=><div key={p.pid}><Player p={p}/> {p.abbrev?' · '+p.abbrev:''}</div>)}</div>)}</div>:<p className="text-muted">No teams recorded.</p>;
const Retirees=({rows})=>rows.length?<ul className="list-unstyled">{rows.map(p=><li key={p.pid}><Player p={p}/> {p.age!=null?' · Age '+p.age:''}{p.hof?' · Hall of Fame':''}</li>)}</ul>:<p className="text-muted">None recorded.</p>;
const History=({awards,events=[],retiredPlayers=[],inductees=[],feats=[],season,invalidSeason,completed})=>{
 setTitle('Season Recap - '+season);
 if(invalidSeason)return <div><h1>Season recap</h1><p>No completed season is available yet.</p><a href={helpers.leagueUrl(['season_preview'])}>Season preview</a></div>;
 const regional=(awards?.regionMVP||[]).filter(valid),records=(awards?.bestRecordConfs||[]).filter(t=>Number.isInteger(t.tid));
 return <div><Dropdown view="history" fields={['seasons']} values={[season]}/><JumpTo season={season}/><header className="rb-club-hero"><div><h1>{season} Season Recap <NewWindowLink/></h1><p>{completed?'Championships, individual honors and career milestones':'Season in progress · only recorded results are shown'}</p></div></header>
 <p><a href={helpers.leagueUrl(['season_preview',season])}>Season preview</a> · <a href={helpers.leagueUrl(['event_history',season])}>Event history</a> · <a href={helpers.leagueUrl(['hall_of_fame'])}>Hall of Fame</a></p>
 <div className="row"><div className="col-md-6"><Panel title="Champions and milestones">{events.length?events.map(e=><p key={e.key}><strong>{e.event}</strong> <small className="text-muted">{e.split}</small><br/><Team t={e.champion} season={season}/>{e.runner?<span> · Runner-up: <Team t={e.runner} season={season}/></span>:null}</p>):<p className="text-muted">No completed championship recorded.</p>}{awards?.bestRecord?<p><strong>Best regular-season record</strong><br/><Team t={awards.bestRecord} season={season}/> ({awards.bestRecord.won}-{awards.bestRecord.lost})</p>:null}{records.length?<div><h4>Regional best records</h4>{records.map(t=><div key={t.tid}><Team t={t} season={season}/> ({t.won}-{t.lost})</div>)}</div>:null}</Panel></div>
 <div className="col-md-6"><Panel title="Individual awards"><Awards awards={awards}/>{regional.length?<div><h4>Regional MVPs</h4>{regional.map((p,i)=><div key={i}><Player p={p}/> · {p.abbrev}</div>)}</div>:null}</Panel></div></div>
 <div className="row"><div className="col-md-6"><Panel title="All-League honors"><HonorTeams groups={[...(awards?.allLeague||[]),...(awards?.regionAllLeague||[]),...(awards?.allRookie?.length?[{title:'All-Rookie team',players:awards.allRookie}]:[])]}/></Panel></div><div className="col-md-6"><Panel title="Season feats">{feats.length?<ul className="list-unstyled">{feats.map((f,i)=><li key={f.fid??i}><Player p={f}/> · {f.stats?.fg??'—'} kills, {f.stats?.fgp??'—'} assists</li>)}</ul>:<p className="text-muted">No individual feats recorded.</p>}<p><a href={helpers.leagueUrl(['player_feats'])}>All player feats</a></p></Panel></div></div>
 <div className="row"><div className="col-md-6"><Panel title={'Retiring players ('+retiredPlayers.length+')'}><Retirees rows={retiredPlayers}/></Panel></div><div className="col-md-6"><Panel title={'Hall of Fame inductees ('+inductees.length+')'}><Retirees rows={inductees}/></Panel></div></div>
 </div>;
};
export default History;
