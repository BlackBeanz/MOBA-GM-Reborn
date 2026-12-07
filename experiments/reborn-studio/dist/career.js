/* Full saves are opened in memory. The portable workspace never includes career history. */
let career=null;
function inspectCareer(save,name){
 requireValue(Array.isArray(save.teams)&&Array.isArray(save.players)&&save.gameAttributes,'Select a full MOBA GM league export.');
 const attrs=StudioIdentity.attributes(save);
 requireValue(Number.isInteger(attrs.season)||Number.isInteger(save.startingSeason),'The export has no recognized career season.');
 career={save,name,dirty:false,attrs};showPage('archive');notify('Opened '+name);
}
function careerPage(){
 if(!career)return block('Open a career export','<p>Inspect competition history, coach appointments and division operating costs from a saved league. Career files stay in this tab.</p><div class="bar">'+button('career-load','Open league JSON','upload')+'</div>');
 const {save,attrs:a,name}=career,teams=new Map(save.teams.map(t=>[t.tid,t])),divs=Array.isArray(a.divs)?a.divs:[],coaches=a.studioCoachCareer?.coaches||[],ledger=Array.isArray(a.studioCareerLedger)?a.studioCareerLedger:[];
 const reg=rows=>Array.isArray(rows)?rows:[];
 return block(name,'<div class="stats"><div><b>'+e(a.season??save.startingSeason)+'</b><small>Season</small></div><div><b>'+teams.size+'</b><small>Clubs</small></div><div><b>'+save.players.length+'</b><small>Player records</small></div></div><div class="bar">'+button('career-load','Open another save','upload')+(career.dirty?button('career-export','Export edited save','download'):'')+((save.studioProject||a.studioProject)?button('career-project','Open calendar as workspace','graph'):'')+'</div>')+
 block('Academy affiliations',table(['Squad','Division','Affiliation',''],save.teams.map(t=>[e(t.region),e(divs.find(d=>d.did===t.did)?.name??t.did),e(academyLabel(save.teams,t)),button('career-affiliation','Edit','','plain',t.tid)])))+
 block('Division operating costs',(divs.length?table(['Division','Tier','Annual cost (game units)',''],divs.map(d=>[e(d.name),e(d.studioTier??1),Number.isFinite(d.studioOperatingCost)?e(d.studioOperatingCost.toLocaleString()):'Tier default',button('career-cost','Edit','settings','plain',d.did)])):'<p>The export contains no division definitions.</p>')+'<p class="muted" style="margin-top:12px">The head-coach finance build reads operating costs from saved division records.</p>')+
 block('Head coaches',reg(coaches).length?table(['Coach','Club','Background','Tactics','Development','Finance'],coaches.map(c=>[e(c.name),e(c.tid==null?'Available':teams.get(c.tid)?.abbrev||c.tid),e(c.origin||'—'),e(c.tactical??'—'),e(c.development??'—'),e(c.financial??'—')])):'<p>This export contains no head-coach records.</p>')+
 block('Recent competition results',ledger.length?table(['Season','Split','Competition','Champion','Games'],ledger.slice(-50).reverse().map(x=>[e(x.year),e(x.split),e(x.name||x.competitionId),e(x.champion?.abbrev||x.champion?.name||'—'),e(x.games??'—')])):'<p>The career ledger has no completed editions.</p>');
}
function careerAction(action,v){
 if(action==='career-load')return $('career-file').click();
 if(action==='career-export'){saveFile(career.name.replace(/\.json$/i,'')+'-studio-edited.json',career.save);return;}
 if(action==='career-project'){const p=copy(career.save.studioProject||career.attrs.studioProject);Engine.assertProject(p);edit(()=>{doc=workspace(p,null,null,{startingSeason:career.attrs.season||2026});reset();section='calendar';},'Opened career calendar',true);return;}
 if(action==='career-cost'){const d=career.attrs.divs.find(d=>d.did===Number(v));requireValue(d,'Unknown division');form('Division operating cost',field('Annual cost for '+d.name,'cost',d.studioOperatingCost??'','number','min="0" max="100000000" step="1" placeholder="Tier default"')+'<p class="muted">Leave blank to use the tier default. Export an edited save to keep this change.</p>',f=>{const v=f.get('cost');if(v==='')delete d.studioOperatingCost;else d.studioOperatingCost=Number(v);career.dirty=true;render();},'Apply to save copy');}
}
$('career-file').onchange=async ev=>{const f=ev.target.files[0];if(!f)return;try{requireValue(f.size<200e6,'Choose a career export smaller than 200 MB.');inspectCareer(JSON.parse((await f.text()).replace(/^\uFEFF/,'')),f.name);}catch(err){notify(err.message);}ev.target.value='';};
loadStudioRoute();if(initialIssue)notify(initialIssue);else persist();
