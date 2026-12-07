/* Affiliation model from experimental/academy-affiliations at 452c7aee. */
const AcademyModel=(()=>{
const identityFields=Object.freeze(['country','countrySpecific','studioHomeCountry','studioLanguage','imgURLCountry','imgURL','imgURLStadium']);
function index(teams){
 const byTid=new Map(teams.map(t=>[t.tid,t]));
 if(byTid.size!==teams.length)throw Error('Duplicate team ID in affiliations');
 for(const t of teams){
  if(t.parentTid==null)continue;
  const p=byTid.get(t.parentTid);
  if(!Number.isSafeInteger(t.parentTid)||!p||p.tid===t.tid||p.parentTid!=null)throw Error('Academy '+t.tid+' requires an existing independent parent club');
  if(t.country&&p.country&&t.country!==p.country)throw Error('Academy '+t.tid+' and parent must share a competitive region');
  if(t.did===p.did)throw Error('Academy '+t.tid+' must compete in a separate division from its parent');
 }
 return byTid;
}
function inherit(teams){
 const byTid=index(teams);
 return teams.map(t=>{
  if(t.parentTid==null)return t;
  const p=byTid.get(t.parentTid),out={...t};
  for(const k of identityFields){if(p[k]!==undefined)out[k]=p[k];}
  out.strategy=p.strategy??t.strategy;
  // Unique name, abbrev, tid, cid/did, budget, coach and all statistics stay local.
  return out;
 });
}
return {index,inherit,identityFields};
})();

function academyStart(){
 const db=Compiler.singleDraft();
 db.name='North America Academy System';
 const academies=db.teams.map(t=>({...t,tid:t.tid+10,parentTid:t.tid,region:t.region+' Academy',name:t.name+' Academy',abbrev:t.abbrev+'A'}));
 db.teams.push(...academies);
 const project=workspace(copy(academyCalendar),Compiler.fill(db),'na-academy');
 syncAcademies(project);
 return project;
}
function checkedAffiliations(calendar,teams,careerTeams=false){
 if(!teams.some(t=>t.parentTid!=null))return;
 requireValue(calendar?.modularOnly&&calendar.matchEngineVersion===3,'Academies require a modular-only v3 calendar.');
 requireValue(calendar.profiles?.length,'Add a season era before linking academies.');
 if(careerTeams)AcademyModel.index(teams);
 for(const p of calendar.profiles){
  const design=p.leagueDesign;
  requireValue(design||careerTeams,'Set up senior and academy divisions in every linked season era.');
  const rows=careerTeams?StudioEcosystem.projectTeams(design,teams):teams.map(t=>{
   const slot=design.teams.find(row=>row.tid===t.tid);
   requireValue(slot,'Assign every club to a division in '+p.name+'.');
   return {...t,did:slot.did};
  });
  AcademyModel.index(rows);
  const families=new Set(rows.filter(t=>t.parentTid!=null).flatMap(t=>[t.tid,t.parentTid]));
  const divisions=new Set(rows.filter(t=>families.has(t.tid)).map(t=>t.did));
  requireValue(!(design?.movement||[]).some(r=>divisions.has(r.upper)||divisions.has(r.lower)),'Remove promotion or relegation involving affiliated divisions in '+p.name+'.');
 }
}
function syncAcademies(w){
 const db=w.database;if(!db)return;
 checkedAffiliations(w.calendar,db.teams);
 const byId=new Map(db.teams.map(t=>[t.tid,t]));
 for(const t of db.teams){
  if(t.parentTid==null)continue;
  const parent=byId.get(t.parentTid);
  for(const key of [...AcademyModel.identityFields,'strategy','studioDefaultColor'])if(parent[key]!==undefined)t[key]=parent[key];
 }
 for(const p of w.calendar.profiles)for(const slot of p.leagueDesign?.teams||[]){
  const t=byId.get(slot.tid);if(!t)continue;
  if(t.parentTid!=null)slot.parentTid=t.parentTid;else delete slot.parentTid;
 }
}
function commitCareerLinks(next){
 const calendars=new Set([career.save.studioProject,career.attrs.studioProject].filter(Boolean));
 checkedAffiliations(career.save.studioProject||career.attrs.studioProject,next,true);
 for(const calendar of calendars)checkedAffiliations(calendar,next,true);
 const teams=AcademyModel.inherit(next),byId=new Map(teams.map(t=>[t.tid,t]));
 const colors=career.attrs.clubPresentation?.colors;
 for(const t of teams)if(colors&&t.parentTid!=null&&colors[t.parentTid]!=null)colors[t.tid]=copy(colors[t.parentTid]);
 for(const calendar of calendars)for(const p of calendar.profiles)for(const slot of p.leagueDesign?.teams||[]){
  const parent=byId.get(slot.tid)?.parentTid;
  if(parent==null)delete slot.parentTid;else slot.parentTid=parent;
 }
 career.save.teams=teams;career.dirty=true;
}
function academyDialog(id,isCareer=false){
 const rows=isCareer?career.save.teams:doc.database.teams;
 const child=rows.find(t=>t.tid===id),current=child.parentTid??'';
 const calendar=isCareer?(career.save.studioProject||career.attrs.studioProject):doc.calendar;
 const choices=[['','Independent club']];
 for(const t of rows){
  if(t.tid===id||t.parentTid!=null||t.country!==child.country)continue;
  choices.push([t.tid,t.region+' ('+t.abbrev+')']);
 }
 form('Academy affiliation · '+child.abbrev,dropdown('Parent organization','parent',choices,current)+
 '<p class="form-note">An academy shares parent branding and roster authority. It keeps its own roster, coach and finances. Linked clubs need separate divisions in every era.</p>',f=>{
  const next=rows.map(t=>({...t})),team=next.find(t=>t.tid===id);
  if(f.get('parent')==='')delete team.parentTid;else team.parentTid=Number(f.get('parent'));
  checkedAffiliations(calendar,next,isCareer);
  if(isCareer){commitCareerLinks(next);render();notify('Affiliation updated in the save copy');}
  else edit(()=>doc.database.teams=next,'Affiliation updated');
 });
}
function academyLabel(teams,t){
 if(t.parentTid!=null)return 'Academy of '+(teams.find(p=>p.tid===t.parentTid)?.abbrev||'#'+t.parentTid);
 const children=teams.filter(c=>c.parentTid===t.tid);
 return children.length?'Parent of '+children.map(c=>c.abbrev).join(', '):'Independent';
}
