/* Opt-in roster fitting. Builds a new calendar, never rewrites an existing career in place. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./live-tournament.js'));else root.StudioRosterAdapter=factory(root.StudioEngine,root.StudioLiveTournament);})(typeof globalThis!=='undefined'?globalThis:this,function(E,L){
'use strict';
const fail=m=>{throw Error(m);};
const attrs=f=>Object.fromEntries((Array.isArray(f?.gameAttributes)?f.gameAttributes:[]).map(a=>[a.key,a.value]));
const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
function inspect(file){
 const a=attrs(file),teams=file?.teams;
 if(!Array.isArray(teams)||teams.length<2||teams.length>256)fail('Select a roster with 2–256 clubs.');
 const sorted=teams.slice().sort((x,y)=>x.tid-y.tid);
 if(sorted.some((t,i)=>t.tid!==i||!int(t.cid,0,999)||!int(t.did,0,999)||typeof t.region!=='string'))fail('Roster needs contiguous team IDs and valid conference/division IDs.');
 const map=new Map(),divMap=new Map();
 for(const t of sorted){if(divMap.has(t.did)&&divMap.get(t.did)!==t.cid)fail('A division belongs to multiple conferences. Repair its membership in Studio.');divMap.set(t.did,t.cid);const group=map.get(t.cid)||[];group.push(t);map.set(t.cid,group);}
 const regions=[...map].sort((x,y)=>x[0]-y[0]).map(([cid,clubs])=>({cid,did:clubs[0].did,name:String(a.divs?.find(d=>d.did===clubs[0].did)?.name||a.confs?.find(c=>c.cid===cid)?.name||'Region '+(cid+1)).trim().slice(0,65)||'Region '+(cid+1),count:clubs.length}));
 if(regions.some(r=>r.count<2))fail('Every conference needs at least two clubs for a domestic season.');
 if(regions.length>15)fail('This template supports up to 15 conferences; use a custom Studio graph for larger worlds.');
 if(regions.some((r,i)=>r.cid!==i)||[...divMap.keys()].sort((x,y)=>x-y).some((d,i)=>d!==i))fail('Conference and division IDs must be contiguous for this legacy import.');
 if(regions.length!==divMap.size||a.divs?.some(d=>Number(d.studioTier||1)>1))fail('Multi-tier rosters require explicit league design; use Studio rather than flattening tiers.');
 if(Array.isArray(file.players)&&file.players.some(p=>Number.isInteger(p.tid)&&p.tid>=0&&p.tid>=sorted.length))fail('A player references an unknown club.');
 return {teams:sorted,regions,attributes:a};
}
const knockout=()=>({type:'singleElimination',bestOf:5,advance:1});
const event=(id,name,sources,stages,prestige)=>({competitionId:id,name,selection:{scope:'pool',limit:sources.reduce((n,s)=>n+s.take,0),perConference:0,sources},plan:{version:1,stages},prestige});
const insert=(p,after,id,r)=>{const edge=p.edges.find(e=>e.from===after);p.edges=p.edges.filter(e=>e!==edge).concat({from:after,to:id},{from:id,to:edge.to});p.nodes.push({id,type:'competition',x:0,y:0,extraTournament:r});};
function fit(file,{year,splits}={}){
 const {teams,regions,attributes:a}=inspect(file);
 year=Number(year??a.season??file.startingSeason??teams[0].seasons?.[0]?.season);
 if(!int(year,1900,9999))fail('Choose a valid starting year.');
 splits=Number(splits??(regions.length===1?1:2));
 if(![1,2,3].includes(splits)||splits===3&&regions.length<2)fail('Three splits require at least two conferences.');
 // A one-split global circuit is supported on the year-driven base type 6.
 const typeid=regions.length===1&&splits===1?0:6;
 const p=E.makeProfile(splits===1?'single':'double',year,9999,'Roster-fit competitive circuit','roster-fit');
 if(regions.length>1&&p.nodes.length+regions.length*(splits===1?1:2)>40)fail('Too many conferences for this split count and the 40-node calendar limit. Choose one split or design a custom Studio calendar.');
 const project={version:22,name:'Roster-fit '+year+' · '+regions.length+' regions',yearDriven:true,modularOnly:true,matchEngineVersion:3,profiles:[p]};
 const preview=[];
 for(const split of splits===1?['Summer']:['Spring','Summer']){
  const key=split.toLowerCase(),anchor=p.nodes.find(n=>n.type===key+'Playoffs');
  Object.assign(p.nodes.find(n=>n.id===key+'-schedule'),{type:'roundRobin',rounds:2,scope:'conference',conference:null});
  let after=key+'-schedule';
  for(const r of regions){
   const id=key+'-region-'+r.cid,limit=Math.min(8,Math.max(2,Math.ceil(r.count*.6)));
   const rule=event(id,r.name+' '+split+' Championship',[{scope:'conference',conference:r.cid,take:limit}],[knockout()],2);
   if(regions.length===1)Object.assign(anchor,{replaceNative:true,extraTournament:rule});
   else{rule.parallelGroup=key+'-regionals';insert(p,after,id,rule);after=id;}
   if(split==='Summer')preview.push({...r,playoffTeams:limit,worldsSeeds:0});
  }
  if(regions.length>1){
   const sources=regions.map(r=>({scope:'prior',sourceId:key+'-region-'+r.cid,take:1,currentYear:true}));
   if(split==='Summer'){
    const max=Math.min(24,preview.reduce((n,r)=>n+r.playoffTeams,0));
    // Every region gets one place; distribute the remaining seats by actual playoff capacity.
    let left=max-sources.length;
    const order=preview.slice().sort((x,y)=>y.count-x.count||x.cid-y.cid);
    while(left){let changed=false;for(const r of order){const s=sources.find(s=>s.sourceId===key+'-region-'+r.cid);if(left&&s.take<Math.min(4,r.playoffTeams)){s.take++;left--;changed=true;}}if(!changed)break;}
    for(const r of preview)r.worldsSeeds=sources.find(s=>s.sourceId===key+'-region-'+r.cid).take;
   }
   const n=sources.reduce((sum,s)=>sum+s.take,0);
   // Use a flexible bracket rather than pretending fixed-size historical graphs fit every roster.
   const stages=split==='Spring'&&n>=4?[{type:'roundRobin',groups:1,meetings:1,bestOf:1,advance:4},knockout()]:[knockout()];
   Object.assign(anchor,{replaceNative:true,extraTournament:event(split==='Spring'?'msi':'worlds',split==='Spring'?'Mid-Season Invitational':'World Championship',sources,stages,split==='Spring'?4:5)});
  }
 }
 if(splits===3){project.winterRuntime=true;p.winterDraft=E.makeWinterDraft(teams);const invited=regions.slice().sort((x,y)=>y.count-x.count||x.cid-y.cid).slice(0,5).map(r=>r.cid);Object.assign(p.winterDraft.international,{id:'first-stand',name:'First Stand',conferenceIds:invited,advance:Math.min(4,invited.length)});}
 E.compileProfile(p).chain.forEach((n,i)=>{n.x=40+(i%3)*255;n.y=40+Math.floor(i/3)*174;});
 E.assertPlayable(project);E.validateEraRoster(project,year,typeid,teams);
 for(const split of splits===3?['Winter','Spring','Summer']:splits===2?['Spring','Summer']:['Summer']){
  const rules=E.competitionSchedule(project,year,typeid,split),earlier=new Map();
  for(const [order,r] of [...rules.pre,...rules.post].entries()){L.preflight(r,teams,{year,split,archive:[],order},earlier);earlier.set(L.identity(r),{type:r.plan.stages.at(-1).type,finalEntrants:r.plan.stages.length===1?r.selection.limit:r.plan.stages.at(-2).advance});}
 }
 return {project,typeid,year,splits,regions:preview,fixtures:Object.fromEntries((splits===3?['Winter','Spring','Summer']:splits===2?['Spring','Summer']:['Summer']).map(split=>[split,E.schedule(project,year,typeid,split,teams).fixtures.length]))};
}
function canConvert(file){
 const a=attrs(file);
 if(!Array.isArray(file?.teams)||file.studioProject||a.studioProject||file.kind)return false;
 if(!Object.hasOwn(a,'phase'))return true;
 // Only untouched opening preseason exports can be treated as roster sources.
 return Number(a.phase)===0&&Number(a.season)===Number(a.startingSeason)&&
 !['games','schedule','playoffSeries','msiSeries','awards','events','releasedPlayers','negotiations','playerFeats'].some(k=>Array.isArray(file[k])&&file[k].length)&&
 !file.teams.some(t=>t.seasons?.some(r=>Number(r.gp)>0||Number(r.won)>0||Number(r.lost)>0)||t.stats?.some(r=>Number(r.gp)>0))&&
 !(file.players||[]).some(p=>p.stats?.some(r=>Number(r.gp)>0));
}
function adapt(file,options={}){
 if(!canConvert(file))fail('Only roster files and untouched opening preseason exports can start a fitted career. Existing careers must be restored unchanged.');
 const result=fit(file,options),{attributes:a,teams,regions}=inspect(file),{project,typeid,year,splits}=result;
 const sourceYear=a.season??file.startingSeason??teams[0].seasons?.[0]?.season;
 if(sourceYear!=null&&Number(sourceYear)!==year)fail('Roster fitting does not redate player histories or contracts. Use the imported starting year.');
 const first=splits===3?'Winter':splits===2?'Spring':'Summer';
 const splitRows=rows=>Array.isArray(rows)?rows.map(r=>r.season===year&&!(r.gp>0)?{...r,seasonSplit:first}:r):rows;
 const rewrite=(row,keys)=>{const next={...row};for(const key of keys)if(Array.isArray(row[key]))next[key]=splitRows(row[key]);return next;};
 const keep={};for(const key of ['champType','patchType','GMCoachType','regionType','userTid','studioCoachCareerEnabled'])if(Object.hasOwn(a,key))keep[key]=a[key];
 const confs=regions.map(r=>({...a.confs?.find(c=>c.cid===r.cid),cid:r.cid,name:a.confs?.find(c=>c.cid===r.cid)?.name||r.name}));
 const divs=regions.map(r=>({...a.divs?.find(d=>d.did===r.did),did:r.did,cid:r.cid,name:a.divs?.find(d=>d.did===r.did)?.name||r.name})).sort((x,y)=>x.did-y.did);
 const output={teams:teams.map(t=>rewrite(t,['seasons','stats'])),...(Array.isArray(file.players)?{players:file.players.map(p=>rewrite(p,['ratings','stats']))}:{}),...(Array.isArray(file.champions)?{champions:file.champions}:{}),...(Array.isArray(file.championPatch)?{championPatch:file.championPatch}:{}),meta:{name:file.meta?.name||'Roster-fit career',phaseText:year+' preseason'},startingSeason:year,gameAttributes:Object.entries({...keep,confs,divs,gameType:typeid,yearType:0,season:year,startingSeason:year,bothSplits:splits>=2,startingSplit:first,seasonSplit:first}).map(([key,value])=>({key,value})),studioProject:project};
 return {...result,file:output};
}
return {inspect,fit,canConvert,adapt};
});
