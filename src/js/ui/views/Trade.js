import classNames from 'classnames';
import React from 'react';
import {PHASE, g, helpers} from '../../common';
import {getCols, realtimeUpdate, setTitle, toWorker} from '../util';
import {DataTable, NewWindowLink, PlayerNameLabels} from '../components';
import {WorkspaceHeader,MarketNav,Metric,playerIdentityCell} from '../components/ManagementWorkspace';

const genRows = (players, handleChangeAsset, busy=false) => {
    return players.map(p => {
        return {
            key: p.pid,
            data: [
                <input type="checkbox" value={p.pid} title={p.untradableMsg} aria-label={'Select '+(p.userID||p.name)} checked={p.selected} disabled={p.untradable||busy} onChange={() => handleChangeAsset(p.pid)} />,
                playerIdentityCell({p}),
                p.ratings.pos,
                p.age,
                p.born?.loc||'—',
                p.ratings.MMR,
                p.ratings.ovr,
                p.ratings.pot,
                <span>{helpers.formatCurrency(p.contract.amount, "K")} thru {p.contract.exp}</span>,
                Number.isFinite(p.stats?.kda)?p.stats.kda.toFixed(1):'—',
                p.ratings.languagesGrouped,
            ],
        };
    });
};

class Trade extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            accepted: false,
            asking: false,
            askMessage: null,
            feeDraft: String(props.userCash||props.otherCash||0),
            payer: props.otherCash?1:0,
            busy:false,
            forceTrade: false,
            message: null,
        };
        this.handleChangeTeam = this.handleChangeTeam.bind(this);
        this.handleClickAsk = this.handleClickAsk.bind(this);
        this.handleClickClear = this.handleClickClear.bind(this);
        this.handleClickForceTrade = this.handleClickForceTrade.bind(this);
        this.handleClickPropose = this.handleClickPropose.bind(this);
    }

    async handleChangeAsset(type, id) {
        this.setState({
            message: null,
        });

        if(this.state.busy||this.state.asking)return;
        const ids = {
            'user-pids': this.props.userPids.slice(),
            'user-dpids': this.props.userDpids,
            'other-pids': this.props.otherPids.slice(),
            'other-dpids': this.props.otherDpids,
        };

        if (ids[type].includes(id)) {
            ids[type] = ids[type].filter(currId => currId !== id);
        } else {
            ids[type].push(id);
        }

        const teams = [{
            tid: g.userTid,
            pids: ids['user-pids'],
            dpids: ids['user-dpids'],
            cash: this.props.userCash||0,
        }, {
            tid: this.props.otherTid,
            pids: ids['other-pids'],
            dpids: ids['other-dpids'],
            cash: this.props.otherCash||0,
        }];

        await toWorker('updateTrade', teams);

        realtimeUpdate();
    }

    async handleChangeTeam(event) {
        if(this.state.busy||this.state.asking)return;
        this.setState({feeDraft:'0',payer:0});
        this.setState({
            message: null,
        });

        const otherTid = Number(event.target.value);

        const teams = [{
            tid: g.userTid,
            pids: this.props.userPids,
            dpids: this.props.userDpids,
        }, {
            tid: otherTid,
            pids: [],
            dpids: [],
        }];

        await toWorker('createTrade', teams);

        realtimeUpdate();
    }

    componentWillReceiveProps(next){if(next.userCash!==this.props.userCash||next.otherCash!==this.props.otherCash||next.otherTid!==this.props.otherTid)this.setState({feeDraft:String(next.userCash||next.otherCash||0),payer:next.otherCash?1:0});}
    async applyFee(){
        if(this.state.busy||this.state.asking)return;
        const fee=Number(this.state.feeDraft);if(!Number.isSafeInteger(fee)||fee<0||fee>100000){this.setState({message:'Enter a whole fee between 0 and 100,000 ($K).'});return;}
        this.setState({busy:true,message:null});
        try{await toWorker('updateTrade',[{tid:g.userTid,pids:this.props.userPids,dpids:[],cash:this.state.payer===0?fee:0},{tid:this.props.otherTid,pids:this.props.otherPids,dpids:[],cash:this.state.payer===1?fee:0}]);realtimeUpdate();}catch(e){this.setState({message:e.message});}finally{this.setState({busy:false});}
    }
    async handleClickAsk() {
        this.setState({
            asking: true,
            message: null,
        });

        let message;try{message=await toWorker('tradeCounterOffer');}catch(e){message=e.message;}

        this.setState({
            asking: false,
            message,
        });

        realtimeUpdate();
    }

    async handleClickClear() {
        this.setState({
            message: null,
        });
        await toWorker('clearTrade');

        realtimeUpdate();
    }

    handleClickForceTrade() {
        this.setState({
            forceTrade: !this.state.forceTrade,
        });
    }

    async handleClickPropose() {
        if(this.state.busy||this.state.asking)return;
        this.setState({busy:true});
        let accepted=false,message;try{[accepted,message]=await toWorker('proposeTrade',this.state.forceTrade);}catch(e){message=e.message;}

        this.setState({
            accepted,
            message,
            busy:false,
        });

        realtimeUpdate();
    }

    render() {
        const {gameOver, godMode, lost, otherDpids, otherPicks, otherRoster, otherTid, phase, salaryCap, summary, showResigningMsg, strategy, teams, userDpids, userPicks, userRoster, userTeamName, won} = this.props;

        setTitle('Transfer market');

        if ((phase >= g.PHASE.AFTER_TRADE_DEADLINE && phase <= g.PHASE.PLAYOFFS) || phase === g.PHASE.FANTASY_DRAFT || phase === g.PHASE.MSI || gameOver) {
            return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT · TRANSFERS" title="Transfer market" description="The transfer window is currently closed."/><MarketNav active="trade"/><p className="alert alert-warning">Transfers are unavailable during this phase. Browse upcoming free agents or your watch list instead.</p></div>;
        }

        const cols = getCols('', 'Name', 'Pos', 'Age', 'Region', 'MMR', 'Ovr', 'Pot', 'Contract','KDA','Languages');
        cols[0].sortSequence = [];
        const otherRows = genRows(otherRoster, pid => this.handleChangeAsset('other-pids', pid),this.state.busy||this.state.asking);
        const userRows = genRows(userRoster, pid => this.handleChangeAsset('user-pids', pid),this.state.busy||this.state.asking);

        const club=teams.find(t=>t.tid===otherTid);
        return <div className="rb-management">
            <WorkspaceHeader kicker="RECRUITMENT · TRANSFERS" title="Transfer market" description="Build an offer for contracted players or search the market for compatible deals." tid={g.userTid} abbrev={g.teamAbbrevsCache?.[g.userTid]}/>
            <MarketNav active="trade"/>
            <div className="rb-metrics"><Metric label="Your outgoing players" value={this.props.userPids.length}/><Metric label="Incoming players" value={this.props.otherPids.length}/><Metric label="Applied fee" value={helpers.formatCurrency(this.props.userCash||this.props.otherCash||0,'K',0)} detail={this.props.otherCash?'Received':this.props.userCash?'Paid':'No fee'}/><Metric label="Counterparty" value={club?.region||club?.name||'—'} detail={won+'–'+lost}/></div>
            <p className="small text-muted">Existing salaries and expiration dates carry over. <a href="#trade-summary">Review current offer ↓</a></p>

            {showResigningMsg ? <p>You can't trade players whose contracts expired this season, but their old contracts still count against team salary caps until they are either re-signed or become free agents.</p> : null}

            <p>If a player has been signed within the past 4 games, he is not allowed to be traded.</p>

            <div className="row rb-transfer-layout">
                <div className="col-md-8">
                    <form id="rosters" className="form-inline" onSubmit={e=>e.preventDefault()}>
                        <section className="rb-panel rb-transfer-roster"><div className="rb-section-head"><h2>Target organization</h2><span>{this.props.otherPids.length} selected</span></div><label>Organization<select className="form-control select-team" disabled={this.state.busy||this.state.asking} value={otherTid} onChange={this.handleChangeTeam}>
                            {teams.map(t => <option key={t.tid} value={t.tid}>
                                {t.region||t.name}
                            </option>)}
                        </select></label><p className="small text-muted">Record {won}–{lost} · Select players to request</p>
                        <DataTable
                            cols={cols}
                            defaultSort={[5, 'desc']}
                            name="TransferTargetV2"
                            pagination
                            rows={otherRows}
                        />


                        </section><section className="rb-panel rb-transfer-roster"><div className="rb-section-head"><h2>{userTeamName}</h2><span>{this.props.userPids.length} selected</span></div><p className="small text-muted">Select players to offer.</p>
                        <DataTable
                            cols={cols}
                            defaultSort={[5, 'desc']}
                            name="TransferOutgoingV2"
                            pagination
                            rows={userRows}
                        />

                    </section></form>
                </div>
                <div className="col-md-4 rb-transfer-summary" id="trade-summary">
                    <section className="rb-panel rb-transfer-review"><h2>Offer summary</h2>
                    <div className="rb-panel rb-fee-editor">
                        <h4>Transfer fee ($K)</h4>
                        <label>Paying organization<select className="form-control" value={this.state.payer} onChange={e=>this.setState({payer:Number(e.target.value)})}><option value={0}>{userTeamName}</option><option value={1}>{teams.find(t=>t.tid===otherTid)?.region||'Other club'}</option></select></label>
                        <label>Amount in thousands<input className="form-control" type="number" min="0" max="100000" step="1" value={this.state.feeDraft} onChange={e=>this.setState({feeDraft:e.target.value})}/></label>
                        <button type="button" className="btn btn-default" disabled={this.state.busy||this.state.asking} onClick={()=>this.applyFee()}>Apply fee</button>
                        <p className="small text-muted">Applied: {this.props.userCash||this.props.otherCash?`${helpers.formatCurrency(this.props.userCash||this.props.otherCash,'K',0)} from ${this.props.userCash?'your club':'other club'}`:'No fee'}. Set 0 and apply to remove. Cash budget is 25% of treasury, up to $100m.</p>
                    </div>
                    <div className="row">
                        {summary.teams.map((t, i) => <div key={i} className="col-xs-12">
                            <h4>{t.name}</h4>
                            <h5>Outgoing</h5>
                            <ul className="list-unstyled">
                                {t.trade.map(p => <li key={`p${p.pid}`}>
                                    <a href={helpers.leagueUrl(['player', p.pid])}>{p.name}</a> ({helpers.formatCurrency(p.contract.amount, 'K')})
                                </li>)}
                                {t.picks.map(pick => <li key={pick.dpid}>{pick.desc}</li>)}
                                <li>{helpers.formatCurrency(t.total, 'K')} total annual salary</li>
                                {t.cash>0?<li>Transfer fee: {helpers.formatCurrency(t.cash,'K',0)}</li>:null}
                            </ul>
                            <h5>Incoming</h5>
                            <ul className="list-unstyled">
                                {summary.teams[t.other].trade.map(p => <li key={`p${p.pid}`}>
                                    <a href={helpers.leagueUrl(['player', p.pid])}>{p.name}</a> ({helpers.formatCurrency(p.contract.amount, 'K')})
                                </li>)}
                                {summary.teams[t.other].picks.map(pick => <li key={pick.dpid}>{pick.desc}</li>)}
                                <li>{helpers.formatCurrency(summary.teams[t.other].total, 'K')} total annual salary</li>
                                {summary.teams[t.other].cash>0?<li>Transfer fee: {helpers.formatCurrency(summary.teams[t.other].cash,'K',0)}</li>:null}
                            </ul>
                            <h5>Payroll after trade: {helpers.formatCurrency(t.payrollAfterTrade, 'K')}</h5>
                            {Number.isFinite(t.cashAfter)?<p>Treasury after: {helpers.formatCurrency(t.cashAfter,'K',0)}<br/>Fee budget: {helpers.formatCurrency(t.feeBudget,'K',0)}</p>:null}
                            {Number.isFinite(summary.utility?.[i])?<p className={summary.utility[i]>0?'text-success':'text-warning'}>Utility change: {summary.utility[i].toFixed(2)}</p>:null}
                        </div>)}
                    </div>

                    <br />

                    {summary.assessmentMessage && !summary.warning ? <div className="alert alert-info"><strong>Roster assessment</strong><p>{summary.assessmentMessage}</p><small>Starting roles, depth, development, contracts and recorded performance are considered. A positive assessment is not a promise of a future counteroffer.</small></div> : null}
                    {summary.warning ? <p className="alert alert-danger"><strong>Warning!</strong> {summary.warning}</p> : null}
                    {this.state.message ? <p className={classNames('alert', this.state.accepted ? 'alert-success' : 'alert-info')}>{this.state.message}</p> : null}

                    <div className="rb-transfer-actions">
                        {godMode ? <label className="god-mode god-mode-text"><input type="checkbox" onClick={this.handleClickForceTrade} value={this.state.forceTrade} />Force Trade</label> : null}<br />
                        <button type="button" className="btn btn-large btn-primary" disabled={this.state.busy||this.state.asking||(!summary.enablePropose && !this.state.forceTrade)} onClick={this.handleClickPropose} style={{margin: '5px 5px 5px 0'}}>Submit offer</button>
                        <button type="button" className="btn" disabled={this.state.busy||this.state.asking} onClick={this.handleClickAsk} style={{margin: '5px 5px 5px 0'}}>
                            {this.state.asking ? 'Waiting for answer...' : 'What would make this deal work?'}
                        </button>
                        <button type="button" className="btn" disabled={this.state.busy||this.state.asking} onClick={this.handleClickClear} style={{margin: '5px 5px 5px 0'}}>Clear offer</button>
                    </div></section>
                </div>
            </div>
        </div>;
    }
}

Trade.propTypes = {
    gameOver: React.PropTypes.bool.isRequired,
    godMode: React.PropTypes.bool.isRequired,
    lost: React.PropTypes.number.isRequired,
    otherDpids: React.PropTypes.arrayOf(React.PropTypes.number).isRequired,
    otherPicks: React.PropTypes.array.isRequired,
    otherPids: React.PropTypes.arrayOf(React.PropTypes.number).isRequired,
    otherRoster: React.PropTypes.array.isRequired,
    otherTid: React.PropTypes.number.isRequired,
    phase: React.PropTypes.number.isRequired,
    salaryCap: React.PropTypes.number.isRequired,
    summary: React.PropTypes.object.isRequired,
    showResigningMsg: React.PropTypes.bool.isRequired,
    strategy: React.PropTypes.string.isRequired,
    teams: React.PropTypes.array.isRequired,
    userDpids: React.PropTypes.arrayOf(React.PropTypes.number).isRequired,
    userPicks: React.PropTypes.array.isRequired,
    userPids: React.PropTypes.arrayOf(React.PropTypes.number).isRequired,
    userRoster: React.PropTypes.array.isRequired,
    userTeamName: React.PropTypes.string.isRequired,
    won: React.PropTypes.number.isRequired,
};

export default Trade;
