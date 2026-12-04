import classNames from 'classnames';
import Health from '../../common/playerHealth.cjs';
import Development from '../../common/developmentSlots.cjs';
import React from 'react';
import DropdownButton from 'react-bootstrap/lib/DropdownButton';
import MenuItem from 'react-bootstrap/lib/MenuItem';
import {SortableContainer, SortableElement, SortableHandle, arrayMove} from 'react-sortable-hoc';
import {PHASE, g, helpers} from '../../common';
import {logEvent, realtimeUpdate, setTitle, toWorker} from '../util';
import {Dropdown, HelpPopover, NewWindowLink, PlayerNameLabels, RatingWithChange, RecordAndPlayoffs} from '../components';
import clickable from '../wrappers/clickable';
import {WorkspaceHeader,Metric,StarterCards,PlayerIdentity} from '../components/ManagementWorkspace';

const ptStyles = {
    0: {
        backgroundColor: '#a00',
        color: '#fff',
    },
    0.75: {
        backgroundColor: '#ff0',
        color: '#000',
    },
    1: {
        backgroundColor: '#ccc',
        color: '#000',
    },
    1.25: {
        backgroundColor: '#0f0',
        color: '#000',
    },
    1.75: {
        backgroundColor: '#070',
        color: '#fff',
    },
};

const handleAutoSort = async () => {
    await toWorker('autoSortRoster');

    realtimeUpdate(["playerMovement"]);
};

const handleRelease = async p => {
    // If a player was just drafted by his current team and the regular season hasn't started, then he can be released without paying anything
    const justDrafted = p.tid === p.draft.tid && ((p.draft.year === g.season && g.phase >= g.PHASE.DRAFT) || (p.draft.year === g.season - 1 && g.phase < g.PHASE.REGULAR_SEASON));

    let releaseMessage;
    if (justDrafted) {
        releaseMessage = `Are you sure you want to release ${p.name}?  He will become a free agent and no longer take up a roster spot on your team. Because you just drafted him and the regular season has not started yet, you will not have to pay his contract.`;
    } else {
        releaseMessage = `Are you sure you want to release ${p.name}?  He will become a free agent and no longer take up a roster spot on your team, but you will still have to pay his salary (and have it count against the salary cap) until his contract expires in ${p.contract.exp}.`;
    }

    if (window.confirm(releaseMessage)) {
        const errorMsg = await toWorker('releasePlayer', p.pid, justDrafted);
        if (errorMsg) {
            logEvent({
                type: 'error',
                text: errorMsg,
                saveToDb: false,
            });
        } else {
            realtimeUpdate(["playerMovement"]);
        }
    }
};

const handlePtChange = async (p, event) => {
    const ptModifier = parseFloat(event.target.value);

    if (isNaN(ptModifier)) {
        return;
    }

    // NEVER UPDATE AI TEAMS
    // This shouldn't be necessary, but just in case...
    if (p.tid !== g.userTid) {
        return;
    }

    await toWorker('updatePlayingTime', p.pid, ptModifier);

    realtimeUpdate(["playerMovement"]);
};

const PlayingTime = ({p}) => {
    const ptModifiers = [
        {text: "0", ptModifier: "0"},
        {text: "-", ptModifier: "0.75"},
        {text: " ", ptModifier: "1"},
        {text: "+", ptModifier: "1.25"},
        {text: "++", ptModifier: "1.75"},
    ];

    return <select
        className="form-control pt-modifier-select"
        value={p.ptModifier}
        onChange={event => handlePtChange(p, event)}
        style={ptStyles[String(p.ptModifier)]}
    >
        {ptModifiers.map(({text, ptModifier}) => {
            return <option key={ptModifier} value={ptModifier}>{text}</option>;
        })}
    </select>;
};

PlayingTime.propTypes = {
    p: React.PropTypes.object.isRequired,
};

const ReorderHandle = SortableHandle(({i, pid, selectedPid, developmentSlots}) => {
    let backgroundColor = 'rgb(91, 192, 222)';
    if (selectedPid === pid) {
        backgroundColor = '#d9534f';
    } else if (selectedPid !== undefined) {
        if (i <= 4) {
            backgroundColor = 'rgba(66, 139, 202, 0.6)';
        } else {
            backgroundColor = 'rgba(91, 192, 222, 0.6)';
        }
    } else if (i <= 4) {
        backgroundColor = 'rgb(66, 139, 202)';
    }

    if(selectedPid===undefined&&Development.slot(i,developmentSlots)==='development')backgroundColor='#b68b38';
    return <td className="roster-handle" title={Development.slot(i,developmentSlots)} style={{backgroundColor}} />;
});

ReorderHandle.propTypes = {
    i: React.PropTypes.number.isRequired,
    pid: React.PropTypes.number.isRequired,
    selectedPid: React.PropTypes.number,
};

const RosterRow = SortableElement(clickable(props => {
    const {clicked, editable, i, p, season, selectedPid, showTradeFor, toggleClicked, developmentSlots, developmentEnabled} = props;
    const development=developmentEnabled&&season===g.season&&Development.slot(i,developmentSlots)==='development';
    return <tr
        key={p.pid}
        className={classNames({separator: i === 4, warning: clicked, "rb-roster-starter":season===g.season&&i<5})}
        data-pid={p.pid}
        style={development?{boxShadow:'inset 3px 0 #b68b38'}:undefined}
    >
        {editable ? <ReorderHandle i={i} pid={p.pid} selectedPid={selectedPid} developmentSlots={developmentSlots} /> : null}

        <td onClick={toggleClicked}>
            <PlayerIdentity p={p}/>{developmentEnabled&&season===g.season?<small className={Health.fatigue(p.studioHealth)>=45?'text-warning':'text-muted'}>{Health.status(p.studioHealth)} · {Health.fatigue(p.studioHealth)}/100{Health.readinessPenalty(p)>0?' · −'+Health.readinessPenalty(p)+' readiness':''}</small>:null}{development?<small style={{color:'inherit',borderBottom:'2px solid #b68b38'}}>Development · 65%</small>:null}
        </td>
        <td onClick={toggleClicked}>{p.ratings.pos}</td>
        <td onClick={toggleClicked}>{p.age}</td>
        <td onClick={toggleClicked}>{p.born.loc}</td>
        <td onClick={toggleClicked}>{p.stats.yearsWithTeam}</td>
        <td onClick={toggleClicked}>{p.ratings.MMR}</td>
        <td onClick={toggleClicked}>
            <RatingWithChange change={p.ratings.dovr}>{p.ratings.ovr}</RatingWithChange>
        </td>
        <td onClick={toggleClicked}>
            <RatingWithChange change={p.ratings.dpot}>{p.ratings.pot}</RatingWithChange>
        </td>
        {season === g.season ? <td>
            {helpers.formatCurrency(p.contract.amount, 'K')} thru {p.contract.exp}
        </td> : null}
        <td onClick={toggleClicked}>{p.stats.gp}</td>
        <td onClick={toggleClicked}>{p.stats.min.toFixed(1)}</td>
        <td onClick={toggleClicked}>{p.stats.kda.toFixed(1)}</td>
        <td onClick={toggleClicked}>{p.stats.trb.toFixed(1)}</td>
        {editable ? <td onClick={toggleClicked}>
            <button
                className="btn btn-default btn-xs"
                disabled={!p.canRelease}
                onClick={() => handleRelease(p)}
            >
                Release
            </button>
        </td> : null}
        {showTradeFor ? <td onClick={toggleClicked} title={p.untradableMsg}>
            <button
                className="btn btn-default btn-xs"
                disabled={p.untradable}
                onClick={() => toWorker('actions.tradeFor', {pid: p.pid})}
            >Transfer</button>
        </td> : null}
        <td onClick={toggleClicked}>{p.ratings.languagesGrouped}</td>
        <td onClick={toggleClicked}>{p.born.country}</td>
    </tr>;
}));

RosterRow.propTypes = {
    editable: React.PropTypes.bool.isRequired,
    i: React.PropTypes.number.isRequired,
    p: React.PropTypes.object.isRequired,
    season: React.PropTypes.number.isRequired,
    selectedPid: React.PropTypes.number,
    showTradeFor: React.PropTypes.bool.isRequired,
};

const TBody = SortableContainer(({editable, players, season, selectedPid, showTradeFor, developmentSlots, developmentEnabled}) => {
    return <tbody id="roster-tbody">
        {players.map((p, i) => {
            return <RosterRow
                key={p.pid}
                editable={editable}
                i={i}
                index={i}
                p={p}
                season={season}
                selectedPid={selectedPid}
                showTradeFor={showTradeFor}
                developmentSlots={developmentSlots}
                developmentEnabled={developmentEnabled}
            />;
        })}
    </tbody>;
});

TBody.propTypes = {
    editable: React.PropTypes.bool.isRequired,
    players: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    season: React.PropTypes.number.isRequired,
    selectedPid: React.PropTypes.number,
    showTradeFor: React.PropTypes.bool.isRequired,
};

// Ideally, this function wouldn't be necessary https://github.com/clauderic/react-sortable-hoc/issues/175
const onSortStart = ({clonedNode, node}) => {
    if (!clonedNode || !node) return;
    const clonedChildren = clonedNode.childNodes;
    const children = node.childNodes;
    for (let i = 0; i < children.length; i++) {
        clonedChildren[i].style.padding = '5px';
        clonedChildren[i].style.width = `${children[i].offsetWidth}px`;
    }
};

const coachColumns=[['tactical','Tactics'],['drafting','Drafting'],['adaptability','Adaptability'],['development','Development'],['manManagement','Management'],['scouting','Scouting'],['financial','Finance'],['discipline','Discipline']];
class CoachMarket extends React.Component {
    constructor(props){super(props);this.state={filter:'available',query:'',sort:'tactical',descending:true,selected:null};}
    render(){
        const {coaches,season,clubNames={}}=this.props,{filter,query,sort,descending,selected}=this.state;
        const rows=coaches.filter(c=>(filter==='all'||(filter==='available'?c.tid==null&&c.availableYear<=season&&c.age<70:c.tid!=null))&&[c.name,c.region,c.style,c.clubName].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>{const x=a[sort],y=b[sort];return (descending?-1:1)*(typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??'')))||a.id.localeCompare(b.id);});
        const profile=coaches.find(c=>c.id===selected);
        return <section className="rb-panel"><div className="rb-section-head"><h2>Coaching market</h2><small>{rows.length} coaches</small></div><div className="rb-form-strip"><select aria-label="Employment status" className="form-control" value={filter} onChange={e=>this.setState({filter:e.target.value})}><option value="available">Available</option><option value="employed">Employed</option><option value="all">All coaches</option></select><input className="form-control" aria-label="Search coaches" placeholder="Name, region, club or style" value={query} onChange={e=>this.setState({query:e.target.value})}/></div>
        <div className="table-responsive"><table className="table table-striped table-condensed"><thead><tr>{[['name','Coach'],['age','Age'],['region','Region'],...coachColumns].map(([k,label])=><th key={k}><button className="btn btn-link btn-xs" onClick={()=>this.setState({sort:k,descending:sort===k?!descending:k!=='name'&&k!=='region'})}>{label}{sort===k?(descending?' ↓':' ↑'):''}</button></th>)}<th>Status / club</th><th>Annual salary</th><th>Expires</th></tr></thead><tbody>{rows.length===0?<tr><td colSpan={14}>No coaches match your filters.</td></tr>:null}{rows.map(c=><tr key={c.id}><td><button className="btn btn-link btn-xs" onClick={()=>this.setState({selected:c.id})}>{c.name}</button></td><td>{c.age}</td><td>{c.region||'—'}</td>{coachColumns.map(([k])=><td key={k}>{c[k]??'—'}</td>)}<td>{c.tid!=null?(c.clubName||'Employed'):c.age>=70?'Inactive':c.availableYear>season?'Available '+c.availableYear:'Available'}</td><td>{c.contract?helpers.formatCurrency(c.contract.salary/1000,'K'):'—'}</td><td>{c.contract?.end??'—'}</td></tr>)}</tbody></table></div>
        {profile?<section className="rb-panel"><div className="rb-section-head"><h2>{profile.name}</h2><button className="btn btn-default btn-xs" onClick={()=>this.setState({selected:null})}>Close</button></div><p>{profile.origin} · Age {profile.age} · {profile.style} · {profile.dismissals} dismissals</p><div className="rb-metrics">{coachColumns.map(([k,label])=><Metric key={k} label={label} value={profile[k]??'—'}/>)}</div>{profile.contract?<p>Contract: {profile.contract.start}–{profile.contract.end} · {helpers.formatCurrency(profile.contract.salary/1000,'K')} annually</p>:<p>No active contract.</p>}<h3>Appointments</h3>{profile.appointments.map((a,i)=><div key={i} className="rb-stat-line"><span>{clubNames[a.tid]||'Club #'+a.tid} · {a.start}–{a.end??'Present'}</span><span>{a.reason||'Active'}</span></div>)}<h3>Board reviews</h3>{profile.reviews.slice().reverse().map((r,i)=><div key={i} className="rb-stat-line"><span>{r.year} · {clubNames[r.tid]||'Club #'+r.tid}</span><span>{r.score??'—'}/100 · {r.provisional?'Provisional':r.dismissed?'Dismissed':'Reviewed'}</span></div>)}</section>:null}</section>;
    }
}

class Roster extends React.Component {
    constructor(props) {
        super(props);
        this.state = {
            selectedPid: undefined,
            sortedPids: undefined,
        };

        this.handleReorderDrag = this.handleReorderDrag.bind(this);
    }

    async handleReorderDrag({oldIndex, newIndex}) {
        const pids = this.props.players.map((p) => p.pid);
        const sortedPids = arrayMove(pids, oldIndex, newIndex);
        this.setState({
            sortedPids,
        });
        await toWorker('reorderRosterDrag', sortedPids);
        realtimeUpdate(['playerMovement']);
    }

    componentWillReceiveProps() {
        this.setState({
            sortedPids: undefined,
        });
    }

    render() {
        const {abbrev, editable, payroll, players, salaryCap, season, showTradeFor, t, godMode, maxRosterSize, developmentEnabled=false, developmentSlots=0, coachingBudget=0, organizationPlan=null,headCoach=null,trainingPlan='balanced',gamesInProgress=false} = this.props;

        setTitle(`${t.region} Roster - ${season}`);

        const logoStyle = {};
        if (t.imgURL) {
            logoStyle.display = "inline";
            logoStyle.backgroundImage = `url('${t.imgURL}')`;
        }

        const countryStyle = {};
        if (t.imgURLCountry) {
            countryStyle.display = "inline";
            countryStyle.backgroundImage = `url('${t.imgURLCountry}')`;
        }

        // Use the result of drag and drop to sort players, before the "official" order comes back as props
        let playersSorted;
        if (this.state.sortedPids !== undefined) {
            playersSorted = this.state.sortedPids.map((pid) => {
                return players.find((p) => p.pid === pid);
            }).filter(Boolean);
            if(playersSorted.length!==players.length)playersSorted=players;
        } else {
            playersSorted = players;
        }

        const current=season===g.season;
        const market=current&&Array.isArray(this.props.coachMarket);
        if(market&&this.state.showCoachMarket)return <div className="rb-management"><button className="btn btn-default" onClick={()=>this.setState({showCoachMarket:false})}>Back to roster</button><CoachMarket coaches={this.props.coachMarket} season={season} clubNames={this.props.coachClubNames}/></div>;
        const home=t.studioHomeCountry;
        const starterCount=playersSorted.slice(0,5).filter(p=>p.born?.loc===t.country).length;
        return <div className="rb-management rb-roster-workspace">
            <WorkspaceHeader kicker={'ORGANIZATION · '+season} title={t.region+' roster'} description={[t.country,home,t.studioLanguage].filter(Boolean).join(' · ')} tid={t.tid} abbrev={abbrev} team={t} actions={<Dropdown view="roster" fields={['teams','seasons']} values={[abbrev,season]}/>}/>
            <nav className="rb-market-nav" aria-label="Organization pages">{[['team_finances','Finances'],['game_log','Match reports'],['team_history','History'],['transactions','Transactions'],['player_stats','Player stats'],['player_ratings','Player ratings']].map(([path,label])=><a key={path} href={helpers.leagueUrl(['game_log','player_stats','player_ratings'].includes(path)?[path,abbrev,season]:[path,abbrev])}>{label}</a>)}{current&&t.tid===g.userTid?<a href={helpers.leagueUrl(['god_mode2'])}>Coaching & tactics</a>:null}{market?<button className="btn btn-link" onClick={()=>this.setState({showCoachMarket:true})}>Coaching market</button>:null}{godMode?<a href={helpers.leagueUrl(['edit_team_info'])}>Edit organizations</a>:null}</nav>
            <div className="rb-metrics"><Metric label="Roster size" value={players.length} detail={current?Math.max(0,maxRosterSize-players.length)+' open places':'Recorded season players'}/><Metric label="Eligibility region" value={t.country||'—'}/>{current?<Metric label="Local starters" value={starterCount+'/'+Math.min(5,playersSorted.length)} detail="Current ordered lineup"/>:null}{current?<Metric label="Annual payroll" value={helpers.formatCurrency(payroll,'K')}/>:null}</div>
            <section className="rb-panel rb-profile-section"><div className="rb-section-head"><h2>Season record</h2><a href={helpers.leagueUrl(['team_history',abbrev])}>Club history ↗</a></div><div className="rb-form-strip"><span className="rb-role">{g.bothSplits?'Spring '+(t.seasonAttrs?.wonSpring??'—')+'–'+(t.seasonAttrs?.lostSpring??'—'):'Season '+(t.seasonAttrs?.wonSummer??t.seasonAttrs?.won??'—')+'–'+(t.seasonAttrs?.lostSummer??t.seasonAttrs?.lost??'—')}</span>{g.bothSplits?<span className="rb-role">Summer {t.seasonAttrs?.wonSummer??'—'}–{t.seasonAttrs?.lostSummer??'—'}</span>:null}</div></section>
            {current&&developmentEnabled?<section className="rb-panel"><div className="rb-section-head"><h2>Training &amp; recovery</h2><span className="small">{playersSorted.filter(p=>Health.fatigue(p.studioHealth)>=45).length} fatigued</span></div><p className="small text-muted">Change training intensity between matchdays. Recovery reduces workload; intensive practice increases development exposure and health risk.</p><div className="btn-group" role="group" aria-label="Training intensity">{Object.entries(Health.plans).map(([key,plan])=><button key={key} type="button" className={'btn '+(key===trainingPlan?'btn-primary':'btn-default')} aria-pressed={key===trainingPlan} disabled={!editable||gamesInProgress||this.state.trainingBusy} onClick={async()=>{this.setState({trainingBusy:true});try{await toWorker('saveTeamTrainingPlan',{tid:t.tid,plan:key});await realtimeUpdate(['playerMovement']);}catch(e){logEvent({type:'error',text:String(e.message||e),saveToDb:false});}finally{this.setState({trainingBusy:false});}}}>{plan.label}</button>)}</div><p className="small">Selected: {Health.plans[Health.readPlan(trainingPlan)].label} · practice credit {Math.round(100*Health.plans[Health.readPlan(trainingPlan)].credit)}%</p></section>:null}
            {current?<section className="rb-panel rb-lineup"><div className="rb-section-head"><h2>Starting five</h2>{editable?<a href={helpers.leagueUrl(['free_agents'])}>Recruitment ↗</a>:null}</div><StarterCards players={playersSorted} region={t.country}/></section>:null}
            {current&&headCoach?<section className="rb-panel"><div className="rb-section-head"><h2>Head coach</h2><small>Coaching staff</small></div>{headCoach.user?<p>You oversee this organization directly.</p>:headCoach.current?<div><button className="btn btn-link" onClick={()=>this.setState({showCoachMarket:true})}>{headCoach.current.name}</button> <small className="text-muted">{headCoach.current.origin} · Appointed {headCoach.current.appointments.at(-1)?.start}</small><div className="rb-metrics"><Metric label="Board confidence" value={(headCoach.current.board?.confidence??65)+'/100'}/><Metric label="Tactics" value={headCoach.current.tactical}/><Metric label="Development" value={headCoach.current.development}/><Metric label="Finance" value={headCoach.current.financial}/>{headCoach.current.contract?<Metric label="Annual salary" value={helpers.formatCurrency(headCoach.current.contract.salary/1000,'K')} detail={'Through '+headCoach.current.contract.end}/>:null}</div>{headCoach.current.board?.objective?<p>Mandate: {headCoach.current.board.objective.mandate} · Win target {Math.round(headCoach.current.board.objective.winTarget*100)}% · Margin {Math.round(headCoach.current.board.objective.marginTarget*100)}% · Youth target {headCoach.current.board.objective.youthTarget}</p>:null}{headCoach.current.reviews.length?<p>Last review: {headCoach.current.reviews.at(-1).score??'Not recorded'}/100</p>:null}</div>:<p>Head coach vacancy — the board will appoint a replacement at the next hiring window.</p>}{headCoach.history.map((a,i)=><div className="rb-stat-line" key={a.id+':'+i}><span>{a.name} ({a.start}–{a.end})</span><span>{a.reason}</span></div>)}</section>:null}
            {current&&organizationPlan?<section className="rb-panel"><div className="rb-section-head"><h2>Organization strategy</h2><small>{organizationPlan.strategy==="rebuilding"?"Building for the future":"Competing now"}</small></div><div className="rb-form-strip"><span className="rb-role">{organizationPlan.enabled?"Active coaching plan":"Neutral match plan"}</span>{organizationPlan.enabled&&organizationPlan.planId?<span className="rb-role">{({balanced:"Balanced",pressure:"Mid-jungle pressure",control:"Objective control",scaling:"Scaling carries",skirmish:"Skirmishing",top:"Top-side pressure",retained:"Custom plan"})[organizationPlan.planId]||"Custom plan"}</span>:null}{organizationPlan.enabled&&organizationPlan.tactics?Object.entries(organizationPlan.tactics).map(([k,v])=><span key={k} className="rb-role">{k} {v}/10</span>):null}</div></section>:null}
            {current&&developmentEnabled?<section className="rb-panel rb-lineup"><div className="rb-section-head"><h2>Development roster</h2><a href={helpers.leagueUrl(['team_finances',abbrev])}>Coaching budget ↗</a></div><div className="rb-form-strip"><span className="rb-role">{Math.min(developmentSlots,Math.max(0,playersSorted.length-5))}/{developmentSlots} assigned</span><span className="rb-role">65% training</span><span className="rb-role">Reserves: 35%</span></div>{developmentSlots>0?<div className="rb-starter-grid" style={{marginTop:12}}>{Array.from({length:developmentSlots},(_,i)=>{const p=playersSorted[5+i];return <div key={i} className="rb-starter-card" style={{borderTop:'3px solid #b68b38'}}><div className="rb-starter-top"><span>DEV {i+1}</span><small>65% training</small></div>{p?<div><PlayerIdentity p={p} region={t.country}/><div className="rb-starter-values"><span>POS <b>{p.ratings?.pos}</b></span><span>OVR <b>{p.ratings?.ovr??'—'}</b></span><span>POT <b>{p.ratings?.pot??'—'}</b></span></div></div>:<p className="text-muted">Open development position</p>}</div>;})}</div>:<p className="text-muted">No development positions funded.</p>}<p className="small text-muted" style={{marginTop:10}}>{developmentSlots<Math.min(4,Math.max(0,maxRosterSize-5))?'Next slot at '+helpers.formatCurrency(Development.thresholds[developmentSlots]/1000,'K')+' annual coaching budget. ':'Development capacity at its current limit. '}{editable?'Drag contracted players below the starting five to assign training. ':'Positions are assigned by roster order.'} Development positions count toward the normal roster limit.</p></section>:null}
            <section className="rb-panel"><div className="rb-section-head"><h2>{current?'Full roster & lineup order':'Historical roster'}</h2>{editable?<button className="btn btn-default" onClick={handleAutoSort}>Auto sort roster</button>:null}</div>
            {editable?<p className="small text-muted">Tip: Drag rows to assign the starting five{developmentEnabled?', gold development rows, and reserves':', followed by reserves'}.</p>:null}
            <div className="table-responsive">
                <table className="table table-striped table-condensed table-hover rb-roster-table">
                    <thead>
                        <tr>
                            {editable ? <th /> : null}
                            <th>Player</th>
                            <th title="Position">Pos</th>
                            <th>Age</th>
                            <th>Eligibility</th>
                            <th title="Years With Team">YWT</th>
							<th title="Ranked Match Making Rating">MMR</th>
                            <th title="Overall Rating">Ovr</th>
                            <th title="Potential Rating">Pot</th>
                            {season === g.season ? <th>Contract</th> : null}
                            <th title="Games Played">GP</th>
                            <th title="Minutes Per Game">Min</th>
							<th title="(Kills + Assists) / Deaths">KDA</th>
							<th title="Gold in thousands">G(k)</th>
                            {editable ? <th>Release <HelpPopover placement="left" title="Release Player">
                                <p>To free up a roster spot, you can release a player from your team. You will still have to pay his salary (and have it count against the salary cap) until his contract expires (you can view your released players' contracts in your <a href={helpers.leagueUrl(["team_finances"])}>Team Finances</a>).</p>
                                <p>Newly drafted players may be released without a salary charge before the season starts.</p>
                            </HelpPopover></th> : null}
                            {showTradeFor ? <th>Trade For</th> : null}
							<th title="Languages Fluent In">Languages</th>
							<th title="Country Born">Country</th>
                        </tr>
                    </thead>
                    <TBody
                        players={playersSorted}
                        developmentSlots={developmentSlots}
                        developmentEnabled={developmentEnabled}
                        editable={editable}
                        onSortEnd={this.handleReorderDrag}
                        onSortStart={onSortStart}
                        season={season}
                        selectedPid={this.state.selectedPid}
                        showTradeFor={showTradeFor}
                        transitionDuration={0}
                        useDragHandle
                    />
                </table>
            </div></section>
        </div>;
    }
}

Roster.propTypes = {
    abbrev: React.PropTypes.string.isRequired,
    editable: React.PropTypes.bool.isRequired,
    payroll: React.PropTypes.number,
    players: React.PropTypes.arrayOf(React.PropTypes.object).isRequired,
    salaryCap: React.PropTypes.number.isRequired,
    season: React.PropTypes.number.isRequired,
    showTradeFor: React.PropTypes.bool.isRequired,
    t: React.PropTypes.object.isRequired,
    godMode: React.PropTypes.bool.isRequired,
    maxRosterSize: React.PropTypes.number.isRequired,
};

export default Roster;
