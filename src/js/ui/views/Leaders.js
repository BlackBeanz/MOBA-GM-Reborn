import Identity from '../../common/playerIdentity.cjs';
import React from 'react';
import {helpers} from '../../common';
import {setTitle} from '../util';
import {Dropdown, PlayerNameLabels} from '../components';
import {WorkspaceHeader} from '../components/ManagementWorkspace';
import {AnalyticsNav} from '../components/AnalyticsWorkspace';
import CompetitionStatistics from '../components/CompetitionStatistics';

const Leaders = ({categories, season}) => {
    setTitle(`League Leaders - ${season}`);

    return <div className="rb-management"><WorkspaceHeader kicker="ANALYTICS · LEADERS" title="League leaders" description={'Season '+season+' · eligible players'} actions={<Dropdown view="leaders" fields={['seasons']} values={[season]}/>}/><AnalyticsNav active="leaders"/><CompetitionStatistics mode="players"/><div className="row">
            {categories.map((cat, i) => <div key={cat.name}>
                <div className="col-md-4 col-sm-6">
                    <section className="rb-panel"><div className="table-responsive">
                        <table className="table table-striped table-bordered table-condensed leaders">
                            <thead>
                                <tr><th>{cat.name}</th><th title={cat.title}>{cat.stat}</th></tr>
                            </thead>
                            <tbody>
                                {cat.data.map((p, j) => <tr key={p.pid} className={p.userTeam ? 'info' : null}>
                                    <td>{j + 1}. <PlayerNameLabels
                                        pid={p.pid}
                                        injury={p.injury}
                                        skills={p.ratings.skills}
                                        watch={p.watch}
                                    >{Identity.label(p)}</PlayerNameLabels>, <a href={helpers.leagueUrl(['roster', p.abbrev, season])}>{p.abbrev}</a></td>
                                    <td>{Number.isFinite(p.stat)?p.stat.toFixed(1):'—'}</td>
                                </tr>)}
                            </tbody>
                        </table>
                    </div></section>
                </div>
                {i % 3 === 2 ? <div className="clearfix visible-md visible-lg" /> : null}
                {i % 2 === 1 ? <div className="clearfix visible-sm" /> : null}
            </div>)}
        </div>
    </div>;
};

Leaders.propTypes = {
    categories: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    season: React.PropTypes.number.isRequired,
};

export default Leaders;
