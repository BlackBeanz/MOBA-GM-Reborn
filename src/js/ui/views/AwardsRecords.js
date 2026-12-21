import Identity from '../../common/playerIdentity.cjs';
import React from 'react';
import _ from 'underscore';
import {helpers} from '../../common';
import {getCols, setTitle} from '../util';
import {DataTable, Dropdown} from '../components';
import {WorkspaceHeader,Metric} from '../components/ManagementWorkspace';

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
                a.archived ? <span>{Identity.label(a)} <small className="text-muted">(archived profile)</small></span> : <a href={helpers.leagueUrl(["player", a.pid])}>{Identity.label(a)}</a>,
                a.count,
                <span>{a.competitionCount?<div className="small text-muted">{a.nativeCount} native / {a.competitionCount} competition</div>:null}{formatYear(_.groupBy(a.years.filter(y=>!y.competition), 'team'))}{a.years.filter(y=>y.competition).map(y=><div key={y.edition}>{y.season} {y.split} · {y.competition} ({y.team})</div>)}</span>,
                a.lastYear,
                a.retired===null?'–':<CheckmarkOrCross>{a.retired ? 1 : 0}</CheckmarkOrCross>,
                a.hof===null?'–':<CheckmarkOrCross>{a.hof ? 1 : 0}</CheckmarkOrCross>,
            ],
        };
    });

    const total=awardsRecords.reduce((n,r)=>n+r.count,0),leader=awardsRecords.slice().sort((a,b)=>b.count-a.count||a.pid-b.pid)[0];
    return <div className="rb-management">
        <WorkspaceHeader kicker="HISTORY · CAREER HONORS" title="Awards records" description="Explore individual achievements across seasons and competitions." actions={<Dropdown view="awards_records" fields={["awardType"]} values={[awardType]}/>}/>
        <nav className="rb-market-nav" aria-label="Career history"><a href={helpers.leagueUrl(['event_history'])}>Competition history</a><a href={helpers.leagueUrl(['team_records'])}>Team records</a><a href={helpers.leagueUrl(['hall_of_fame'])}>Hall of Fame</a></nav>
        <div className="rb-metrics"><Metric label="Award recipients" value={playerCount}/><Metric label="Total honors" value={total}/><Metric label="Record holder" value={leader?.name||'—'} detail={leader?leader.count+' honors':null}/></div>
        <section className="rb-panel"><div className="rb-section-head"><h2>{awardTypeVal}</h2><small>Career totals</small></div>
        <p className="small text-muted">Historical awards keep their original results. Archived profiles may have limited biographical information.</p>
        {rows.length?<DataTable
            cols={cols}
            defaultSort={[1, 'desc']}
            name="AwardsRecords"
            rows={rows}
            pagination
        />:<p className="rb-market-empty">No recorded recipients yet.</p>}</section>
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
        'mip',
        'all_rookie',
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
