'use strict';

const rawSections = {
  options: {label:'Career settings', path:'options', description:'Starting season, identity generation and roster defaults.'},
  calendar: {label:'Season calendar', path:'calendar', description:'Season profiles, calendar nodes and competition brackets.'},
  teams: {label:'Clubs', path:'database.teams', description:'Club identities and regional assignments.'},
  players: {label:'Players', path:'database.players', description:'Player identities, roles, contracts and club assignments.'},
  database: {label:'Full starting database', path:'database', description:'Club and player records together. Use this when changing linked IDs.'}
};
const engineExcerpts = {
  fixtures: {label:'Fixture generation', file:'runtime/engine.js', code:Engine.generate},
  profile: {label:'Calendar compilation', file:'runtime/engine.js', code:Engine.compileProfile},
  graph: {label:'Bracket ordering', file:'runtime/tournament.js', code:Tournament.graphOrder},
  roles: {label:'Starting lineup generation', file:'runtime/database-compiler.js', code:Compiler.fill},
  eligibility: {label:'Regional eligibility rules', file:'runtime/identity.js', code:StudioIdentity.validateRegionalPolicyEras},
  compiler: {label:'New Career compiler', file:'runtime/database-compiler.js', code:Compiler.compile}
};
const buildTypes = {
  workspace:['Studio workspace','Reopen the full editable project in Studio.'],
  database:['Starting database','Share club and player records with another Studio project.'],
  calendar:['Playable calendar','Load the competition calendar in New Career.'],
  start:['New Career start','Combine the roster and calendar in one game import.'],
  suite:['Original editing suite','Return the calendar and bracket to the original editor.']
};
let rawKey='options', sourceKey='fixtures', outputType='workspace', rawContext=0;
const rawDrafts=new Map();

function jsonFor(w,key) {
  if(key==='teams'||key==='players')return w.database?.[key]??null;
  return w[key];
}
function pretty(value) {return JSON.stringify(value,null,2);}
function validateCareerOptions(value) {
  requireValue(value && typeof value==='object' && !Array.isArray(value),'Career settings must be a JSON object.');
  const allowed=['startingSeason','seed','fillReserves','freeAgentsPerRegion','regionalPolicyEras'];
  const unknown=Object.keys(value).find(key=>!allowed.includes(key));
  requireValue(unknown===undefined,'Unknown career setting "'+unknown+'".');
  for(const [key,min,max] of [['startingSeason',1900,9999],['seed',0,4294967295],['freeAgentsPerRegion',0,30]]) {
    requireValue(Number.isInteger(value[key])&&value[key]>=min&&value[key]<=max,key+' must be a whole number between '+min+' and '+max+'.');
  }
  requireValue(typeof value.fillReserves==='boolean','fillReserves must be true or false.');
  if(value.regionalPolicyEras!==undefined)StudioIdentity.validateRegionalPolicyEras(value.regionalPolicyEras);
  return value;
}
function withRawSection(w,key,text) {
  requireValue(Object.hasOwn(rawSections,key),'Choose a project section.');
  const value=JSON.parse(text);
  if(key==='options')return {...w,options:validateCareerOptions(value)};
  if(key==='calendar'){
    requireValue(value&&Array.isArray(value.profiles)&&value.profiles.length,'Enter a calendar object with at least one season profile.');
    Engine.assertProject(value);
    validateDraft({...w,calendar:value});
    return {...w,calendar:value};
  }
  if(key==='database')return {...w,database:Roster.validate(value)};
  requireValue(w.database,'Attach a starting database before editing individual records.');
  requireValue(Array.isArray(value),rawSections[key].label+' must be a JSON array.');
  const database={...w.database,[key]:value};
  return {...w,database:Roster.validate(database)};
}
function invalidateRawContext(){rawContext++;}
function assertNoPendingRaw(){
  requireValue(rawDrafts.size===0,'Apply or discard the JSON draft in '+[...rawDrafts.keys()].map(k=>rawSections[k].label).join(', ')+' before exporting.');
}
function outputFor(w,type){
  if(w.database)checkedAffiliations(w.calendar,w.database.teams);
  switch(type){
    case 'workspace':return validateDraft(w);
    case 'database':requireValue(w.database,'Create or import a roster on the league page first.');return Roster.validate(w.database);
    case 'calendar':return exportGame(w,'calendar');
    case 'start':
      requireValue(!w.database?.teams.some(t=>t.parentTid!=null),'The game compiler cannot retain academy links in compiled starts. Use the academy game preset, or edit and export a linked career in Career inspector.');
      requireValue(w.database,'Create or import a roster on the league page first.');
      requireValue(databaseShape(w.database),'New Career accepts 10 NA or EU clubs, the 57-club classic layout, or the 116-club Worlds layout. Export the starting database and calendar separately for this layout.');
      validateCareerOptions(w.options);
      return exportGame(w,'start');
    case 'suite':requireValue(w.legacy,'Open an original editing suite first.');return {...w.legacy,calendar:w.calendar};
    default:throw Error('Choose an output format.');
  }
}
function openBuildOutput(){
  showPage('builder');
  $('build-format').focus();
  $('build-panel').scrollIntoView({block:'nearest'});
}
function selectField(id,label,items,current){
  return '<label class="field" for="'+id+'">'+e(label)+'<select id="'+id+'">'+items.map(([v,t])=>option(v,t,current)).join('')+'</select></label>';
}
function builderPage(){
  if(!doc.database && ['teams','players'].includes(rawKey) && !rawDrafts.has(rawKey))rawKey='database';
  const sections=Object.entries(rawSections).filter(([k])=>doc.database||!['teams','players'].includes(k)||rawDrafts.has(k));
  const meta=rawSections[rawKey];
  if(outputType==='suite'&&!doc.legacy)outputType='workspace';
  return '<div class="builder-grid"><section class="code-panel">'+
    '<header class="code-heading">'+selectField('raw-section','Project section',sections.map(([k,v])=>[k,v.label+(rawDrafts.has(k)?' •':'')]),rawKey)+
    '<p>'+e(meta.description)+'</p></header><div class="code-title">'+icon('code',17)+'<code>'+e(meta.path)+'</code><span>JSON</span></div>'+
    '<textarea class="code-input" id="raw-input" aria-label="'+e(meta.label)+' JSON" spellcheck="false" autocapitalize="off" wrap="off"></textarea>'+
    '<div class="code-status"><span id="raw-position"></span><span id="raw-state"></span></div>'+
    '<div class="code-controls">'+button('raw-apply','Apply JSON','check','btn primary')+button('raw-format','Format JSON')+button('raw-discard','Discard draft')+
    '<div class="code-history">'+ib('undo','Undo project change','undo',!undo.length)+ib('redo','Redo project change','redo',!redo.length)+'</div></div>'+
    '<p role="status" id="raw-feedback" class="builder-feedback" hidden></p></section>'+
    '<aside id="build-panel" class="build-panel"><header>'+icon('box',20)+'<h2>Build &amp; export</h2></header>'+
    '<dl><div><dt>Project</dt><dd>'+e(doc.calendar.name)+'</dd></div><div><dt>Starting season</dt><dd>'+e(doc.options.startingSeason)+'</dd></div><div><dt>Roster</dt><dd>'+(doc.database?doc.database.teams.length+' clubs · '+doc.database.players.length+' players':'Calendar only')+'</dd></div></dl>'+
    selectField('build-format','Output file',Object.entries(buildTypes).filter(([k])=>k!=='suite'||doc.legacy).map(([k,v])=>[k,v[0]]),outputType)+
    '<p id="build-description">'+e(buildTypes[outputType][1])+'</p><div class="build-controls">'+button('build-check','Check file','shield')+button('build-download','Build & download','download','btn primary')+
    '</div><p id="build-feedback" role="status" class="builder-feedback" hidden></p></aside></div>';
}
function engineSourcePage(){
  const info=engineExcerpts[sourceKey];
  return '<section class="code-panel source-panel"><header class="code-heading">'+selectField('engine-section','Engine function',Object.entries(engineExcerpts).map(([k,v])=>[k,v.label]),sourceKey)+
    '<p>Read-only JavaScript from the engine bundled with this editor.</p></header><div class="code-title">'+icon('code',17)+'<code>'+e(info.file)+' / '+e(info.code.name)+'</code><span>JS</span></div>'+
    '<textarea id="source-input" class="code-input" aria-label="'+e(info.label)+' source code" spellcheck="false" wrap="soft" readonly></textarea></section>';
}
function builderFeedback(id,message,ok){
  const out=$(id);
  out.hidden=false;out.textContent=message;out.classList.toggle('bad',!ok);
}
function updateRawControls(){
  const draft=rawDrafts.get(rawKey), input=$('raw-input');
  $('raw-state').textContent=draft?'Unapplied draft':'Applied to project';
  for(const action of ['raw-apply','raw-discard'])document.querySelector('[data-a="'+action+'"]').disabled=!draft;
  $('raw-section').selectedOptions[0].textContent=rawSections[rawKey].label+(draft?' •':'');
  const position=input.selectionStart, before=input.value.slice(0,position);
  $('raw-position').textContent='Line '+before.split('\n').length+' · Column '+(position-before.lastIndexOf('\n'));
}
function bindBuilder(){
  if(section==='source'){
    $('engine-section').onchange=ev=>{sourceKey=ev.target.value;render();$('engine-section').focus();};
    $('source-input').value=Function.prototype.toString.call(engineExcerpts[sourceKey].code);
    return;
  }
  const input=$('raw-input'), original=pretty(jsonFor(doc,rawKey));
  const draft=rawDrafts.get(rawKey);
  input.value=draft?.text??original;
  if(draft&&(draft.context!==rawContext||draft.base!==original))
    builderFeedback('raw-feedback','This section changed after you started editing. Copy any text you need, then discard the draft to load the current version.',false);
  input.oninput=()=>{
    const text=input.value, existing=rawDrafts.get(rawKey);
    if(text===original)rawDrafts.delete(rawKey);
    else rawDrafts.set(rawKey,{base:existing?.base??original,context:existing?.context??rawContext,text});
    $('raw-feedback').hidden=true;$('build-feedback').hidden=true;updateRawControls();
  };
  input.onkeyup=input.onclick=updateRawControls;
  $('raw-section').onchange=ev=>{rawKey=ev.target.value;render();$('raw-section').focus();};
  $('build-format').onchange=ev=>{outputType=ev.target.value;$('build-description').textContent=buildTypes[outputType][1];$('build-feedback').hidden=true;};
  updateRawControls();
}
function builderAction(action){
  if(action==='open-builder'){openBuildOutput();return true;}
  if(action==='raw-discard'){rawDrafts.delete(rawKey);render();$('raw-input').focus();return true;}
  if(action==='raw-format'||action==='raw-apply'){
    try {
      const input=$('raw-input');
      if(action==='raw-format'){input.value=pretty(JSON.parse(input.value));input.oninput();builderFeedback('raw-feedback','JSON formatted.',true);}
      else {
        const draft=rawDrafts.get(rawKey);
        requireValue(draft && draft.context===rawContext && draft.base===pretty(jsonFor(doc,rawKey)),'This section changed in the project. Copy your changes, then discard the draft and reapply them to the current version.');
        const next=withRawSection(doc,rawKey,draft.text);
        rawDrafts.delete(rawKey);
        try{edit(()=>{doc=next;pi=Math.min(pi,doc.calendar.profiles.length-1);},rawSections[rawKey].label+' updated',true);}catch(err){rawDrafts.set(rawKey,draft);render();throw err;}
        builderFeedback('raw-feedback','Changes applied. Linked editor views now use these values.',true);
      }
    }catch(err){builderFeedback('raw-feedback',err.message,false);}
    return true;
  }
  if(action==='build-check'||action==='build-download'){
    try{
      assertNoPendingRaw();
      const data=outputFor(doc,outputType);
      if(action==='build-download'){
        const name=(outputType==='database'?doc.database.name:doc.calendar.name).toLowerCase().replace(/[^a-z0-9]+/g,'-')||'studio';
        saveFile(name+'-'+outputType+'.json',data);
      }
      builderFeedback('build-feedback',buildTypes[outputType][0]+(action==='build-check'?' passed validation.':' exported.'),true);
    }catch(err){builderFeedback('build-feedback',err.message,false);}
    return true;
  }
  return false;
}
window.addEventListener('beforeunload',ev=>{if(rawDrafts.size){ev.preventDefault();ev.returnValue='';}});
