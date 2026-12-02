import React from 'react';
import OverlayTrigger from 'react-bootstrap/lib/OverlayTrigger';
import Popover from 'react-bootstrap/lib/Popover';
import {toWorker} from '../util';
import Scouting from '../util/scoutingRatings.cjs';

const colorRating=(value,overall=false)=>{
    if(!Number.isFinite(value))return 'text-muted';
    const cutoffs=overall?[30,45,60]:[30,60,80];
    return value<cutoffs[0]?'text-danger':value<cutoffs[1]?'text-warning':value>=cutoffs[2]?'text-success':'';
};
const Rating=({label,description,value,overall})=><div className="rb-rating-pop-row" title={description}>
    <span>{label}</span><strong className={colorRating(value,overall)}>{Number.isFinite(value)?Math.round(value):'–'}</strong>
</div>;

class RatingsStatsPopover extends React.Component {
    constructor(props){
        super(props);
        this.state={ratings:null,status:'loading'};
        this.requestId=0;
        this.loadData=this.loadData.bind(this);
    }
    componentWillUnmount(){this.requestId++;}
    async loadData(){
        const pid=this.props.pid,request=++this.requestId;
        this.setState({ratings:null,status:'loading'});
        try{
            const p=await toWorker('ratingsStatsPopoverInfo',pid);
            if(request===this.requestId&&pid===this.props.pid)this.setState({ratings:p?.ratings||null,status:p?.ratings?'ready':'unavailable'});
        }catch(e){
            if(request===this.requestId&&pid===this.props.pid)this.setState({ratings:null,status:'unavailable'});
        }
    }
    render(){
        const {ratings,status}=this.state;
        const hover=typeof window!=='undefined'&&window.matchMedia&&window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        const overlay=<Popover id={`ratings-pop-${this.props.pid}`} className="rb-rating-popover">
            <div className="rb-rating-pop-content">
                <div className="rb-rating-pop-heading"><strong>Scouting profile</strong><small>Current estimates · 0–100</small></div>
                {ratings?<div>
                    <div className="rb-rating-pop-summary">{['ovr','pot'].map(key=><Rating key={key} {...Scouting.summary[key]} value={ratings[key]} overall/>)}</div>
                    <div className="rb-rating-pop-grid">{Scouting.groups.map(group=><div key={group.label}><h4>{group.label}</h4>{group.fields.map(([key,,label,description])=><Rating key={key} label={label} description={description} value={ratings[key]}/>)}</div>)}</div>
                </div>:<p className="small text-muted" role="status">{status==='loading'?'Loading ratings…':'Current ratings unavailable.'}</p>}
            </div>
        </Popover>;
        return <OverlayTrigger onEnter={this.loadData} overlay={overlay} placement="bottom" rootClose trigger={hover?['hover','focus']:'click'} delayShow={hover?180:0}>
            <button type="button" className="rb-rating-trigger" data-no-row-highlight="true" title="View current player ratings" aria-label="View current player ratings" onClick={e=>e.stopPropagation()}><span className="glyphicon glyphicon-stats" aria-hidden="true"/></button>
        </OverlayTrigger>;
    }
}
RatingsStatsPopover.propTypes={pid:React.PropTypes.number.isRequired};
export default RatingsStatsPopover;
