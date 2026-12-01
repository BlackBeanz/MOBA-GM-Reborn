import classNames from 'classnames';
import React from 'react';
import Live from '../../../editor/live-tournament.js';
import Navigation from '../components/renaissance.cjs';
import Presentation from '../components/competitionPresentation.cjs';
import {competitionUrl,SeriesRows} from '../components/CompetitionNavigation';
import {g, helpers} from '../../common';
//import {team} from '../core';
import {setTitle} from '../util';
import {NewWindowLink, PlayerNameLabels, PlayoffMatchup, RatingWithChange} from '../components';

const LeagueDashboard = ({abbrev, ast, astRank, att, cash, completed, confTeams, fg, fga, fgp, fgRank,fgaRank,fgpRank,leagueLeaders, lost, lostSpring, lostSummer, messages, name, oppPts, oppPtsRank, payroll, playoffRoundsWon, playoffsByConference, profit, pts, ptsRank, rank, region, revenue, salaryCap, season, series, seriesTitle, showPlayoffSeries, starters, teamLeaders, trb, trbRank, tp, tpRank, typeCutoff, upcoming, won, wonSpring, wonSummer}) => {
    setTitle('Dashboard');

    const coverage=Navigation.roleCoverage(starters);
    const editions=Live.catalog(g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory,g.studioTournamentPeers);
    const active=Presentation.currentCup(g);
    const latest=active||editions[0];
    const custom=active?Presentation.teamSeries(active,g.userTid):null;
    const next=upcoming[0];
    const fmt=v=>Number.isFinite(v)?v.toFixed(1):'–';
    const teamLink=t=><a href={helpers.leagueUrl(['roster',t.abbrev])}>{t.region||t.abbrev}</a>;
    const leaderRows=(leaders,league)=>[['Kills','fg'],['Assists','fgp'],['CS','tp']].map(([label,key])=>{
        const p=leaders[key];return <div className="rb-stat-line" key={key}><span>{label}</span><span>{p&&(p.userID||p.name)?<a href={helpers.leagueUrl(['player',p.pid])}>{p.userID||p.name}</a>:'–'} {league&&p&&p.abbrev?<small> · {p.abbrev}</small>:null}</span><strong>{p?fmt(p.stat):'–'}</strong></div>;
    });
    const rankText=playoffRoundsWon<0?(Number.isFinite(rank)&&rank>0?`${helpers.ordinal(rank)} in conference`:'Not ranked'):helpers.roundsWonText(playoffRoundsWon);
    return <div className="rb-club-dashboard">
        <header className="rb-club-hero"><div className="rb-club-mark" aria-hidden="true">{abbrev}</div><div><div className="rb-kicker">CLUB WORKSPACE · {season}</div><h1>{region} <NewWindowLink /></h1><p>{name&&name!==region&&!String(region).includes(name)?name+' · ':''}{rankText}</p></div><div className="rb-hero-actions"><a className="btn btn-default" href={helpers.leagueUrl(['roster'])}>Manage roster</a><a className="btn btn-primary" href={helpers.leagueUrl(['free_agents'])}>Recruitment</a></div></header>
        <div className="rb-metrics">
            <div className="rb-metric"><span>{g.gameType>5&&g.seasonSplit==='Spring'?'Spring record':'Summer record'}</span><strong>{g.gameType>5&&g.seasonSplit==='Spring'?`${wonSpring}–${lostSpring}`:`${wonSummer}–${lostSummer}`}</strong><small>{g.gameType>5?(g.seasonSplit==='Spring'?`Summer: ${wonSummer}–${lostSummer}`:`Spring: ${wonSpring}–${lostSpring}`):'Regular season'}</small></div>
            <div className="rb-metric"><span>Annual payroll</span><strong>{helpers.formatCurrency(payroll,'K')}</strong><small><a href={helpers.leagueUrl(['team_finances'])}>Club finances</a></small></div>
            <div className="rb-metric"><span>Cash balance</span><strong>{helpers.formatCurrency(cash,'K')}</strong><small>YTD profit {helpers.formatCurrency(profit,'K')}</small></div>
            <div className="rb-metric"><span>Starting role coverage</span><strong>{coverage.filter(c=>c.covered).length}/5</strong><small>{coverage.filter(c=>!c.covered).map(c=>c.role).join(', ')||'All natural roles covered'}</small></div>
        </div>
        <div className="rb-dashboard-grid">
            <section className="rb-panel"><div className="rb-section-head"><h2>{active?'Next competition series':showPlayoffSeries?'Playoff matchup':'Next match'}</h2><a href={active?competitionUrl(active):helpers.leagueUrl(['schedule'])}>{active?'Competition':'Schedule'} ↗</a></div>
                {active?<div><strong>{active.name}</strong>{custom.pending.length?<SeriesRows cup={active} rows={custom.pending} tid={g.userTid}/>:<p className="text-muted">{custom.entered?'No open series for your club.':'Your club did not qualify.'}</p>}</div>:showPlayoffSeries&&series?<div><p>{seriesTitle}</p><PlayoffMatchup season={season} series={series}/><a href={helpers.leagueUrl([g.seasonSplit==='Spring'?'playoffs2':'playoffs'])}>Championship ↗</a></div>:next?<div className="rb-match-feature">{next.teams.map((t,i)=><div key={i}><div className="rb-team-mark">{t.abbrev}</div>{teamLink(t)}</div>)}<span className="rb-versus">VS</span></div>:<p className="text-muted">No upcoming native games.</p>}
                {!active&&upcoming.slice(showPlayoffSeries?0:1).map(game=><div className="rb-stat-line" key={game.gid}>{teamLink(game.teams[0])}<span>vs</span>{teamLink(game.teams[1])}</div>)}
            </section>
            <section className="rb-panel"><div className="rb-section-head"><h2>Recent results</h2><a href={active?competitionUrl(active):helpers.leagueUrl(['game_log'])}>{active?'Competition results':'Match reports'} ↗</a></div>{active?<div>{custom.completed.length?<SeriesRows cup={active} rows={custom.completed} tid={g.userTid}/>:<p className="text-muted">No completed series for your club in this event.</p>}</div>:<div><div className="rb-form-strip">{completed.slice(0,5).reverse().map(game=><span key={game.gid} className={game.won?'rb-win':'rb-loss'}>{game.won?'W':'L'}</span>)}</div>{completed.map(game=><div className="rb-stat-line" key={game.gid}><span className={game.won?'text-success':'text-danger'}>{game.won?'W':'L'}</span><span>{game.teams.map(t=>t.abbrev).join(' vs ')}</span><a href={helpers.leagueUrl(['game_log',abbrev,season,game.gid])}>Report ↗</a></div>)}{!completed.length?<p className="text-muted">No completed native games yet.</p>:null}</div>}</section>
            <section className="rb-panel"><div className="rb-section-head"><h2>Regional standings</h2><a href={helpers.leagueUrl(['standings'])}>Full table ↗</a></div><div className="table-responsive"><table className="table table-condensed table-striped"><thead><tr><th>#</th><th>Team</th><th>GB</th></tr></thead><tbody>{confTeams.map((t,i)=><tr key={t.tid} className={classNames({separator:i===typeCutoff&&playoffsByConference,info:t.tid===g.userTid})}><td>{t.rank}</td><td>{teamLink(t)}</td><td>{t.gb}</td></tr>)}</tbody></table></div></section>
            <section className="rb-panel"><div className="rb-section-head"><h2>Manager inbox</h2><a href={helpers.leagueUrl(['inbox'])}>All messages ↗</a></div>{messages.map(m=><a className={`rb-message${m.read?'':' unread'}`} key={m.mid} href={helpers.leagueUrl(['message',m.mid])}><span>{m.from}</span><small>{m.year}</small></a>)}{!messages.length?<p className="text-muted">No messages.</p>:null}<div className="rb-section-head"><h2>Competitions</h2><a href={competitionUrl()}>Competition hub ↗</a></div>{latest?<div><strong><a href={competitionUrl(latest)}>{latest.name}</a></strong><p className="text-muted">{latest.year} · {latest.split} · {latest.state?.finished||latest.summaryOnly?'Completed':'In progress'}</p></div>:<p className="text-muted">{g.studioProject?'No competition editions recorded yet.':'Browse native championships in Competitions.'}</p>}<a href="/editor/index.html" target="_blank" rel="noopener noreferrer">Open season &amp; tournament Studio ↗</a></section>
        </div>
        <section className="rb-panel rb-lineup"><div className="rb-section-head"><h2>Starting lineup</h2><a href={helpers.leagueUrl(['roster'])}>Full roster ↗</a></div><div className="rb-roles">{coverage.map(c=><span key={c.role} className={c.covered?'rb-role covered':'rb-role missing'}>{c.role} {c.covered?'✓':'Missing'}</span>)}</div>

        <div className="table-responsive">
            <table className="table table-striped table-bordered table-condensed">
                <thead>
					<tr><th>Name</th><th title="Position">Pos</th><th>Age</th><th title="Years With Team">YWT</th><th >Region</th><th title="Ranked Match Making Rating">MMR</th><th title="Overall Rating">Ovr</th><th title="Potential Rating">Pot</th><th>Contract</th><th title="Games Played">GP</th><th title="Minutes Per Game">Min</th><th title="Kills per Game">K</th><th title="Deaths per Game">D</th><th title="Assists per Game">A</th><th title="(Kills + Assists) / Deaths">KDA</th><th title="Creep Score">CS</th></tr>

                </thead>
                <tbody>
                    {starters.map(p => <tr key={p.pid}>
                        <td>
                            <PlayerNameLabels
                                injury={p.injury}
                                pid={p.pid}
                                skills={p.ratings.skills}
                                watch={p.watch}
                            >{p.name}</PlayerNameLabels>
                        </td>
                        <td>{p.ratings.pos}</td>
                        <td>{p.age}</td>
                        <td>{p.stats.yearsWithTeam}</td>
						<td>{p.born.loc}</td>
                        <td><RatingWithChange change={p.ratings.dMMR}>{p.ratings.MMR}</RatingWithChange></td>
                        <td><RatingWithChange change={p.ratings.dovr}>{p.ratings.ovr}</RatingWithChange></td>
                        <td><RatingWithChange change={p.ratings.dpot}>{p.ratings.pot}</RatingWithChange></td>
                        <td>
                            {helpers.formatCurrency(p.contract.amount, 'K')} thru {p.contract.exp}
                        </td>
                        <td>{p.stats.gp}</td>
                        <td>{p.stats.min.toFixed(1)}</td>
                        <td>{p.stats.fg.toFixed(1)}</td>
                        <td>{p.stats.fga.toFixed(1)}</td>
                        <td>{p.stats.fgp.toFixed(1)}</td>
                        <td>{p.stats.kda.toFixed(1)}</td>
                        <td>{p.stats.tp.toFixed(1)}</td>
                    </tr>)}
                </tbody>
            </table>
        </div>
        </section>
        <div className="rb-dashboard-grid rb-detail-grid">
            <section className="rb-panel"><div className="rb-section-head"><h2>Team leaders</h2><a href={helpers.leagueUrl(['roster'])}>Roster ↗</a></div>{leaderRows(teamLeaders,false)}<div className="rb-section-head"><h2>League leaders</h2><a href={helpers.leagueUrl(['leaders'])}>All leaders ↗</a></div>{leaderRows(leagueLeaders,true)}</section>
            <section className="rb-panel"><div className="rb-section-head"><h2>Team performance</h2><a href={helpers.leagueUrl(['team_stats'])}>Team stats ↗</a></div>{[['Kills',fg,fgRank],['Deaths',fga,fgaRank],['Assists',fgp,fgpRank],['Creep score',tp,tpRank]].map(([label,value,r])=><div className="rb-stat-line" key={label}><span>{label}</span><strong>{fmt(value)}</strong><span>{Number.isFinite(r)?helpers.ordinal(r):'–'}</span></div>)}<div className="rb-section-head"><h2>Financial performance</h2><a href={helpers.leagueUrl(['team_finances'])}>Finances ↗</a></div><div className="rb-stat-line"><span>Average attendance</span><strong>{helpers.numberWithCommas(att)}</strong></div><div className="rb-stat-line"><span>YTD revenue</span><strong>{helpers.formatCurrency(revenue,'K')}</strong></div></section>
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
