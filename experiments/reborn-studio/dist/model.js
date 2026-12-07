/* Studio keeps the game calendar and roster in their native import formats. */
const Engine=StudioEngine,Presets=StudioPresets,Compiler=StudioCompiler,Suite=StudioSuite,Live=StudioLiveTournament,Tournament=StudioTournament,Roster=StudioRoster;
const copy=structuredClone;
function requireValue(value,msg){if(!value)throw Error(msg);}
function workspace(calendar,database=null,preset=null,options={}){return {kind:'reborn-studio-workspace',version:1,calendar,database,preset,options:{startingSeason:2026,seed:222,fillReserves:true,freeAgentsPerRegion:5,...options},layout:{},legacy:null};}
function starter(){
 const calendar=Presets.make('na-modern'),graph=Suite.templates()[0];
 calendar.version=Engine.VERSION;calendar.name='North American Circuit';calendar.profiles[0].name='Summer circuit';graph.name='Championship bracket';
 ['Semifinal A','Semifinal B','Grand final','Third place'].forEach((n,i)=>graph.matches[i].name=n);
 const rule=calendar.profiles[0].nodes.find(n=>n.replaceNative).extraTournament;
 Object.assign(rule,{name:'Summer Championship',selection:{scope:'all',limit:4,perConference:0},plan:{version:1,stages:[Suite.stage(graph)]},prizes:[100,50,25,10]});
 return workspace(calendar,Compiler.fill(Compiler.singleDraft()),'na-modern');
}
function loadPreset(id){
 if(id==='starter')return starter();if(id==='na-academy')return academyStart();
 const pt=Presets.presets.find(p=>p.id===id);requireValue(pt,'Unknown preset');
 let db=null;
 if(pt.teams===10)db=Compiler.fill(Compiler.singleDraft(pt.typeid===-1?'EU':'NA'));
 if(pt.teams===57)db=Compiler.template('gauntlets').database;
 if(pt.teams===116)db=Compiler.template('general-worlds').database;
 return workspace(Presets.make(id),db,id,{startingSeason:pt.startYear||2026});
}
function validateDraft(w){
 requireValue(w.version===1&&w.layout&&typeof w.layout==='object'&&w.options&&Number.isInteger(w.options.startingSeason)&&typeof w.calendar?.name==='string'&&Array.isArray(w.calendar.profiles)&&w.calendar.profiles.length>0&&w.calendar.profiles.length<=64,'Invalid Studio workspace');
 for(const p of w.calendar.profiles){
  requireValue(['single','double'].includes(p.mode)&&typeof p.name==='string'&&Array.isArray(p.nodes)&&p.nodes.length<=40&&p.nodes.length&&Array.isArray(p.edges),'Invalid calendar profile');
  for(const n of p.nodes){requireValue(typeof n.id==='string'&&Number.isFinite(n.x)&&Number.isFinite(n.y)&&Object.hasOwn(Engine.titles,n.type),'Invalid calendar node');
   if(n.extraTournament){const r=n.extraTournament;requireValue(typeof r.name==='string'&&r.selection&&r.plan?.stages?.length&&r.plan.stages.length<=12,'Invalid competition');for(const s of r.plan.stages){requireValue(s&&Tournament.formats.includes(s.type),'Invalid stage format');if(s.type==='graph')Suite.draftShape(s.graph);}}
  }
 }
 if(w.database)Roster.validate(w.database);if(w.legacy?.bracket)Suite.draftShape(w.legacy.bracket);
 return w;
}
function importStudio(data,active){
 requireValue(data&&typeof data==='object','Choose a Studio JSON document.');
 if(data.kind==='reborn-studio-workspace')return validateDraft(data);
 if(data.kind===Compiler.kind){Compiler.compile(data);const opts={};for(const k of ['startingSeason','seed','fillReserves','freeAgentsPerRegion','regionalPolicyEras'])if(data[k]!==undefined)opts[k]=data[k];return workspace(data.studioProject,data.database,null,opts);}
 if(data.kind==='mobagm-suite'){requireValue([1,2,3].includes(data.version),'Unsupported Studio suite');Engine.assertProject(data.calendar);Suite.validateTopology(data.topology);Suite.draftShape(data.bracket);return {...workspace(data.calendar),legacy:data};}
 if(data.kind==='mobagm-starting-database'){Roster.validate(data);return {...copy(active),database:data};}
 if(data.profiles)return workspace(Engine.assertProject(data));
 throw Error('Choose a workspace, calendar, starting database, compiled start or Studio suite.');
}
function projectTeams(w,p){
 if(w.database){const s=databaseShape(w.database)||{regions:[...regionTotals(w.database).keys()]},t=w.database.teams.map(x=>{const cid=Math.min(s.wildcard?5:999,s.regions.indexOf(x.country));return {...x,cid,did:cid};});return StudioEcosystem.projectTeams(p.leagueDesign,t);}
 if(p.leagueDesign)return Suite.previewTeams(p.leagueDesign);
 if(w.preset)return Presets.sampleTeams(w.preset);
 if(w.legacy?.topology)return Suite.previewTeams(w.legacy.topology);
 return null;
}
function startSpec(w){requireValue(w.database,'Attach a matching starting database before exporting a compiled start.');const {startingSeason,...opts}=w.options;return Compiler.spec(w.database,w.calendar,startingSeason,opts);}
function checkWorkspace(w,includeRoster=true){
 const rows=[];const test=(name,fn)=>{try{rows.push({name,ok:true,detail:fn()});}catch(e){rows.push({name,ok:false,detail:e.message});}};
 test('Calendar graph',()=>{Engine.assertPlayable(w.calendar); const ps=w.calendar.profiles;requireValue(ps.some(p=>p.from<=w.options.startingSeason&&p.to>=w.options.startingSeason),'No era covers the starting season');return ps.length+' season profile'+(ps.length===1?'':'s');});
 test('Qualification & fixtures',()=>{
   let games=0,cups=0,missing=false;
   for(const p of w.calendar.profiles){const c=Engine.compileProfile(p),teams=projectTeams(w,p),prior=new Map();
    if(w.calendar.modularOnly)for(const s of p.mode==='double'?['Spring','Summer']:['Summer'])requireValue(c.replacements[s]&&c.stages[s.toLowerCase()]?.every(n=>n.type==='roundRobin'),'Strict calendar requires an explicit '+s+' schedule and championship');
    if(!teams){missing=true;continue;}
    const winter=Engine.compileWinter(p,teams);if(winter){games+=winter.schedule.fixtures.length;cups+=winter.regional.length+1;}
    for(const split of p.mode==='double'?['Spring','Summer']:['Summer']){
     games+=Engine.generate(c.stages[split.toLowerCase()],teams)?.fixtures.length||0;
     for(const rule of [...c.preCompetitions[split],...c.competitions[split]]){const state=Live.preflight(rule,teams,{year:Math.max(p.from,w.options.startingSeason),split,archive:[]},prior),st=rule.plan.stages;prior.set(Live.identity(rule),{type:st.at(-1).type,finalEntrants:st.length===1?state.teams.length:st.at(-2).advance});cups++;}
    }
   }return missing?'Roster-dependent checks need a matching starting database.':games+' regular-season fixtures · '+cups+' competition'+(cups===1?'':'s');
 });
 if(w.database&&includeRoster)test('New Career compilation',()=>{const c=Compiler.compile(startSpec(w));return c.teams.length+' clubs · '+c.players.length+' compiled players';});
 return rows;
}
function exportGame(w,kind){const errors=checkWorkspace(w,kind==='start').filter(q=>!q.ok);requireValue(!errors.length,errors.map(q=>q.detail).join(' · '));return kind==='start'?startSpec(w):w.calendar;}
