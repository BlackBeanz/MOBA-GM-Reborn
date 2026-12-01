import React from 'react';
import {WorkspaceHeader} from '../components/ManagementWorkspace';
import {AnalyticsNav} from '../components/AnalyticsWorkspace';
import {g, helpers} from '../../common';
import {getCols, setTitle} from '../util';
import {DataTable, Dropdown, JumpTo, NewWindowLink, PlayerNameLabels} from '../components';

const PlayerRatings = ({abbrev, players, season}) => {
    setTitle(`Player Ratings - ${season}`);

    const cols = getCols('Name', 'Pos', 'Team', 'Age',  'Region','Country','Rank', 'MMR', 'Ovr', 'Pot', 'rating:Ad', 'rating:Ft', 'rating:Con', 'rating:TP', 'rating:Ld', 'rating:Aw', 'rating:La', 'rating:TF', 'rating:RT', 'rating:Ps', 'rating:SkS', 'rating:LH', 'rating:SuS', 'rating:St', 'rating:InjR', 'Languages', 'Gender');

    const rows = players.map(p => {
        return {
            key: p.pid,
            data: [
                <PlayerNameLabels
                    pid={p.pid}
                    injury={p.injury}
                    skills={p.ratings.skills}
                    watch={p.watch}
                >{p.name}</PlayerNameLabels>,
                p.ratings.pos,
                <a href={helpers.leagueUrl(["roster", p.stats?.abbrev, season])}>{p.stats?.abbrev}</a>,
                p.age - (g.season - season),
                p.born?.loc,
                p.born?.country,
				p.ratings.rank,
				p.ratings.MMR,				
                p.ratings.ovr,
                p.ratings.pot,
                p.ratings.hgt,
                p.ratings.stre,
                p.ratings.spd,
                p.ratings.jmp,
                p.ratings.endu,
                p.ratings.ins,
                p.ratings.dnk,
                p.ratings.ft,
                p.ratings.fg,
                p.ratings.tp,
                p.ratings.blk,
                p.ratings.stl,
                p.ratings.drb,
                p.ratings.pss,
                p.ratings.reb,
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

        <p>Players on your team are <span className="text-info">highlighted in blue</span>. Players in the Hall of Fame are <span className="text-danger">highlighted in red</span>.</p>

        <DataTable
            cols={cols}
            defaultSort={[8, 'desc']}
            name="PlayerRatingsV2"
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

