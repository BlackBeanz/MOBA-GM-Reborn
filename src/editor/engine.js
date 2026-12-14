/* Apache-2.0. Shared, deterministic Studio graph compiler; no DOM or game dependencies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./live-tournament.js'),require('./ecosystem.js'));
  else root.StudioEngine = factory(root.StudioLiveTournament,root.StudioEcosystem);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Live, Eco) {
  'use strict';
  const VERSION = 22, MAX_MATCHES = 50000, MAX_TEAMS = 256;
  const anchors = {
    single: ['start','summer','summerPlayoffs','awards','resign','freeAgency','end'],
    double: ['start','spring','springPlayoffs','midseason','summer','summerPlayoffs','awards','resign','freeAgency','end'],
  };
  const titles = {start:'Preseason',spring:'Spring split',summer:'Summer split',legacy:'Native schedule',roundRobin:'Round robin',springPlayoffs:'Spring playoffs / MSI',summerPlayoffs:'Summer playoffs / Worlds',midseason:'Midseason',awards:'Season awards',resign:'Re-sign players',freeAgency:'Free agency',competition:'Competition',end:'Next year'};
  const scheduleTypes = new Set(['legacy','roundRobin']);
  const fail = msg => { throw new Error(msg); };
  const integer = (v,min,max) => Number.isInteger(v) && v >= min && v <= max;
  const validId = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(v);
  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  function makeProfile(mode='single', from=1900, to=9999, name='Default format', id='format-1') {
    if (!Object.hasOwn(anchors,mode)) fail('Unknown season mode');
    const nodes=[];
    for (const type of anchors[mode]) {
      nodes.push({id:type,type,x:40+(nodes.length%3)*240,y:40+Math.floor(nodes.length/3)*150,...(type==='freeAgency'?{days:30}:{})});
      if (type==='spring'||type==='summer') nodes.push({id:type+'-schedule',type:'legacy',x:40+(nodes.length%3)*240,y:40+Math.floor(nodes.length/3)*150});
    }
    return {id,name,mode,from,to,nodes,edges:nodes.slice(1).map((n,i)=>({from:nodes[i].id,to:n.id}))};
  }
  function makeProject(){return {version:2, name:'My competitive calendar',profiles:[makeProfile('single',1900,9999,'Single split','single-default'),makeProfile('double',1900,9999,'Two splits','double-default')]};}
  function compileProfile(p) {
    if(!isObject(p)||!validId(p.id)||typeof p.name!=='string'||p.name.length<1||p.name.length>100||!Object.hasOwn(anchors,p.mode)||!integer(p.from,1900,9999)||!integer(p.to,p.from,9999)) fail('Invalid format ID, name, mode or year range');
    if(!Array.isArray(p.nodes)||!Array.isArray(p.edges)) fail('Calendar must contain nodes and edges');
    if(p.nodes.length>128) fail('Calendar exceeds 128 nodes ('+p.nodes.length+')');
    if(p.edges.length!==p.nodes.length-1) fail('Connect every node in one complete, non-branching chain ('+p.nodes.length+' nodes, '+p.edges.length+' edges)');
    const map=new Map(), incoming=new Map(), outgoing=new Map();
    for(const n of p.nodes){
      if(!isObject(n)||!validId(n.id)||map.has(n.id)||!Object.hasOwn(titles,n.type)||!Number.isFinite(n.x)||!Number.isFinite(n.y)||n.x<0||n.y<0||n.x>10000||n.y>10000) fail('Invalid or duplicate node');
      if(n.type==='roundRobin'&&(!integer(n.rounds,1,8)||!['conference','division','all','crossConference'].includes(n.scope)||!(n.conference===null||integer(n.conference,0,999)))) fail('Round robin needs 1–8 meetings, a valid scope and optional conference ID');
      if(n.type==='roundRobin'&&n.teamIds!==undefined&&(!Array.isArray(n.teamIds)||n.teamIds.length<2||n.teamIds.length>MAX_TEAMS||new Set(n.teamIds).size!==n.teamIds.length||n.teamIds.some(id=>!integer(id,0,1000000))))fail('Explicit team selection requires 2–256 unique IDs');
      if(n.extraTournament?.parallelGroup!==undefined&&n.type!=='competition')fail('Parallel groups are for standalone competition nodes only');
      if(n.extraTournament!==undefined){if(!['springPlayoffs','summerPlayoffs','competition'].includes(n.type))fail('Cup can only attach to a playoff node');Live.validate(n.extraTournament);}
      if(n.replaceNative!==undefined&&(!['springPlayoffs','summerPlayoffs'].includes(n.type)||n.replaceNative!==true||!n.extraTournament?.competitionId))fail('Replacement requires a playoff anchor with a configured competition and stable ID');
      if(n.type==='competition'&&(!n.extraTournament||!n.extraTournament.competitionId))fail('Standalone competition requires a configuration and stable competition ID');
      if(n.type==='freeAgency'&&!integer(n.days,5,30))fail('Free agency must be 5–30 days');
      map.set(n.id,n);
    }
    for(const e of p.edges){
      if(!isObject(e)||!map.has(e.from)||!map.has(e.to)||e.from===e.to||outgoing.has(e.from)||incoming.has(e.to))fail('Edges must connect existing nodes without branches or duplicate inputs');
      outgoing.set(e.from,e.to);incoming.set(e.to,e.from);
    }
    const starts=p.nodes.filter(n=>n.type==='start');
    if(starts.length!==1||incoming.has(starts[0].id))fail('Exactly one preseason start is required');
    const chain=[],visited=new Set();let id=starts[0].id;
    while(id!==undefined){if(visited.has(id))fail('Cycle detected');visited.add(id);chain.push(map.get(id));id=outgoing.get(id);}
    if(chain.length!==p.nodes.length)fail('Disconnected nodes or cycle detected');
    const fixed=chain.filter(n=>!scheduleTypes.has(n.type)&&n.type!=='competition').map(n=>n.type);
    if(fixed.join(',')!==anchors[p.mode].join(','))fail('Native lifecycle nodes must remain in their required order');
    const stages={},competitions={Spring:[],Summer:[]},preCompetitions={Spring:[],Summer:[]},replacements={Spring:false,Summer:false};let split=null,days=30,competitionSplit=null,preStarted=false;
    for(const n of chain){
      if(n.type==='competition'){if(split&&stages[split].length){preStarted=true;preCompetitions[split==='spring'?'Spring':'Summer'].push(n.extraTournament);}else if(competitionSplit){competitions[competitionSplit].push(n.extraTournament);}else fail('Competition nodes must directly follow the completed schedule or native playoffs');continue;}
      competitionSplit=null;
      if(scheduleTypes.has(n.type)){
        if(!split)fail('Schedule nodes must be between a split and its playoffs');if(preStarted)fail('All schedule nodes must precede pre-playoff competitions');stages[split].push(n);
      }else{split=null;preStarted=false;if(n.type==='springPlayoffs'||n.type==='summerPlayoffs'){competitionSplit=n.type==='springPlayoffs'?'Spring':'Summer';if(n.extraTournament)competitions[competitionSplit].push(n.extraTournament);if(n.replaceNative)replacements[competitionSplit]=true;}if(n.type==='spring'||n.type==='summer'){split=n.type;stages[split]=[];}if(n.type==='freeAgency')days=n.days;}
    }
    for(const [stage,nodes] of Object.entries(stages)){
      if(!nodes.length)fail(stage+' needs a schedule node');
      if(nodes.some(n=>n.type==='legacy')&&nodes.length!==1)fail('Native schedule must be the only schedule node in its split');
    }
    for(const splitName of ['Spring','Summer']){const rules=[...preCompetitions[splitName],...competitions[splitName]];const ids=new Set();for(const r of rules){const id=Live.identity(r);if(ids.has(id))fail('Duplicate competition ID in a split: '+id);ids.add(id);}for(const [i,r] of rules.entries())if(Live.dependencies(r).some(d=>rules.slice(i).some(x=>Live.identity(x)===d.sourceId)))fail('Competition source must precede its dependent in the same split');}
    // Points sources are explicit current-season dependencies: spring or an earlier event in this split.
    for(const splitName of ['Spring','Summer']){const earlier=new Set(splitName==='Summer'?[...preCompetitions.Spring,...competitions.Spring].map(Live.identity):[]);for(const r of [...preCompetitions[splitName],...competitions[splitName]]){for(const d of Live.dependencies(r))if(d.currentYear&&!earlier.has(d.sourceId))fail('Current-season points source must precede its dependent: '+d.sourceId);earlier.add(Live.identity(r));}}
    // Groups must be contiguous within one side of the native/replacement boundary.
    for(const splitName of ['Spring','Summer']){const used=new Set();for(const list of [preCompetitions[splitName],competitions[splitName]]){let group=null,pools=[];for(const r of list){const next=r.parallelGroup||null;if(next!==group){group=next;pools=[];if(group){if(used.has(group))fail('Parallel group must be consecutive within a split and phase: '+group);used.add(group);}}if(group){const pool=Live.parallelPool(r);if(!pool||pools.some(p=>Live.parallelOverlap(p,pool)))fail('Parallel group has overlapping conference '+(pool?.cid??'?')+' entrant pool');pools.push(pool);}}}}
    for(const splitName of ['Spring','Summer'])for(const list of [preCompetitions[splitName],competitions[splitName]])for(const r of list)if(r.parallelGroup&&Live.dependencies(r).some(d=>list.some(x=>x.parallelGroup===r.parallelGroup&&Live.identity(x)===d.sourceId)))fail('Concurrent group cannot depend on an event in the same group');
    if(replacements.Spring&&!replacements.Summer)fail('Replacing spring requires replacing summer too: native summer seeding depends on spring playoff points');
    return {chain,stages,days,competitions,preCompetitions,replacements};
  }
  // Schema 20: a design-only Winter split before Spring. It is deliberately
  // separate from the native phase graph until the career runtime supports it.
  function validateWinterDraft(d){
    if(!isObject(d)||d.version!==1||!integer(d.rounds,1,8)||!integer(d.breakDays,0,30)||!Array.isArray(d.regions)||!integer(d.regions.length,2,64))fail('Invalid Winter draft: choose 2–64 regions, 1–8 meetings and a 0–30 day break');
    const ids=new Set();
    for(const r of d.regions){if(!isObject(r)||!integer(r.cid,0,999)||ids.has(r.cid)||!integer(r.playoffTeams,2,256))fail('Winter regions need distinct conference IDs and 2–256 playoff entrants');ids.add(r.cid);}
    const i=d.international;
    if(!isObject(i)||!validId(i.id)||!(/^[a-z0-9][a-z0-9_-]{0,63}$/).test(i.id)||d.regions.some(r=>i.id==='winter-region-'+r.cid)||typeof i.name!=='string'||!i.name.trim()||i.name.length>100||!Array.isArray(i.conferenceIds)||!integer(i.conferenceIds.length,2,32)||new Set(i.conferenceIds).size!==i.conferenceIds.length||i.conferenceIds.some(cid=>!ids.has(cid))||!integer(i.advance,2,i.conferenceIds.length)||![1,3,5].includes(i.groupBestOf)||![1,3,5].includes(i.knockoutBestOf))fail('Winter invitational requires distinct invited regions, a valid advancement count and odd best-of');
    if(d.nationsCup!==undefined){const n=d.nationsCup;if(!isObject(n)||Object.keys(n).some(k=>!['count','fallbackCounts'].includes(k))||![4,8,16].includes(n.count)||!Array.isArray(n.fallbackCounts)||n.fallbackCounts.some((v,j)=>![4,8,16].includes(v)||v>=n.count||j>0&&v>=n.fallbackCounts[j-1]))fail('Nations Cup requires 4, 8 or 16 teams and explicitly descending smaller fallback fields');}
    return d;
  }
  function makeWinterDraft(teams){
    if(!Array.isArray(teams)||teams.length>MAX_TEAMS)fail('Load a valid roster to design Winter');
    const counts=new Map();for(const t of teams){if(!integer(t.cid,0,999))fail('Winter roster requires conference IDs');counts.set(t.cid,(counts.get(t.cid)||0)+1);}
    const regions=[...counts.entries()].sort((a,b)=>a[0]-b[0]).map(([cid,count])=>({cid,playoffTeams:Math.min(4,count)}));
    const conferenceIds=regions.slice(0,5).map(r=>r.cid);
    return validateWinterDraft({version:1,rounds:1,breakDays:7,regions,international:{id:'winter-invitational',name:'Winter Invitational',conferenceIds,advance:Math.min(4,conferenceIds.length),groupBestOf:3,knockoutBestOf:5}});
  }
  function winterRules(d,profile){
    const regional=d.regions.map(r=>({competitionId:'winter-region-'+r.cid,name:'Winter Championship · CID '+r.cid,prestige:2,parallelGroup:'winter-regionals',selection:{scope:'conference',conference:r.cid,limit:r.playoffTeams,perConference:0},plan:{version:1,stages:[{type:'singleElimination',bestOf:5,advance:1}]}}));
    // For a closed development tier, senior Winter qualifiers must be division-scoped.
    const design=profile?.leagueDesign,academyDivisions=design?.divisions.filter(div=>design.teams.some(t=>t.did===div.did&&t.parentTid!=null))||[];
    if(academyDivisions.length){
      for(const r of regional){
        const div=design.divisions.find(x=>x.cid===r.selection.conference&&!academyDivisions.includes(x));
        if(!div)fail('Missing senior Winter division');
        r.selection.division=div.did;
      }
      for(const div of academyDivisions){
        const limit=Math.min(6,design.teams.filter(t=>t.did===div.did).length);
        regional.push({competitionId:'winter-academy-'+div.did,name:div.name+' Winter Championship',prestige:1,selection:{scope:'conference',conference:div.cid,division:div.did,limit,perConference:0},plan:{version:1,stages:[{type:'singleElimination',bestOf:5,advance:1,thirdPlace:true}]},prizes:[12000,5000,2000,1000]});
      }
    }
    const i=d.international,international={competitionId:i.id,name:i.name,prestige:4,selection:{scope:'pool',limit:i.conferenceIds.length,perConference:0,sources:i.conferenceIds.map(cid=>({scope:'prior',sourceId:'winter-region-'+cid,currentYear:true,take:1}))},plan:{version:1,stages:[{type:'roundRobin',groups:1,meetings:1,bestOf:i.groupBestOf,advance:i.advance},{type:'singleElimination',bestOf:i.knockoutBestOf,advance:1}]}};
    return {regional,international};
  }
  function compileWinter(profile,teams){
    if(!profile?.winterDraft)return null;
    if(profile.mode!=='double')fail('Winter requires a two-split base calendar');
    const d=validateWinterDraft(profile.winterDraft),counts=new Map();
    if(!Array.isArray(teams))fail('Load a roster to preview Winter');
    for(const t of teams)counts.set(t.cid,(counts.get(t.cid)||0)+1);
    if(counts.size!==d.regions.length||d.regions.some(r=>(counts.get(r.cid)||0)<r.playoffTeams))fail('Winter draft must cover every roster conference and fit its playoff field');
    const schedule=generate([{id:'winter-schedule',type:'roundRobin',rounds:d.rounds,scope:profile.leagueDesign?.teams.some(t=>t.parentTid!=null)?'division':'conference',conference:null}],teams);
    const {regional,international}=winterRules(d,profile);
    const earlier=new Map();for(const rule of regional){const state=Live.prepare(rule,teams);earlier.set(rule.competitionId,{type:'singleElimination',finalEntrants:state.teams.length});}
    if(!d.nationsCup)Live.preflight(international,teams,{year:profile.from,split:'Winter',archive:[],order:regional.length},earlier);
    return {split:'Winter',schedule,regional,international,internationalEnabled:!d.nationsCup,...(d.nationsCup?{nationsCup:JSON.parse(JSON.stringify(d.nationsCup))}:{}),breakDays:d.breakDays,sequence:['winter-regular-season','winter-regional-playoffs',d.nationsCup?'nations-world-cup':'winter-invitational','winter-management-break','spring-regular-season']};
  }
  const splitCount=p=>p?.winterDraft!==undefined?3:p?.mode==='double'?2:1;
  function eraProfile(project,year,gameType){
    if(!project)return null;
    if(!project.yearDriven)return select(project,year,gameType);
    assertProject(project);
    return project.profiles.find(p=>p.from<=year&&p.to>=year)||null;
  }
  function addSplitEra(project,profileId,from,count,teams){
    assertProject(project);
    if(!integer(from,1900,9999)||![1,2,3].includes(count))fail('Choose a valid year and split count');
    const q=JSON.parse(JSON.stringify(project)),p=q.profiles.find(p=>p.id===profileId);
    if(!p||from<=p.from||from>p.to)fail('Choose a transition year inside this era, after its first year');
    const to=p.to,mode=count===1?'single':'double',id='era-'+from;
    if(q.profiles.some(x=>x.id===id))fail('Era ID already exists');
    if(p.leagueDesign&&p.mode!==mode)fail('Changing split count for a live tier structure requires a new validated calendar');
    const next=p.mode===mode?JSON.parse(JSON.stringify(p)):makeProfile(mode,from,to,'Era '+from,id);
    Object.assign(next,{id,from,to,name:'Era '+from+' · '+count+' split'+(count===1?'':'s')});
    if(p.mode!==mode)for(const n of next.nodes.filter(n=>n.type==='legacy'))Object.assign(n,{type:'roundRobin',rounds:2,scope:'conference',conference:null});
    if(count===3)next.winterDraft=next.winterDraft||makeWinterDraft(teams);
    else delete next.winterDraft;
    p.to=from-1;q.profiles.push(next);q.version=Math.max(q.version,21);q.yearDriven=true;
    return assertProject(q);
  }
  function assertPlayable(project){
    if(project==null)return project;
    assertProject(project);
    if(project.profiles.some(p=>p.winterDraft!==undefined)){if(project.winterRuntime!==true||!project.modularOnly||!project.yearDriven)fail('Winter split is a Studio design preview only; enable the explicit modular Winter runtime');if(project.profiles.some(p=>p.winterDraft&&p.leagueDesign?.movement?.length))fail('Winter with tier movement is not supported yet');}
    if(project.yearDriven&&new Set(project.profiles.map(p=>p.mode)).size>1){
      if(project.profiles.some(p=>p.leagueDesign))fail('Changing split count with tier movement is preview only until combined lifecycle testing is complete');
      for(const p of project.profiles){const c=compileProfile(p);if(!c.replacements.Summer||p.mode==='double'&&!c.replacements.Spring||Object.values(c.stages).flat().some(n=>n.type==='legacy'))fail('Mixed split eras require modular championships and explicit schedules for every active split');}
    }
    if(project.yearDriven&&Math.max(...project.profiles.map(p=>p.to))!==9999)fail('Year-driven careers require a continuous calendar through 9999');
    return project;
  }
  // Tuning is match-environment policy, never a modification of player ability.
  const tuningBounds={statScale:[.5,1.5],killRate:[.5,1.6],farmRate:[.65,1.25],durationScale:[.75,1.35],volatility:[.6,1.6],objectiveRate:[.65,1.25]};
  const tuningDefaults=()=>Object.fromEntries(Object.keys(tuningBounds).map(k=>[k,1]));
  function validateMatchTuning(config){
    if(!isObject(config)||Object.keys(config).some(k=>!['default','tiers','divisions','competitions'].includes(k)))fail('Invalid match tuning configuration');
    const profile=p=>{if(!isObject(p)||Object.entries(p).some(([k,v])=>!Object.hasOwn(tuningBounds,k)||!Number.isFinite(v)||v<tuningBounds[k][0]||v>tuningBounds[k][1]))fail('Invalid gameplay tuning multiplier');};
    if(config.default!==undefined)profile(config.default);
    for(const key of ['tiers','divisions','competitions'])if(config[key]!==undefined){
      const rows=config[key];
      if(!isObject(rows)||Object.keys(rows).length>1000)fail('Invalid match tuning '+key);
      for(const [id,p] of Object.entries(rows)){if(key==='competitions'?!validId(id):!/^(0|[1-9]\d*)$/.test(id)||Number(id)>(key==='tiers'?1000000:999))fail('Invalid match tuning identifier');profile(p);}
    }
    return config;
  }
  function resolveMatchTuning(config,home,away,competitionId){
    const c=config||{},out=tuningDefaults();
    const own=(rows,key)=>rows&&key!==undefined&&Object.hasOwn(rows,String(key))?rows[String(key)]:undefined;
    Object.assign(out,c.default);
    if(home?.tier!==undefined&&home.tier===away?.tier)Object.assign(out,own(c.tiers,home.tier));
    if(home?.did!==undefined&&home.did===away?.did)Object.assign(out,own(c.divisions,home.did));
    Object.assign(out,own(c.competitions,competitionId));
    return out;
  }
  function validate(project){
    const errors=[];
    if(!isObject(project)||![1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,VERSION].includes(project.version)||typeof project.name!=='string'||project.name.length<1||project.name.length>100||!Array.isArray(project.profiles)||project.profiles.length<1||project.profiles.length>64)return ['Invalid project or unsupported schema version'];
    if(project.modularOnly!==undefined&&project.modularOnly!==true)errors.push('Modular-only careers require an explicit true setting');
    if(project.matchEngineVersion!==undefined&&![1,2,3].includes(project.matchEngineVersion))errors.push('Unsupported match engine version');
    if(project.matchTuning!==undefined){try{validateMatchTuning(project.matchTuning);}catch(e){errors.push(e.message);}}
    if(project.winterRuntime!==undefined&&(project.version<22||project.winterRuntime!==true||project.modularOnly!==true||project.yearDriven!==true))errors.push('Live Winter requires schema 22, strict modular and year-driven calendars');
    if(project.yearDriven!==undefined&&(project.version<21||project.yearDriven!==true))errors.push('Year-driven split eras require schema 21 and an explicit true setting');
    if(project.generation!==undefined){try{if(project.version<13)fail('Generation eras require schema 13');Eco.validateGeneration(project.generation);if(project.version<14&&project.generation.some(r=>Object.entries(r.countries||{}).some(([code,w])=>Object.keys(w).some(c=>!Eco.legacyCountries[code]?.includes(c)))))fail('Expanded country pools require schema 14');}catch(e){errors.push(e.message);}}
    const ids=new Set(), valid=[];
    for(const p of project.profiles){try{const compiled=compileProfile(p);if(project.version<22&&p.nodes.some(n=>n.extraTournament?.selection.sources?.some(x=>x.order!==undefined||x.currentYear===true||x.skip&&x.scope!=='points')))fail('Rank direction and exact season qualification require schema 22');if(p.winterDraft!==undefined){if(project.version<20)fail('Winter drafts require schema 20');if(p.mode!=='double')fail('Winter requires a two-split base calendar');validateWinterDraft(p.winterDraft);}if(project.version<19&&p.nodes.some(n=>n.extraTournament?.plan.stages.some(s=>s.tiebreaker==='miniLeague'||s.headToHead!==undefined||s.graph?.reseedPools!==undefined||s.graph?.matches.some(m=>m.condition!==undefined))))fail('Advanced graph gates and mini-leagues require schema 19');if(project.version<18&&p.nodes.some(n=>n.extraTournament?.plan.stages.some(s=>s.drawPots!==undefined||s.regionSeparate!==undefined||s.tiebreaker!==undefined)))fail('Draw pots and tiebreakers require schema 18');if(project.version<17&&p.nodes.some(n=>n.extraTournament?.plan.stages.some(s=>s.qualificationOrder!==undefined||s.groupSeeds!==undefined||s.graph?.schedule!==undefined)))fail('Group ports and ready graph scheduling require schema 17');if(project.version<16&&p.nodes.some(n=>n.extraTournament?.plan.stages.some(s=>s.reseed!==undefined||s.graph?.directSeeds!==undefined)))fail('Direct qualification seeds and reseeding require schema 16');if(project.version<15&&p.nodes.some(n=>n.extraTournament?.plan.stages.some(s=>s.type==='graph')))fail('Custom bracket graphs require schema 15');if(project.version<14&&p.nodes.some(n=>n.extraTournament?.plan.stages.some(s=>s.type==='playIn'||s.draw==='worlds2019')||n.extraTournament?.selection.sources?.length>16))fail('Worlds play-in and extended pools require schema 14');if(p.leagueDesign!==undefined){if(project.version<13)fail('League design requires schema 13');Eco.validateDesign(p.leagueDesign);const movementIds=new Set();for(const m of p.leagueDesign.movement.filter(r=>r.competitionId)){if(project.version<22)fail('Promotion competitions require schema 22');if(movementIds.has(m.competitionId))fail('Promotion event cannot serve multiple movement rules');movementIds.add(m.competitionId);const event=compiled.competitions.Summer.find(r=>Live.identity(r)===m.competitionId);if(!event||event.selection.limit!==2*m.slots||event.plan.stages.length!==1||!['singleElimination','doubleElimination','stepladder'].includes(event.plan.stages[0].type)||event.plan.stages[0].advance!==1)fail('Promotion event must follow the summer championship and rank exactly twice the exchange slots in one elimination stage');}if(!compiled.replacements.Summer||(p.mode==='double'&&!compiled.replacements.Spring))fail('Live league designs require modular replacements in every split');if(Object.values(compiled.stages).flat().some(n=>n.type!=='roundRobin'||n.scope!=='division'||n.teamIds!==undefined||n.conference!==null))fail('Live league designs require unfiltered division round robins');}if(project.version<13&&p.nodes.some(n=>n.extraTournament?.selection.division!==undefined||n.extraTournament?.selection.sources?.some(x=>x.division!==undefined)))fail('Division qualification requires schema 13');if(project.version<12&&p.nodes.some(n=>n.extraTournament&&(n.extraTournament.plan.stages.some(s=>s.type==='stepladder')||n.extraTournament.selection.sources?.some(s=>s.scope==='points'))))fail('Stepladders and championship points require project version 12');if(project.version<11&&p.nodes.some(n=>n.extraTournament?.parallelGroup!==undefined))fail('Parallel competition groups require project version 11');if(project.version<10&&p.nodes.some(n=>n.extraTournament?.plan.stages.some(s=>s.thirdPlace!==undefined)))fail('Third-place matches require project version 10');if(project.version<9&&p.nodes.some(n=>n.extraTournament?.prestige!==undefined))fail('Competition prestige requires project version 9');if(project.version<8&&p.nodes.some(n=>n.extraTournament?.prizes!==undefined))fail('Competition prizes require project version 8');if(project.version<7&&Object.values(compiled.replacements).some(Boolean))fail('Native championship replacement requires project version 7');if(project.version<6&&(Object.values(compiled.preCompetitions).some(x=>x.length)||p.nodes.some(n=>n.extraTournament?.selection.scope==='pool')))fail('Pre-playoff competitions and qualification pools require project version 6');if(project.version<5&&p.nodes.some(n=>n.type==='competition'||n.extraTournament?.plan.stages.some(s=>s.type==='doubleElimination')))fail('Standalone competitions and double elimination require project version 5');if(project.version<4&&p.nodes.some(n=>n.extraTournament&&(n.extraTournament.competitionId!==undefined||n.extraTournament.selection.scope==='prior')))fail('Competition identities and linked qualification require project version 4');if(project.version<3&&p.nodes.some(n=>n.extraTournament!==undefined))fail('Live cups require project version 3');if(project.version===1&&p.nodes.some(n=>n.teamIds!==undefined))fail('Explicit team selection requires project version 2');if(ids.has(p.id))fail('Duplicate format ID');ids.add(p.id);valid.push(p);}catch(e){errors.push((p&&p.name||'Format')+': '+e.message);}}
    for(const p of valid.filter(p=>p.winterDraft?.nationsCup)){if(project.version!==VERSION||project.matchEngineVersion!==3||project.winterRuntime!==true||project.modularOnly!==true||project.yearDriven!==true)errors.push('Scheduled Nations Cup requires schema 22, V3 and a live modular Winter era');const removed=p.winterDraft.international.id;for(const later of valid.filter(q=>q.to>=p.from)){const compiled=compileProfile(later);for(const rule of Object.values(compiled.preCompetitions).flat().concat(Object.values(compiled.competitions).flat()))if(Live.dependencies(rule).some(d=>d.sourceId===removed))errors.push('Cannot replace Winter event '+removed+' while '+Live.identity(rule)+' depends on it');}}
    for(const p of valid.filter(p=>p.representativeSchedule!==undefined)){
      const rows=p.representativeSchedule;
      if(project.version!==VERSION||project.matchEngineVersion!==3||project.modularOnly!==true||project.yearDriven!==true||p.mode!=='double'||!Array.isArray(rows)||rows.length>2){errors.push('Scheduled historical representative events require a schema-22 V3 modular two-split era');continue;}
      const modes=new Set();
      for(const row of rows){const size=row?.mode==='allstar2013'?5:row?.mode==='relay2017'?2:0;
       if(!size||modes.has(row.mode)||!['Spring','Summer'].includes(row.split)||Object.keys(row).some(k=>!['mode','split','regions'].includes(k))||!Array.isArray(row.regions)||row.regions.length!==size||new Set(row.regions).size!==size||row.regions.some(cid=>!Number.isSafeInteger(cid)||cid<0||cid>999)){errors.push('Invalid scheduled historical representative event');continue;}modes.add(row.mode);
       if(p.leagueDesign&&row.regions.some(cid=>!p.leagueDesign.conferences.some(c=>c.cid===cid)))errors.push('Scheduled representative region is not in the league design');
      }
    }
    for(let i=0;i<valid.length;i++)for(let j=i+1;j<valid.length;j++){const a=valid[i],b=valid[j];if((project.yearDriven||a.mode===b.mode)&&a.from<=b.to&&b.from<=a.to)errors.push(`Overlapping years: ${a.name} / ${b.name}`);}
    if(project.yearDriven){const rows=valid.slice().sort((a,b)=>a.from-b.from);if(rows.some((r,i)=>i>0&&r.from!==rows[i-1].to+1))errors.push('Year-driven calendar eras must be continuous and non-overlapping');}
    for(const mode of ['single','double']){const rows=valid.filter(p=>p.mode===mode).sort((a,b)=>a.from-b.from),i=rows.findIndex(p=>p.leagueDesign);if(i>=0){const tail=rows.slice(i);if(tail.some((p,j)=>!p.leagueDesign||j>0&&p.from!==tail[j-1].to+1)||tail.at(-1).to!==9999)errors.push('Live league design eras must continue without gaps through 9999');else{try{const first=tail[0].leagueDesign,clubs=first.teams.map(t=>({...t,cid:first.divisions.find(d=>d.did===t.did).cid}));for(const p of tail)Eco.projectTeams(p.leagueDesign,clubs);}catch(e){errors.push(e.message);}}}}
    return errors;
  }
  function assertProject(project){const errors=validate(project);if(errors.length)fail(errors.join('; '));return project;}
  function select(project,year,gameType){if(project==null)return null;assertProject(project);const mode=Number(gameType)>=6?'double':'single';const p=project.profiles.find(p=>(project.yearDriven||p.mode===mode)&&p.from<=year&&p.to>=year)||null;if(p&&(p.leagueDesign||p.nodes.some(n=>n.replaceNative))&&![0,6].includes(Number(gameType)))fail('Native championship replacement currently supports game types 0 and 6 only');return p;}
  function seasonPlan(project,year,gameType){
    const p=select(project,year,gameType);
    if(project?.yearDriven&&!p)fail('No calendar era for '+year);
    const count=p?splitCount(p):Number(gameType)>=6?2:1;
    return {count,bothSplits:count>=2,firstSplit:count===3?'Winter':count===2?'Spring':'Summer'};
  }
  function validateEraRoster(project,year,gameType,teams){
    if(!project?.yearDriven)return;
    assertPlayable(project);seasonPlan(project,year,gameType);
    if(![0,6].includes(Number(gameType)))fail('Year-driven careers require game type 0 or 6');
    for(const p of project.profiles.filter(p=>p.to>=year)){
      const roster=Eco.projectTeams(p.leagueDesign,teams),c=compileProfile(p);
      for(const nodes of Object.values(c.stages))generate(nodes,roster);
      const earlier=new Set();
      if(p.winterDraft){const w=compileWinter(p,roster);for(const r of [...w.regional,...(w.internationalEnabled?[w.international]:[])])earlier.add(Live.identity(r));}
      for(const split of ['Spring','Summer'])for(const r of [...c.preCompetitions[split],...c.competitions[split]]){
        const deps=Live.dependencies(r);
        if(deps.some(d=>d.currentYear&&!earlier.has(d.sourceId)))fail('Era '+p.name+' has a missing current-year qualification source');
        if(!deps.length)Live.prepare(r,roster);
        earlier.add(Live.identity(r));
      }
    }
  }
  function generate(nodes,teams){
    if(nodes.length===1&&nodes[0].type==='legacy')return null;
    if(!Array.isArray(teams)||teams.length<2||teams.length>MAX_TEAMS)fail('Custom schedule requires 2–'+MAX_TEAMS+' teams');
    const ids=new Set();for(const t of teams){if(!integer(t.tid,0,1000000)||ids.has(t.tid)||!integer(t.cid,0,999)||!integer(t.did,0,999))fail('Invalid or duplicate team ID, conference or division');ids.add(t.tid);}
    const fixtures=[],counts=new Map(teams.map(t=>[t.tid,0]));
    for(const n of nodes){
      const chosen=n.teamIds===undefined?null:new Set(n.teamIds);
      if(chosen&&[...chosen].some(id=>!ids.has(id)))fail('Schedule node '+n.id+' contains unknown team IDs');
      const pool=teams.filter(t=>(n.conference===null||t.cid===n.conference)&&(!chosen||chosen.has(t.tid)));
      if(chosen&&pool.length!==chosen.size)fail('Selected team is outside the conference filter in '+n.id);
      if(pool.length<2)fail('Schedule node '+n.id+' has fewer than two eligible teams');
      const buckets=new Map();
      // Circle method provides conflict-free rounds; cross-conference filters within each round.
      for(const t of pool){const key=n.scope==='conference'?String(t.cid):n.scope==='division'?t.cid+':'+t.did:'all';if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(t);}
      const rounds=[];
      for(const bucket of buckets.values()){
        if(bucket.length<2)continue;
        const ring=bucket.slice().sort((a,b)=>a.tid-b.tid);if(ring.length%2)ring.push(null);
        for(let r=0;r<ring.length-1;r++){
          if(!rounds[r])rounds[r]=[];
          for(let i=0;i<ring.length/2;i++){
            const a=ring[i],b=ring[ring.length-1-i];if(!a||!b||(n.scope==='crossConference'&&a.cid===b.cid))continue;
            rounds[r].push((r+i)%2?[b.tid,a.tid]:[a.tid,b.tid]);
          }
          ring.splice(1,0,ring.pop());
        }
      }
      let added=0;
      for(let k=0;k<n.rounds;k++)for(const round of rounds)for(const pair of round){if(fixtures.length>=MAX_MATCHES)fail('Custom split exceeds '+MAX_MATCHES+' matches');const match=k%2?[pair[1],pair[0]]:pair.slice();fixtures.push(match);added++;for(const tid of match)counts.set(tid,counts.get(tid)+1);}
      if(!added)fail('Schedule node '+n.id+' generated no matches');
    }
    const missing=[...counts].filter(([,v])=>v===0).map(([id])=>id);
    if(!fixtures.length||missing.length)fail('Every team must have at least one scheduled game. Missing IDs: '+missing.join(', '));
    return {fixtures,counts:Object.fromEntries(counts)};
  }
  function schedule(project,year,gameType,split,teams){const p=eraProfile(project,year,gameType);if(!p)return null;if(split.toLowerCase()==='winter'){const w=compileWinter(p,teams);if(!w)fail('Graph has no Winter split');return w.schedule;}const nodes=compileProfile(p).stages[split.toLowerCase()];if(!nodes)fail('Graph has no '+split+' split');return generate(nodes,teams);}
  function compileStructures(base,mode,rows){const copy=x=>JSON.parse(JSON.stringify(x));Eco.validateEras(rows);const sorted=rows.slice().sort((a,b)=>a.from-b.from);if(!sorted.length||sorted.at(-1).to!==9999||sorted.some((r,i)=>i&&r.from!==sorted[i-1].to+1))throw Error('Live structure eras must cover a continuous range through 9999');const start=sorted[0].from,next=copy(base),original=next.profiles.filter(p=>p.mode===mode).sort((a,b)=>a.from-b.from);next.profiles=next.profiles.filter(p=>p.mode!==mode);for(const p of original){if(p.from<start){const q=copy(p);q.to=Math.min(p.to,start-1);delete q.leagueDesign;next.profiles.push(q);}for(const r of sorted){const from=Math.max(p.from,r.from),to=Math.min(p.to,r.to);if(from>to)continue;const q=copy(p);q.from=from;q.to=to;q.id='struct-'+mode+'-'+from;q.leagueDesign=copy(r.topology);const c=compileProfile(q);for(const blocks of Object.values(c.stages)){if(blocks.length!==1)throw Error('Use one schedule block per split before compiling a live structure');const n=blocks[0];n.type='roundRobin';n.rounds=n.rounds||2;n.scope='division';n.conference=null;delete n.teamIds;}next.profiles.push(q);}}if(!next.profiles.some(p=>p.mode===mode&&p.from===start&&p.leagueDesign))throw Error('No matching calendar at the first structure year');next.version=Math.max(next.version,sorted.some(r=>r.topology.movement.some(m=>m.competitionId))?22:13);assertProject(next);for(const p of next.profiles.filter(p=>p.leagueDesign)){const teams=Eco.projectTeams(p.leagueDesign,p.leagueDesign.teams.map(t=>({...t,cid:p.leagueDesign.divisions.find(d=>d.did===t.did).cid})));for(const blocks of Object.values(compileProfile(p).stages))generate(blocks,teams);for(const n of p.nodes)if(n.extraTournament&&!Live.dependencies(n.extraTournament).length)Live.prepare(n.extraTournament,teams);}return next;}
  function leagueTransition(project,year,gameType,teams,standings,editions=[]){const next=select(project,year,gameType);if(!next?.leagueDesign)return null;const prev=select(project,year-1,gameType),d=next.leagueDesign;const result=Eco.sameMembershipStructure(prev?.leagueDesign,d)?Eco.exchange(prev.leagueDesign,teams,standings,editions,year-1):{teams:Eco.projectTeams(d,teams),moves:[],outcomes:[],structuralReset:true};Eco.assertMembership(d,result.teams);for(const nodes of Object.values(compileProfile(next).stages))generate(nodes,result.teams);for(const n of next.nodes)if(n.extraTournament&&!Live.dependencies(n.extraTournament).length)Live.prepare(n.extraTournament,result.teams);return {...result,...Eco.definitions(d)};}
  function assertHistoricalCalendar(project,year){assertProject(project);const profiles=project.profiles.filter(p=>(project.yearDriven||p.mode==='double')&&p.to>=year).sort((a,b)=>a.from-b.from);let next=year;for(const p of profiles){if(p.from>next)fail('2019 two-split roster requires an uninterrupted modular calendar');const c=compileProfile(p);if((p.mode==='double'&&!c.replacements.Spring)||!c.replacements.Summer)fail('2019 roster requires modular replacements in all active splits');next=p.to+1;}if(next!==10000)fail('2019 two-split roster requires a modular calendar through 9999');return project;}
  function freeAgencyDays(project,year,gameType){const p=select(project,year,gameType);return p?compileProfile(p).days:30;}
  function competitionSchedule(project,year,gameType,split){const p=select(project,year,gameType);if(!p)return {pre:[],post:[],replaceNative:false};if(split==='Winter'&&p.winterDraft){const w=winterRules(p.winterDraft,p);return p.winterDraft.nationsCup?{pre:[],post:w.regional,replaceNative:true}:{pre:w.regional,post:[w.international],replaceNative:true};}const c=compileProfile(p);return {pre:c.preCompetitions[split]||[],post:c.competitions[split]||[],replaceNative:!!c.replacements[split]};}
  function replacesNative(project,year,gameType,split){return competitionSchedule(project,year,gameType,split).replaceNative;}
  function cups(project,year,gameType,split){const c=competitionSchedule(project,year,gameType,split);return [...c.pre,...c.post];}
  function cup(project,year,gameType,split){return cups(project,year,gameType,split)[0]||null;}
  return {validateMatchTuning,resolveMatchTuning,seasonPlan,validateEraRoster,splitCount,eraProfile,addSplitEra,makeWinterDraft,validateWinterDraft,compileWinter,assertPlayable,assertHistoricalCalendar,compileStructures,leagueTransition,cup,cups,competitionSchedule,replacesNative,VERSION,MAX_MATCHES,MAX_TEAMS,anchors,titles,scheduleTypes,makeProfile,makeProject,compileProfile,validate,assertProject,select,generate,schedule,freeAgencyDays};
});
