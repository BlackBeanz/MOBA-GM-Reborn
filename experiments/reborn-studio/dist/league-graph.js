'use strict';

function structureNode(kind,id,title,caption) {
 return '<button type="button" class="structure-node" draggable="'+['division','club'].includes(kind)+'" data-kind="'+kind+'" data-id="'+id+'" data-a="structure-node" data-v="'+kind+'/'+id+'"><small>'+e(caption)+'</small><b>'+e(title)+'</b></button>';
}
function structureTree(d){
 const tierRows=d.tiers.slice().sort((a,b)=>a.level-b.level);
 const records=new Map((doc.database?.teams||[]).map(t=>[t.tid,t]));
 return '<section class="structure-tree"><header><div><h2>League pyramid</h2><p>Select a tier, division or club to edit. Drag a club to change its division.</p></div><div class="bar">'+button('tier-new','Add tier','plus')+button('add-division','Add division','plus')+'</div></header><div class="tree-scroll">'+tierRows.map(t=>{
  const divisions=d.divisions.filter(v=>v.tier===t.id);
  return '<section class="tree-tier">'+structureNode('tier',t.id,t.name,'Tier '+t.level)+'<div class="tree-branches">'+(divisions.map(v=>{
   const conference=d.conferences.find(c=>c.cid===v.cid),clubs=d.teams.filter(c=>c.did===v.did);
   return '<section class="tree-division"><div class="division-strip">'+structureNode('division',v.did,v.name,conference.name)+'<span>'+clubs.length+' '+(clubs.length===1?'club':'clubs')+'</span></div><div class="tree-clubs">'+(clubs.map(c=>{
    const team=records.get(c.tid),link=team&&academyLabel(doc.database.teams,team);
    return structureNode('club',c.tid,team?.region||c.name,c.abbrev+(link&&link!=='Independent'?' · '+link:''));
   }).join('')||'<p>Drop a club here.</p>')+'</div></section>';
  }).join('')||'<p>Drag a division onto this tier to assign it.</p>')+'</div></section>';
 }).join('')+'</div></section>';
}
function setStructureLink(d,kind,id,target){
 if(kind==='division'){
  const div=d.divisions.find(v=>v.did===id);
  requireValue(div&&d.tiers.some(t=>t.id===target),'Choose an existing tier.');
  div.tier=target;
 }else{
  const club=d.teams.find(t=>t.tid===id), to=d.divisions.find(v=>v.did===target);
  const from=d.divisions.find(v=>v.did===club?.did);
  requireValue(from&&to&&to.cid===from.cid,'Choose a division in the same conference.');
  club.did=target;
 }
 StudioEcosystem.validateDesign(d);
 return d;
}
function bindStructureTree(){
 const container=document.querySelector('.structure-tree');
 if(!container)return;
 let dragged;
 container.ondragstart=ev=>{const n=ev.target.closest('[draggable="true"]');if(n){dragged=n;ev.dataTransfer.setData('text/plain',n.dataset.v);}};
 container.ondragend=()=>{dragged=null;};
 const target=ev=>{const node=ev.target.closest('.structure-node');return dragged&&node&&node.dataset.kind===(dragged.dataset.kind==='club'?'division':'tier')?node:null;};
 container.ondragover=ev=>{if(target(ev))ev.preventDefault();};
 container.ondrop=ev=>{const node=target(ev);if(!node)return;ev.preventDefault();try{applyStructure(setStructureLink(copy(topology()),dragged.dataset.kind,Number(dragged.dataset.id),Number(node.dataset.id)),false);}catch(err){notify(err.message);}dragged=null;};
}
function tierForm(id){
 const d=copy(topology()),t=d.tiers.find(t=>t.id===id);
 const level=t?.level??Math.max(0,...d.tiers.map(x=>x.level))+1;
 form(t?'Edit tier':'Add tier',field('Tier name','name',t?.name||'','text','required maxlength="100"')+field('Level','level',level,'number','required min="1" max="32"')+(t&&!d.divisions.some(v=>v.tier===id)?'<label><input type="checkbox" name="remove"> Delete this empty tier</label>':''),f=>{
 if(f.has('remove'))d.tiers=d.tiers.filter(x=>x.id!==id);
 else{const values={name:f.get('name').trim(),level:Number(f.get('level'))};if(t)Object.assign(t,values);else d.tiers.push({id:Suite.nextId(d.tiers,'id'),...values});}
 applyStructure(d,false);
 });
}
function deleteClubFromProject(w,tid,release,rebuild){
 const next=copy(w),db=next.database;
 requireValue(db?.teams.some(t=>t.tid===tid),'Club no longer exists.');
 db.teams=db.teams.filter(t=>t.tid!==tid);for(const child of db.teams)if(child.parentTid===tid)delete child.parentTid;
 db.players=release?db.players.map(p=>p.tid===tid?{...p,tid:-1}:p):db.players.filter(p=>p.tid!==tid);
 if(rebuild){
  requireValue(!db.teams.some(t=>t.parentTid!=null),"Keep the existing calendar or unlink the remaining academies before rebuilding divisions.");
  const ids=new Map(db.teams.map((t,i)=>[t.tid,i]));
  for(const t of db.teams)t.tid=ids.get(t.tid);
  for(const p of db.players)if(p.tid>=0)p.tid=ids.get(p.tid);
  next.calendar=db.teams.length>=2?calendarForDatabase(db):Engine.makeProject();
  next.calendar.name=w.calendar.name;next.layout={};next.legacy=null;next.preset=null;
 }else{
  requireValue(!next.legacy,'This workspace contains original suite membership. Choose a replacement calendar or export the original suite first.');
  for(const profile of next.calendar.profiles){
   const d=profile.leagueDesign;
   if(d){d.teams=d.teams.filter(t=>t.tid!==tid);StudioEcosystem.validateDesign(d);}
   for(const n of profile.nodes){
    const s=n.extraTournament?.selection;
    requireValue(!n.teamIds?.includes(tid)&&![s,...(s?.sources||[])].some(x=>x?.ids?.includes(tid)),'This club is selected explicitly in '+(n.extraTournament?.name||n.id)+'. Edit the selection or choose a replacement calendar.');
   }
  }
 }
 Roster.validate(db);
 return next;
}
function removalForm(kind,id){
 const team=kind==='club',db=doc.database,row=team?db.teams.find(t=>t.tid===id):db.players.find(p=>p.pid===id);
 requireValue(row,'Record no longer exists.');
 const title=team?row.region:row.userID;
 form('Delete '+title,team?'<p class="intro">'+db.players.filter(p=>p.tid===id).length+' players are assigned to this club. Any surviving academies of this parent become independent.</p>'+dropdown('Players','players',[['release','Move to free agency'],['remove','Delete with club']],'release')+dropdown('Calendar','calendar',[['keep','Keep existing calendar and club IDs'],['replace','Replace calendar and renumber remaining clubs']],'keep')+'<p class="form-note">Replacing the calendar also clears graph layouts and original suite assets. Review qualification quotas after changing club counts.</p>':'<p class="intro">Remove this player from the starting database. Undo restores the record.</p>',f=>{
 const next=team?deleteClubFromProject(doc,id,f.get('players')==='release',f.get('calendar')==='replace'):{...doc,database:Roster.validate({...db,players:db.players.filter(p=>p.pid!==id)})};
 edit(()=>{doc=next;reset();},'Deleted '+title,true);
 },team?'Delete club':'Delete player');
}
function leagueGraphAction(a,v){
 if(a==='tier-new'){tierForm(null);return true;}
 if(a==='delete-club'||a==='delete-player'){removalForm(a==='delete-club'?'club':'player',Number(v));return true;}
 if(a!=='structure-node')return false;
 const [kind,key]=v.split('/'),id=Number(key);
 if(kind==='tier')tierForm(id);
 else if(kind==='division')divisionDialog(id);
 else{
  const d=copy(topology()),club=d.teams.find(t=>t.tid===id),from=d.divisions.find(v=>v.did===club.did);
  form('Edit '+club.abbrev,dropdown('Division','did',d.divisions.filter(v=>v.cid===from.cid).map(v=>[v.did,v.name]),club.did)+(doc.database?.teams.some(t=>t.tid===id)?button('affiliation','Edit academy affiliation','','btn',id):''),f=>applyStructure(setStructureLink(d,'club',id,Number(f.get('did'))),false));
 }
 return true;
}
