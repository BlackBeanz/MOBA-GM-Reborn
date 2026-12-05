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
const StudioCompetitions=({requestedEdition,requestedSplit})=>{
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
        <CompetitionStatistics/>
        <CompetitionReputation/>
        <p><a href={helpers.leagueUrl(['event_history'])}>View all historical events and prizes ↗</a></p>
    </div>;
};
export default StudioCompetitions;
