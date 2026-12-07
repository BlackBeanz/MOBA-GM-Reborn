'use strict';
const paths={
graph:'M3 9h5v5H3zM16 3h5v5h-5zM16 16h5v5h-5zM8 11h4V5h4M12 11v7h4',calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M7 14h4',layers:'m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',database:'M20 5c0 4-16 4-16 0s16-4 16 0Zm0 0v14c0 4-16 4-16 0V5m0 7c0 4 16 4 16 0',settings:'M3 6h8m4 0h6M3 12h2m5 0h11M3 18h10m5 0h3M15 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm-5 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',box:'m12 2 9 5v10l-9 5-9-5V7l9-5Zm0 10 9-5m-9 5L3 7m9 5v10',folder:'M3 6V4h7l3 3h8v13H3V6Z',chev:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',plus:'M12 5v14M5 12h14',minus:'M5 12h14',shield:'m12 3 8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6l8-3Zm-4 9 3 3 5-6',bracket:'M3 4h4v5H3m0 6h4v5H3m4-13h5v11H7m5-6h8',undo:'M9 4 4 9l5 5M4 9h10a6 6 0 0 1 0 12',redo:'m15 4 5 5-5 5m5-5H10a6 6 0 0 0 0 12',layout:'M3 4h18v16H3zM3 10h18m-11 0v10',users:'M12 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM3 20v-2a6 6 0 0 1 12 0v2m0-15a3 3 0 0 1 0 6m2 2a5 5 0 0 1 4 5v2',swords:'m3 3 4 1 12 14-2 2L4 7 3 3Zm13 1 5-1-1 4-5 5m-6 2-5 5 2 2 5-6M3 16l5 5m7-1 6-5',trophy:'M8 3h8v6c0 3-1.6 5-4 5s-4-2-4-5V3Zm0 2H4v2c0 3 2 5 5 5m7-7h4v2c0 3-2 5-5 5m-3 2v5m-4 2h8m-6-2h4',medal:'M17 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM4 3l5 8m11-8-5 8M5 3h5l2 4 2-4h5',fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',cursor:'m5 3 14 10-7 1-3 7L5 3Z',hand:'M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7c0 4-3 7-7 7-3 0-5-2-7-5l-3-4c-1-2 1-3 3-2l2 2Z',check:'m4 12 5 5L20 6',close:'m6 6 12 12M18 6 6 18',upload:'M12 16V3m-5 5 5-5 5 5M4 15v5h16v-5',download:'M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4',save:'M7 18H6a4 4 0 0 1-1-8 6.5 6.5 0 0 1 12-2 5 5 0 1 1 1 10h-1m-8-3 3 3 5-5',terminal:'m4 6 6 6-6 6m9 0h7',help:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-12-3a3 3 0 1 1 5 2c-2 1-2 2-2 3m0 3v.2',link:'m10 13 4-4m-6 2-2 2a3.5 3.5 0 0 0 5 5l3-3m-4-7 3-3a3.5 3.5 0 0 1 5 5l-2 2',code:'m7 7-5 5 5 5m10-10 5 5-5 5m-4-15-3 20',trash:'M4 6h16m-13 0 1 15h8l1-15m-8 0V3h6v3',play:'m7 4 13 8-13 8V4Z',menu:'M3 6h18M3 12h18M3 18h18',warn:'m12 3 10 18H2L12 3Zm0 6v5m0 3v1'};
const $=id=>document.getElementById(id),e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(k,n=17)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[k]||paths.box)+'"/></svg>';
const button=(a,t,i='',cls='btn',v='')=>'<button type="button" class="'+cls+'" data-a="'+a+'" data-v="'+e(v)+'">'+(i?icon(i):'')+'<span>'+e(t)+'</span></button>';
const ib=(a,t,i,disabled=false)=>'<button type="button" class="iconbtn" data-a="'+a+'" aria-label="'+e(t)+'" title="'+e(t)+'" '+(disabled?'disabled':'')+'>'+icon(i,16)+'</button>';
const option=(v,t,cur)=>'<option value="'+e(v)+'" '+(String(v)===String(cur)?'selected':'')+'>'+e(t)+'</option>';
const field=(label,key,val,type='text',attrs='')=>'<label class="field">'+e(label)+'<input name="'+key+'" value="'+e(val)+'" type="'+type+'" '+attrs+'></label>';
const dropdown=(label,key,values,cur)=>'<label class="field">'+e(label)+'<select name="'+key+'">'+values.map(x=>option(x[0],x[1],cur)).join('')+'</select></label>';
const block=(title,html)=>'<section class="panel"><h2>'+e(title)+'</h2>'+html+'</section>';
const rowButton=(a,v,title,desc,i)=>'<button class="rowbtn" data-a="'+a+'" data-v="'+e(v)+'"><span class="tile">'+icon(i,21)+'</span><span><b>'+e(title)+'</b><small>'+e(desc)+'</small></span>'+icon('chev',14)+'</button>';
const KEY='mobagm.reborn.studio.workspace.v1';let doc,failedSave=false,initialIssue='';
try{const raw=localStorage.getItem(KEY);doc=raw?importStudio(JSON.parse(raw)):starter();}catch(err){doc=starter();initialIssue='Could not restore the local workspace. Import a workspace backup to recover it.';}
let section='calendar',pi=0,cid='',si=0,selection=null,detached=false,menuOpen=false,dbTab='teams',query='',validation=null,expanded=false,undo=[],redo=[],submitFn=null,timer;
const studioPages = [
 {id:'competition', title:'Competition & calendar', icon:'graph', views:{calendar:'Season calendar',graph:'Competition graph',eras:'Season eras',templates:'Templates'}},
 {id:'league', title:'League structure & rosters', icon:'layers', views:{structure:'League structure',roster:'Roster editor'}},
 {id:'rules', title:'Project rules', icon:'settings', views:{rules:'Project rules'}},
 {id:'database', title:'Database builder', icon:'database', views:{builder:'Project JSON',source:'Engine source',archive:'Career inspector'}}
];
const lastView = new Map();
function currentPage(){return studioPages.find(page=>Object.hasOwn(page.views,section));}
function viewURL(page,view){
 const first=Object.keys(page.views)[0];
 return '#/'+page.id+(view===first?'':'/'+view);
}
function readStudioRoute(){
 const parts=location.hash.slice(2).split('/');
 const page=location.hash.startsWith('#/')&&studioPages.find(p=>p.id===parts[0]);
 const view=page&&parts.length===2&&Object.hasOwn(page.views,parts[1])?parts[1]:Object.keys((page||studioPages[0]).views)[0];
 return view;
}
function loadStudioRoute(){
 section=readStudioRoute();
 const hash=viewURL(currentPage(),section);
 if(location.hash!==hash)history.replaceState(null,'',hash);
 selection=null;viewKey='';armed=null;menuOpen=false;
 render();
}
window.addEventListener('hashchange',loadStudioRoute);
const profile=()=>doc.calendar.profiles[Math.max(0,Math.min(pi,doc.calendar.profiles.length-1))];
const cups=()=>profile().nodes.filter(n=>n.extraTournament);
function rule(){const n=cups().find(n=>n.id===cid)||cups()[0];if(!n)return null;cid=n.id;return n.extraTournament;}
function stage(){const r=rule();if(!r)return null;si=Math.min(si,r.plan.stages.length-1);return r.plan.stages[si];}
const graph=()=>detached?doc.legacy?.bracket:stage()?.graph;
const selectedMatch=()=>graph()?.matches.find(x=>x.id===selection);
const selectedCal=()=>profile().nodes.find(n=>n.id===selection);
function persist(){try{localStorage.setItem(KEY,JSON.stringify(doc));failedSave=false;}catch{failedSave=true;}saveLabel();}
function saveLabel(){$('saved').innerHTML=icon(failedSave?'warn':'save',16)+(failedSave?'Export a backup':'Saved locally');}
function notify(msg){$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4800);}
function edit(fn,msg,refit=false){const before=copy(doc);try{fn();syncAcademies(doc);undo.push(before);if(undo.length>30)undo.shift();redo=[];armed=null;validation=null;if(refit)viewKey='';render();persist();if(msg)notify(msg);}catch(err){doc=before;render();throw err;}}
function restore(back){const a=back?undo:redo,b=back?redo:undo;if(!a.length)return;b.push(copy(doc));doc=a.pop();reset();persist();render();}
function reset(){invalidateRawContext();clubFilter='';query='';recordPage=0;pi=0;cid='';si=0;selection=null;detached=false;viewKey='';validation=null;armed=null;}
function showPage(page){section=page;selection=null;viewKey='';armed=null;menuOpen=false;render();}
function modal(title,html,callback=null){$('dialog-title').textContent=title;$('dialog-body').innerHTML=html;submitFn=callback;if(!$('dialog').open)$('dialog').showModal();}
function closeModal(){$('dialog').close();submitFn=null;}
function form(title,html,callback,label='Apply changes'){modal(title,'<form id="form">'+html+'<div class="error" role="alert"></div><footer>'+button('close','Cancel')+'<button type="submit" class="btn primary">'+e(label)+'</button></footer></form>',callback);}
function rawEdit(title,value,callback,tip=''){form(title,(tip?'<p class="intro">'+e(tip)+'</p>':'')+'<textarea class="json" name="json" aria-label="'+e(title)+'" spellcheck="false">'+e(JSON.stringify(value,null,2))+'</textarea>',f=>callback(JSON.parse(f.get('json'))));}
function saveFile(name,data,mime='application/json'){const url=URL.createObjectURL(new Blob([mime==='application/json'?JSON.stringify(data,null,2):data],{type:mime})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
function validationBody(){validation??=checkWorkspace(doc);return validation.map(x=>'<div class="checkrow '+(!x.ok?'bad':'')+'">'+icon(x.ok?'shield':'warn')+'<div><b>'+e(x.name)+'</b><small>'+e(x.detail)+'</small></div></div>').join('');}
function primaryNav(page,active) {
 const selected=page===active;
 return '<button type="button" class="nav '+(selected?'sel':'')+'" data-a="main-page" data-v="'+page.id+'" '+(selected?'aria-current="page"':'')+' aria-label="'+e(page.title)+'" title="'+e(page.title)+'">'+icon(page.icon)+'<span>'+e(page.title)+'</span></button>';
}
function render(){
 const page=currentPage();
 const hash=viewURL(page,section);
 if(location.hash!==hash)history.pushState(null,'',hash);
 lastView.set(page.id,section);
 $('rail').className='rail'+(menuOpen?' opened':'');
 $('rail').innerHTML='<div class="kicker">Active project</div><button class="project" data-a="project"><span class="tile green">'+icon('box',21)+'</span><span><b>'+e(doc.calendar.name)+'</b><small>'+e(doc.options.startingSeason)+' SEASON</small></span></button><div class="kicker">Workspace</div><nav aria-label="Studio pages">'+studioPages.map(p=>primaryNav(p,page)).join('')+'</nav><div class="railfoot"><button data-a="help" aria-label="Editor guide" title="Editor guide" class="nav">'+icon('help')+'<span>Editor guide</span></button><div class="version">REBORN STUDIO <span>v1.4</span></div></div>';
 const graphView=section==='graph'||section==='calendar';
 let actions='';
 if(graphView)actions=button('validate','Validate','shield')+button('add','Add node','plus','btn primary');
 else if(section==='structure'||section==='rules'||section==='eras') actions=button('validate','Validate','shield');
 else if(section==='roster') actions=button('db-import','Import roster','upload')+button('new-db','Create database','plus','btn primary');
 else if(section==='templates') actions=button('import','Import file','upload');
 else if(section==='archive') actions=button('career-load','Open league JSON','upload');
 else if(section==='builder') actions=button('new-db','Create database','plus');
 const views=Object.entries(page.views);
 $('head').innerHTML='<div><div class="crumb"><button class="mobilemenu" data-a="mobilemenu" aria-label="Open navigation" aria-expanded="'+menuOpen+'">'+icon('menu')+'</button>'+icon('folder',14)+e(doc.calendar.name)+'</div><h1>'+e(page.title)+'</h1></div><div class="actions">'+actions+'</div>';
 $('view-nav').hidden=views.length===1;
 $('view-nav').innerHTML=views.length===1?'':views.map(([view,label])=>'<button type="button" data-a="nav" data-v="'+view+'" '+(view===section?'aria-current="location"':'')+'>'+e(label)+'</button>').join('');
 if(graphView)drawEditor();else drawContent();
 saveLabel();
}
function projectSettings(){form('Project settings',field('Project name','name',doc.calendar.name,'text','required maxlength="100"')+field('Starting season','year',doc.options.startingSeason,'number','required min="1900" max="9999"'),f=>{const s=f.get('name').trim();requireValue(s,'Enter a project name');edit(()=>{doc.calendar.name=s;doc.options.startingSeason=Number(f.get('year'));});});}
document.addEventListener('submit',ev=>{if(ev.target.id!=='form')return;ev.preventDefault();try{const submitted=submitFn;submitted(new FormData(ev.target));if(submitFn===submitted)closeModal();}catch(err){ev.target.querySelector('.error').textContent=err.message;}});
document.addEventListener('click',ev=>{const el=ev.target.closest('[data-a]');if(!el)return;const a=el.dataset.a,v=el.dataset.v;try{switch(a){
 case 'main-page':{const page=studioPages.find(p=>p.id===v);showPage(lastView.get(v)||Object.keys(page.views)[0]);break;}
 case 'affiliation':academyDialog(Number(v));break;case 'career-affiliation':academyDialog(Number(v),true);break;case 'mobilemenu':menuOpen=!menuOpen;render();break;case 'nav':showPage(v);break;case 'import':$('file').click();break;case 'export':openBuildOutput();break;case 'close':closeModal();break;case 'project':projectSettings();break;
 case 'undo':restore(true);break;case 'redo':restore(false);break;
 case 'validate':validation=checkWorkspace(doc);expanded=true;if(['calendar','graph'].includes(section)){render();document.querySelector('.console')?.scrollIntoView({block:'nearest'});}else modal('Project validation',validationBody());break;
 case 'console':expanded=!expanded;render();break;
 case 'help':modal('Editor guide', '<ol class="guide"><li><b>Competition &amp; calendar</b> sets the season order and the brackets each competition runs. Select a championship node to open its graph.</li><li><b>League structure &amp; rosters</b> organizes conferences, divisions, clubs and players. The roster editor can generate missing starters.</li><li><b>Project rules</b> sets the starting season, player generation, match tuning and eligibility.</li><li><b>Database builder</b> lets you edit project JSON, inspect engine source, and validate the file you want to export. Save a workspace to resume editing on another device.</li></ol>' );break;
 default:if(!leagueGraphAction(a,v)&&!builderAction(a,v)&&!databaseAction(a,v)&&!graphAction(a,v,el))contentAction(a,v,el);
 }}catch(err){const out=$('dialog').open&&$('dialog-body').querySelector('.error');if(out)out.textContent=err.message;else notify(err.message);}});
$('file').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;try{requireValue(f.size<=200e6,'Choose a file smaller than 200 MB');const data=JSON.parse((await f.text()).replace(/^\uFEFF/,''));if(!data.kind&&Array.isArray(data.teams)&&Array.isArray(data.players)){legacyImportDialog(data,f.name);return;}if(data.kind==='mobagm-starting-database'){reviewStudioDatabase(data);return;}const next=importStudio(data,doc);edit(()=>{doc=next;reset();section=data.kind==='mobagm-starting-database'?'roster':'graph';},'Imported '+f.name,true);}catch(err){notify(err.message);}finally{ev.target.value='';}};
document.addEventListener('keydown',ev=>{if($('dialog').open||ev.target.closest('input,textarea,select'))return;if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='z'){ev.preventDefault();restore(!ev.shiftKey);}if(ev.key==='Escape'){armed=null;menuOpen=false;render();}});
document.querySelectorAll('i[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
