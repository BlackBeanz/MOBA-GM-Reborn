import Identity from '../../common/playerIdentity.cjs';
import React from 'react';
import Board from '../../common/boardGovernance.cjs';
import Live from '../../../editor/live-tournament.js';
import Navigation from '../components/renaissance.cjs';
import Presentation from '../components/competitionPresentation.cjs';
import {competitionUrl,SeriesRows} from '../components/CompetitionNavigation';
import {g, helpers} from '../../common';
//import {team} from '../core';
import {setTitle} from '../util';
import {ClubLogo} from '../components/CompetitionTeamLink';
import StandingRow,{standingRegion} from '../components/StandingRow';
import {StarterCards,WorkspaceHeader} from '../components/ManagementWorkspace';
import {NewWindowLink, PlayerNameLabels, PlayoffMatchup, RatingWithChange} from '../components';

const LeagueDashboard = ({board,boardProgress,headCoach,seasonFinance,wonWinter=0,lostWinter=0,abbrev, ast, astRank, att, cash, completed, confTeams, fg, fga, fgp, fgRank,fgaRank,fgpRank,leagueLeaders, lost, lostSpring, lostSummer, messages, name, oppPts, oppPtsRank, payroll, playoffRoundsWon, playoffsByConference, profit, pts, ptsRank, rank, region, revenue, salaryCap, season, series, seriesTitle, showPlayoffSeries, starters, standingsTier, teamLeaders, trb, trbRank, tp, tpRank, typeCutoff, upcoming, won, wonSpring, wonSummer}) => {
    setTitle('Club overview');

    const coverage=Navigation.roleCoverage(starters);
    const splits=[...(Navigation.winterEnabled(g.studioProject,season)?[['Winter',wonWinter,lostWinter]]:[]),...(g.gameType>5?[['Spring',wonSpring,lostSpring]]:[]),['Summer',wonSummer,lostSummer]];
    const activeSplit=splits.find(s=>s[0]===g.seasonSplit)||splits[splits.length-1];
    const editions=Live.catalog(g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory,g.studioTournamentPeers);
    const active=Presentation.currentCup(g);
    const latest=active||editions[0];
    const custom=active?Presentation.teamSeries(active,g.userTid):null;
    const next=upcoming[0];
    const fmt=v=>Number.isFinite(v)?v.toFixed(1):'–';
    const teamLink=(t,logo=false)=><a className={logo?'rb-team-inline':undefined} href={helpers.leagueUrl(['roster',t.abbrev])}>{logo?<ClubLogo tid={t.tid} team={t}/>:null}<span>{t.region||t.abbrev}</span></a>;
    const leaderRows=(leaders,league)=>[['Kills','fg'],['Assists','fgp'],['CS','tp']].map(([label,key])=>{
        const p=leaders[key];return <div className="rb-stat-line" key={key}><span>{label}</span><span>{p&&(p.userID||p.name)?<a href={helpers.leagueUrl(['player',p.pid])}>{Identity.label(p)}</a>:'–'} {league&&p&&p.abbrev?<small> · {p.abbrev}</small>:null}</span><strong>{p?fmt(p.stat):'–'}</strong></div>;
    });
    const rankText=Number.isFinite(rank)&&rank>0?helpers.ordinal(rank)+' in conference':'Not ranked';
    return <div className="rb-club-dashboard">
        <WorkspaceHeader kicker={'CLUB OVERVIEW · '+season} title={region} description={rankText} tid={g.userTid} abbrev={abbrev} actions={<span><a className="btn btn-default" href={helpers.leagueUrl(['roster'])}>Manage roster</a>{' '}<a className="btn btn-default" href={helpers.leagueUrl(['god_mode2'])}>Coaching</a>{' '}<a className="btn btn-primary" href={helpers.leagueUrl(['free_agents'])}>Recruitment</a></span>}/>
        <div className="rb-metrics">
            <div className="rb-metric"><span>{activeSplit[0]} record</span><strong>{activeSplit[1]}–{activeSplit[2]}</strong><small>{splits.filter(s=>s!==activeSplit).map(s=>s[0]+': '+s[1]+'–'+s[2]).join(' · ')||'Regular season'}</small></div>
            <div className="rb-metric"><span>Annual payroll</span><strong>{helpers.formatCurrency(payroll,'K')}</strong><small><a href={helpers.leagueUrl(['team_finances'])}>Club finances</a></small></div>
            <div className="rb-metric"><span>Cash balance</span><strong>{helpers.formatCurrency(cash,'K')}</strong><small>YTD net result {helpers.formatCurrency(seasonFinance?.netResult??profit,'K')}</small></div>
            <div className="rb-metric"><span>Starting role coverage</span><strong>{coverage.filter(c=>c.covered).length}/5</strong><small>{coverage.filter(c=>!c.covered).map(c=>c.role).join(', ')||'All natural roles covered'}</small></div>
        </div>
        {g.studioProject?.matchEngineVersion===3?<section className="rb-panel"><div className="rb-section-head"><h2>Organization board</h2><a href={helpers.leagueUrl(['inbox'])}>Board messages ↗</a></div>{board?<div><div className="rb-metrics"><div className="rb-metric"><span>Board confidence</span><strong>{board.confidence}/100</strong><small>{Board.security(board.confidence)}</small></div><div className="rb-metric"><span>Season mandate</span><strong>{Board.labels[board.objective.mandate]}</strong><small>{board.objective.division} · {board.objective.year}</small></div><div className="rb-metric"><span>Consecutive poor reviews</span><strong>{board.poorReviews}</strong><small>{g.godMode||g.season<g.gracePeriodEnd?'Job protection active':'Dismissal requires repeated poor reviews and low confidence'}</small></div></div>{boardProgress?<div>{[['Competitive win rate',board.objective.winTarget,boardProgress.actual.winRate,true],['Financial margin',board.objective.marginTarget,boardProgress.actual.margin,true],['Young rostered players (23 or under)',board.objective.youthTarget,boardProgress.actual.youth,false]].map(([label,target,actual,isPct])=><div className="rb-stat-line" key={label}><span>{label}</span><span>Target {isPct?Math.round(target*100)+'%':target}</span><strong>{Number.isFinite(actual)?isPct?Math.round(actual*100)+'%':actual:'—'}</strong></div>)}<p className="small text-muted">Objectives are fixed for the season. Incomplete data is not scored.</p></div>:null}{board.reviews.length?<p className="small">Last annual review: {board.reviews.at(-1).year} · {board.reviews.at(-1).score??'Not scored'}/100 · {board.reviews.at(-1).delta>=0?'+':''}{board.reviews.at(-1).delta} confidence</p>:null}</div>:<p className="text-muted">The board will issue a mandate at the start of the next season. Existing midseason saves receive an informational first review.</p>}</section>:null}
        {headCoach?<section className="rb-panel"><div className="rb-section-head"><h2>Coaching staff</h2><a href={helpers.leagueUrl(['coaching_market'])}>Coaching market ↗</a></div><p><strong>{headCoach.current?.name||(headCoach.user?'Manager-led organization':'Head coach vacancy')}</strong>{headCoach.current?.contract?' · Through '+headCoach.current.contract.end:''}</p><a href={helpers.leagueUrl(['roster'])}>Roster and coaching overview ↗</a> · <a href={helpers.leagueUrl(['god_mode2'])}>Coaching &amp; tactics ↗</a></section>:null}
        <div className="rb-dashboard-grid">
            <section className="rb-panel"><div className="rb-section-head"><h2>{active?'Next competition series':showPlayoffSeries?'Playoff matchup':'Next match'}</h2><a href={active?competitionUrl(active):helpers.leagueUrl(['schedule'])}>{active?'Competition':'Schedule'} ↗</a></div>
                {active?<div><strong>{active.name}</strong>{custom.pending.length?<SeriesRows cup={active} rows={custom.pending} tid={g.userTid}/>:<p className="text-muted">{custom.entered?'No open series for your club.':'Your club did not qualify.'}</p>}</div>:showPlayoffSeries&&series?<div><p>{seriesTitle}</p><PlayoffMatchup season={season} series={series}/><a href={helpers.leagueUrl([g.seasonSplit==='Spring'?'playoffs2':'playoffs'])}>Championship ↗</a></div>:next?<div className="rb-match-feature">{next.teams.map((t,i)=><div key={i}><div className="rb-team-mark"><ClubLogo tid={t.tid} team={t} size={42}/></div>{teamLink(t)}</div>)}<span className="rb-versus">VS</span></div>:<p className="text-muted">No upcoming scheduled matches.</p>}
                {!active&&upcoming.slice(showPlayoffSeries?0:1).map(game=><div className="rb-stat-line" key={game.gid}>{teamLink(game.teams[0],true)}<span>vs</span>{teamLink(game.teams[1],true)}</div>)}
            </section>
            <section className="rb-panel"><div className="rb-section-head"><h2>Recent results</h2><a href={active?competitionUrl(active):helpers.leagueUrl(['game_log'])}>{active?'Competition results':'Match reports'} ↗</a></div>{active?<div>{custom.completed.length?<SeriesRows cup={active} rows={custom.completed} tid={g.userTid}/>:<p className="text-muted">No completed series for your club in this event.</p>}</div>:<div><div className="rb-form-strip">{completed.slice(0,5).reverse().map(game=><span key={game.gid} className={game.won?'rb-win':'rb-loss'}>{game.won?'W':'L'}</span>)}</div>{completed.map(game=><div className="rb-stat-line" key={game.gid}><span className={game.won?'text-success':'text-danger'}>{game.won?'W':'L'}</span><span className="rb-team-inline rb-result-clubs">{game.teams.map((t,i)=><span key={i} className="rb-team-inline">{i?<small>vs</small>:null}<ClubLogo tid={t.tid} team={t} size={18}/><span>{t.abbrev}</span></span>)}</span><a href={helpers.leagueUrl(['game_log',abbrev,season,game.gid])}>Report ↗</a></div>)}{!completed.length?<p className="text-muted">No completed scheduled matches yet.</p>:null}</div>}</section>
            <section className="rb-panel"><div className="rb-section-head"><h2>{standingsTier!=null?'Regional standings · Tier '+standingsTier:'Division standings'}</h2><a href={helpers.leagueUrl(['standings'])}>Full table ↗</a></div><div className="table-responsive"><table className="table table-hover rb-standing-table rb-standing-compact"><thead><tr><th>#</th><th>Organization</th><th>GB</th></tr></thead><tbody>{confTeams.map((t,i)=>{const r=standingRegion(t);return <StandingRow key={t.tid} team={t} position={t.rank} region={r?.code} regionTitle={r?.name} season={season} className={i===typeCutoff&&playoffsByConference?'separator':''}><td>{t.gb??'–'}</td></StandingRow>;})}</tbody></table></div></section>
            <section className="rb-panel"><div className="rb-section-head"><h2>Manager inbox</h2><a href={helpers.leagueUrl(['inbox'])}>All messages ↗</a></div>{messages.map(m=><a className={`rb-message${m.read?'':' unread'}`} key={m.mid} href={helpers.leagueUrl(['message',m.mid])}><span>{m.subject||m.from}{!m.read?<small className="rb-inbox-sender">{m.requiresRead===false?'New report':'Action required'}</small>:null}</span><small>{m.year}</small></a>)}{!messages.length?<p className="text-muted">No messages.</p>:null}<div className="rb-section-head"><h2>Competitions</h2><a href={competitionUrl()}>Competition hub ↗</a></div>{latest?<div><strong><a href={competitionUrl(latest)}>{latest.name}</a></strong><p className="text-muted">{latest.year} · {latest.split} · {latest.state?.finished||latest.summaryOnly?'Completed':'In progress'}</p></div>:<p className="text-muted">{g.studioProject?'No competition editions recorded yet.':'Browse native championships in Competitions.'}</p>}<a href="/studio/index.html" target="_blank" rel="noopener noreferrer">Open Reborn Studio ↗</a></section>
        </div>
        <section className="rb-panel rb-lineup"><div className="rb-section-head"><h2>Starting lineup</h2><a href={helpers.leagueUrl(['roster'])}>Full roster ↗</a></div><div className="rb-roles">{coverage.map(c=><span key={c.role} className={c.covered?'rb-role covered':'rb-role missing'}>{c.role} {c.covered?'✓':'Missing'}</span>)}</div>

        <StarterCards players={starters} region={g.teamCountryCache?.[g.userTid]}/>
        </section>
        <div className="rb-dashboard-grid rb-detail-grid">
            <section className="rb-panel"><div className="rb-section-head"><h2>Team leaders</h2><a href={helpers.leagueUrl(['roster'])}>Roster ↗</a></div>{leaderRows(teamLeaders,false)}<div className="rb-section-head"><h2>League leaders</h2><a href={helpers.leagueUrl(['leaders'])}>All leaders ↗</a></div>{leaderRows(leagueLeaders,true)}</section>
            <section className="rb-panel"><div className="rb-section-head"><h2>Team performance</h2><a href={helpers.leagueUrl(['team_stats'])}>Team stats ↗</a></div>{[['Kills',fg,fgRank],['Deaths',fga,fgaRank],['Assists',fgp,fgpRank],['Creep score',tp,tpRank]].map(([label,value,r])=><div className="rb-stat-line" key={label}><span>{label}</span><strong>{fmt(value)}</strong><span>{Number.isFinite(r)?helpers.ordinal(r):'–'}</span></div>)}<div className="rb-section-head"><h2>Financial performance</h2><a href={helpers.leagueUrl(['team_finances'])}>Finances ↗</a></div><div className="rb-stat-line"><span>Average attendance</span><strong>{helpers.numberWithCommas(att)}</strong></div><div className="rb-stat-line"><span>YTD revenue</span><strong>{helpers.formatCurrency(seasonFinance?.revenue??revenue,'K')}</strong></div></section>
        </div>
    </div>;
};

LeagueDashboard.propTypes = {
    abbrev: React.PropTypes.string.isRequired,
    ast: React.PropTypes.number.isRequired,
    astRank: React.PropTypes.number.isRequired,
    att: React.PropTypes.number.isRequired,
    cash: React.PropTypes.number.isRequired,
    completed: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    confTeams: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    fg: React.PropTypes.number.isRequired,
    fgRank: React.PropTypes.number.isRequired,
    fga: React.PropTypes.number.isRequired,
    fgaRank: React.PropTypes.number.isRequired,
    fgp: React.PropTypes.number.isRequired,
    fgpRank: React.PropTypes.number.isRequired,
    leagueLeaders: React.PropTypes.object.isRequired,
    lost: React.PropTypes.number.isRequired,
    lostSpring: React.PropTypes.number.isRequired,
    lostSummer: React.PropTypes.number.isRequired,
    messages: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    name: React.PropTypes.string.isRequired,
    oppPts: React.PropTypes.number.isRequired,
    oppPtsRank: React.PropTypes.number.isRequired,
    payroll: React.PropTypes.number.isRequired,
    playoffRoundsWon: React.PropTypes.number.isRequired,
    playoffsByConference: React.PropTypes.bool.isRequired,
    profit: React.PropTypes.number.isRequired,
    pts: React.PropTypes.number.isRequired,
    ptsRank: React.PropTypes.number.isRequired,
    rank: React.PropTypes.number.isRequired,
    region: React.PropTypes.string.isRequired,
    revenue: React.PropTypes.number.isRequired,
    salaryCap: React.PropTypes.number.isRequired,
    season: React.PropTypes.number.isRequired,
    series: React.PropTypes.object,
    seriesTitle: React.PropTypes.string,
    showPlayoffSeries: React.PropTypes.bool.isRequired,
    starters: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    teamLeaders: React.PropTypes.object.isRequired,
    trb: React.PropTypes.number.isRequired,
    trbRank: React.PropTypes.number.isRequired,
    tp: React.PropTypes.number.isRequired,
    tpRank: React.PropTypes.number.isRequired,
    upcoming: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    won: React.PropTypes.number.isRequired,
    wonSpring: React.PropTypes.number.isRequired,
    wonSummer: React.PropTypes.number.isRequired,
};

export default LeagueDashboard;
