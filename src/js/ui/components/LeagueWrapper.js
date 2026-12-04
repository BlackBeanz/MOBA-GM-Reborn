import React from 'react';
import {g,helpers} from '../../common';
import Navigation from './renaissance.cjs';
import {toWorker} from '../util';

const Glyph = ({name}) => <span className={`glyphicon glyphicon-${name}`} aria-hidden="true" />;
const NavLink = ({entry,pageId,onClick,short}) => {
    const [id,label,path,icon]=entry;
    const winter=typeof window!=='undefined'&&/\/winter_championships\/?$/.test(window.location.pathname);
    const selected=id==='winterChampionships'?winter:id==='studioCompetitions'&&winter?false:Navigation.active(id,pageId);
    return <a className={`rb-nav-link${selected?' is-active':''}`} aria-current={selected?'page':undefined}
        href={path?helpers.leagueUrl(path):'/studio/index.html'} target={path?undefined:'_blank'} rel={path?undefined:'noopener noreferrer'} onClick={onClick}>
        <Glyph name={icon}/><span>{short||label}</span>{!path?<span className="rb-external" aria-hidden="true">↗</span>:null}
    </a>;
};
class LeagueWrapper extends React.Component {
    constructor(props) {
        super(props);
        this.state={open:false,query:''};
        this.close=this.close.bind(this);
        this.keydown=this.keydown.bind(this);
    }
    componentDidMount(){document.addEventListener('keydown',this.keydown);}
    componentWillUnmount(){document.removeEventListener('keydown',this.keydown);}
    componentWillReceiveProps(next){if(next.pageId!==this.props.pageId||next.lid!==this.props.lid)this.close();}
    keydown(event){if(event.key==='Escape'&&this.state.open){this.close();if(this.moreButton)this.moreButton.focus();}}
    close(){this.setState({open:false,query:''});}
    render(){
        const {children,bothSplits,pageId,popup,godMode}=this.props;
        if(popup)return <div id="screenshot-league" className="rb-popup-content p402_premium">{children}</div>;
        const winter=Navigation.winterEnabled(g.studioProject,g.season);
        const groups=Navigation.searchGroups(bothSplits,this.state.query,godMode,winter);
        const entries=Navigation.visibleGroups(bothSplits,godMode,winter).reduce((all,group)=>all.concat(group[1]),[]);
        const quick=Navigation.mobile.map(id=>entries.find(e=>e[0]===id));
        const labels={leagueDashboard:'Club',roster:'Roster',freeAgents:'Market',standings:'League'};
        return <div className="rb-workspace">
            <a href="#screenshot-league" className="rb-skip" onClick={e=>{e.preventDefault();const main=document.getElementById('screenshot-league');if(main)main.focus();}}>Skip to page content</a>
            {this.state.open?<button className="rb-drawer-shade" type="button" aria-label="Close navigation" onClick={this.close}/>:null}
            <aside id="rb-navigation" className={`rb-sidebar${this.state.open?' is-open':''}`} aria-label="League navigation">
                <div className="rb-sidebar-head"><span className="rb-kicker">MANAGER WORKSPACE</span><button type="button" className="rb-drawer-close btn btn-default btn-sm" onClick={this.close} aria-label="Close navigation">×</button></div>
                <label className="sr-only" htmlFor="rb-nav-search">Find a page</label>
                <input id="rb-nav-search" className="form-control rb-nav-search" type="search" placeholder="Find a page…" value={this.state.query} onChange={e=>this.setState({query:e.target.value})}/>
                <nav>{groups.map(([group,entries])=><div className="rb-nav-group" key={group}><h2>{group}</h2>{entries.map(entry=><NavLink key={entry[0]} entry={entry} pageId={pageId} onClick={this.close}/>)}</div>)}{!groups.length?<p className="text-muted small">No matching pages.</p>:null}</nav>
                <div className="rb-sidebar-foot"><button type="button" className="btn btn-default" onClick={()=>{this.close();toWorker('actions.toolsMenu.autoPlaySeasons');}}>Auto play seasons</button><a href="/account">Achievements</a><a href="/manual">Manager guide</a><a href="/test-guide.html">Test guide &amp; feedback</a><a href="/">All careers</a></div>
            </aside>
            <main id="screenshot-league" className="rb-page p402_premium" tabIndex={-1}>{children}</main>
            <nav className="rb-mobile-nav" aria-label="Quick navigation">{quick.map(entry=><NavLink key={entry[0]} entry={entry} pageId={pageId} short={labels[entry[0]]} onClick={this.close}/>)}<button type="button" ref={el=>{this.moreButton=el;}} aria-controls="rb-navigation" aria-expanded={this.state.open} onClick={()=>this.setState(s=>({open:!s.open,query:''}))}><Glyph name="menu-hamburger"/><span>More</span></button></nav>
        </div>;
    }
}
export default LeagueWrapper;
