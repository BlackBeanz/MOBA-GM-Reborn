import React from 'react';
import {g,helpers} from '../../common';
import {DataTable,Dropdown} from '../components';
import {setTitle} from '../util';
import {WorkspaceHeader,Metric} from '../components/ManagementWorkspace';
import {FinanceNav,money,number,cashCell,clubCell} from '../components/FinanceWorkspace';
import Finance from '../../common/financePresentation.cjs';
const numCol=(title,sortType='number')=>({title,sortType,sortSequence:['desc','asc']});
class LeagueFinances extends React.Component{
 constructor(p){super(p);this.state={region:'all',query:''};}
 render(){const {season,teams=[],current}=this.props;setTitle('League finances — '+season);const {region,query}=this.state,q=query.trim().toLowerCase(),regions=Array.from(new Set(teams.map(t=>t.country).filter(Boolean))).sort(),filtered=teams.filter(t=>(region==='all'||t.country===region)&&(!q||[t.region,t.name,t.abbrev,t.country].join(' ').toLowerCase().includes(q)));
 const revenue=Finance.sumKnown(filtered,t=>t.finance?.revenue),profit=Finance.sumKnown(filtered,t=>t.finance?.netResult),cash=Finance.sumKnown(filtered,t=>t.finance?.cash),pay=Finance.sumKnown(filtered,t=>t.payroll);
 const cols=[{title:'Organization',sortSequence:['asc','desc']},numCol('Avg viewers'),numCol('Revenue','currency'),numCol('Operating result','currency'),numCol('Transfer net','currency'),numCol('Net result','currency'),numCol('Cash','currency'),numCol(current?'Annual payroll':'Salaries paid','currency'),{title:'Details',sortSequence:[]}];
 const rows=filtered.map(t=>({key:t.tid,classNames:{info:t.tid===g.userTid},data:[clubCell(t),{value:number(t.finance?.viewers),sortValue:t.finance?.viewers??-Infinity},cashCell(t.finance?.revenue),cashCell(t.finance?.profit),cashCell(t.finance?t.finance.transferReceived-t.finance.transferPaid:null),cashCell(t.finance?.netResult),cashCell(t.finance?.cash),cashCell(t.payroll),<a href={helpers.leagueUrl(['team_finances',t.abbrev])}>Open club ↗</a>]}));
 return <div className="rb-management"><WorkspaceHeader kicker={'LEAGUE · '+season} title="League finances" description="Compare club finances across the league." actions={<Dropdown view="league_finances" fields={['seasons']} values={[season]}/>}/><FinanceNav active="league"/>
 <div className="rb-metrics">{[['Revenue',revenue],['Net result',profit],['Cash reserves',cash],[current?'Annual payroll':'Salaries paid',pay]].map(([label,m])=><Metric key={label} label={label} value={money(m.value)} detail={m.count+' of '+filtered.length+' clubs recorded'}/>)}</div>
 <section className="rb-panel"><div className="rb-section-head"><h2>Organization comparison</h2><span>{filtered.length} clubs</span></div><div className="rb-market-filters"><label>Search organizations<input className="form-control" type="search" value={query} onChange={e=>this.setState({query:e.target.value})}/></label><label>Region<select className="form-control" value={region} onChange={e=>this.setState({region:e.target.value})}><option value="all">All regions</option>{regions.map(r=><option key={r}>{r}</option>)}</select></label></div><p className="small text-muted">Tip: Change the season or region to compare clubs. Net result includes transfer receipts less fees; operating result excludes transfers.</p>{rows.length?<DataTable key={season+':'+region+':'+query} name="LeagueFinanceComparisonV2" cols={cols} rows={rows} defaultSort={[2,'desc']} pagination/>:<p className="rb-market-empty">No recorded organizations match this selection.</p>}</section></div>;
 }}
export default LeagueFinances;
