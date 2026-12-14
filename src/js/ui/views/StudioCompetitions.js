import React from 'react';
import CompetitionStatistics from '../components/CompetitionStatistics';
import {CompetitionReputation} from '../components/StudioCareer';
import {g,helpers} from '../../common';
import {setTitle} from '../util';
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
            <p className="small text-muted">Selections are provisional and based on recorded ability, readiness and legal natural roles. Voting, roster locks, eligibility verification and representative match simulation are not yet enabled.</p>
        </section>;
    }
}

const StudioCompetitions=({requestedEdition,requestedSplit,representativePreview})=>{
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
        <CompetitionStatistics/>
        <CompetitionReputation/>
        <p><a href={helpers.leagueUrl(['event_history'])}>View all historical events and prizes ↗</a></p>
    </div>;
};
export default StudioCompetitions;
