const knobs=[['statScale','Stat production',.5,1.5],['killRate','Kill rate',.5,1.6],['farmRate','Farm rate',.65,1.25],['durationScale','Match duration',.75,1.35],['volatility','Volatility',.6,1.6],['objectiveRate','Objective rate',.65,1.25]];
const entries=a=>a.map(x=>[x,x]);
function table(cols,rows){return '<div class="scrolltable"><table class="table"><thead><tr>'+cols.map(c=>'<th>'+e(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';}
function tournamentMenu(){
 const r=rule();requireValue(r||detached,'Add a competition to the calendar first.');
 modal('Competition tools',rowButton('simulate','','Test bracket','Run a seeded tournament with synthetic entrants.','play')+(graph()?rowButton('bracket-settings','','Bracket settings','Choose the final, number of entrants and scheduling.','bracket'):'')+(r&&!detached?rowButton('cup-settings','','Competition settings','Configure prestige, prizes and concurrent scheduling.','settings')+rowButton('qualification','','Qualification source','Choose eligible teams and their entry order.','users')+rowButton('apply-template','','Apply bracket template','Use a championship, qualifier or suite bracket.','bracket')+rowButton('add-stage','','Add stage','Append a stage to the current tournament.','plus')+rowButton('plan-data','','Tournament plan','Edit the full sequence of stages.','code'):''));
}
function simulate(){
 const b=graph(),r=rule(),plan=b?{version:1,stages:[Suite.stage(b)]}:r.plan,count=b?.entrants||r.selection.limit;let seed=doc.options.seed>>>0;
 const sim=Tournament.start(plan,Array.from({length:count},(_,tid)=>({tid,abbrev:'Seed '+(tid+1)})));
 while(!sim.finished){const m=Tournament.pending(sim)[0];requireValue(m&&sim.games<200000,'The tournament could not advance.');seed=(Math.imul(seed,1664525)+1013904223)>>>0;Tournament.record(sim,m.id,seed/4294967296<.5?m.homeTid:m.awayTid);}
 modal('Bracket test','<p class="intro">A seeded test completed with synthetic entrants.</p><div class="stats"><div><b>'+sim.games+'</b><small>Games played</small></div><div><b>'+count+'</b><small>Entrants</small></div></div>'+block('Qualified',e(sim.qualified.map(t=>'Seed '+(t+1)).join(', '))));
}
function stageEditor(){form('Add tournament stage',dropdown('Format','type',['roundRobin','singleElimination','doubleElimination','swiss','stepladder','graph'].map(k=>[k,human(k)]),'singleElimination')+field('Teams advancing','advance',1,'number','min="1" max="256" required'),f=>{const r=rule(),t=f.get('type');requireValue(r&&r.plan.stages.length<12,'Choose a competition with fewer than 12 stages');const st=t==='graph'?Suite.stage(Suite.bracket()):{type:t,bestOf:3,advance:Number(f.get('advance')),...(t==='roundRobin'?{groups:1,meetings:1}:{})};edit(()=>{doc.calendar.version=Engine.VERSION;r.plan.stages.push(st);si=r.plan.stages.length-1;selection=t==='graph'?'m1':'@stage'+si;},'Stage added',true);},'Add stage');}
function cupSettings(){const r=rule();
 form('Competition settings',field('Competition name','name',r.name,'text','required maxlength="100"')+field('Prestige','prestige',r.prestige??0,'number','min="0" max="5" required')+field('Placement prizes ($1,000 per unit)','prizes',(r.prizes||[]).join(', '))+field('Concurrent competition group','group',r.parallelGroup||'','text','placeholder="Optional group ID"'),f=>{
 const n=copy(r);n.name=f.get('name').trim();n.prestige=Number(f.get('prestige'));const prizes=f.get('prizes').trim(),group=f.get('group').trim();if(prizes)n.prizes=prizes.split(',').map(s=>Number(s.trim()||NaN));else delete n.prizes;if(group)n.parallelGroup=group;else delete n.parallelGroup;Live.validate(n);const next=copy(doc.calendar);next.version=Engine.VERSION;next.profiles[pi].nodes.find(x=>x.id===cid).extraTournament=n;Engine.assertProject(next);edit(()=>doc.calendar=next,'Competition updated');});}
function qualification(){
 const r=rule(),src=r.selection;form('Qualification source',dropdown('Entry source','type',[['all','Overall standings'],['conference','Conference standings'],['explicit','Invited clubs'],['prior','Prior competition'],['pool','Ordered qualification pool']],src.scope)+field('Entrants','count',src.limit,'number','required min="2" max="256"')+'<div id="source-fields"></div>',f=>{
 const t=f.get('type'),s={scope:t,limit:Number(f.get('count')),perConference:Number(f.get('cap')||0)};
 if(t==='conference'){s.conference=Number(f.get('cid'));if(f.get('did')!=='')s.division=Number(f.get('did'));}
 if(t==='explicit')s.ids=f.get('ids').split(',').map(x=>Number(x.trim()||NaN));
 if(t==='prior')s.sourceId=f.get('source').trim();if(t==='pool')s.sources=JSON.parse(f.get('sources'));
 Live.validate({...r,selection:s});edit(()=>{doc.calendar.version=Engine.VERSION;r.selection=s;},'Qualification updated');
 });const select=$('dialog-body').querySelector('[name="type"]');function update(){const cap=field('Maximum per conference (0 for unlimited)','cap',src.perConference||0,'number','min="0" max="256" required');
 const forms={all:cap,conference:field('Conference ID','cid',src.conference??0,'number','min="0" max="999" required')+field('Division ID (optional)','did',src.division??'','number','min="0" max="999"')+cap,explicit:field('Team IDs, in seed order','ids',(src.ids||[]).join(', '),'text','required'),prior:field('Source competition ID','source',src.sourceId||'','text','required'),pool:'<label class="field">Ordered sources<textarea name="sources" required>'+e(JSON.stringify(src.sources||[{scope:'all',take:src.limit}],null,2))+'</textarea><small>Source quotas must total the entrant count.</small></label>'};$('source-fields').innerHTML=forms[select.value];}select.onchange=update;update();
}
function applyBracket(){
 const r=rule(),list=[Suite.bracket(),...Suite.templates(),Suite.directQualifier(),Suite.advancedBracket(),...(doc.legacy?.bracket?[copy(doc.legacy.bracket)]:[])];
 form('Apply bracket template',dropdown('Template','template',list.map((b,i)=>[i,b.name+' · '+b.entrants+' entrants']),0)+dropdown('Target stage','index',r.plan.stages.map((s,i)=>[i,'Stage '+(i+1)+' · '+human(s.type)]),si),f=>{const b=list[Number(f.get('template'))],index=Number(f.get('index')),st=Suite.stage(b);
 edit(()=>{doc.calendar.version=Engine.VERSION;r.plan.stages[index]=st;si=index;detached=false;selection=b.matches[0]?.id;if(index===0&&(r.selection.scope==='all'||r.selection.scope==='pool'&&r.selection.sources.length===1&&r.selection.sources[0].scope==='all')){r.selection.limit=b.entrants;if(r.selection.sources)r.selection.sources[0].take=b.entrants;}},'Bracket applied',true);},'Apply bracket');
}
function fixtures(){const p=profile(),teams=projectTeams(doc,p);requireValue(teams,'Attach a matching database to preview fixtures.');
 const splits=p.winterDraft?['Winter','Spring','Summer']:p.mode==='double'?['Spring','Summer']:['Summer'];modal('Fixture preview',dropdown('Split','split',entries(splits),splits[0])+'<div id="fixture-list"></div>');const select=$('dialog-body').querySelector('select'),lookup=new Map(teams.map(t=>[t.tid,t.abbrev||t.name||t.tid]));
 function draw(){const key=select.value,output=key==='Winter'?Engine.compileWinter(p,teams).schedule:Engine.generate(Engine.compileProfile(p).stages[key.toLowerCase()],teams);
 if(!output){$('fixture-list').innerHTML='<p class="intro">The game generates these fixtures with its native scheduler.</p>';return;}const rows=output.fixtures.map(([a,b],i)=>[i+1,a,b]);$('fixture-list').innerHTML='<p class="intro">'+rows.length+' fixtures · first '+Math.min(12,rows.length)+' shown</p>'+table(['Match','Home','Away'],rows.slice(0,12).map(([i,a,b])=>[i,e(lookup.get(a)),e(lookup.get(b))]))+'<div class="bar"><button class="btn" id="csv">'+icon('download')+'Export CSV</button></div>';$('csv').onclick=()=>saveFile(key.toLowerCase()+'-fixtures.csv',['match,home_tid,away_tid',...rows.map(line=>line.join(','))].join('\r\n'),'text/csv');}
 select.onchange=draw;draw();
}
function topology(){const p=profile();return p.leagueDesign||doc.legacy?.topology||Suite.topology(projectTeams(doc,p)||[]);}
function applyStructure(design, changeSchedules=true){StudioEcosystem.validateDesign(design);const next=copy(doc.calendar);const p=next.profiles[pi];p.leagueDesign=design;next.version=Engine.VERSION;if(changeSchedules)for(const n of p.nodes.filter(n=>n.type==='roundRobin')){n.scope='division';n.conference=null;delete n.teamIds;}Engine.assertProject(next);if(doc.database||doc.preset)projectTeams({...doc,calendar:next},p);edit(()=>{doc.calendar=next;if(doc.legacy)doc.legacy.topology=copy(design);},'League structure updated');}
function eraPage(){
return block('Season eras',table(['Profile','Years','Splits',''],doc.calendar.profiles.map((p,i)=>[e(p.name),e(p.from)+'–'+e(p.to),Engine.splitCount(p),button('choose-era',i===pi?'Selected':'Select',i===pi?'check':'calendar','plain',i)]))+'<div class="bar">'+button('era','Add split era','plus')+button('era-edit','Edit era','settings')+button('winter','Winter & First Stand','calendar')+'</div>');
}
function leaguePage(){
 let d;try{d=topology();}catch{}
 const picker=doc.calendar.profiles.length>1?'<div class="era-picker">'+selectMenu('league-era','Season era',doc.calendar.profiles.map((p,i)=>[i,p.name]),pi)+'</div>':'';
 return picker+(d?structureTree(d):'')+ (d?'<details class="division-details"><summary>Division directory</summary>':'')+ block(d?'Division records':'Conferences & divisions',d?table(['Conference','Division','Tier','Clubs',''],d.divisions.map(x=>[e(d.conferences.find(v=>v.cid===x.cid)?.name),e(x.name),e(d.tiers.find(v=>v.id===x.tier)?.name),d.teams.filter(t=>t.did===x.did).length,button('edit-division','Edit','','plain',x.did)]))+'<div class="bar">'+button('structure-data','Structure JSON','code')+'</div>':'<p>Attach a matching starting database to configure league membership.</p>')+(d?'</details>':'')+
 (d?block('Promotion & relegation',(d.movement.length?table(['Upper division','Lower division','Slots','Decided by'],d.movement.map(x=>[e(d.divisions.find(v=>v.did===x.upper)?.name),e(d.divisions.find(v=>v.did===x.lower)?.name),e(x.slots),e(x.competitionId||'League standings')])):'<p>No division exchanges are configured in this era.</p>')+'<div class="bar">'+button('movement','Edit movement rules','settings')+'</div>'):'')+
 (doc.legacy?block('Imported suite assets','<div class="bar">'+button('suite-bracket','Open bracket draft','bracket')+button('suite-eras','Structure snapshots','layers')+button('suite-assets','Template library','grid')+'</div>'):'');
}
function addEra(){const p=profile();form('Add split era',field('First season','from',Math.max(doc.options.startingSeason+1,p.from+1),'number','required min="'+(p.from+1)+'" max="'+p.to+'"')+dropdown('Splits per season','count',[[1,'Summer'],[2,'Spring and summer'],[3,'Winter, spring and summer']],Engine.splitCount(p)),f=>{
 const from=Number(f.get('from')),count=Number(f.get('count')),ts=projectTeams(doc,p);const next=Engine.addSplitEra(doc.calendar,p.id,from,count,ts||[]),added=next.profiles.find(x=>x.id==='era-'+from);
 if(added.mode!==p.mode)for(const n of added.nodes.filter(n=>n.type.endsWith('Playoffs'))){const old=p.nodes.find(o=>o.type===n.type&&o.extraTournament);n.extraTournament=old?copy(old.extraTournament):defaultCup(n.id.toLowerCase()+'-'+from,n.type.startsWith('spring')?'Spring Championship':'Summer Championship');n.replaceNative=true;}
 if(count===3)Object.assign(next,{winterRuntime:true,modularOnly:true,yearDriven:true,version:Engine.VERSION});Engine.assertPlayable(next);edit(()=>{doc.calendar=next;pi=next.profiles.indexOf(added);cid='';si=0;},'Era added');
 },'Add era');}
function rulePage(){const t=doc.calendar.matchTuning?.default||{};return block('Career setup','<div class="fields">'+field('Starting season','year',doc.options.startingSeason,'number','min="1900" max="9999" required')+field('Generation seed','seed',doc.options.seed,'number','min="0" max="4294967295" required')+field('Free agents per region','fa',doc.options.freeAgentsPerRegion,'number','min="0" max="30" required')+'</div><label><input type="checkbox" name="fill" '+(doc.options.fillReserves?'checked':'')+'> Fill open reserve slots at career creation</label>')+
 block('Match engine','<div class="fields">'+knobs.map(([k,l,a,b])=>field(l+' multiplier','knob-'+k,t[k]??1,'number','required step="0.01" min="'+a+'" max="'+b+'"')).join('')+'</div>'+button('tuning','Tier & competition overrides','settings'))+
 block('Competition economy',table(['Competition','Entrants','Prestige','Prize pool',''],cups().map(n=>{const r=n.extraTournament;return [e(r.name),e(r.selection.limit),e(r.prestige??0),'$'+((r.prizes||[]).reduce((a,b)=>a+b,0)*1000).toLocaleString(),button('settings-for','Edit','settings','plain',n.id)];})))+
 block('Regional rules','<div class="bar">'+button('eligibility','Residency & language eras','users')+button('generation','Nationality generation eras','layers')+'</div>');}
function editRecord(id){const d=doc.database,t=dbTab==='teams',r=d[dbTab].find(x=>x[t?'tid':'pid']===Number(id));const fields=t?[['region','Organization name'],['name','Short name'],['abbrev','Abbreviation'],['studioLanguage','Working language'],['studioDefaultColor','Club color','color']]:[['userID','Gamer ID'],['firstName','First name'],['lastName','Last name'],['age','Age','number','min="16" max="45"'],['baseRating','Starting ability','number','min="20" max="80"'],['potential','Potential','number','min="20" max="100"'],['contractYears','Contract years','number','min="1" max="5"'],['salary','Salary (game units)','number','min="15000" max="999000" step="10"']];
 const extra=t?dropdown('Home country','studioHomeCountry',entries(StudioEcosystem.countries[r.country]),r.studioHomeCountry):dropdown('Club','tid',[[-1,'Free agent'],...d.teams.map(t=>[t.tid,t.region])],r.tid)+dropdown('Role','role',entries(Roster.roles),r.role)+dropdown('Nationality','country',entries(StudioIdentity.countries),r.country)+dropdown('Residency','residency',entries(StudioIdentity.regions),r.residency)+field('Languages, comma separated','languages',r.languages.join(', '));
 form(t?'Edit organization':'Edit player','<div class="fields">'+fields.map(([key,label,type,attrs])=>field(label,key,r[key]??'',type||'text',attrs||'')).join('')+extra+'</div>',f=>{const patch=Object.fromEntries(f);if(!t){for(const k of ['tid','age','baseRating','potential','salary','contractYears'])patch[k]=patch[k]===''?undefined:Number(patch[k]);patch.languages=patch.languages.split(',').map(x=>x.trim()).filter(Boolean);}const next=Roster.edit(d,dbTab,Number(id),patch);edit(()=>doc.database=next,'Record updated');});}
function addRecord() {
 const d=doc.database;
 if(dbTab==='teams'){
  form('Add club', field('Club name','name','','text','required maxlength="100" autofocus')+field('Club code','abbrev','','text','required maxlength="24"')+dropdown('Competitive region','region',Object.entries(StudioEcosystem.regions),'NA'), f=>{
   const name=f.get('name').trim(), abbrev=f.get('abbrev').trim();
   requireValue(!d.teams.some(t=>t.abbrev.toLowerCase()===abbrev.toLowerCase()),'This club code is already in use.');
   const added=Roster.addTeam(d,f.get('region'));const t=added.teams.at(-1);
   const next=Roster.edit(added,'teams',t.tid,{region:name,name,abbrev});
   edit(()=>{
    doc.database=next;
    for(const p of doc.calendar.profiles){
     const design=p.leagueDesign;if(!design)continue;
     const base=projectTeams(doc,{});
     const cid=base.find(row=>row.tid===t.tid).cid;
     const division=design.divisions.find(v=>v.cid===cid);
     requireValue(division,'The selected region needs a matching conference in '+p.name+'.');
     design.teams.push({tid:t.tid,did:division.did,name,abbrev});
     projectTeams(doc,p);
    }
    query=name;recordPage=0;
   },'Club added');
  },'Add club');return;
 }
 const team=clubFilter!==''?d.teams.find(t=>t.tid===Number(clubFilter)):null;
 form('Add player',field('Gamer ID','handle','','text','maxlength="100" placeholder="Generate automatically" autofocus')+
  '<div class="fields">'+dropdown('Organization','tid',[[-1,'Free agent'],...d.teams.map(t=>[t.tid,t.region])],team?.tid??-1)+dropdown('Role','role',entries(Roster.roles),team?missingRoles(d,team.tid)[0]||'MID':'MID')+
  dropdown('Nationality','country',entries(StudioIdentity.countries),team?.studioHomeCountry||'United States')+field('Age','age',19,'number','min="16" max="45" required')+'</div>',f=>{
   const handle=f.get('handle').trim(),tid=Number(f.get('tid'));
   if(handle)requireValue(!d.players.some(p=>p.userID.toLowerCase()===handle.toLowerCase()),'This gamer ID is already in use.');
   let next=Roster.addPlayer(d,{country:f.get('country'),tid,role:f.get('role'),age:Number(f.get('age'))});
   if(handle)next=Roster.edit(next,'players',next.players.at(-1).pid,{userID:handle});
   edit(()=>{doc.database=next;clubFilter=String(tid);query=next.players.at(-1).userID;recordPage=0;},'Player added');
 },'Add player');
}
function templatesPage(){const list=[{id:'na-academy',name:'North America Academy System',tag:'Academy affiliations',teams:20,splits:1,description:'Ten parent clubs, ten academies and separate division championships.'},{id:'starter',name:'North American Circuit',tag:'Studio starter',teams:10,splits:1,description:'Four playoff seeds, two semifinals and a third-place series.'},...Presets.presets];return '<div class="cards">'+list.map(t=>'<button class="card" data-a="template" data-v="'+e(t.id)+'"><span class="tile green">'+icon(t.splits===1?'bracket':'graph',22)+'</span><small>'+e(t.tag)+'</small><h3>'+e(t.name)+'</h3><p>'+e(t.description)+'</p><span class="pill">'+t.teams+' clubs · '+t.splits+' split'+(t.splits===1?'':'s')+'</span></button>').join('')+'</div>';}
function drawContent(){const html=section==='structure'?leaguePage():section==='eras'?eraPage():section==='roster'?rosterPage():section==='rules'?rulePage():section==='archive'?careerPage():section==='builder'?builderPage():section==='source'?engineSourcePage():templatesPage();$('workspace').innerHTML='<div class="content">'+html+'</div>';if(section==='structure')bindStructureTree();if(section==='builder'||section==='source')bindBuilder();if($('search'))$('search').oninput=ev=>{query=ev.target.value;recordPage=0;$('records').innerHTML=rosterTable();};}
function contentAction(a,v){switch(a){
 case 'cup-tools':tournamentMenu();break;case 'simulate':simulate();break;case 'qualification':qualification();break;case 'cup-settings':cupSettings();break;case 'add-stage':stageEditor();break;case 'apply-template':applyBracket();break;case 'fixtures':fixtures();break;
 case 'bracket-settings':{const b=graph();form('Bracket settings',field('Name','name',b.name,'text','required maxlength="100"')+field('Entrants','entrants',b.entrants,'number','min="2" max="256" required')+dropdown('Championship final','final',b.matches.map(m=>[m.id,m.name]),b.final),f=>edit(()=>{b.name=f.get('name').trim();b.entrants=Number(f.get('entrants'));b.final=f.get('final');syncBracket();},'Bracket settings updated'));break;}
 case 'plan-data':rawEdit('Tournament plan',rule().plan,x=>{Tournament.validate(x);edit(()=>{doc.calendar.version=Engine.VERSION;rule().plan=x;si=0;selection=null;},'Plan updated',true);});break;
 case 'template':{const name=Presets.presets.find(x=>x.id===v)?.name||(v==='na-academy'?'North America Academy System':'North American Circuit');form('Open template','<p class="intro">Open '+e(name)+' as the active workspace. Undo restores your previous project.</p>',()=>{const next=loadPreset(v);edit(()=>{doc=next;reset();section='graph';},'Opened '+name,true);},'Open template');break;}
 case 'tab':dbTab=v;query='';render();break;case 'edit-row':editRecord(v);break;case 'add-record':addRecord();break;
 case 'choose-era':pi=Number(v);cid='';si=0;render();break;case 'era':addEra();break;
 case 'era-edit':{const p=profile();form('Edit era',field('Name','name',p.name,'text','required maxlength="100"')+field('First year','from',p.from,'number','min="1900" max="9999" required')+field('Last year','to',p.to,'number','min="1900" max="9999" required'),f=>{const next=copy(doc.calendar);Object.assign(next.profiles[pi],{name:f.get('name').trim(),from:Number(f.get('from')),to:Number(f.get('to'))});Engine.assertProject(next);edit(()=>doc.calendar=next);});break;}
 case 'winter':{const p=profile(),ts=projectTeams(doc,p);requireValue(p.mode==='double','Winter needs an international spring and summer base schedule.');const winter=p.winterDraft||Engine.makeWinterDraft(ts||[]);rawEdit('Winter split & First Stand',winter,x=>{Engine.validateWinterDraft(x);const next=copy(doc.calendar);Object.assign(next,{version:Engine.VERSION,modularOnly:true,winterRuntime:true,yearDriven:true});next.profiles[pi].winterDraft=x;Engine.assertPlayable(next);Engine.compileWinter(next.profiles[pi],ts);edit(()=>doc.calendar=next,'Winter rules updated');},'Set regional playoff fields, the invitational, and the management break before spring.');break;}
 case 'edit-division': divisionDialog(Number(v));break;case 'add-division':newDivisionDialog();break;
 case 'structure-data':rawEdit('League structure',topology(),applyStructure,'Edit conferences, tiers, divisions and membership. Applying a structure uses division round robins in this era.');break;
 case 'movement':rawEdit('Promotion & relegation',topology().movement,x=>{const d=copy(topology());d.movement=x;applyStructure(d);},'Each rule links upper and lower division IDs, with slots and an optional competitionId.');break;
 case 'settings-for':cid=v;cupSettings();break;
 case 'eligibility':rawEdit('Residency & language eras',doc.options.regionalPolicyEras||[],x=>{const eras=StudioIdentity.validateRegionalPolicyEras(x);edit(()=>doc.options.regionalPolicyEras=eras);},'Compiled starts accept region, fromYear, residencyYears, languageYears and localStarters.');break;
 case 'generation':rawEdit('Nationality generation eras',doc.calendar.generation||[],x=>{StudioEcosystem.validateGeneration(x);edit(()=>{doc.calendar.version=Engine.VERSION;doc.calendar.generation=x;});},'An era contains from, to and weights for each supported nationality region.');break;
 case 'tuning':rawEdit('Match tuning overrides',doc.calendar.matchTuning||{default:{}},x=>{Engine.validateMatchTuning(x);edit(()=>doc.calendar.matchTuning=x);},'Use default, tiers, divisions and competitions to target the match environment.');break;
 case 'suite-bracket':detached=true;showPage('graph');break;case 'suite-eras':rawEdit('Structure snapshots',doc.legacy.eras||[],x=>{StudioEcosystem.validateEras(x);edit(()=>doc.legacy.eras=x);});break;case 'suite-assets':rawEdit('Template library',doc.legacy.library||[],x=>{requireValue(Array.isArray(x),'Expected a list');edit(()=>doc.legacy.library=x);});break;
 default:careerAction(a,v);
}}
document.addEventListener('change',ev=>{const el=ev.target,k=el.name;if(k==='league-era' && section==='structure'){pi=Number(el.value);cid='';si=0;render();return;}if(section!=='rules'||!k||el.closest('dialog'))return;if(!el.checkValidity()){render();notify('Enter a value within the displayed range.');return;}try{edit(()=>{const num=Number(el.value);if(k==='year')doc.options.startingSeason=num;if(k==='seed')doc.options.seed=num;if(k==='fa')doc.options.freeAgentsPerRegion=num;if(k==='fill')doc.options.fillReserves=el.checked;if(k.startsWith('knob-')){doc.calendar.matchTuning??={};doc.calendar.matchTuning.default??={};doc.calendar.matchTuning.default[k.slice(5)]=num;Engine.validateMatchTuning(doc.calendar.matchTuning);}});}catch(err){notify(err.message);}});

function divisionDialog(did) {
 const design=copy(topology());
 const division=design.divisions.find(row=>row.did===did);
 const conf=design.conferences.find(row=>row.cid===division.cid);
 form('Edit division','<div class="fields">'+field('Conference name','confName',conf.name,'text','required maxlength="100"')+
   field('Conference code','code',conf.code,'text','required maxlength="32"')+field('Division name','name',division.name,'text','required maxlength="100"')+
   dropdown('Tier','tier',design.tiers.map(t=>[t.id,t.name]),division.tier)+'</div>'+dropdown('Division membership','merge',[['','Keep this division'],...design.divisions.filter(v=>v.cid===division.cid&&v.did!==did).map(v=>[v.did,'Merge clubs into '+v.name+' and delete this division'])],'')+'<p class="form-note">Merging removes movement links for this division. Review division-specific competition rules afterward.</p>',f=>{
   if(f.get('merge')!==''){const merged=copy(design);for(const t of merged.teams)if(t.did===did)t.did=Number(f.get('merge'));merged.divisions=merged.divisions.filter(v=>v.did!==did);merged.movement=merged.movement.filter(m=>m.upper!==did&&m.lower!==did);applyStructure(merged,false);return;}
   division.name=f.get('name').trim();division.tier=Number(f.get('tier'));
   conf.name=f.get('confName').trim();conf.code=f.get('code').trim();
   applyStructure(design,false);
 },'Save division');
}
function newDivisionDialog() {
 const design=copy(topology());
 const candidates=design.divisions.filter(div=>design.teams.filter(t=>t.did===div.did).length>=4);
 requireValue(candidates.length,'A division needs at least four clubs to split into two divisions of at least two.');
 form('Add division',dropdown('Split an existing division','parent',candidates.map(d=>[d.did,d.name]),candidates[0].did)+
   '<div class="fields">'+field('New division name','name','','text','required maxlength="100"')+dropdown('Tier','tier',design.tiers.map(t=>[t.id,t.name]),candidates[0].tier)+'</div>'+
   '<fieldset class="club-picks"><legend>Clubs moving to the new division</legend><div id="division-clubs"></div></fieldset>'+
   '<p class="form-note">Keep at least two clubs in each division. This era will schedule regular-season round robins by division.</p>',f=>{
     const parent=candidates.find(d=>d.did===Number(f.get('parent')));
     const members=design.teams.filter(t=>t.did===parent.did);
     const selected=new Set(f.getAll('member').map(Number));
     requireValue(selected.size>=2 && members.length-selected.size>=2,'Select at least two clubs and leave at least two in the original division.');
     const next=copy(design),did=Suite.nextId(next.divisions,'did');
     next.divisions.push({did,cid:parent.cid,tier:Number(f.get('tier')),name:f.get('name').trim()});
     for(const team of next.teams)if(selected.has(team.tid))team.did=did;
     applyStructure(next);
   },'Create division');
 const selector=$('form').elements.parent;
 const draw=()=>{
   const div=candidates.find(d=>d.did===Number(selector.value));
   $('form').elements.tier.value=String(div.tier);
   $('division-clubs').innerHTML=design.teams.filter(t=>t.did===div.did).map(t=>'<label><input type="checkbox" name="member" value="'+t.tid+'">'+e(doc.database?.teams.find(x=>x.tid===t.tid)?.region||t.name)+'</label>').join('');
 };
 selector.onchange=draw;draw();
}
