import React from 'react';
import PortableSave from '../../common/portableSave';
import studio from '../../../editor/engine.js';
import Setup from '../components/newLeagueSetup.cjs';
import RosterAdapter from '../../../editor/roster-adapter.js';
import {helpers} from '../../common';
import {emitter, realtimeUpdate, setTitle, toWorker} from '../util';

const choices=helpers.getGameType();
const randomTeam={tid:-1,region:'Random team',name:'',abbrev:''};
const withRandom=teams=>[randomTeam,...teams];
const labelTeam=t=>t.tid===-1?'Random team':`${t.region}${t.abbrev?' ('+t.abbrev+')':''}${t.country?' · '+t.country:''}`;
const field=(label,control,help)=> <div className="rb-setup-field"><label>{label}{control}</label>{help?<p className="small text-muted">{help}</p>:null}</div>;
const select=(value,onChange,options,disabled=false)=><select className="form-control" value={value} onChange={onChange} disabled={disabled}>{options.map(o=><option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>;

class NewLeague extends React.Component {
    constructor(props){
        super(props);
        const teams=withRandom(Setup.defaultTeams(helpers,0,0));
        this.state={format:'na-classic',typeid:0,yearid:0,startingSeason:new Date().getFullYear(),name:props.name,tid:Setup.selectedTeam(teams,props.lastSelectedTid),teams,champid:0,patchid:0,GMCoachid:0,difficulty:1,customize:'random',leagueFile:null,leagueError:null,parsing:false,randomizeRosters:false,studioProject:null,studioError:null,studioLoading:false,advanced:false,creating:false,createError:null,teamQuery:'',fitSplits:2,fitSummary:null,fitAvailable:false};
        this.handleSubmit=this.handleSubmit.bind(this);
    }
    componentWillUnmount(){this.leagueToken=null;this.studioToken=null;}
    update(key,value){this.setState({[key]:value,createError:null});}
    changeFormat(format,typeid){
        if(Setup.isCareer(this.state.leagueFile)||Setup.compiled(this.state.leagueFile))return;
        const preset=Setup.presets.find(p=>p.id===format),id=preset?preset.typeid:Number(typeid??this.state.typeid),yearid=preset?(preset.yearid||0):![3,5,6].includes(id)?0:this.state.yearid;
        const teams=withRandom(Setup.importedTeams(this.state.leagueFile||{},helpers)||Setup.presetTeams(helpers,format,id,yearid));
        this.setState({format,typeid:id,yearid,...((preset?.startYear||preset?.yearid)&&!this.state.leagueFile?{startingSeason:preset.startYear||preset.yearid}:{}),teams,tid:Setup.selectedTeam(teams,this.state.tid),teamQuery:'',createError:null});
    }
    changeYear(yearid){const teams=withRandom(Setup.importedTeams(this.state.leagueFile||{},helpers)||Setup.defaultTeams(helpers,this.state.typeid,yearid));this.setState({yearid,teams,tid:Setup.selectedTeam(teams,this.state.tid),createError:null});}
    changeSource(customize){
        this.leagueToken=null;
        const format=this.state.format==='restore'||Setup.compiled(this.state.leagueFile)?'na-classic':this.state.format, preset=Setup.presets.find(p=>p.id===format),typeid=preset?preset.typeid:this.state.typeid,yearid=preset?(preset.yearid||0):this.state.yearid;
        const teams=withRandom(Setup.presetTeams(helpers,format,typeid,yearid));
        this.setState({customize,format,typeid,yearid,fitSummary:null,fitAvailable:false,leagueFile:null,leagueError:null,parsing:false,randomizeRosters:false,teams,tid:Setup.selectedTeam(teams,this.state.tid),teamQuery:'',createError:null});
    }
    async handleFile(e){
        const file=e.target.files[0],token={};this.leagueToken=token;
        this.setState({parsing:!!file,fitSummary:null,fitAvailable:false,leagueFile:null,leagueError:null,createError:null});
        if(!file)return;
        try{
            const data=Setup.compileImport(await PortableSave.decodeLeague(file));
            if(!data||typeof data!=='object'||Array.isArray(data)||!['players','teams','gameAttributes'].some(k=>Array.isArray(data[k])))throw Error('Expected a MOBA GM league or roster JSON file (.json or .json.gz)');
            const a=Setup.savedAttrs(data),career=Setup.isCareer(data),typeid=Setup.importedType(data,this.state.typeid),yearid=Number(a.yearType??this.state.yearid);
            const imported=Setup.importedTeams(data,helpers);if(career&&!imported)throw Error('A career restore requires an export containing teams');
            const teams=withRandom(imported||Setup.presetTeams(helpers,this.state.format,typeid,yearid));
            const preset=Setup.presets.find(p=>p.id===this.state.format);
            const embedded=data.studioProject??a.studioProject;
            const format=career?'restore':embedded?'custom':preset&&preset.typeid===typeid?this.state.format:'legacy';
            if(embedded)studio.assertProject(embedded);
            if(this.leagueToken!==token)return;
            this.setState({parsing:false,fitAvailable:RosterAdapter.canConvert(data),fitSplits:imported&&new Set(imported.map(t=>t.cid)).size===1?1:2,leagueFile:data,leagueError:null,typeid,yearid,format,teams,tid:Setup.selectedTeam(teams,a.userTid??this.state.tid),startingSeason:Setup.importedYear(data)??this.state.startingSeason,champid:Number(a.champType??this.state.champid),patchid:Number(a.patchType??this.state.patchid),GMCoachid:Number(a.GMCoachType??this.state.GMCoachid),difficulty:Number(a.difficulty??this.state.difficulty),randomizeRosters:false,teamQuery:'',...(embedded&&!career?{studioProject:embedded,studioError:null}:{})});
        }catch(err){if(this.leagueToken===token)this.setState({parsing:false,leagueFile:null,leagueError:err.message||String(err)});}
    }
    async handleStudioFile(e){
        const file=e.target.files[0],token={};this.studioToken=token;
        this.setState({studioLoading:!!file,studioProject:null,studioError:null,createError:null});if(!file)return;
        try{if(file.size>2000000)throw Error('Competition project exceeds 2 MB');const p=studio.assertProject(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));if(this.studioToken===token)this.setState({studioProject:p,studioLoading:false});}
        catch(err){if(this.studioToken===token)this.setState({studioError:err.message||String(err),studioLoading:false});}
    }
    fitRoster(){try{const result=RosterAdapter.adapt(this.state.leagueFile,{year:Setup.yearFor(this.state),splits:this.state.fitSplits});const teams=withRandom(Setup.importedTeams(result.file,helpers));this.setState({leagueFile:result.file,teams,format:'custom',typeid:result.typeid,yearid:0,startingSeason:result.year,studioProject:result.project,studioError:null,leagueError:null,randomizeRosters:false,fitAvailable:false,fitSummary:{regions:result.regions,fixtures:result.fixtures,project:result.project},tid:Setup.selectedTeam(teams,this.state.tid),createError:null});}catch(err){this.setState({createError:err.message||String(err)});}}
    downloadProject(){try{const project=Setup.projectFor(this.state);if(!project)return;const url=URL.createObjectURL(new Blob([JSON.stringify(project,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`mobagm-${this.state.format}-calendar.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(err){this.setState({createError:err.message});}}
    async handleSubmit(e){e.preventDefault();if(this.state.creating)return;let args;try{args=Setup.payload(this.state);}catch(err){this.setState({createError:err.message});return;}this.setState({creating:true,createError:null});try{const lid=await toWorker('createLeague',...args);emitter.emit('updateTopMenu',{bothSplits:studio.seasonPlan(Setup.projectFor(this.state),args[0],Setup.runtimeType(args[4])).bothSplits});realtimeUpdate([],`/l/${lid}`);}catch(error){this.setState({creating:false,createError:error.message||String(error)});}}
    render(){
        setTitle('Create New League');
        const s=this.state,career=Setup.isCareer(s.leagueFile),disabled=s.creating||s.parsing||s.studioLoading,compiled=Setup.compiled(s.leagueFile),locked=career||compiled||disabled,preset=Setup.presets.find(p=>p.id===s.format),managed=s.teams.find(t=>t.tid===s.tid),error=Setup.validate(s),base=choices.find(c=>c.typeid===s.typeid);
        let project=null,steps=[],profile=null;try{project=Setup.projectFor(s);profile=project&&studio.eraProfile(project,Setup.yearFor(s),Setup.runtimeType(s.typeid));if(profile){steps=studio.compileProfile(profile).chain.filter(n=>['spring','summer','springPlayoffs','summerPlayoffs','competition','midseason','freeAgency'].includes(n.type)).flatMap(n=>{const label=n.type==='freeAgency'?'Offseason & free agency':studio.titles[n.type];return n.extraTournament?[...(n.type==='competition'||n.replaceNative?[]:[label]),n.extraTournament.name]:[label];});}}catch(e){}
        if(preset)steps=preset.calendar;
        const title=career?'Restore existing career':preset?preset.name:s.format==='custom'?(project?.name||'Custom competition project'):(base?.name||'Legacy format');
        const yearOptions=helpers.getYearType().filter(o=>o.yearid===0||[3,5,6].includes(s.typeid)).map(o=>[o.yearid,o.name]);
        const tierLabel=t=>{const membership=profile?.leagueDesign?.teams.find(x=>x.tid===t.tid),division=profile?.leagueDesign?.divisions.find(x=>x.did===membership?.did);return !career&&division?' · '+division.name:'';};
        const filtered=s.teams.filter(t=>t.parentTid==null).filter(t=>t.tid===-1||t.tid===s.tid||labelTeam(t).toLowerCase().includes(s.teamQuery.toLowerCase().trim()));
        const setNumber=key=>e=>this.update(key,Number(e.target.value));
        return <div className="rb-new-league">
            <header className="rb-setup-header"><div className="reborn-eyebrow">MOBA GM REBORN / NEW CAREER</div><h1>Build your league</h1><p>Choose a competition, pick your club and start managing.</p></header>
            <form onSubmit={this.handleSubmit}>
                <div className="rb-setup-layout">
                    <main className="rb-setup-main">
                        <section className="rb-setup-section"><div className="rb-setup-heading"><span>01</span><div><h2>Career source</h2><p>Start from scratch or load a roster or saved career.</p></div></div>
                            <div className="rb-setup-source"><button type="button" className={s.customize==='random'?'selected':''} aria-pressed={s.customize==='random'} disabled={s.creating} onClick={()=>this.changeSource('random')}>New career <small>Generated players</small></button><button type="button" className={s.customize==='custom-rosters'?'selected':''} aria-pressed={s.customize==='custom-rosters'} disabled={s.creating} onClick={()=>this.changeSource('custom-rosters')}>Import league file <small>Roster JSON or compressed career</small></button></div>
                            {s.customize==='custom-rosters'?<div className="rb-setup-import"><label>League file <input type="file" accept=".json,.gz,application/json,application/gzip,application/x-gzip" disabled={s.creating} onChange={e=>this.handleFile(e)}/></label>{s.parsing?<p role="status">Reading league file…</p>:null}{s.leagueError?<p role="alert" className="text-danger">{s.leagueError}</p>:null}{s.leagueFile?<p className="text-success">{career?'Career detected: saved calendar, settings and progress will be preserved.':compiled?`${s.teams.length-1} clubs · ${s.leagueFile.players.length} player identities ready. Ratings and contracts generate at creation.`:`${s.teams.length-1} teams ready. Choose a compatible format below.`}</p>:null}{!career&&!compiled?<label className="rb-setup-check"><input type="checkbox" checked={s.randomizeRosters} onChange={e=>this.update('randomizeRosters',e.target.checked)} disabled={disabled}/> Shuffle imported rosters</label>:null}</div>:null}
                            {s.fitAvailable?<div className="rb-setup-import"><h3>Fit calendar to roster</h3><p>Generate modular domestic schedules and international qualification for your actual conference sizes. This starts a new career with modern defaults; it does not resume an old simulation.</p><label>Splits {select(s.fitSplits,e=>this.update('fitSplits',Number(e.target.value)),[[1,'One split'],[2,'Spring and Summer'],[3,'Winter, Spring and Summer']],disabled)}</label><button type="button" className="btn btn-default" disabled={disabled} onClick={()=>this.fitRoster()}>Fit calendar to imported roster</button></div>:null}
                            {s.fitSummary&&s.format==='custom'&&s.studioProject===s.fitSummary.project?<div className="rb-setup-import"><h3>Fitted calendar</h3><p className="text-success">Validated for {s.teams.length-1} clubs. Review the conference fields below before creating the career.</p><div className="table-responsive"><table className="table table-condensed"><thead><tr><th>Conference</th><th>Clubs</th><th>Playoff field</th><th>Worlds seeds</th></tr></thead><tbody>{s.fitSummary.regions.map(r=><tr key={r.cid}><td>{r.name}</td><td>{r.count}</td><td>{r.playoffTeams}</td><td>{r.worldsSeeds||'—'}</td></tr>)}</tbody></table></div><p className="small text-muted">Regular-season fixtures: {Object.entries(s.fitSummary.fixtures).map(([split,n])=>split+' '+n).join(' · ')}</p></div>:null}
                        </section>
                        <section className="rb-setup-section"><div className="rb-setup-heading"><span>02</span><div><h2>Competition format</h2><p>{career?'Your saved competition rules remain unchanged.':'Choose an esports era or regional format. Historical eras use fictional clubs.'}</p></div></div>
                            {career||compiled?<div className="rb-setup-import">{project?project.name:'Original competition rules'} · Season {Setup.yearFor(s)}{compiled?' · Validated starting database':''}</div>:<div>
                                {[["Rebuilt historical eras",Setup.presets.filter(p=>p.category==="historical")],["Era-inspired calendars",Setup.presets.filter(p=>p.category==="alternate")],["Regional sandboxes",Setup.presets.filter(p=>p.category==="sandbox")],["Experimental formats",Setup.presets.filter(p=>p.category==="experimental")]].map(([heading,presets])=><div key={heading}><h3>{heading}</h3><div className="rb-setup-presets" role="group" aria-label={heading}>{presets.map(p=><button type="button" key={p.id} className={`rb-preset ${s.format===p.id?'selected':''}`} aria-pressed={s.format===p.id} disabled={disabled} onClick={()=>this.changeFormat(p.id)}><span className="rb-preset-tag">{p.regionCode} · {p.tag}</span><strong>{p.name}</strong><span className="rb-preset-meta">{p.organizations?p.organizations+' organizations / '+p.teams+' squads':p.teams+' teams'} · {p.splits===1?'One split':p.splits===3?'Three splits':'Two splits'}</span><span>{p.description}</span></button>)}</div></div>)}
                                <div className="rb-setup-source rb-setup-more"><button type="button" className={s.format==='custom'?'selected':''} aria-pressed={s.format==='custom'} disabled={disabled} onClick={()=>this.changeFormat('custom')}>Custom calendar <small>Import from Editor Studio</small></button><button type="button" className={s.format==='legacy'?'selected':''} aria-pressed={s.format==='legacy'} disabled={disabled} onClick={()=>this.changeFormat('legacy')}>Classic formats <small>Original competition formats</small></button></div>
                                {['legacy','custom'].includes(s.format)?<div className="rb-setup-grid">{field('Base league / roster',select(s.typeid,e=>this.changeFormat(s.format,e.target.value),choices.map(o=>[o.typeid,o.name]),disabled),'Choose the starting clubs and regions.')}{field('Roster era',select(s.yearid,e=>this.changeYear(Number(e.target.value)),yearOptions,disabled),'Choose a roster era independently of your starting year.')}</div>:null}
                                {s.format==='custom'?<div className="rb-setup-import"><label>Competition project <input type="file" accept=".json,application/json" disabled={disabled} onChange={e=>this.handleStudioFile(e)}/></label><p><a href="/studio/index.html" target="_blank" rel="noopener noreferrer">Open season &amp; tournament Studio ↗</a></p>{s.studioLoading?<p>Reading project…</p>:null}{s.studioProject?<p className="text-success">Loaded: {s.studioProject.name}</p>:null}{s.studioError?<p role="alert" className="text-danger">{s.studioError}</p>:null}</div>:null}
                            </div>}
                        </section>
                        <section className="rb-setup-section"><div className="rb-setup-heading"><span>03</span><div><h2>Your club</h2><p>Give your career a name and choose a team to manage.</p></div></div><div className="rb-setup-grid">
                            {field('League name',<input className="form-control" value={s.name} maxLength={100} onChange={e=>this.update('name',e.target.value)} disabled={disabled}/>)}
                            {field(career?'Saved season':'Starting season',<input className="form-control" type="number" min="1900" max="9999" value={career?Setup.yearFor(s):s.startingSeason} onChange={e=>this.update('startingSeason',e.target.value)} disabled={locked||Setup.importedYear(s.leagueFile)!==undefined}/>)}
                            {field('Find a club',<input className="form-control" type="search" placeholder="Team, abbreviation or region" value={s.teamQuery} onChange={e=>this.update('teamQuery',e.target.value)} disabled={disabled}/>)}
                            {field('Managed club',select(s.tid,setNumber('tid'),filtered.map(t=>[t.tid,labelTeam(t)+tierLabel(t)]),disabled),managed?.tid>=0&&managed.popRank?`Hype rank #${managed.popRank} of ${s.teams.length-1}`:'A random club will be assigned at creation.')}
                            {field('Difficulty',select(s.difficulty,setNumber('difficulty'),helpers.getDifficultyType().map(o=>[o.difficulty,o.name]),locked))}
                            {field('Management mode',select(s.GMCoachid,setNumber('GMCoachid'),helpers.getGMCoachType().map(o=>[o.GMCoachid,o.name]),locked))}
                        </div><button type="button" className="btn btn-default btn-sm" aria-expanded={s.advanced} disabled={disabled} onClick={()=>this.update('advanced',!s.advanced)}>{s.advanced?'Hide':'Show'} advanced simulation settings</button>{s.advanced?<div className="rb-setup-grid rb-setup-advanced">{field('Champion / hero model',select(s.champid,setNumber('champid'),helpers.getChampType().map(o=>[o.champid,o.name]),locked))}{field('Patch behavior',select(s.patchid,setNumber('patchid'),helpers.getPatchType().map(o=>[o.patchid,o.name]),locked))}</div>:null}</section>
                    </main>
                    <aside className="rb-setup-summary"><div className="reborn-eyebrow">CAREER SUMMARY</div><h2>{title}</h2><div className="rb-summary-metrics"><div><strong>{s.teams.length-1}</strong><span>Teams</span></div><div><strong>{profile?studio.splitCount(profile):Setup.runtimeType(s.typeid)>=6?2:1}</strong><span>Splits</span></div><div><strong>{Setup.yearFor(s)||'—'}</strong><span>Year</span></div></div><p><strong>Club:</strong> {managed?labelTeam(managed)+tierLabel(managed):'Random team'}</p><p><strong>Calendar:</strong> {project?'Customizable':'Classic'}</p>
                        <h3>Season flow</h3>{steps.length?<ol className="rb-setup-flow">{steps.map((step,i)=><li key={i}>{step}</li>)}</ol>:<p className="text-muted">{s.format==='custom'?'Load a compatible project to see its calendar.':'Original season calendar and championships.'}</p>}
                        {preset?.id==='global-circuit'?<p className="small text-muted">Qualify through regional championships to reach international events.</p>:null}{project?<button type="button" className="btn btn-default btn-sm" disabled={disabled} onClick={()=>this.downloadProject()}>Export calendar for Studio</button>:null}
                        <div className="rb-setup-submit"><button type="submit" className="btn btn-primary btn-lg" disabled={disabled||!!error}>{s.creating?'Creating career…':career?'Restore career':'Create career'}</button>{error?<p className="small text-muted" role="status">{error}</p>:null}{s.createError?<p className="text-danger" role="alert">{s.createError}</p>:null}</div>
                    </aside>
                </div>
            </form>
        </div>;
    }
}
NewLeague.propTypes={name:React.PropTypes.string.isRequired,lastSelectedTid:React.PropTypes.number.isRequired};
export default NewLeague;
