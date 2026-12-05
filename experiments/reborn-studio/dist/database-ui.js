'use strict';

let clubFilter = '', recordPage = 0;
const pageSize = 20;

function useDatabaseProject(next, message) {
  edit(() => {
    doc = next;
    reset();
    section = 'roster'; dbTab = 'teams'; query = ''; clubFilter = ''; recordPage = 0;
  }, message, true);
}

function createDatabaseDialog() {
  const counts = StudioIdentity.regions.map(r => field(StudioEcosystem.regions[r], 'count-'+r, r==='NA'?8:0, 'number', 'min="0" max="256" step="1"')).join('');
  form('Create a database',
    field('Database name','name','','text','required autofocus maxlength="100" placeholder="e.g. Pacific League"') +
    '<div class="fields">' + dropdown('League layout','layout',Object.entries(databaseLayouts).map(([id,l])=>[id,l.label]),'na') +
    field('Starting season','year',doc.options.startingSeason,'number','min="1900" max="9999" required') + '</div>' +
    '<div id="custom-counts" hidden><p class="intro">Set the number of clubs in each region. Custom sizes can be exported as a database and a calendar.</p><div class="count-grid">'+counts+'</div></div>' +
    '<label class="checkline"><input type="checkbox" name="populate" checked><span>Generate five starters per club<small>You can edit every player or leave the lineups empty.</small></span></label>' +
    '<p class="form-note">Creates a new workspace with a matching calendar. Undo returns to your current project.</p>', f => {
      const slots = Object.fromEntries(StudioIdentity.regions.map(r=>[r,Number(f.get('count-'+r))]));
      useDatabaseProject(newDatabase(f.get('name'),f.get('layout'),slots,f.has('populate'),Number(f.get('year'))),'Database created');
    },'Create database');
  const selector = $('form').elements.layout;
  selector.onchange = () => { $('custom-counts').hidden = selector.value !== 'custom'; };
}

function legacyImportDialog(file, filename) {
  const info = legacyRosterInfo(file);
  const recognized = new Set(info.groups.flatMap(g=>[...g.regions]));
  let mapped = '';
  for (const g of info.groups.filter(g=>g.unknown)) {
    const suggested = g.regions.size===1 ? [...g.regions][0] : '';
    mapped += dropdown(g.name+' · '+g.unknown+' unmapped clubs','region-'+g.cid,[['','Choose a region'],...Object.entries(StudioEcosystem.regions)],suggested);
  }
  const scope = [['','All clubs and free agents'],...StudioIdentity.regions.filter(r=>recognized.has(r)||mapped).map(r=>[r,StudioEcosystem.regions[r]+' only'])];
  form('Import a legacy roster','<p class="intro">'+e(filename)+' · '+file.teams.length+' clubs. Import active players and free agents into a new starting database.</p>' +
    field('Database name','name',filename.replace(/\.json$/i,''),'text','required maxlength="100"') +
    '<div class="fields">'+field('Starting season','year',info.year,'number','min="1900" max="9999" required')+dropdown('Clubs to import','scope',scope,'')+'</div>'+mapped,
    f => {
      const mapping=Object.fromEntries(info.groups.map(g=>[g.cid,f.get('region-'+g.cid)]));
      const result=convertLegacyRoster(file,f.get('name'),Number(f.get('year')),mapping,f.get('scope'));
      const db=result.project.database, c=result.changes;
      const regions=[...regionTotals(db)].map(([r,n])=>'<span>'+e(r)+' <b>'+n+'</b></span>').join('');
      let detail = c.inactive+' inactive or prospect records excluded. ';
      if (c.outside) detail+=c.outside+' players outside the selected region excluded. ';
      const adjustments = [[c.handles,'duplicate gamer IDs renamed'],[c.abbreviations,'duplicate club codes renamed'],[c.countries,'nationalities defaulted'],[c.ages,'ages defaulted or limited'],[c.ratings,'ratings limited to Studio ranges']].filter(([n])=>n).map(([n,label])=>n+' '+label).join(' · ');
      form('Review imported roster','<p class="intro"><b>'+e(db.name)+'</b> · '+db.teams.length+' clubs and '+db.players.length+' players.</p><div class="region-chips">'+regions+'</div><p class="intro">'+e(detail)+e(adjustments)+'</p><p class="intro">'+(databaseShape(db)?'This club layout supports a compiled career start. Review lineups before exporting.':'This club layout supports separate database and calendar exports. The current game compiler accepts 10 NA or EU, 57 classic international, or 116 Worlds clubs.')+'</p><p class="form-note">This creates a fresh workspace. Career history stays in the original file.</p>',
      ()=>useDatabaseProject(result.project,'Imported '+db.name),'Use this database');
    },'Preview import');
}

function reviewStudioDatabase(database) {
  Roster.validate(database);
  form('Import starting database','<p class="intro"><b>'+e(database.name)+'</b> · '+database.teams.length+' clubs and '+database.players.length+' players.</p>'+
    dropdown('Season calendar','calendar',[['keep','Keep the current project calendar'],['new','Create a matching calendar']],'keep'),
    f => {
      const next=f.get('calendar')==='new'?databaseProject(database,doc.options.startingSeason):{...doc,database};
      useDatabaseProject(next,'Starting database imported');
    },'Import database');
}

function rosterTabBar(database) {
  return '<div class="db-tabs" aria-label="Database views">'+[['teams','Clubs',database.teams.length],['players','Players',database.players.length]].map(([v,l,n])=>'<button type="button" data-a="db-tab" data-v="'+v+'" aria-pressed="'+(dbTab===v)+'" class="'+(dbTab===v?'active':'')+'">'+icon(v==='teams'?'shield':'users')+l+' <span>'+n+'</span></button>').join('')+'</div>';
}

function lineupIndex(database) {
  const clubs=new Map(database.teams.map(t=>[t.tid,{team:t, players:[], roles:new Set()}]));
  for (const p of database.players) {
    const row=clubs.get(p.tid);
    if (row) {row.players.push(p);row.roles.add(p.role);}
  }
  return clubs;
}

function rosterPage() {
  const d=doc.database;
  if (!d) return block('Build your starting roster','<p>Create clubs and players together, or import an existing roster for this calendar.</p><div class="bar">'+button('new-db','Create database','plus','btn primary')+button('db-import','Import roster','upload')+'</div>');
  const clubs=lineupIndex(d), complete=[...clubs.values()].filter(c=>c.roles.size===Roster.roles.length).length;
  const shape=databaseShape(d), gaps=d.teams.length-complete;
  const summary='<section class="db-summary"><div><div class="db-meta">'+icon('database',16)+'Starting database</div><h2>'+e(d.name)+'</h2><div class="region-chips">'+[...regionTotals(d)].map(([r,n])=>'<span>'+e(r)+' <b>'+n+'</b></span>').join('')+'</div></div><div class="lineup-summary"><span>Starting lineups</span><strong>'+complete+' <small>/ '+d.teams.length+' clubs</small></strong><progress max="'+Math.max(1,d.teams.length)+'" value="'+complete+'" aria-label="Complete starting lineups"></progress></div></section>';
  const filter= dbTab==='players'?dropdown('Organization','club-filter',[['','All clubs and free agents'],[-1,'Free agents'],...d.teams.map(t=>[t.tid,t.region])],clubFilter):'';
  const history='<div class="db-history">'+ib('undo','Undo last change','undo',!undo.length)+ib('redo','Redo change','redo',!redo.length)+'</div>';
  const manager='<section class="db-manager">'+'<div class="db-toprow">'+rosterTabBar(d)+history+'</div><div class="db-toolbar">'+field('Search '+(dbTab==='teams'?'clubs':'players'),'search',query,'search','id="search" placeholder="Name, code or region"')+filter+
    '<div class="db-tools">'+(dbTab==='teams'&&d.teams.length?button('club-list','Edit club list','layers'):'')+button('add-record',dbTab==='teams'?'Add club':'Add player','plus','btn')+'</div></div><div id="records">'+rosterTable(clubs)+'</div></section>';
  const actions='<section class="db-actions"><div><h3>Lineup tools</h3><p>'+ (gaps?gaps+' club'+(gaps===1?' needs':'s need')+' at least one starting role.':'Every club has all five starting roles.')+'</p>'+ (gaps?button('db-fill','Fill missing roles','users'):'')+'</div><div><h3>Export database</h3><p>'+(shape?'Check club eligibility and the calendar before starting a career.':'Custom club counts support separate starting database and calendar exports.')+'</p><div class="db-tools">'+button('savefile','Save database','download','btn','database')+(shape?button('db-review','Review career start','play','btn'):button('db-calendar','Review calendar','calendar'))+'</div></div></section>';
  return summary+manager+actions;
}

function rosterTable(clubs=lineupIndex(doc.database)) {
  const d=doc.database, isClub=dbTab==='teams', q=query.trim().toLowerCase();
  const rows=d[dbTab].filter(r=>{
    if(!isClub && clubFilter!=='' && String(r.tid)!==clubFilter)return false;
    const terms=isClub?[r.region,r.name,r.abbrev,r.country,StudioEcosystem.regions[r.country]]:[r.userID,r.firstName,r.lastName,r.role,r.country,clubs.get(r.tid)?.team.region];
    return terms.join(' ').toLowerCase().includes(q);
  });
  const total=rows.length;
  const team=clubFilter!==''&&dbTab==='players'?clubs.get(Number(clubFilter)):null;
  const missing=team?Roster.roles.filter(r=>!team.roles.has(r)):[];
  const gapNote=missing.length?'<div class="gap-note">Missing '+e(missing.join(', '))+' '+button('club-fill','Fill this lineup','users','plain',team.team.tid)+'</div>':'';
  if(!total) return gapNote+'<div class="db-empty"><b>'+(!isClub&&!d.players.length?'Your player list is empty':'No matching '+(isClub?'clubs':'players'))+'</b><p>'+(!isClub&&!d.players.length?'Add a player or fill missing roles to build your first lineup.':'Try another search or organization.')+'</p></div>';
  recordPage=Math.max(0,Math.min(recordPage,Math.ceil(total/pageSize)-1));
  const start=recordPage*pageSize, slice=rows.slice(start,start+pageSize);
  const html=table(isClub?['Club','Region','Starting roles','Actions']:['Player','Club','Role','Nationality','Actions'],slice.map(r=>{
    if(isClub){
      const {roles}=clubs.get(r.tid);
      return ['<div class="club-label"><span class="club-code" style="--club-color:'+e(r.studioDefaultColor)+'">'+e(r.abbrev)+'</span><b>'+e(r.region)+'</b></div>',e(r.country),'<span class="availability '+(roles.size===5?'complete':'')+'">'+roles.size+' / 5</span>','<div class="db-tools">'+button('club-roster','Lineup','','plain',r.tid)+button('edit-row','Edit','','plain',r.tid)+'</div>'];
    }
    return ['<b>'+e(r.userID)+'</b><small class="subname">'+e(r.firstName+' '+r.lastName)+'</small>',e(clubs.get(r.tid)?.team.abbrev||'Free agent'),e(r.role),e(r.country),button('edit-row','Edit','','plain',r.pid)];
  }));
  const footer='<div class="db-pager"><span>'+(start+1)+'–'+(start+slice.length)+' of '+total+'</span><div>'+ib('db-prev','Previous page','undo',recordPage===0)+ib('db-next','Next page','redo',start+slice.length>=total)+'</div></div>';
  return gapNote+html+footer;
}

function reviewCareerStart(calendarOnly=false) {
  const checks=checkWorkspace(doc,!calendarOnly);
  const good=checks.every(row=>row.ok);
  validation=checks;
  modal(calendarOnly?'Review calendar':'Review career start',validationBody()+'<footer>'+button('close','Close')+(good?button('savefile',calendarOnly?'Export calendar':'Export career start','download','btn primary',calendarOnly?'calendar':'start'):'')+'</footer><div class="error" role="alert"></div>');
  validation=null;
}

function databaseAction(action,value) {
  switch (action) {
    case 'club-list': clubListDialog();break;
    case 'new-db': createDatabaseDialog();break;
    case 'db-import': $('roster-file').click();break;
    case 'db-tab': dbTab=value;query='';clubFilter='';recordPage=0;render();break;
    case 'club-roster': dbTab='players';clubFilter=value;query='';recordPage=0;render();break;
    case 'db-fill': case 'club-fill': {
      const tid=action==='club-fill'?Number(value):null;
      const next=fillLineups(doc.database,doc.options.seed,tid);
      const added=next.players.length-doc.database.players.length;
      edit(()=>doc.database=next,'Added '+added+' missing starters');break;
    }
    case 'db-review': reviewCareerStart();break;
    case 'db-calendar': reviewCareerStart(true);break;
    case 'db-prev': case 'db-next': recordPage+=action==='db-next'?1:-1;$('records').innerHTML=rosterTable();break;
    default: return false;
  }
  return true;
}
document.addEventListener('change', ev=>{
  if (ev.target.name==='club-filter') {clubFilter=ev.target.value;recordPage=0;$('records').innerHTML=rosterTable();}
});
$('roster-file').onchange=async ev=>{
  const file=ev.target.files[0];if(!file)return;
  try {
    requireValue(file.size<=200e6,'Choose a roster smaller than 200 MB.');
    const data=JSON.parse((await file.text()).replace(/^\uFEFF/,''));
    if(data.kind==='mobagm-starting-database')reviewStudioDatabase(data);
    else if(data.kind===Compiler.kind || data.kind==='reborn-studio-workspace'){
      const w=importStudio(data,doc);requireValue(w.database,'This file contains a calendar only.');reviewStudioDatabase(w.database);
    }else legacyImportDialog(data,file.name);
  } catch(err){notify(err.message);} finally{ev.target.value='';}
};

function clubListDialog() {
  const database=doc.database, regions=[...regionTotals(database).keys()];
  const rows=region=>database.teams.filter(t=>t.country===region).map(t=>t.region+'\t'+t.abbrev).join('\n');
  form('Edit club list',dropdown('Competitive region','region',regions.map(r=>[r,StudioEcosystem.regions[r]]),regions[0])+
    '<p class="intro">Paste two columns from a spreadsheet, with club name followed by club code. Keep the row order to retain player assignments.</p><label class="field">Club names and codes<textarea id="club-list" class="club-list" name="clubs" rows="10" spellcheck="false">'+e(rows(regions[0]))+'</textarea></label>',
    f=>{
      const next=renameClubList(database,$('form').elements.region.value,f.get('clubs'));
      edit(()=>doc.database=next,'Club list updated');
    },'Save club list');
  const input=$('club-list'), select=$('form').elements.region;
  // Keep one region per edit, so changing regions cannot discard typed names.
  input.oninput=()=>{select.disabled=input.value!==rows(select.value);};
  select.onchange=()=>{input.value=rows(select.value);};
}
