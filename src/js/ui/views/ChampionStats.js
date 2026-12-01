import React from 'react';
import {WorkspaceHeader} from '../components/ManagementWorkspace';
import {AnalyticsNav} from '../components/AnalyticsWorkspace';
import CompetitionStatistics from '../components/CompetitionStatistics';
import {g, helpers} from '../../common';
import {getCols, setTitle} from '../util';
import {DataTable, Dropdown, JumpTo, NewWindowLink} from '../components';

const ChampionStats = ({minPayroll, luxuryPayroll, luxuryTax, salaryCap, season,  championPatch}) => {
    setTitle(`Champion Stats`);

	// issue with chrome for champ pages
    const cols = getCols('Champion','Role','Score','Games Played','Win Rate','Kills','Deaths','Assists','KDA','Creep Score');
    //const cols = getCols('Champion');

    const rows = championPatch.map(t => {


        return {
            key: t.cpid,
            data: [
                t.champion,
                t.role,
                Number.isFinite(t.score)?t.score.toFixed(2):'—',
                t.gp2,
                Number.isFinite(t.winp)?t.winp.toFixed(0):'—',
                Number.isFinite(t.fg2)?t.fg2.toFixed(1):'—',
                Number.isFinite(t.fga2)?t.fga2.toFixed(1):'—',
                Number.isFinite(t.fgp2)?t.fgp2.toFixed(1):'—',
                Number.isFinite(t.kda)?t.kda.toFixed(1):'—',
                Number.isFinite(t.tp2)?t.tp2.toFixed(1):'—',

            ],
        };
    });

    return <div className="rb-management"><WorkspaceHeader kicker="ANALYTICS · META" title="Champion statistics" description={'Season '+season+' · champion performance by role'} actions={<Dropdown view="champion_stats" fields={['seasons']} values={[season]}/>}/><AnalyticsNav active="champion_stats"/>


        <CompetitionStatistics mode="champions"/>
        <section className="rb-panel"><div className="rb-section-head"><h2>Champion &amp; role performance</h2><span>{rows.length} entries</span></div><DataTable
            cols={cols}
            defaultSort={[3, 'desc']}
//            defaultSort={[0, 'desc']}
            name="ChampionStatsV2"
            pagination
            rows={rows}
        />
    </section></div>;
};

ChampionStats.propTypes = {
    minPayroll: React.PropTypes.number.isRequired,
    luxuryPayroll: React.PropTypes.number.isRequired,
    luxuryTax: React.PropTypes.number.isRequired,
    salaryCap: React.PropTypes.number.isRequired,
    season: React.PropTypes.number.isRequired,
   championPatch: React.PropTypes.arrayOf(React.PropTypes.shape({
        champion: React.PropTypes.string.isRequired,
        role: React.PropTypes.string.isRequired,
        gp: React.PropTypes.number.isRequired,
        winp: React.PropTypes.number.isRequired,
        fg: React.PropTypes.number.isRequired,
        fg2: React.PropTypes.number.isRequired,
        fga: React.PropTypes.number.isRequired,
        fga2: React.PropTypes.number.isRequired,
        fgp: React.PropTypes.number.isRequired,
        fgp2: React.PropTypes.number.isRequired,
        kda: React.PropTypes.number.isRequired,
        tp: React.PropTypes.number.isRequired,
        tp2: React.PropTypes.number.isRequired,

    })).isRequired,
};

export default ChampionStats;
