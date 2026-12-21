import React from 'react';
import {g, helpers} from '../../common';
import Live from '../../../editor/live-tournament.js';
import {setTitle} from '../util';
import {Dropdown, JumpTo, NewWindowLink} from '../components';

const History = ({awards, champ, confs, confs2, invalidSeason, retiredPlayers, season, userTid,worlds}) => {
    setTitle(`Season Summary - ${season}`);

    if (invalidSeason) {
        return <div>
            <h1>Error</h1>
            <p>Invalid season.</p>
        </div>;
    }

    const replacement=Live.catalog(g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory,g.studioTournamentPeers).find(e=>e.year===season&&e.split==='Summer'&&e.replacesNative&&(e.state?.finished||e.summaryOnly));
    const replacementChampion=replacement?.state?replacement.state.teams.find(t=>t.tid===replacement.state.qualified[0]):replacement?.champion;

    return <div>
        <Dropdown view="history" fields={["seasons"]} values={[season]} />
        <JumpTo season={season} />
        <h1>Season Summary <NewWindowLink /></h1>

        <p />
        <div className="row">
            <div className="col-md-3 col-sm-4 col-xs-12">
                <div className="row">
                    <div className="col-sm-12 col-xs-6">
                        <h4>League Champions</h4>
                        {replacement ? <div><p><strong>{replacementChampion?.abbrev||'Champion unavailable'}</strong><br/>{replacement.name}</p><p><a href={helpers.leagueUrl(['playoffs',season])}>Studio championship results and honors</a></p></div> : champ ? <div>
                            <p>
                                <span className={champ.tid === userTid ? 'bg-info' : null}><b><a href={helpers.leagueUrl(['roster', champ.abbrev, season])}> {champ.name}</a></b></span><br />
                                <a href={helpers.leagueUrl(['playoffs', season])}>Playoffs Bracket</a>
                            </p>
                            {awards.finalsMvp?<p>Finals MVP: <b><a className={champ.tid === userTid ? 'bg-info' : null} href={helpers.leagueUrl(['player', awards.finalsMvp.pid])}>{awards.finalsMvp.name}</a></b><br />
                                {awards.finalsMvp.fg.toFixed(1)} kills, {awards.finalsMvp.fga.toFixed(1)} deaths, {awards.finalsMvp.fgp.toFixed(1)} assists
							</p>:null}
								
                        </div> : <p>???</p>}						
                        <h4>Best Record</h4>
							{(awards.bestRecordConfs||[]).map((t, i) => <p key={t.tid}>
								{confs[i]?.name||'Conference'}:<br />
								<span className={t.tid === userTid ? 'bg-info' : null}><a href={helpers.leagueUrl(['roster', t.abbrev, season])}> {t.name}</a> ({t.won}-{t.lost})</span><br />
							</p>)}						
                        <h4>Most Valuable Player</h4>
                        {awards.mvp?<p><span className={awards.mvp.tid===userTid?'bg-info':null}><b><a href={helpers.leagueUrl(['player',awards.mvp.pid])}>{awards.mvp.name}</a></b> ({awards.mvp.abbrev})</span><br />{Number(awards.mvp.fg||0).toFixed(1)} kills, {Number(awards.mvp.fga||0).toFixed(1)} deaths, {Number(awards.mvp.fgp||0).toFixed(1)} assists</p>:<p>No eligible player</p>}
                        <h4>Regional MVPs</h4>
                        {(awards.regionMVP||[]).map(p=><p key={p.pid}><span className={p.tid===userTid?'bg-info':null}><a href={helpers.leagueUrl(['player',p.pid])}>{p.name}</a> (<a href={helpers.leagueUrl(['roster',p.abbrev,season])}>{p.abbrev}</a>)</span></p>)}
                        {!(awards.regionMVP||[]).length?<p>No eligible player</p>:null}
                    </div>
                    <div className="col-sm-12 col-xs-6">
                    </div>
                </div>
            </div>
            <div className="col-md-3 col-sm-4 col-xs-6">
                <h4>All-League Teams</h4>
					{(awards.allLeague||[]).map(t => <div key={t.title}>
						<h5>{t.title}</h5>
						{t.players.map(p => <div key={p.pid}>
							<span className={p.tid === userTid ? 'bg-info' : null}><a href={helpers.leagueUrl(['player', p.pid])}>{p.name}</a> (<a href={helpers.leagueUrl(['roster', p.abbrev, season])}>{p.abbrev}</a>)</span><br />
						</div>)}
					</div>)}
              <h4>Regional - All-League Teams</h4>
					{(awards.regionAllLeague||[]).map(t => <div key={t.title}>
						<h5>{t.title}</h5>
						{t.players.map(p => <div key={p.pid}>
							<span className={p.tid === userTid ? 'bg-info' : null}><a href={helpers.leagueUrl(['player', p.pid]) }>{p.name}</a> (<a href={ helpers.leagueUrl(['roster', p.abbrev, season])}>{p.abbrev}</a>)</span><br /> 
						</div>)}
					</div>) }					
            </div>

            <div className="clearfix visible-sm visible-xs" />
            <div className="col-md-3 col-sm-12">
                <h4>Retired Players</h4>
					<p style={{MozColumnWidth: '12em', MozColumns: '12em', WebkitColumns: '12em', columns: '12em'}}>
						{retiredPlayers.map(p => <span key={p.pid} className={p.stats.tid === userTid ? 'bg-info' : null}>
							<a href={helpers.leagueUrl(['player', p.pid])}>{p.name}</a> ({p.stats.tid >= 0 ? <span><a href={helpers.leagueUrl(['roster', p.stats.abbrev, season])}>{p.stats.abbrev}</a>, </span> : null}age: {p.age}{p.hof ? <span>; <a href={helpers.leagueUrl(['hall_of_fame'])}><b>HoF</b></a></span> : null})<br />
						</span>)}
					</p>				
            </div>
        </div>
    </div>;
};

History.propTypes = {
    awards: React.PropTypes.object,
    champ: React.PropTypes.object,
    confs: React.PropTypes.arrayOf(React.PropTypes.object),
    confs2: React.PropTypes.arrayOf(React.PropTypes.object),	
    invalidSeason: React.PropTypes.bool.isRequired,
    retiredPlayers: React.PropTypes.arrayOf(React.PropTypes.object),
    season: React.PropTypes.number.isRequired,
    userTid: React.PropTypes.number,
	worlds: React.PropTypes.bool.isRequired,		
};

export default History;
