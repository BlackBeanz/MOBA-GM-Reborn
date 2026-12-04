import React from 'react';
import {helpers} from '../../common';
import {DataTable} from './index';
export const AnalyticsNav=({active})=><nav className="rb-market-nav" aria-label="Analytics workspace">{[['power_rankings','Power rankings'],['leaders','League leaders'],['team_stats','Club statistics'],['player_stats','Player statistics'],['player_ratings','Ratings'],['champion_basic','Champion directory'],['champion_stats','Champion stats']].map(([id,label])=><a key={id} href={helpers.leagueUrl([id])} className={active===id?'active':''} aria-current={active===id?'page':undefined}>{label}</a>)}</nav>;
export const statCol=title=>({title,sortType:'number',sortSequence:['desc','asc']});
export const statCell=(v,decimals=1)=>({value:Number.isFinite(v)?v.toFixed(decimals):'—',sortValue:Number.isFinite(v)?v:-Infinity});
export class AnalyticsTable extends React.Component{
 constructor(p){super(p);this.state={group:'overview'};}
 render(){const {name,build}=this.props,{group}=this.state,{cols,rows,defaultSort}=build(group);return <section className="rb-panel"><div className="rb-section-head"><h2>Performance directory</h2><span>{rows.length} entries</span></div><div className="rb-analytics-tabs" role="group" aria-label="Statistic category">{[['overview','Overview'],['objectives','Objectives'],['laning','Laning'],['contribution','Contribution']].map(([id,label])=><button type="button" className={'btn '+(group===id?'btn-primary':'btn-default')} key={id} aria-pressed={group===id} onClick={()=>this.setState({group:id})}>{label}</button>)}</div><p className="small text-muted">Select a category to compare related metrics. Dashes indicate missing data; your organization is highlighted.</p>{rows.length?<DataTable key={group} name={name+':'+group} cols={cols} rows={rows} defaultSort={defaultSort} pagination/>:<p className="rb-market-empty">No recorded statistics in this selection.</p>}</section>;}
}
