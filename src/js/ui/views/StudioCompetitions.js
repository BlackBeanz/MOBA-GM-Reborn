import React from 'react';
import CompetitionStatistics from '../components/CompetitionStatistics';
import {CompetitionReputation} from '../components/StudioCareer';
import {g,helpers} from '../../common';
import {setTitle,toWorker,realtimeUpdate} from '../util';
import {CompetitionNavigation} from '../components/CompetitionNavigation';
import StudioCupPanel from '../components/StudioCupPanel';
import Live from '../../../editor/live-tournament.js';
import Engine from '../../../editor/engine.js';
import Navigation from '../components/renaissance.cjs';

// Uses the same synchronized game attributes as the existing playoff panels.
// This is a read-only view, not a new competition scheduler or database store.
// Preview candidates only. No call-ups, temporary club IDs or match writes.
class RepresentativePreview extends React.Component {
    constructor(p){super(p);this.state={mode:'regional',key:''};}
    render(){
        const {preview}=this.props,{mode,key}=this.state,rows=preview[mode]||[];
        const selected=rows.find(r=>r.key===key)||rows.find(r=>r.eligible)||rows[0];
        return <section className="rb-panel"><div className="rb-section-head"><h2>Representative team scouting</h2><small>Experimental preview · not a scheduled event</small></div>
            <p>Explore possible regional All-Star and national-team selections. Current professional club contracts and rosters are unchanged. National eligibility uses recorded country; regional eligibility uses the current club conference.</p>
            <div className="rb-market-filters"><label>Selection type<select className="form-control" value={mode} onChange={e=>this.setState({mode:e.target.value,key:''})}><option value="regional">Regional All-Stars</option><option value="national">National teams</option></select></label><label>Representative team<select className="form-control" value={selected?.key||''} onChange={e=>this.setState({key:e.target.value})}>{rows.map(r=><option key={r.key} value={r.key}>{r.label}{r.eligible?'':' · incomplete'}</option>)}</select></label></div>
            <p>{rows.filter(r=>r.eligible).length} of {rows.length} candidates have a complete legal lineup. {mode==='regional'?'Maximum two players from one club.':'Up to five players from one club.'}</p>
            {selected?.eligible?<div className="table-responsive"><table className="table table-condensed"><thead><tr><th>Role</th><th>Selected player</th><th>Current club</th></tr></thead><tbody>{selected.starters.map(p=><tr key={p.pid}><td>{p.role}</td><td><a href={helpers.leagueUrl(['player',p.pid])}>{p.name}</a></td><td><a href={helpers.leagueUrl(['roster_by_id',p.clubTid])}>{p.club}</a></td></tr>)}</tbody></table></div>:<p className="text-muted">{selected?(selected.missing?.length?'Missing eligible roles: '+selected.missing.join(', '):'Club selection limits prevent a legal lineup.'):'No eligible player pools recorded.'}</p>}
            <p className="small text-muted">Selections are provisional and based on recorded ability, readiness and legal natural roles. The exhibition workspace below locks eligible squads separately. Voting and citizenship verification are not yet enabled.</p>
        </section>;
    }
}

class RepresentativeExhibitions extends React.Component {
 constructor(p){super(p);this.state={mode:'national',count:8,regionA:'',regionB:'',regionC:'',regionD:'',regionE:'',busy:false,error:'',edition:null};}
 async act(args){if(this.state.busy)return;this.setState({busy:true,error:''});try{const e=await toWorker('representativeAction',args);this.setState({edition:e.id});await realtimeUpdate(['playerMovement']);}catch(e){this.setState({error:String(e.message||e)});}finally{this.setState({busy:false});}}
 render(){const {preview,editions=[]}=this.props,{mode,count,regionA,regionB,regionC,regionD,regionE,busy,error,edition}=this.state,active=editions.find(e=>!e.finished),selected=editions.find(e=>e.id===edition)||active||editions.at(-1);
 const historicalAllStar=mode==='allstar2013',historicalRelay=mode==='relay2017',relay=mode==='relay'||historicalRelay,selectRegions=relay||historicalAllStar;
 const regions=historicalAllStar?(preview.regional||[]).filter(e=>e.eligible).map(e=>({cid:e.key,name:e.label})): (preview.relay||[]).filter(e=>e.count>=(historicalRelay?3:4));
 const selectedRegions=historicalAllStar?[regionA,regionB,regionC,regionD,regionE]:[regionA,regionB],fields=historicalAllStar?['regionA','regionB','regionC','regionD','regionE']:['regionA','regionB'];
 const validRegions=selectedRegions.every(value=>regions.some(r=>String(r.cid)===value))&&new Set(selectedRegions).size===selectedRegions.length;
 const available=(preview[mode]||[]).filter(e=>e.eligible).length,already=editions.some(e=>e.id===mode+'-'+g.season),names=new Map((selected?.squads||[]).map(s=>[s.tid,s.name]));
 return <section className="rb-panel"><div className="rb-section-head"><h2>Representative exhibitions</h2><small>Separate from the club calendar</small></div><p>Lock a field of representative teams and simulate one match wave at a time. Club contracts, finances, health, regular-season records and calendar do not change.</p>
 <div className="rb-market-filters"><label>Event<select className="form-control" value={mode} disabled={busy||!!active} onChange={e=>this.setState({mode:e.target.value})}><option value="national">Nations Cup</option><option value="regional">Regional All-Stars</option><option value="relay">Rift Rivals-style relay</option><option value="relay2017">Rift Rivals 2017 NA–EU rules</option><option value="allstar2013">All-Star Shanghai 2013 rules</option></select></label>{selectRegions?<React.Fragment>{fields.map((field,i)=><label key={field}>{historicalAllStar?['North America slot','China slot','Europe slot','Korea slot','Southeast Asia bye slot'][i]:'Region '+(i+1)}<select className="form-control" value={selectedRegions[i]} disabled={busy||!!active} onChange={e=>this.setState({[field]:e.target.value})}><option value="">Select region</option>{regions.map(r=><option key={r.cid} value={String(r.cid)}>{r.name}{historicalAllStar?'':' · '+r.count+' clubs'}</option>)}</select></label>)}</React.Fragment>:<label>Entrants<select className="form-control" value={count} disabled={busy||!!active} onChange={e=>this.setState({count:Number(e.target.value)})}>{[4,8,16].map(n=><option key={n} value={n}>{n} teams</option>)}</select></label>}<button type="button" className="btn btn-primary" disabled={busy||!!active||already||(selectRegions?!validRegions:available<count)} onClick={()=>this.act({action:'start',mode,count,...(selectRegions?{regions:selectedRegions.map(Number)}:{})})}>Lock squads &amp; start</button></div>
 <p className="small text-muted">{selectRegions?regions.length+' eligible regions.':available+' eligible teams available.'} {already?'An edition already exists for this season and mode.':historicalAllStar?'Five regional squads; first-round losers get a last-chance match. Southeast Asia slot receives a bye.':historicalRelay?'Three clubs per region play a double cross-region round robin, then the best club from each region plays a BO5 final.':relay?'Four clubs per region qualify by current split standings; four mandatory games and a decider if tied.':available<count?'Choose a smaller field.':'Teams are selected by current lineup readiness.'} Pause club simulation before playing.</p>
 {error?<p role="alert" className="alert alert-danger">{error}</p>:null}
 {editions.length?<label>Edition<select className="form-control" value={selected?.id||''} onChange={e=>this.setState({edition:e.target.value})}>{editions.slice().reverse().map(e=><option key={e.id} value={e.id}>{e.year} · {e.name}{e.finished?' · completed':' · active'}</option>)}</select></label>:null}
 {selected?<div><h3>{selected.year} {selected.name}</h3><p>{selected.finished?'Champion: '+(selected.winningRegion||names.get(selected.champion)):'Stage '+selected.stage+' of '+selected.stages.length+' · '+(selected.stageLabel||selected.stages[selected.stage-1])} · {selected.matches.length} games played</p>{selected.mode==='relay'?<p><strong>{selected.regions[0].name} {selected.relayScore[0]} – {selected.relayScore[1]} {selected.regions[1].name}</strong></p>:null}
 {!selected.finished?<div><ul>{selected.pending.map(m=><li key={m.id}>{names.get(m.homeTid)} vs {names.get(m.awayTid)} · BO{m.bestOf}</li>)}</ul><button type="button" className="btn btn-primary" disabled={busy} onClick={()=>this.act({action:'advance',id:selected.id})}>{busy?'Simulating…':'Simulate next wave'}</button></div>:null}
 {selected.groups?.length?<div><h4>Group standings</h4><div className="rb-strategy-grid">{selected.groups.map(group=><div key={group.name}><strong>{group.name}</strong><table className="table table-condensed"><thead><tr><th>Team</th><th>W</th><th>L</th></tr></thead><tbody>{group.rows.map(r=><tr key={r.tid}><td>{names.get(r.tid)}</td><td>{r.w}</td><td>{r.l}</td></tr>)}</tbody></table></div>)}</div></div>:null}
 <details><summary>Locked squads ({selected.squads.length})</summary>{selected.squads.map(s=><div key={s.tid}><h4>{s.name}</h4><ul>{s.players.map(p=><li key={p.pid}>{p.role} · {p.name} · {p.club}</li>)}</ul></div>)}</details>
 <h4>Match results</h4>{selected.matches.length?selected.matches.slice().reverse().map(m=><details key={m.gid}><summary>Game {m.gid} · {names.get(m.homeTid)} vs {names.get(m.awayTid)} · {names.get(m.winner)} won{m.minutes?' · '+m.minutes+' min':''}</summary>{m.sides.map(s=><div key={s.tid}><strong>{names.get(s.tid)}</strong><div className="table-responsive"><table className="table table-condensed"><thead><tr><th>Role</th><th>Player</th><th>Champion</th><th>K/D/A</th></tr></thead><tbody>{s.players.map(p=><tr key={p.pid}><td>{p.role}</td><td>{selected.squads.find(q=>q.tid===s.tid)?.players.find(q=>q.pid===p.pid)?.name||'#'+p.pid}</td><td>{p.champion||'—'}</td><td>{p.kills}/{p.deaths}/{p.assists}</td></tr>)}</tbody></table></div></div>)}</details>):<p>No matches played yet.</p>}</div>:null}
 </section>;}
}

const StudioCompetitions=({requestedEdition,requestedSplit,representativePreview,representativeEvents=[],representativeHonors=[]})=>{
    setTitle(requestedSplit==='Winter'?'Winter championships':'Competitions');
    const editions=Live.catalog(g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory,g.studioTournamentPeers).filter(e=>!requestedSplit||e.split===requestedSplit);
    const current=editions.filter(e=>e.year===g.season);
    const calendar=Navigation.timeline(g.studioProject,g.season,g.gameType,Engine);
    return <div className="rb-competition-hub">
        <header className="rb-club-hero"><div><div className="rb-kicker">COMPETITION WORKSPACE · {g.season}</div><h1>{requestedSplit==='Winter'?'Winter championships':'Competitions'}</h1><p>Season calendar, championships, qualification and historical results.</p></div><div className="rb-hero-actions"><a className="btn btn-primary" href="/studio/index.html" target="_blank" rel="noopener noreferrer">Open Studio ↗</a></div></header>
        <CompetitionNavigation season={g.season} active={requestedSplit||'hub'}/>
        <div className="rb-metrics"><div className="rb-metric"><span>Recorded editions</span><strong>{editions.length}</strong><small>Includes retained summaries</small></div><div className="rb-metric"><span>This year</span><strong>{current.length}</strong><small>{g.season}</small></div><div className="rb-metric"><span>Detailed editions</span><strong>{editions.filter(e=>e.state).length}</strong><small>Brackets and records available</small></div><div className="rb-metric"><span>Season format</span><strong className="rb-metric-word">{calendar?'Configured':'Native'}</strong><small>{calendar?calendar.name:'No matching Studio year format'}</small></div></div>
        {(requestedSplit?current.length:editions.length)?<StudioCupPanel key={requestedSplit||requestedEdition||'default'} season={g.season} split={requestedSplit||undefined} requestedEdition={requestedEdition}/>:<section className="rb-panel"><h2>{requestedSplit?'No winter editions this season':'No recorded custom editions'}</h2><p>Native championships remain available through the navigation above. Custom events appear here after they start. To create a career with custom competitions, export a Studio project and load it in Create New League.</p><a href="/studio/index.html" target="_blank" rel="noopener noreferrer" className="btn btn-primary">Design a competition ↗</a></section>}
        {calendar?<section className="rb-panel rb-calendar"><div className="rb-section-head"><h2>Configured season timeline</h2><span className="text-muted small">{calendar.name} · planned order</span></div><ol>{calendar.steps.map(step=><li key={step.id}><strong>{step.label}</strong>{step.detail?<small>{step.detail}</small>:null}</li>)}</ol><p className="small text-muted">This is the configured execution order, not a completion tracker. Current simulation phase is shown in the top bar.</p></section>:null}
        {!requestedSplit&&representativePreview?<RepresentativePreview preview={representativePreview}/>:null}
        {!requestedSplit&&representativePreview?<RepresentativeExhibitions preview={representativePreview} editions={representativeEvents}/>:null}
        {!requestedSplit&&representativeHonors.length?<section className="rb-panel"><div className="rb-section-head"><h2>Representative honors history</h2><small>Completed exhibitions only</small></div><div className="table-responsive"><table className="table table-condensed"><thead><tr><th>Competition</th><th>Nation / region</th><th>Titles</th><th>Runner-up</th></tr></thead><tbody>{representativeHonors.map(r=><tr key={r.mode+':'+r.key}><td>{({national:'Nations Cup',regional:'Regional All-Stars',relay:'Regional relay'})[r.mode]}</td><td>{r.name}</td><td>{r.titles}</td><td>{r.runnerUp}</td></tr>)}</tbody></table></div><p className="small text-muted">Separate medal tables by event type. Relay championships belong to the region, not any single club.</p></section>:null}
        <CompetitionStatistics/>
        <CompetitionReputation/>
        <p><a href={helpers.leagueUrl(['event_history'])}>View all historical events and prizes ↗</a></p>
    </div>;
};
export default StudioCompetitions;
