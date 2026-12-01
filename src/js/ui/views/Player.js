import React from 'react';
import UnifiedPlayerHistory from '../components/UnifiedPlayerHistory';
import {helpers} from '../../common';
import {DataTable, NewWindowLink, PlayerPicture, SafeHtml, SkillsBlock, WatchBlock} from '../components';
import {getCols, setTitle, toWorker} from '../util';
import Navigation from '../components/renaissance.cjs';

const DevelopmentChart=({ratings})=>{
    const data=Navigation.ratingSeries(ratings);
    if(data.length<2)return null;
    const x=i=>44+i*532/(data.length-1),y=v=>130-v*1.1;
    return <section className="rb-panel rb-development"><div className="rb-section-head"><h2>Development history</h2><span className="small text-muted">Overall / potential · displayed scouting ratings</span></div><svg viewBox="0 0 600 164" role="img" aria-label="Overall and potential over the recorded rating history; exact values are in the ratings table below">{[0,25,50,75,100].map(v=><g key={v}><line x1="44" y1={y(v)} x2="576" y2={y(v)} stroke="var(--rb-border)"/><text x="34" y={y(v)+4} textAnchor="end" fill="var(--rb-muted)" fontSize="11">{v}</text></g>)}{['pot','ovr'].map((key,i)=><g key={key}><polyline points={data.map((d,j)=>`${x(j)},${y(d[key])}`).join(' ')} stroke={i?'var(--rb-accent)':'var(--rb-gold)'} strokeWidth="2.5" strokeDasharray={i?undefined:'5 3'} fill="none"/>{data.map((d,j)=><circle key={j} cx={x(j)} cy={y(d[key])} r="3" fill={i?'var(--rb-accent)':'var(--rb-gold)'}><title>{d.season} {d.split}: {key.toUpperCase()} {d[key]}</title></circle>)}</g>)}<text x="44" y="150" fill="var(--rb-muted)" fontSize="11">{data[0].season} {data[0].split}</text><text x="576" y="150" textAnchor="end" fill="var(--rb-muted)" fontSize="11">{data[data.length-1].season} {data[data.length-1].split}</text></svg><div className="rb-chart-legend"><span>● Overall</span><span>– – Potential</span></div></section>;
};

const RatingsOverview = ({ratings}) => {
    const r = ratings.length - 1;

    return <div>
        <div className="row">
            <div className="col-xs-6">
                <h2>Overall: {ratings[r].ovr}</h2>
            </div>
            <div className="col-xs-6">
                <h2 className="pull-right">Potential: {ratings[r].pot}</h2>
            </div>
        </div>

        <div className="row">
            <div className="col-xs-4">
                <b>Mental</b><br />
                Adaptability: {ratings[r].hgt}<br />
                Fortitude: {ratings[r].stre}<br />
                Consistency: {ratings[r].spd}<br />
                Team Player: {ratings[r].jmp}<br />
                Leadership: {ratings[r].endu}
            </div>
            <div className="col-xs-4">
                <b>Tactical</b><br />
                Awareness: {ratings[r].ins}<br />
                Laning: {ratings[r].dnk}<br />
                Team Fighting: {ratings[r].ft}<br />
                Risk Taking: {ratings[r].fg}
            </div>
            <div className="col-xs-4">
                <b>Game</b><br />
                Positioning: {ratings[r].tp}<br />
                Skill Shots: {ratings[r].blk}<br />
                Last Hitting: {ratings[r].stl}<br />
                Summoner Spells: {ratings[r].drb}
            </div>
        </div>

       <div className="row">
            <div className="col-xs-4">
            </div>
            <div className="col-xs-4">
                Stamina: {ratings[r].pss}
            </div>
            <div className="col-xs-4">
                Injury Resistant: {ratings[r].reb}
            </div>
        </div>

</div>;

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

const Player = ({events, feats, freeAgent, godMode, injured, player, retired, showContract, showTradeFor}) => {
    setTitle(player.name);

    let draftInfo = null;
    if (player.draft.round) {
        draftInfo = <div>
            Draft: <a href={helpers.leagueUrl(['draft_summary', player.draft.year])}>{player.draft.year}</a> - Round {player.draft.round} (Pick {player.draft.pick}) by {player.draft.abbrev}<br />
        </div>;
    } else {
        draftInfo = <div>Undrafted: {player.draft.year}<br /></div>;
    }

    let contractInfo = null;
    if (showContract) {
        contractInfo = <div>
            {freeAgent ? 'Asking for' : 'Contract'}: {helpers.formatCurrency(player.contract.amount, 'K')}/yr thru {player.contract.exp}<br />
        </div>;
    }

    let statusInfo = null;
    if (!retired) {
        statusInfo = <div>
            {injured ? <span className="label label-danger label-injury" style={{marginLeft: 0}} title={`${player.injury.type} (out ${player.injury.gamesRemaining} more games)`}>{player.injury.gamesRemaining}</span> : null}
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



    return <div className="rb-player-profile">
        <div className="row rb-player-hero">
            <div className="col-sm-6">
                <h1>{player.name} <NewWindowLink /></h1>
                <div  id="player-picture-container" className="player-picture face">
                    <PlayerPicture face={player.face} imgURL={player.imgURL} />
                </div>
                <div style={{float: 'left'}}>
                    <strong>{player.ratings[player.ratings.length - 1].pos}, {player.teamRegion} </strong><br />
                    MMR: {player.ratings[player.ratings.length - 1].MMR}<br />
                    Rank: {player.ratings[player.ratings.length - 1].rank}<br />
                    Born: {player.born.year} - {player.born.country}<br />
                    Eligibility region: {player.born.loc}<br />
                    Languages: {(player.languages||[]).filter(Boolean).join(", ")||"Not recorded"}<br />
                    {player.studioResidency?.region?<span>Residency progress: {player.studioResidency.years} completed season(s) in {player.studioResidency.region}<br /></span>:null}
                    {!player.diedYear ? <div>Age: {player.age}<br /></div> : <div>Died: {player.diedYear}<br /></div>}
                    Gender: {player.born.maleFemale}<br />
                    {contractInfo}
                    {godMode ? <div><a href={helpers.leagueUrl(['customize_player', player.pid])} className="god-mode god-mode-text">Edit Player</a><br /></div> : null}
                    {statusInfo}
                </div>
            </div>

            <div className="visible-xs clearfix" />

            <div className="col-sm-6" style={{whiteSpace: 'nowrap'}}>
                {!retired ? <RatingsOverview ratings={player.ratings} /> : null}
            </div>
        </div>

        <p />

        {showTradeFor ? <span title={player.untradableMsg}>
            <button
                className="btn btn-default"
                disabled={player.untradable}
                onClick={() => toWorker('actions.tradeFor', {pid: player.pid})}
            >Trade For</button>
        </span> : null}
        {freeAgent ? <button
            className="btn btn-default"
            onClick={() => toWorker('actions.negotiate', player.pid)}
        >Sign Free Agent</button> : null}


        <UnifiedPlayerHistory key={player.pid} player={player}/>

        <DevelopmentChart ratings={player.ratings} />
        <h2>Ratings</h2>
        <DataTable
            cols={getCols('Year','Split', 'Region','Team', 'Age', 'Pos', 'Rank', 'MMR', 'Ovr', 'Pot', 'rating:Ad', 'rating:Ft', 'rating:Con', 'rating:TP', 'rating:Ld', 'rating:Aw', 'rating:La', 'rating:TF', 'rating:RT', 'rating:Ps', 'rating:SkS', 'rating:LH', 'rating:SuS', 'rating:St', 'rating:InjR', 'Languages', 'Skills')}
            defaultSort={[0, 'asc']}
            name="Player:Ratings"
            rows={player.ratings.map(r => {
                return {
                    key: r.season,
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
                        r.hgt,
                        r.stre,
                        r.spd,
                        r.jmp,
                        r.endu,
                        r.ins,
                        r.dnk,
                        r.ft,
                        r.fg,
                        r.tp,
                        r.blk,
                        r.stl,
                        r.drb,
                        r.pss,
                        r.reb,
                        r.languagesGrouped,
                        <SkillsBlock className="skills-alone" skills={r.skills} />,
                    ],
                };
            })}
        />

        <div className="row">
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




        <div className="row">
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
