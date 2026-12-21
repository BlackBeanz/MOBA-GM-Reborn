import React from 'react';
import Talent from '../../common/playerEcosystem.cjs';
import {RepresentativeMark} from '../components/RepresentativeTeam';
import UnifiedPlayerHistory from '../components/UnifiedPlayerHistory';
import {g, helpers} from '../../common';
import {DataTable, NewWindowLink, PlayerPicture, SafeHtml, SkillsBlock, WatchBlock} from '../components';
import {getCols, setTitle, toWorker} from '../util';
import Navigation from '../components/renaissance.cjs';
import {WorkspaceHeader,Metric} from '../components/ManagementWorkspace';
import Model from '../components/managementPresentation.cjs';
import Health from '../../common/playerHealth.cjs';
import Abilities from '../../common/esportsAttributes.cjs';
import Playstyle from '../../common/playerPlaystyle.cjs';

const DevelopmentChart=({ratings})=>{
    const data=Navigation.ratingSeries(ratings);
    if(data.length<2)return null;
    const x=i=>44+i*532/(data.length-1),y=v=>130-v*1.1;
    return <section className="rb-panel rb-development"><div className="rb-section-head"><h2>Development history</h2><span className="small text-muted">Overall / potential · displayed scouting ratings</span></div><svg viewBox="0 0 600 164" role="img" aria-label="Overall and potential over the recorded rating history; exact values are in the ratings table below">{[0,25,50,75,100].map(v=><g key={v}><line x1="44" y1={y(v)} x2="576" y2={y(v)} stroke="var(--rb-border)"/><text x="34" y={y(v)+4} textAnchor="end" fill="var(--rb-muted)" fontSize="11">{v}</text></g>)}{['pot','ovr'].map((key,i)=><g key={key}><polyline points={data.map((d,j)=>`${x(j)},${y(d[key])}`).join(' ')} stroke={i?'var(--rb-accent)':'var(--rb-gold)'} strokeWidth="2.5" strokeDasharray={i?undefined:'5 3'} fill="none"/>{data.map((d,j)=><circle key={j} cx={x(j)} cy={y(d[key])} r="3" fill={i?'var(--rb-accent)':'var(--rb-gold)'}><title>{d.season} {d.split}: {key.toUpperCase()} {d[key]}</title></circle>)}</g>)}<text x="44" y="150" fill="var(--rb-muted)" fontSize="11">{data[0].season} {data[0].split}</text><text x="576" y="150" textAnchor="end" fill="var(--rb-muted)" fontSize="11">{data[data.length-1].season} {data[data.length-1].split}</text></svg><div className="rb-chart-legend"><span>● Overall</span><span>– – Potential</span></div></section>;
};

const PlaystyleProfile=({rating})=>{
 const styles=rating.playerTendencies||{},roles=rating.roleProficiency||{};
 const bar=(label,value,key,desc)=><div key={key} className="rb-ability-row"><span title={desc}>{label}</span><b>{Number.isFinite(value)?value:'—'}</b><div className="rb-ability-track"><span style={{width:(Number.isFinite(value)?value:0)+'%'}}/></div></div>;
 return <section className="rb-panel rb-ability-panel"><div className="rb-section-head"><h2>Playstyle &amp; role familiarity</h2><small>{rating.playerIdentityVersion?'Scouting estimates':'Default profile · not yet recorded'}</small></div><div className="rb-ability-grid"><div><h3>Tendencies</h3>{Playstyle.fields.map(([k,label,desc])=>bar(label,rating.playerIdentityVersion?styles[k]:null,k,desc))}</div><div><h3>Role familiarity</h3>{Playstyle.roles.map(role=>bar(role+(rating.pos===role?' · Primary':''),roles[role],role,Playstyle.roleLabel(roles[role])))}</div></div><p className="small text-muted">Tendencies describe preferences, not talent. Familiarity improves through competitive appearances.</p></section>;
};
const RatingsOverview=({ratings})=>{
 const r=ratings[ratings.length-1]||{};
 const group=(label,keys)=>[label,Abilities.fields.filter(([k])=>keys.includes(k)).map(([key,name,description])=>[name,key,description])];
 const groups=[group('Execution',['mechanics','laning','teamfighting','farming']),group('Game intelligence',['macro','objectiveControl','consistency','teamwork'])];
 return <section className="rb-panel rb-ability-panel"><div className="rb-section-head"><h2>Scouting profile</h2><small>{r.gameplayAttributeVersion?'Scouting estimates':'Translated legacy estimates'}</small></div><div className="rb-ability-grid">{groups.map(([label,fields])=><div key={label}><h3>{label}</h3>{fields.map(([name,key,description])=>{const value=r.gameplayAttributes?.[key];return <div className="rb-ability-row" key={key}><span title={description}>{name}</span><b>{Number.isFinite(value)?value:'—'}</b><div className="rb-ability-track"><span style={{width:(Number.isFinite(value)?Math.max(0,Math.min(100,value)):0)+'%'}}/></div></div>})}</div>)}</div></section>;
};
RatingsOverview.propTypes = {
    ratings: React.PropTypes.arrayOf(React.PropTypes.shape({
        blk: React.PropTypes.number.isRequired,
        dnk: React.PropTypes.number.isRequired,
        drb: React.PropTypes.number.isRequired,
        endu: React.PropTypes.number.isRequired,
        fg: React.PropTypes.number.isRequired,
        ft: React.PropTypes.number.isRequired,
        hgt: React.PropTypes.number.isRequired,
        ins: React.PropTypes.number.isRequired,
        jmp: React.PropTypes.number.isRequired,
        ovr: React.PropTypes.number.isRequired,
        pot: React.PropTypes.number.isRequired,
        pss: React.PropTypes.number.isRequired,
        reb: React.PropTypes.number.isRequired,
        spd: React.PropTypes.number.isRequired,
        stl: React.PropTypes.number.isRequired,
        stre: React.PropTypes.number.isRequired,
        tp: React.PropTypes.number.isRequired,
    })).isRequired,
};

const Player = ({events, feats, freeAgent, godMode, injured, player, retired, showContract, showTradeFor,developmentClubs=[],representativeCareer}) => {
    setTitle(Model.identity(player));

    let contractInfo = null;
    if (showContract) {
        contractInfo = <div>
            {freeAgent ? 'Asking for' : 'Contract'}: {helpers.formatCurrency(player.contract.amount, 'K')}/yr thru {player.contract.exp}<br />
        </div>;
    }

    let statusInfo = null;
    if (!retired) {
        statusInfo = <div>
            {injured ? <span className="label label-danger label-injury" style={{marginLeft: 0}} title={`${player.injury.type} (${player.injury.gamesRemaining} recovery games)`}>{player.injury.gamesRemaining}</span> : null}
            <SkillsBlock
                className={injured ? null : 'skills-alone'}
                skills={player.ratings[player.ratings.length - 1].skills}
            />
            <WatchBlock
                pid={player.pid}
                watch={player.watch}
            />
            <br />
        </div>;
    }



    const r=player.ratings[player.ratings.length-1]||{};
    return <div className="rb-player-profile rb-management">
        <WorkspaceHeader kicker="PLAYER · CAREER PROFILE" title={Model.identity(player)} description={player.userID&&player.name!==player.userID?player.name:player.teamRegion||''} tid={player.tid} actions={<span>{showTradeFor?<button className="btn btn-default" title={player.untradableMsg} disabled={player.untradable} onClick={()=>toWorker('actions.tradeFor',{pid:player.pid})}>Transfer enquiry</button>:null}{freeAgent?<button className="btn btn-primary" onClick={()=>toWorker('actions.negotiate',player.pid)}>Open negotiation</button>:null}{godMode?<a className="btn btn-default" href={helpers.leagueUrl(['customize_player',player.pid])}>Edit player</a>:null}</span>}/>
        <div className="rb-metrics"><Metric label="Overall" value={r.ovr??'—'}/><Metric label="Potential" value={r.pot??'—'}/><Metric label="MMR" value={r.MMR??'—'} detail={r.rank}/><Metric label="Natural role" value={r.pos||'—'} detail={retired?'Retired':freeAgent?'Free agent':player.teamRegion}/></div>
        <div className="rb-profile-grid"><section className="rb-panel rb-personal-panel"><div id="player-picture-container" className="player-picture face"><PlayerPicture face={player.face} imgURL={player.imgURL}/></div><div className="rb-personal-data"><h2>Identity & status</h2><dl><dt>Nationality</dt><dd>{player.born?.country||'—'}</dd><dt>Eligibility</dt><dd>{player.born?.loc||'—'}</dd><dt>{player.diedYear?'Died':'Age'}</dt><dd>{player.diedYear||player.age}</dd><dt>Languages</dt><dd>{(player.languages||[]).filter(Boolean).join(', ')||'Not recorded'}</dd>{player.studioResidency?.region?[<dt key="res-label">Residency progress</dt>,<dd key="res-value">{player.studioResidency.years} completed seasons · {player.studioResidency.region}</dd>]:null}</dl>{contractInfo}{statusInfo}{Talent.active(g)?<div className="rb-panel"><h3>Career outlook</h3><p><strong>Ambition:</strong> {Talent.aspirations[Talent.ambition(player)]}</p>{player.studioProspect?<p>{player.studioProspect.source} · {player.studioProspect.releasedYear!=null?`Entered market ${player.studioProspect.releasedYear}`:`Eligible season ${player.studioProspect.availableYear}`}</p>:null}{retired&&player.studioRetirement?<p><strong>Retirement:</strong> {player.studioRetirement.year} · {player.studioRetirement.reason} · Age {player.studioRetirement.age}</p>:null}{player.studioCareer?<p>Recorded active seasons: {player.studioCareer.activeYears} · Consecutive inactive seasons: {player.studioCareer.idleYears}</p>:null}</div>:null}{!retired?<div className="rb-panel"><h3>Health &amp; availability</h3>{Health.penalty(player.injury)>0?<div className="text-warning"><strong>{player.injury.type}</strong><p>{player.injury.gamesRemaining} club game(s) until recovery · −{Health.penalty(player.injury)} match readiness. Consider rotating to a healthy reserve.</p></div>:<p>Healthy · available for selection</p>}{g.studioProject?.matchEngineVersion===3?<div><p><strong>{Health.status(player.studioHealth)}</strong> · Workload {Health.fatigue(player.studioHealth)}/100</p><div className="progress" role="progressbar" aria-valuenow={Health.fatigue(player.studioHealth)} aria-valuemin={0} aria-valuemax={100}><div className={'progress-bar '+(Health.fatigue(player.studioHealth)>=45?'progress-bar-warning':'progress-bar-info')} style={{width:Health.fatigue(player.studioHealth)+'%'}}/></div><p className="small text-muted">Fatigue penalty −{Health.fatiguePenalty(player.studioHealth)} · Recorded high-load appearances {player.studioHealth?.careerHighLoad||0}</p></div>:null}</div>:null}</div></section>{!retired?<RatingsOverview ratings={player.ratings}/>:null}</div>
        {!retired&&g.studioProject?.matchEngineVersion===3?<PlaystyleProfile rating={r}/>:null}
        <nav className="rb-market-nav" aria-label="Player profile sections"><a href="#rb-player-history">Competition history</a><a href="#rb-player-development">Development</a><a href="#rb-player-achievements">Awards & feats</a><a href="#rb-player-transactions">Transactions & salaries</a></nav>
        <div id="rb-player-history">
        <UnifiedPlayerHistory key={player.pid} player={player}/>

        </div><section id="rb-player-development" className="rb-panel rb-profile-section"><DevelopmentChart ratings={player.ratings} />
        {Talent.active(g)?<section className="rb-panel"><div className="rb-section-head"><h2>Club development record</h2><small>Observed youth training</small></div>{developmentClubs.length?<div className="table-responsive"><table className="table table-condensed"><thead><tr><th>Season</th><th>Organization</th><th>Tier / affiliation</th><th>Opportunities</th><th>Weighted credit</th></tr></thead><tbody>{developmentClubs.map((e,i)=><tr key={i}><td>{e.season}</td><td><a href={helpers.leagueUrl(['roster_by_id',e.tid,e.season])}>{e.clubName}</a></td><td>{e.tier} · {e.parentTid==null?'Independent':'Academy'}</td><td>{e.opportunities}</td><td>{Number.isFinite(e.credit)?(e.credit/100).toFixed(2):'—'}</td></tr>)}</tbody></table></div>:<p>No attributable youth training recorded yet. Older saves are not backfilled.</p>}<p className="small text-muted">Training credit is not match appearances or a compensation payment.</p></section>:null}
        {representativeCareer?.rows.length?<section className="rb-panel"><div className="rb-section-head"><h2>International representative career</h2><small>Representative events · separate from club records</small></div><div className="rb-metrics">{[['national','National team'],['regional','Regional All-Stars'],['relay','Rift Rivals-style relay']].map(([key,label])=>{const t=representativeCareer.totals[key];return <div className="rb-metric" key={key}><span>{label}</span><strong>{t.games}</strong><small>{t.selections} selections · {key==='relay'?t.regionalTitles+' regional titles':t.gold+' gold · '+t.silver+' silver'}</small></div>})}</div><div className="table-responsive"><table className="table table-condensed"><thead><tr><th>Season</th><th>Event</th><th>Represented team</th><th>Club at selection</th><th>Games</th><th>Wins</th><th>K/D/A</th><th>Honor</th></tr></thead><tbody>{representativeCareer.rows.map(r=><tr key={r.edition}><td>{r.year}</td><td><a href={helpers.leagueUrl(['representative_competitions',encodeURIComponent(r.edition)])}>{r.event}</a><small className="text-muted"> · {r.scheduled?'Calendar':'Exhibition'}</small></td><td><a href={helpers.leagueUrl(['representative_competitions',encodeURIComponent(r.edition),'team',r.tid])}><RepresentativeMark team={{name:r.team,key:r.key,identity:r.identity}} mode={r.mode==='national'?'national':'regional'}/></a></td><td>{r.club}</td><td>{r.games}</td><td>{r.wins}</td><td>{r.kills}/{r.deaths}/{r.assists}</td><td>{r.honor||(!r.finished?'In progress':'—')}{(r.individualAwards||[]).map(a=><div key={a.type}><small>{a.type}{a.type==='All-Tournament Team'?' · '+a.role:''}</small></div>)}</td></tr>)}</tbody></table></div><p className="small text-muted">A selection is not a match appearance. Medals require a completed tournament and actual participation. Representative honors are recorded separately from club awards.</p></section>:null}
        <h2>Detailed rating history</h2>
        <DataTable
            cols={getCols('Year','Split', 'Region','Team', 'Age', 'Pos', 'Rank', 'MMR', 'Ovr', 'Pot', ...Abilities.keys.map(k=>'ability:'+k), 'Languages', 'Skills')}
            defaultSort={[0, 'asc']}
            name="Player:Abilities"
            rows={player.ratings.map((r,i) => {
                return {
                    key: i,
                    data: [
                        r.season,
                        r.seasonSplit,
                        r.region,
                        r.abbrev ? <a href={helpers.leagueUrl(['roster', r.abbrev, r.season])}>{r.abbrev}</a> : null,
                        r.age,
                        r.pos,
                        r.rank,
						r.MMR,
                        r.ovr,
                        r.pot,
                        ...Abilities.keys.map(k=>r.gameplayAttributes?.[k]??null),
                        r.languagesGrouped,
                        <SkillsBlock className="skills-alone" skills={r.skills} />,
                    ],
                };
            })}
        />

        </section><div id="rb-player-achievements" className="row rb-profile-section">
            <div className="col-sm-6">
                <h2>Awards</h2>
                {player.awardsGrouped.length > 0 ? <table className="table table-nonfluid table-striped table-bordered table-condensed player-awards">
                    <tbody>
                        {player.awardsGrouped.map((a, i) => {
                            return <tr key={i}><td>
                                {a.count > 1 ? <span>{a.count}x </span> : null}
                                {a.type} ({a.seasons.join(', ')})
                            </td></tr>;
                        })}
                    </tbody>
                </table> : null}
                {player.awardsGrouped.length === 0 ? <p>None</p> : null}
            </div>
            <div className="col-sm-6">
                <h2>Statistical Feats</h2>
                {feats.map(e => {
                    return <p key={e.eid}><b>{e.season}</b>: <SafeHtml dirty={e.text} /></p>;
                })}
                {feats.length === 0 ? <p>None</p> : null}
            </div>
        </div>




        <div id="rb-player-transactions" className="row rb-profile-section">
            <div className="col-md-10 col-md-push-2 col-sm-9 col-sm-push-3">
                <h2>Transactions</h2>
                {events.map(e => {
                    return <p key={e.eid}><b>{e.season}</b>: <SafeHtml dirty={e.text} /></p>;
                })}
                {events.length === 0 ? <p>None</p> : null}
            </div>
            <div className="col-md-2 col-md-pull-10 col-sm-3 col-sm-pull-9">
                <h2>Salaries</h2>
                <DataTable
                    cols={getCols('Year', 'Amount')}
                    defaultSort={[0, 'asc']}
                    footer={['Total', helpers.formatCurrency(player.salariesTotal, 'K')]}
                    name="Player:Salaries"
                    rows={player.salaries.map((s, i) => {
                        return {
                            key: i,
                            data: [s.season, helpers.formatCurrency(s.amount, 'K')],
                        };
                    })}
                />
            </div>
        </div>


    </div>;
};

Player.propTypes = {
    events: React.PropTypes.arrayOf(React.PropTypes.shape({
        eid: React.PropTypes.number.isRequired,
        season: React.PropTypes.number.isRequired,
        text: React.PropTypes.string.isRequired,
    })).isRequired,
    feats: React.PropTypes.arrayOf(React.PropTypes.shape({
        eid: React.PropTypes.number.isRequired,
        season: React.PropTypes.number.isRequired,
        text: React.PropTypes.string.isRequired,
    })).isRequired,
    freeAgent: React.PropTypes.bool.isRequired,
    godMode: React.PropTypes.bool.isRequired,
    injured: React.PropTypes.bool.isRequired,
    player: React.PropTypes.object.isRequired,
    retired: React.PropTypes.bool.isRequired,
    showContract: React.PropTypes.bool.isRequired,
    showTradeFor: React.PropTypes.bool.isRequired,
};

export default Player;
