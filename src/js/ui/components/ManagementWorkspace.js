import React from 'react';
import {g,helpers} from '../../common';
import {NewWindowLink,PlayerNameLabels} from './index';
import {ClubLogo,readColors} from './CompetitionTeamLink';
import History from './unifiedHistory.cjs';
import Model from './managementPresentation.cjs';
export const Metric=({label,value,detail})=><div className="rb-metric"><span>{label}</span><strong>{value}</strong>{detail!=null?<small>{detail}</small>:null}</div>;
export const WorkspaceHeader=({kicker,title,description,actions,tid,abbrev,team})=>{
 const color=Number.isInteger(tid)?readColors()[tid]:null,valid=History.validColor(color);
 return <header className="rb-club-hero rb-management-hero" style={valid?{borderLeftColor:color}:undefined}>{Number.isInteger(tid)&&tid>=0?<div className="rb-club-mark" style={valid?{borderColor:color}:undefined}><ClubLogo tid={tid} team={team} size={52} decorative={false}/></div>:null}<div className="rb-management-heading"><div className="rb-kicker">{kicker}</div><h1>{title} <NewWindowLink/></h1>{description?<p>{description}</p>:null}</div>{actions?<div className="rb-hero-actions">{actions}</div>:null}</header>;
};
export const MarketNav=({active})=><nav className="rb-market-nav" aria-label="Recruitment workspace">{[['free_agents','Free agents'],['upcoming_free_agents','Upcoming'],['negotiation','Negotiations'],['trade','Transfer market'],['trading_block','Market offers'],['draft_scouting','Prospects'],['watch_list','Watch list'],...(g.studioCoachCareerEnabled===true&&g.studioProject?.matchEngineVersion===3?[['coaching_market','Coaching market']]:[])].map(([id,label])=><a key={id} className={id===active?'active':''} aria-current={id===active?'page':undefined} href={helpers.leagueUrl([id])}>{label}</a>)}</nav>;
export const Mood=({value})=>{const m=Model.mood(value);return <span className={'rb-market-mood rb-mood-'+m.tone}>{m.label}</span>;};
export const PlayerIdentity=({p,region})=><div className="rb-player-identity"><strong><PlayerNameLabels pid={p.pid} injury={p.injury} skills={p.ratings?.skills} watch={p.watch}>{Model.identity(p)}</PlayerNameLabels></strong><small>{p.userID&&p.name&&p.name!==p.userID?p.name+' · ':''}{p.born?.country||'Nationality not recorded'}{region?' · '+Model.eligibility(p,region):''}</small></div>;
export const StarterCards=({players,region})=><div className="rb-starter-grid">{Model.starterSummary(players,region).map(({p,slot,natural,eligibility})=><div className="rb-starter-card" key={p.pid}><div className="rb-starter-top"><span>{slot}</span><small className={natural?'':'text-warning'}>{natural?'Natural role':'Off-role: '+(p.ratings?.pos||'—')}</small></div><PlayerIdentity p={p} region={region}/><div className="rb-starter-values"><span>OVR <b>{p.ratings?.ovr??'—'}</b></span><span>POT <b>{p.ratings?.pot??'—'}</b></span></div></div>)}{players.length<5?<div className="rb-starter-card rb-empty-slot">{5-players.length} vacant starting slot(s)</div>:null}</div>;

// Explicit table metadata keeps rich cells sortable/searchable even in React 15.
export const playerIdentityCell=({p,region,subtitle})=>({value:subtitle?<div><PlayerIdentity p={p} region={region}/><small className="text-muted">{subtitle}</small></div>:<PlayerIdentity p={p} region={region}/>,sortValue:Model.identity(p).toLowerCase(),searchValue:[Model.identity(p),p.name,p.born?.country,p.born?.loc,region?Model.eligibility(p,region):'',subtitle].filter(Boolean).join(' ')});
export const moodCell=value=>({value:<Mood value={value}/>,sortValue:Number.isFinite(value)?value:Infinity,searchValue:Model.mood(value).label});
