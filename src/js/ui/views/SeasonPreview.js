import Identity from '../../common/playerIdentity.cjs';
import React from 'react';
import {g,helpers} from '../../common';
import {setTitle} from '../util';
import {Dropdown,JumpTo} from '../components';
const delta=n=>Number.isFinite(n)?<span className={n>0?'text-success':n<0?'text-danger':'text-muted'}> ({n>0?'+':''}{n})</span>:null;
const club=tid=>g.teamAbbrevsCache?.[tid]||'—';
const playerLink=p=><a href={helpers.leagueUrl(['player',p.pid])}>{Identity.label(p)}</a>;
const PlayerRows=({rows,moves})=>rows.length?<ol className="list-unstyled">{rows.map((p,i)=><li key={p.pid} style={{padding:'7px 0',borderBottom:'1px solid rgba(128,128,128,.15)'}}><div><small className="text-muted">{i+1}. {p.pos} </small>{playerLink(p)} <small>{moves?club(p.from)+' → ':''}<a href={helpers.leagueUrl(['roster_by_id',p.tid])}>{club(p.tid)}</a></small></div><small>{p.ovr} OVR{delta(p.change)} · {p.pot??'—'} POT{p.age!=null?' · Age '+p.age:''}</small></li>)}</ol>:<p className="text-muted">No recorded players.</p>;
const TeamRows=({rows,season})=>rows.length?<ol className="list-unstyled">{rows.map((t,i)=><li key={t.tid} style={{padding:'7px 0',borderBottom:'1px solid rgba(128,128,128,.15)'}}><div>{i+1}. <a href={helpers.leagueUrl(['roster_by_id',t.tid,season])}>{t.name||t.abbrev}</a> · {t.ovr} OVR{delta(t.change)}</div><small>{t.players.map((p,j)=><span key={p.pid}>{j?' · ':''}{playerLink(p)} ({p.ovr})</span>)}</small></li>)}</ol>:<p className="text-muted">No recorded teams.</p>;
const Panel=({title,children})=><section className="rb-panel"><div className="rb-section-head"><h2>{title}</h2></div>{children}</section>;
const SeasonPreview=({season,preview,live})=>{
 setTitle('Season Preview - '+season);
 return <div><Dropdown view="season_preview" fields={['seasons']} values={[season]}/><JumpTo season={season}/><header className="rb-club-hero"><div><h1>{season} Season Preview</h1><p>{live?'Current preseason roster':'Opening-season roster and rating snapshot'}</p></div></header>
 <p><a href={helpers.leagueUrl(['history',season-1])}>Previous season recap</a> · <a href={helpers.leagueUrl(['power_rankings'])}>Power rankings</a></p>
 {!preview?<section className="rb-panel"><p>No preseason snapshot was recorded for this year. Future seasons will be recorded automatically.</p></section>:<div>{!preview.comparison?<p className="text-muted">No previous closing roster is available; roster movement and team change comparisons are unavailable.</p>:null}
 <div className="row">{[['Top players','topPlayers'],['Rating improvements','improvingPlayers'],['Rating declines','decliningPlayers'],['New professionals','rookies'],['Major roster moves','moves']].map(([title,key])=><div className="col-lg-4 col-md-6" key={key}><Panel title={title}><PlayerRows rows={preview[key]||[]} moves={key==='moves'}/></Panel></div>)}</div>
 <div className="row">{[['Top teams','topTeams'],['Improving teams','improvingTeams'],['Declining teams','decliningTeams']].map(([title,key])=><div className="col-lg-4 col-md-6" key={key}><Panel title={title}><TeamRows rows={preview[key]||[]} season={season}/></Panel></div>)}</div></div>}
 </div>;
};
export default SeasonPreview;
