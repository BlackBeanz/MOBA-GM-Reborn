import React from 'react';
import _ from 'underscore';
import {helpers} from '../../common';
import {getCols, setTitle} from '../util';
import {DataTable, Dropdown, NewWindowLink} from '../components';

const formatYear = (year) => {
    return Object.keys(year).map((k, i) => {
        const years = helpers.yearRanges(year[k].map(y => y.season)).join(', ');
        return <span key={i}>{i > 0 ? ', ' : null}{k} <small>({years})</small></span>;
    });
};

const CheckmarkOrCross = ({children}) => {
    if (children === 1) {
        return <span className="glyphicon glyphicon-ok text-success" />;
    }

    return <span className="glyphicon glyphicon-remove text-danger" />;
};
CheckmarkOrCross.propTypes = {
    children: React.PropTypes.number.isRequired,
};

const AwardsRecords = ({awardType, awardTypeVal, awardsRecords, playerCount}) => {
    setTitle('Awards Records');
    const cols = getCols('Name', 'Count', 'Year', 'Last', 'Retired', 'HOF');

    const rows = awardsRecords.map(a => {
        return {
            key: a.pid,
            data: [
                a.archived ? <span>{a.name} <small className="text-muted">(archived profile)</small></span> : <a href={helpers.leagueUrl(["player", a.pid])}>{a.name}</a>,
                a.count,
                <span>{a.competitionCount?<div className="small text-muted">{a.nativeCount} native / {a.competitionCount} competition</div>:null}{formatYear(_.groupBy(a.years.filter(y=>!y.competition), 'team'))}{a.years.filter(y=>y.competition).map(y=><div key={y.edition}>{y.season} {y.split} · {y.competition} ({y.team})</div>)}</span>,
                a.lastYear,
                a.retired===null?'–':<CheckmarkOrCross>{a.retired ? 1 : 0}</CheckmarkOrCross>,
                a.hof===null?'–':<CheckmarkOrCross>{a.hof ? 1 : 0}</CheckmarkOrCross>,
            ],
        };
    });

    return <div>
        <Dropdown view="awards_records" fields={["awardType"]} values={[awardType]} />
        <h1>Awards<NewWindowLink /></h1>

        <p>More: <a href={helpers.leagueUrl(['event_history'])}>Event History</a> | <a href={helpers.leagueUrl(['team_records'])}>Team Records</a></p>

        <p className="small text-muted">Competition honors use completed edition statistics. Native awards retain their original rules. Archived profiles have unavailable biographical records.</p>
        <h4>{playerCount} players - {awardTypeVal} </h4>

        <DataTable
            cols={cols}
            defaultSort={[1, 'desc']}
            name="AwardsRecords"
            rows={rows}
            pagination
        />
    </div>;
};

AwardsRecords.propTypes = {
    awardType: React.PropTypes.oneOf([
        'champion',
        'mvp',
        'finals_mvp',
        'dpoy',
        'smoy',
        'roy',
        'first_team',
        'second_team',
        'third_team',
        'all_league',
        'first_def',
        'second_def',
        'third_def',
        'all_def',
        'ppg_leader',
        'rpg_leader',
        'apg_leader',
        'spg_leader',
        'bpg_leader',
        'region_mvp',		
        'region_all',				
        'competition_undefeated',
        'competition_all_tournament',
        'region_champion',						
    ]).isRequired,
    awardTypeVal: React.PropTypes.string.isRequired,
    awardsRecords: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    playerCount: React.PropTypes.number.isRequired,
};

export default AwardsRecords;
