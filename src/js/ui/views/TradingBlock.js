import React from 'react';
import {PHASE, g,helpers} from '../../common';
import {getCols, setTitle, toWorker} from '../util';
import clickable from '../wrappers/clickable';
import {DataTable, NewWindowLink, PlayerNameLabels} from '../components';

const OfferPlayerRow = clickable(({clicked, p, toggleClicked}) => {
    return <tr className={clicked ? 'warning' : null} onClick={toggleClicked}>
        <td>
            <PlayerNameLabels
                injury={p.injury}
                pid={p.pid}
                skills={p.ratings.skills}
                watch={p.watch}
            >{p.name}</PlayerNameLabels>
        </td>
        <td>{p.ratings.pos}</td>
        <td>{p.age}</td>	
        <td>{p.born.loc}</td>			
        <td>{p.ratings.MMR}</td>
        <td>{p.ratings.ovr}</td>
        <td>{p.ratings.pot}</td>
        <td>{helpers.formatCurrency(p.contract.amount, 'K')} thru {p.contract.exp}</td>
        <td>{p.stats.kda.toFixed(1)}</td>
        <td>{p.ratings.languages}</td>		
    </tr>;
});

OfferPlayerRow.propTypes = {
    p: React.PropTypes.object.isRequired,
};

const Offer = props => {
    const {abbrev, dpids, handleClickNegotiate, i, lost, name, payroll, picks, pids, players, region, strategy, tid, warning, won} = props;

    let offerPlayers = null;
    if (players.length > 0) {
        offerPlayers = <div className="col-xs-12">
            <div className="table-responsive">
                <table className="table table-striped table-bordered table-condensed table-hover">
                    <thead>
                        <tr><th>Name</th><th title="Position">Pos</th><th>Age</th><th>Region</th><th title="Ranked Match Making Rating">MMR</th><th title="Overall Rating">Ovr</th><th title="Potential Rating">Pot</th><th>Contract</th><th title="(Kills + Assists)/Deaths">KDA</th><th>Languages</th></tr>
                    </thead>
                    <tbody>
                        {players.map(p => <OfferPlayerRow key={p.pid} p={p} />)}
                    </tbody>
                </table>
            </div>
        </div>;
    }

     let offerPicks = null;
    if (picks.length > 0) {
        offerPicks = <div className="col-md-4">
            <table className="table table-striped table-bordered table-condensed">
                <thead>
                    <tr><th>Draft Picks</th></tr>
                </thead>
                <tbody>
                    {picks.map(pick => <tr key={pick.dpid}><td>{pick.desc}</td></tr>)}
                </tbody>
            </table>
        </div>;
    }

    return <div className="trading-block-offer rb-panel">
        <h3>Offer {i + 1}: <a href={helpers.leagueUrl(['roster', abbrev])}>{region} </a></h3>
        <p>{won}-{lost}, {helpers.formatCurrency(payroll / 1000, 'K')} payroll</p>
        <p className="text-danger">{warning}</p>
        {props.cash>0?<p className="text-success">Cash received: {helpers.formatCurrency(props.cash,'K',0)}</p>:null}
        {props.userCash>0?<p>Cash paid: {helpers.formatCurrency(props.userCash,'K',0)}</p>:null}
        <div className="row" style={{clear: 'both'}}>
            {offerPlayers}
            {offerPicks}
            {picks.length === 0 && players.length === 0 && !props.cash ? <div className="col-xs-12">Nothing.</div> : null}
        </div>

        <button
            type="submit"
            className="btn btn-default"
            onClick={() => handleClickNegotiate(tid, pids, dpids,props.cash,props.userCash)}
        >Negotiate</button>
    </div>;
};

Offer.propTypes = {
    abbrev: React.PropTypes.string.isRequired,
    dpids: React.PropTypes.arrayOf(React.PropTypes.number).isRequired,
    handleClickNegotiate: React.PropTypes.func.isRequired,
    i: React.PropTypes.number.isRequired,
    lost: React.PropTypes.number.isRequired,
    name: React.PropTypes.string.isRequired,
    payroll: React.PropTypes.number.isRequired,
    picks: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    pids: React.PropTypes.arrayOf(React.PropTypes.number).isRequired,
    players: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    region: React.PropTypes.string.isRequired,
    strategy: React.PropTypes.string.isRequired,
    tid: React.PropTypes.number.isRequired,
    warning: React.PropTypes.string,
    won: React.PropTypes.number.isRequired,
};

const ProgressBar = ({progress}) => {
    return <div className="progress progress-striped active" style={{width: '300px'}}>
        <div className="progress-bar" style={{width: `${progress}%`}} />
    </div>;
};

ProgressBar.propTypes = {
    progress: React.PropTypes.number.isRequired,
};

class TradingBlock extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            asking: false,
            offers: [],
            searched:false,
            mode:"sell",role:"MID",
            progress: 0,
            pids: [],
            dpids: [],
        };
        this.handleChangeAsset = this.handleChangeAsset.bind(this);
        this.handleClickAsk = this.handleClickAsk.bind(this);
        this.handleClickNegotiate = this.handleClickNegotiate.bind(this);
    }

    async handleChangeAsset(type, id) {
        const ids = {
            pids: helpers.deepCopy(this.state.pids),
            dpids: helpers.deepCopy(this.state.dpids),
        };

        if (ids[type].includes(id)) {
            ids[type] = ids[type].filter(currId => currId !== id);
        } else {
            ids[type].push(id);
        }

        this.setState({
            [type]: ids[type],
            offers:[],searched:false,
        });
    }

    async handleClickAsk() {
        this.setState({
            asking: true,
            offers: [],error:null,
        });

        let offers=[];try{offers=await toWorker('getTradingBlockOffers',this.state.mode==='buy'?[]:this.state.pids,this.state.dpids,this.state.mode==='buy'?this.state.role:undefined);}catch(e){this.setState({error:e.message});}

        this.setState({
            asking: false,
            offers,searched:true,
        });
    }

    async handleClickNegotiate(tid, otherPids, otherDpids,otherCash,userCash) {
        await toWorker('actions.tradeFor', {
            otherDpids,
            otherPids,
            otherCash,
            userCash,
            tid,
            userDpids: this.state.dpids,
            userPids: this.state.mode==='buy'?[]:this.state.pids,
        });
    }

    render() {
        const {gameOver, phase, userPicks, userRoster} = this.props;

        setTitle('Market offers');

        if ((phase >= g.PHASE.AFTER_TRADE_DEADLINE && phase <= g.PHASE.PLAYOFFS) || phase === g.PHASE.FANTASY_DRAFT || phase===g.PHASE.MSI || gameOver) {
            return <div>
                <h1>Error</h1>
                <p>You're not allowed to make trades now.</p>
            </div>;
        }
		
        const cols = getCols('', 'Name', 'Pos', 'Age', 'Region', 'MMR', 'Ovr', 'Pot', 'Contract','KDA','Languages');
        //const cols = getCols('', 'Name', 'Pos', 'Age', 'Ovr', 'Pot', 'Contract', 'Min', 'Pts', 'Reb', 'Ast', 'PER');
        cols[0].sortSequence = [];

        const rows = userRoster.map(p => {
            return {
                key: p.pid,
                data: [
                    <input
                        type="checkbox"
                        checked={this.state.pids.includes(p.pid)}
                        disabled={p.untradable||this.state.asking}
                        onChange={() => this.handleChangeAsset('pids', p.pid)}
                        title={p.untradableMsg}
                    />,
                    <PlayerNameLabels
                        injury={p.injury}
                        pid={p.pid}
                        skills={p.ratings.skills}
                        watch={p.watch}
                    >{p.name}</PlayerNameLabels>,					
					p.ratings.pos,
					p.age,
					p.born.loc,				
					p.ratings.MMR,
					p.ratings.ovr,
					p.ratings.pot,
					<span>{helpers.formatCurrency(p.contract.amount, "K")} thru {p.contract.exp}</span>,
					p.stats.kda.toFixed(1),
					p.ratings.languagesGrouped,						
					
                ],
            };
        });

        return <div>
            <h1>Market offers <NewWindowLink /></h1>

            <p>Search for player exchanges, cash sales or affordable contracted recruits. Offers are evaluated against both clubs' projected rosters.</p>
            <div className="rb-panel rb-toolbar"><label>Market search<select className="form-control" value={this.state.mode} disabled={this.state.asking} onChange={e=>this.setState({mode:e.target.value,offers:[],searched:false,error:null})}><option value="sell">Offer my players</option><option value="buy">Recruit by role (cash)</option></select></label>{this.state.mode==='buy'?<label>Desired role<select className="form-control" value={this.state.role} disabled={this.state.asking} onChange={e=>this.setState({role:e.target.value,offers:[],searched:false,error:null})}>{['TOP','JGL','MID','ADC','SUP'].map(r=><option key={r}>{r}</option>)}</select></label>:null}</div>
            {this.state.mode==='buy'?<p className="text-muted small">Cash-only recruitment preserves your current players and existing contracts. If the roster is full or over the salary cap, negotiate a mixed exchange instead.</p>:null}

            {this.state.mode==='sell'?<div className="row">
                <div className="col-md-9">
                    <DataTable
                        cols={cols}
                        defaultSort={[6, 'desc']}
                        name="TradingBlock"
                        rows={rows}
                    />
                </div>
            </div>:null}

            <p />
            <center>
                <button className="btn btn-lg btn-primary" disabled={this.state.asking||(this.state.mode==='sell'&&!this.state.pids.length)} onClick={this.handleClickAsk}>
                    {!this.state.asking ? 'Search market' : 'Searching eligible clubs...' }
                </button>
            </center>

            {this.state.error?<p className="alert alert-danger">{this.state.error}</p>:null}
            {this.state.searched&&!this.state.offers.length?<p className="alert alert-info">No mutually beneficial legal offers found within the search budget.</p>:null}
            {this.state.offers.map((offer, i) => {
                return <Offer
                    key={offer.tid}
                    handleClickNegotiate={this.handleClickNegotiate}
                    i={i}
                    {...offer}
                />;
            })}
        </div>;
    }
}

TradingBlock.propTypes = {
    gameOver: React.PropTypes.bool.isRequired,
    phase: React.PropTypes.number.isRequired,
    userPicks: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    userRoster: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
};

export default TradingBlock;
