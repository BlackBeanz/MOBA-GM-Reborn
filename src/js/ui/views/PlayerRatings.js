import Identity from '../../common/playerIdentity.cjs';
import React from 'react';
import {WorkspaceHeader} from '../components/ManagementWorkspace';
import {AnalyticsNav} from '../components/AnalyticsWorkspace';
import {g, helpers} from '../../common';
import {getCols, setTitle} from '../util';
import Abilities from '../../common/esportsAttributes.cjs';
import {DataTable, Dropdown, JumpTo, NewWindowLink, PlayerNameLabels} from '../components';

const PlayerRatings = ({abbrev, players, season}) => {
    setTitle(`Player Ratings - ${season}`);

    const cols = getCols('Name', 'Pos', 'Team', 'Age',  'Region','Country','Rank', 'MMR', 'Ovr', 'Pot', ...Abilities.keys.map(k=>'ability:'+k), 'Languages', 'Gender');

    cols[8].title = 'Overall';
    cols[9].title = 'Potential';
    const rows = players.map(p => {
        return {
            key: p.pid,
            data: [
                <PlayerNameLabels
                    pid={p.pid}
                    injury={p.injury}
                    skills={p.ratings.skills}
                    watch={p.watch}
                >{Identity.label(p)}</PlayerNameLabels>,
                p.ratings.pos,
                <a href={helpers.leagueUrl(["roster", p.stats?.abbrev, season])}>{p.stats?.abbrev}</a>,
                p.age - (g.season - season),
                p.born?.loc,
                p.born?.country,
				p.ratings.rank,
				p.ratings.MMR,				
                p.ratings.ovr,
                p.ratings.pot,
                ...Abilities.keys.map(k=>p.ratings.gameplayAttributes?.[k]??null),
                p.ratings.languagesGrouped,				
                p.born?.maleFemale,							
            ],
            classNames: {
                danger: p.hof,
                info: p.stats?.tid === g.userTid,
            },
        };
    });

    return <div className="rb-management">
        <WorkspaceHeader kicker="ANALYTICS · SCOUTING" title="Player ratings" description={'Season '+season+' · scouting estimates'} actions={<Dropdown view="player_ratings" fields={['teamsAndAllWatch','seasons']} values={[abbrev,season]}/>}/><AnalyticsNav active="player_ratings"/><section className="rb-panel"><div className="rb-section-head"><h2>Rating directory</h2><span>{players.length} players</span></div>

        <p className="small text-muted">Ratings are scouting estimates from 0–100. Older seasons use translated legacy ratings. Sort by any attribute.</p>
        <p>Players on your team are <span className="text-info">highlighted in blue</span>. Players in the Hall of Fame are <span className="text-danger">highlighted in red</span>.</p>

        <DataTable
            cols={cols}
            defaultSort={[8, 'desc']}
            name="PlayerRatingsV3"
            superCols={[{title:'Player',colspan:8},{title:'Ability',colspan:2},{title:'Gameplay attributes',colspan:Abilities.keys.length},{title:'Identity',colspan:2}]}
            pagination
            rows={rows}
        />
    </section></div>;
};

PlayerRatings.propTypes = {
    abbrev: React.PropTypes.string.isRequired,
    players: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    season: React.PropTypes.number.isRequired,
};

export default PlayerRatings;

