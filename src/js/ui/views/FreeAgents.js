import React from 'react';
import {reputationScore,economyEffects} from '../../common/competitiveEconomy.mjs';
import {PHASE, g, helpers} from '../../common';
import {DataTable, HelpPopover, NewWindowLink, PlayerNameLabels} from '../components';
import {getCols, setTitle, toWorker} from '../util';

class FreeAgents extends React.Component {
    constructor(props){super(props);this.state={role:'All',needsOnly:false};}
    render(){
    const {capSpace,gamesInProgress,minContract,numRosterSpots,phase,players,missing=[],uncertainty=5}=this.props;
    setTitle('Free Agents');
    const reputation=reputationScore(g,g.userTid);
    const effects=economyEffects(reputation);

    if (phase >= g.PHASE.AFTER_TRADE_DEADLINE && phase <= g.PHASE.RESIGN_PLAYERS) {
        return <div>
            <h1>Error</h1>
            <p>You're not allowed to sign free agents now.</p>
        </div>;
    }

    const cols = getCols('Name', 'Pos', 'Age', 'Region', 'MMR', 'Ovr', 'Pot', 'Min', 'K', 'D', 'A','KDA', 'CS', 'Asking For', 'Mood', 'Negotiate','Country', 'Languages', 'Ovr');
    cols[18]={...cols[18],title:'Fit',desc:'Roster need, estimated ability, potential and salary value'};

    const rows = players.filter(p=>(this.state.role==='All'||p.ratings.pos===this.state.role)&&(!this.state.needsOnly||p.fillsNeed)).map(p => {
        let negotiateButton;
        if (helpers.refuseToNegotiate(p.contract.amount, (p.negotiationMood??p.freeAgentMood[g.userTid])) && g.refuseToSign) {
            negotiateButton = "Refuses!";
        } else {
            negotiateButton = <button
                className="btn btn-default btn-xs"
                disabled={gamesInProgress}
                onClick={() => toWorker('actions.negotiate', p.pid)}
            >Negotiate</button>;
        }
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
                p.age,
                p.born.loc,
                p.ratings.MMR,
                p.ratings.ovr,
                p.ratings.pot,
                p.stats.min.toFixed(1),
                p.stats.fg.toFixed(1),
                p.stats.fga.toFixed(1),
                p.stats.fgp.toFixed(1),
                p.stats.kda.toFixed(1),
                p.stats.tp.toFixed(1),
                <span>{helpers.formatCurrency(p.contract.amount, "K")} thru {p.contract.exp}</span>,
                <div title={p.mood.text} style={{width: '100%', height: '21px', backgroundColor: p.mood.color}}><span style={{display: 'none'}}>
                    {(p.negotiationMood??p.freeAgentMood[g.userTid])}
                </span></div>,
                negotiateButton,
                p.born.country,
                p.ratings.languagesGrouped,
                p.fitScore,
            ],
        };
    });

    return <div>
        <h1>Free Agents <NewWindowLink /></h1>
        <p>More: <a href={helpers.leagueUrl(['upcoming_free_agents'])}>Upcoming Free Agents</a></p>

        <div className="rb-recruitment-desk">
            <div className="rb-kicker">SCOUTING &amp; RECRUITMENT</div><h2>Recruitment desk</h2>
            <div className="rb-metrics"><div className="rb-metric"><span>Open roster spots</span><strong>{numRosterSpots}</strong></div><div className="rb-metric"><span>Missing natural roles</span><strong>{missing.length}</strong><small>{missing.join(', ')||'None'}</small></div><div className="rb-metric"><span>Cap room</span><strong>{helpers.formatCurrency(capSpace,'K')}</strong></div><div className="rb-metric"><span>Scouting uncertainty</span><strong>±{uncertainty}</strong><small>Estimated rating points</small></div></div>
            <p><strong>Competitive reputation: {reputation.toFixed(1)}/100.</strong> Player resistance relief: {effects.moodRelief.toFixed(3)} on the existing mood scale. Asking prices and negotiation willingness include this effect; the actual benefit depends on each player.</p>
            <p>Scouting uncertainty: approximately ±{uncertainty} rating points based on your scouting budget rank (not a guaranteed range). Default ordering favors roster fit, projected upside and salary value.</p>
            <div className="rb-filter-line"><label>Position: <select className="form-control input-sm" value={this.state.role} onChange={e=>this.setState({role:e.target.value})}>{['All','TOP','JGL','MID','ADC','SUP'].map(r=><option key={r} value={r}>{r}</option>)}</select></label>{' '}
            <label><input type="checkbox" checked={this.state.needsOnly} onChange={e=>this.setState({needsOnly:e.target.checked})}/> Missing roles only</label></div>
        </div>

        {gamesInProgress ? <p className="text-danger">Stop game simulation to sign free agents.</p> : null}

        <DataTable
            cols={cols}
            defaultSort={[18, 'desc']}
            name="FreeAgentsRecruitment"
            pagination
            rows={rows}
        />
    </div>;
    }
}

FreeAgents.propTypes = {
    capSpace: React.PropTypes.number.isRequired,
    gamesInProgress: React.PropTypes.bool.isRequired,
    minContract: React.PropTypes.number.isRequired,
    numRosterSpots: React.PropTypes.number.isRequired,
    phase: React.PropTypes.number.isRequired,
    players: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    missing: React.PropTypes.arrayOf(React.PropTypes.string),
    uncertainty: React.PropTypes.number,
};

export default FreeAgents;
