import React from 'react';
import {PHASE, g,helpers} from '../../common';
import {getCols, setTitle, toWorker} from '../util';
import clickable from '../wrappers/clickable';
import {DataTable, NewWindowLink, PlayerNameLabels} from '../components';
import {WorkspaceHeader,MarketNav,Metric,PlayerIdentity,playerIdentityCell} from '../components/ManagementWorkspace';

const feeText=fee=>helpers.formatCurrency(fee/1000,'K',1);
const reportStatus={sold:'Sold',unsold:'No agreement',noBids:'No eligible bids',notEvaluated:'Not evaluated'};
class TransferReportsPanel extends React.Component {
 constructor(p){super(p);this.state={role:'all',status:'all',query:''};}
 render(){const {reports=[]}=this.props,{role,status,query}=this.state,q=query.trim().toLowerCase();
 const visible=reports.filter(r=>(role==='all'||r.role===role)&&(status==='all'||r.status===status)&&(!q||[r.player,r.seller,r.currentClub,r.sale?.club].join(' ').toLowerCase().includes(q)));
 const rows=visible.map(r=>({key:r.sellerTid+':'+r.pid,data:[{value:r.season+(r.daysLeft===null?'':' · '+r.daysLeft+'d left'),sortValue:r.season*1000-(r.daysLeft??999)},r.playerExists?<a href={helpers.leagueUrl(['player',r.pid])}>{r.player}</a>:r.player,r.role||'—',<a href={helpers.leagueUrl(['roster_by_id',r.sellerTid])}>{r.seller}</a>,feeText(r.reserve),r.bids.length?<details><summary>{r.bids.length} · {feeText(r.bids[0].fee)}</summary>{r.bids.map((b,i)=><div key={i}>{b.club}: {feeText(b.fee)}</div>)}</details>:'—',reportStatus[r.status],r.sale?<span>{r.sale.club} · {feeText(r.sale.fee)}</span>:'—',r.currentTid!==null?<a href={helpers.leagueUrl(['roster_by_id',r.currentTid])}>{r.currentClub}</a>:'—']}));
 return <section className="rb-panel"><div className="rb-section-head"><h2>AI transfer evaluation reports</h2><small>{reports.filter(r=>r.status==='sold').length} recorded sales · latest report per club</small></div><p className="small text-muted">These are past evaluation snapshots, not live listings or outstanding offers. Use the player profile to enquire about current availability. Reported fees are not guarantees.</p><div className="rb-market-filters"><label>Search<input type="search" className="form-control" value={query} onChange={e=>this.setState({query:e.target.value})}/></label><label>Role<select className="form-control" value={role} onChange={e=>this.setState({role:e.target.value})}>{['all','TOP','JGL','MID','ADC','SUP'].map(r=><option key={r} value={r}>{r==='all'?'All roles':r}</option>)}</select></label><label>Result<select className="form-control" value={status} onChange={e=>this.setState({status:e.target.value})}><option value="all">All results</option>{Object.entries(reportStatus).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label></div>{rows.length?<DataTable name="AITransferReportsV1" defaultSort={[0,'desc']} key={[role,status,query].join(':')} cols={['Window','Player','Role','Selling club','Reserve fee','Bids / highest','Outcome','Recorded sale','Current club'].map(title=>({title,sortSequence:[]}))} rows={rows} pagination/>:<p className="rb-market-empty">{reports.length?'No evaluations match these filters.':'No AI transfer evaluations recorded yet. Reports appear after eligible offseason transfer passes.'}</p>}</section>;
 }
}

const OfferPlayerRow = clickable(({clicked, p, toggleClicked}) => {
    return <tr className={clicked ? 'warning' : null} onClick={toggleClicked}>
        <td>
            <PlayerIdentity p={p}/>
        </td>
        <td>{p.ratings.pos}</td>
        <td>{p.age}</td>	
        <td>{p.born?.loc||'—'}</td>			
        <td>{p.ratings.MMR}</td>
        <td>{p.ratings.ovr}</td>
        <td>{p.ratings.pot}</td>
        <td>{helpers.formatCurrency(p.contract.amount, 'K')} thru {p.contract.exp}</td>
        <td>{Number.isFinite(p.stats?.kda)?p.stats.kda.toFixed(1):'—'}</td>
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
        <div className="rb-section-head"><h2>Offer {i + 1} · <a href={helpers.leagueUrl(['roster', abbrev])}>{region}</a></h2><span>{won}–{lost}</span></div>
        <p className="small text-muted">{helpers.formatCurrency(payroll / 1000, 'K')} payroll · {players.length} offered player(s)</p>
        <p className="text-danger">{warning}</p>
        {props.cash>0?<p className="text-success">Cash received: {helpers.formatCurrency((props.cash)/1000,'K',1)}</p>:null}
        {props.userCash>0?<p>Cash paid: {helpers.formatCurrency((props.userCash)/1000,'K',1)}</p>:null}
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
        this.searchToken=0;
        this.handleCancelSearch=()=>{this.searchToken++;this.setState({asking:false,offers:[],searched:false,error:null,progress:0});};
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

    componentWillUnmount(){this.searchToken++;}
    async handleClickAsk() {
        if(this.state.asking)return;
        const token=++this.searchToken,mode=this.state.mode,role=mode==='buy'?this.state.role:null;
        const pids=mode==='buy'?[]:this.state.pids.slice(),dpids=this.state.dpids.slice();
        this.setState({asking:true,offers:[],searched:false,error:null,progress:0});
        let offers=[],start=0,scope=null;
        try{
            do{
                let timer;
                const request=toWorker('getTradingBlockOffers',pids,dpids,role,{start,scope});
                let result;
                try{result=await Promise.race([request,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Market search timed out. Please retry.')),30000);})]);}finally{clearTimeout(timer);}
                if(token!==this.searchToken)return;
                if(Array.isArray(result)){offers=result;break;} // compatibility with older worker
                if(!result||!Array.isArray(result.offers)||!Number.isInteger(result.next)||!Number.isInteger(result.total)||result.next<=start||result.next>result.total)throw Error('Invalid market search response. Please retry.');
                scope=result.scope;
                offers=offers.concat(result.offers).sort((a,b)=>(b.score??0)-(a.score??0)||a.tid-b.tid).slice(0,15);
                start=result.next;
                this.setState({progress:Math.round(100*start/Math.max(1,result.total))});
                if(start>=result.total)break;
            }while(token===this.searchToken);
            if(token===this.searchToken)this.setState({asking:false,offers,searched:true,progress:100});
        }catch(e){if(token===this.searchToken)this.setState({asking:false,offers:[],searched:false,error:e?.message||String(e)});}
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
        const {gameOver, phase, userPicks, userRoster,transferReportsEnabled,transferReports=[]} = this.props;

        setTitle('Market offers');

        if ((phase >= g.PHASE.AFTER_TRADE_DEADLINE && phase <= g.PHASE.PLAYOFFS) || phase === g.PHASE.FANTASY_DRAFT || phase===g.PHASE.MSI || gameOver) {
            return <div className="rb-management"><WorkspaceHeader kicker="RECRUITMENT · MARKET OFFERS" title="Market offers" description="The transfer window is currently closed."/><MarketNav active="trading_block"/>{transferReportsEnabled?<TransferReportsPanel reports={transferReports}/>:null}</div>;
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

        return <div className="rb-management">
            <WorkspaceHeader kicker="RECRUITMENT · MARKET OFFERS" title="Market offers" description="Find transfer offers or recruit by role."/>
            <MarketNav active="trading_block"/>
            {transferReportsEnabled?<TransferReportsPanel reports={transferReports}/>:null}
            <div className="rb-metrics"><Metric label="Search mode" value={this.state.mode==='buy'?'Recruit':'Sell / exchange'}/><Metric label="Selected players" value={this.state.mode==='sell'?this.state.pids.length:0}/><Metric label="Target role" value={this.state.mode==='buy'?this.state.role:'Any'}/><Metric label="Market results" value={this.state.searched?this.state.offers.length:'—'}/></div>
            <div className="rb-panel rb-toolbar"><label>Market search<select className="form-control" value={this.state.mode} disabled={this.state.asking} onChange={e=>this.setState({mode:e.target.value,offers:[],searched:false,error:null})}><option value="sell">Offer my players</option><option value="buy">Recruit by role (cash)</option></select></label>{this.state.mode==='buy'?<label>Desired role<select className="form-control" value={this.state.role} disabled={this.state.asking} onChange={e=>this.setState({role:e.target.value,offers:[],searched:false,error:null})}>{['TOP','JGL','MID','ADC','SUP'].map(r=><option key={r}>{r}</option>)}</select></label>:null}</div>
            {this.state.mode==='buy'?<p className="text-muted small">Tip: Try a player exchange if cash recruitment is blocked.</p>:null}

            {this.state.mode==='sell'?<section className="rb-panel rb-transfer-roster"><div className="rb-section-head"><h2>Players available to offer</h2><span>{this.state.pids.length} selected</span></div>
                    <DataTable
                        cols={cols}
                        defaultSort={[6, 'desc']}
                        name="MarketOfferRosterV2"
                        pagination
                        rows={rows}
                    />
            </section>:null}

            <p />
            <div className="rb-transfer-actions">
                <button className="btn btn-lg btn-primary" disabled={this.state.asking||(this.state.mode==='sell'&&!this.state.pids.length)} onClick={this.handleClickAsk}>
                    {!this.state.asking ? 'Search market' : 'Searching eligible clubs... '+this.state.progress+'%' }
                </button>
            </div>

            {this.state.asking?<div><ProgressBar progress={this.state.progress}/><button className="btn btn-default" onClick={this.handleCancelSearch}>Cancel search</button></div>:null}
            {this.state.error?<p className="alert alert-danger">{this.state.error}</p>:null}
            {this.state.searched&&!this.state.offers.length?<p className="alert alert-info">No matching offers. Try changing your search.</p>:null}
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
