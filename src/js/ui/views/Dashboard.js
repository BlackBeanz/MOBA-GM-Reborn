// @flow

import classNames from 'classnames';
import React from 'react';
import {setTitle} from '../util';

type Props = {
    leagues: {
        lid: number,
        name: string,
        phaseText: string,
        teamName: string,
        teamRegion: string,
    }[]
};

class Dashboard extends React.Component {
    props: Props;

    state: {
        activeLid: number | void,
    };

    constructor(props: Props) {
        super(props);
        this.state = {
            activeLid: undefined,
        };
    }

    setActiveLid(lid: number) {
        this.setState({
            activeLid: lid,
        });
    }

    render() {
        const {leagues} = this.props;

        setTitle('Dashboard');

        return <div>
            <div className="reborn-welcome"><span className="reborn-eyebrow">PUBLIC TEST 1</span><h1>Your esports careers</h1><p>Recruit talent, build your lineup and lead your club to a championship.</p><div className="rb-hero-actions"><a href="/new_league" className="btn btn-primary">Create new career</a><a href="/editor/index.html" target="_blank" rel="noopener noreferrer" className="btn btn-default">Open Studio ↗</a></div></div>
            <div className="rb-test-notice"><strong>Early test version</strong><span>Careers are saved in this browser. Back up your progress before updating.</span><a href="/test-guide.html">Test guide &amp; feedback ↗</a></div>
            {leagues.length===0?<p className="rb-market-empty">No careers yet. Create a career to get started.</p>:<h2 className="rb-career-heading">Saved careers</h2>}
            <ul className="dashboard-boxes">
                {leagues.map(l => <li key={l.lid} className="league-block">
                    <a
                        className={classNames('btn-custom2 league', {'league-active': l.lid === this.state.activeLid})}
                        href={`/l/${l.lid}`}
                        onClick={() => this.setActiveLid(l.lid)}
                        title={`${l.lid}. ${l.name}`}
                    >
                        {
                            l.lid !== this.state.activeLid
                        ?
                            <div>
                                <strong>{l.name}</strong><br />
                                <span>{l.teamRegion} {l.teamName}</span><br />
                                <span>{l.phaseText}</span>
                            </div>
                        :
                            <div>
                                <br />
                                <strong>Loading...</strong><br />
                            </div>
                        }
                    </a>
                    <a className="delete close" href={`/delete_league/${l.lid}`} aria-label={'Delete '+l.name} title={'Delete '+l.name}>&times;</a>
                </li>)}
            </ul>

        </div>;
    }
}

Dashboard.propTypes = {
    leagues: React.PropTypes.arrayOf(React.PropTypes.shape({
        lid: React.PropTypes.number.isRequired,
        name: React.PropTypes.string.isRequired,
        phaseText: React.PropTypes.string.isRequired,
        teamName: React.PropTypes.string.isRequired,
        teamRegion: React.PropTypes.string.isRequired,
    })).isRequired,
};

export default Dashboard;
