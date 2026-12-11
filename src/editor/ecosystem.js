/* Shared opt-in ecosystem rules. No DOM or database dependencies. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./suite-model.js'));else root.StudioEcosystem=factory(root.StudioSuite);})(typeof globalThis!=='undefined'?globalThis:this,function(S){
'use strict';
const fail=m=>{throw Error(m)},check=(ok,m)=>{if(!ok)fail(m)},int=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
const regions={NA:'North America',EU:'Europe',KR:'Korea',CN:'China',TW:'Taiwan',VNM:'Vietnam',SEA:'Southeast Asia',JP:'Japan',BR:'Brazil',LatAm:'Latin America',CIS:'CIS',OCE:'Oceania',TR:'Turkey'};
const countries={NA:['United States','Canada'],EU:['Germany','Romania','Spain','Scotland','Greece','Armenia','Bulgaria','Netherlands','England','Poland','Belgium','Denmark','Hungary','Norway','Sweden','France','Italy','Switzerland','Iceland'],KR:['Korea'],CN:['China'],TW:['Taiwan','Hong Kong','Macao'],VNM:['Vietnam'],SEA:['Philippines'],JP:['Japan'],BR:['Brazil'],LatAm:['Chile','Ecuador','Colombia','Peru','Venezuela','Puerto Rico','Costa Rica','Panama','Argentina','Paraguay','Uruguay'],CIS:['Russia'],OCE:['Australia'],TR:['Turkey']};
const legacyCountries=JSON.parse(JSON.stringify(countries));
const extraLanguages={"Austria": "German", "Belarus": "Belarusian", "Bosnia and Herzegovina": "Bosnian", "Croatia": "Croatian", "Czech Republic": "Czech", "Estonia": "Estonian", "Finland": "Finnish", "Georgia": "Georgian", "Ireland": "English", "Kosovo": "Albanian", "Latvia": "Latvian", "Lithuania": "Lithuanian", "Macedonia": "Macedonian", "Montenegro": "Montenegrin", "Portugal": "Portuguese", "Serbia": "Serbian", "Slovakia": "Slovak", "Slovenia": "Slovenian", "Ukraine": "Ukrainian", "Kazakhstan": "Kazakh", "New Zealand": "English", "Mexico": "Spanish", "Dominican Republic": "Spanish", "Bahamas": "English", "Haiti": "Haitian Creole", "Jamaica": "English", "Trinidad and Tobago": "English", "Guadeloupe": "French", "French Guiana": "French", "Virgin Islands": "English", "Indonesia": "Indonesian", "Malaysia": "Malay", "Singapore": "English", "Thailand": "Thai", "Myanmar": "Burmese", "Cambodia": "Khmer", "Laos": "Lao"};
for(const [code,rows] of Object.entries({"EU": ["Austria", "Bosnia and Herzegovina", "Croatia", "Czech Republic", "Estonia", "Finland", "Ireland", "Kosovo", "Latvia", "Lithuania", "Macedonia", "Montenegro", "Portugal", "Serbia", "Slovakia", "Slovenia"], "CIS": ["Kazakhstan", "Belarus", "Georgia", "Ukraine"], "OCE": ["New Zealand"], "LatAm": ["Mexico", "Dominican Republic", "Bahamas", "Haiti", "Jamaica", "Trinidad and Tobago", "Guadeloupe", "French Guiana", "Virgin Islands"], "SEA": ["Indonesia", "Malaysia", "Singapore", "Thailand", "Myanmar", "Cambodia", "Laos"], "CN": []}))countries[code].push(...rows);
function countryWeights(code){check(Object.hasOwn(countries,code),'Unknown generation region');return Object.fromEntries(countries[code].map(c=>[c,1]));}
function validateCountryWeights(all){check(all&&typeof all==='object'&&!Array.isArray(all),'Invalid country weights');for(const [code,w] of Object.entries(all)){check(Object.hasOwn(countries,code)&&w&&typeof w==='object'&&!Array.isArray(w)&&legacyCountries[code].every(c=>Object.hasOwn(w,c))&&Object.entries(w).every(([c,v])=>countries[code].includes(c)&&Number.isFinite(v)&&v>=0&&v<=1000000)&&Object.values(w).some(x=>x>0),'Invalid country weights for '+code);}return all;}
function pickCountry(w,u){check(Number.isFinite(u)&&u>=0&&u<1,'Invalid random draw');const rows=Object.entries(w).filter(([,v])=>v>0),total=rows.reduce((a,[,v])=>a+v,0);let n=u*total;for(const [name,v] of rows){n-=v;if(n<0)return name;}return rows.at(-1)[0];}
function weights(){return Object.fromEntries(Object.keys(regions).map(k=>[k,1]));}
function validateWeights(w){check(w&&typeof w==='object'&&!Array.isArray(w)&&Object.keys(w).length===Object.keys(regions).length&&Object.keys(regions).every(k=>Object.hasOwn(w,k)&&Number.isFinite(w[k])&&w[k]>=0&&w[k]<=1000000)&&Object.values(w).some(v=>v>0),'Use all supported nationality regions with nonnegative weights and a positive total');return w;}
function shares(w){validateWeights(w);const total=Object.values(w).reduce((a,b)=>a+b,0);return Object.keys(regions).map(code=>({code,name:regions[code],weight:w[code],share:w[code]/total}));}
function pick(w,u){const rows=shares(w).filter(r=>r.weight>0);check(Number.isFinite(u)&&u>=0&&u<1,'Random draw must be in [0,1)');let n=u;for(const r of rows){n-=r.share;if(n<0)return r.code;}return rows.at(-1).code;}
function validateGeneration(rows){check(Array.isArray(rows)&&rows.length<=64,'Expected up to 64 generation eras');for(const r of rows){check(r&&int(r.from,1900,9999)&&int(r.to,r.from,9999),'Invalid generation year range');validateWeights(r.weights);if(r.countries!==undefined)validateCountryWeights(r.countries);}const sorted=rows.slice().sort((a,b)=>a.from-b.from);for(let i=1;i<sorted.length;i++)check(sorted[i-1].to<sorted[i].from,'Generation eras overlap');return rows;}
function generationEra(project,year){return project?.generation?.find(r=>r.from<=year&&year<=r.to)||null;}
function generationFor(project,year){return generationEra(project,year)?.weights||null;}
function validateDesign(d){S.validateTopology(d);check(d.divisions.every(x=>x.did<=999&&d.teams.filter(t=>t.did===x.did).length>=2),'Live divisions need IDs 0–999 and at least two clubs');check(d.conferences.every(c=>d.divisions.some(x=>x.cid===c.cid)),'Live conferences need a division');check(new Set(d.movement.map(r=>r.upper)).size===d.movement.length&&new Set(d.movement.map(r=>r.lower)).size===d.movement.length,'Live movement supports one lower and one upper partner per division');return d;}
function projectTeams(d,teams){if(!d)return teams;validateDesign(d);const desired=new Map(S.previewTeams(d).map(t=>[t.tid,t]));check(teams.length===desired.size&&new Set(teams.map(t=>t.tid)).size===teams.length&&teams.every(t=>desired.has(t.tid)&&desired.get(t.tid).cid===t.cid),'Live structure requires the exact base roster IDs and unchanged conferences');const explicitAffiliations=d.teams.some(t=>t.parentTid!=null);if(explicitAffiliations)check(teams.every(t=>(t.parentTid??null)===(desired.get(t.tid).parentTid??null)),'Roster affiliations must match the calendar parent IDs');return teams.map(t=>({...t,did:desired.get(t.tid).did}));}
function definitions(d){return {confs:d.conferences.map(c=>({cid:c.cid,name:c.name,abbrev:c.code})),divs:d.divisions.map(x=>({did:x.did,cid:x.cid,name:x.name,studioTier:x.tier}))};}
// Validate live membership without resetting clubs to the initial seed roster.
function assertMembership(d,teams){
 projectTeams(d,teams);
 const divisions=new Map(d.divisions.map(x=>[x.did,x])),counts=new Map();
 for(const t of teams){const div=divisions.get(t.did);check(div&&div.cid===t.cid,'Current club division does not match live structure');counts.set(t.did,(counts.get(t.did)||0)+1);}
 for(const div of d.divisions)check(counts.get(div.did)===d.teams.filter(t=>t.did===div.did).length,'Current division size changed unexpectedly');
 return teams;
}
// The recorded membership snapshot is authoritative for the effective season.
// Older careers with no snapshot are accepted only after ordinary topology checks.
function recordedMembership(history,year){
 const rows=Array.isArray(history)?history:[];
 const entry=rows.find(r=>r.effectiveSeason===year&&Array.isArray(r.membership));
 if(entry)return entry.membership;
 const leaving=rows.find(r=>r.year===year&&Array.isArray(r.previousMembership));
 return leaving?.previousMembership||null;
}
function assertRestoredMembership(d,teams,history,year){
 assertMembership(d,teams);
 const recorded=recordedMembership(history,year);
 if(recorded){
  const actual=teams.map(t=>[t.tid,t.did]).sort((a,b)=>a[0]-b[0]);
  const expected=recorded.map(t=>[t.tid,t.did]).sort((a,b)=>a[0]-b[0]);
  check(JSON.stringify(actual)===JSON.stringify(expected),'Restored club membership conflicts with recorded promotion history');
 }
 return teams;
}
// Ignore presentation and rules when deciding whether a new calendar era
// deliberately resets membership. Seed assignments and division IDs define topology.
function sameMembershipStructure(a,b){
 if(!a||!b)return false;
 const key=d=>JSON.stringify([d.divisions.map(x=>[x.did,x.cid]).sort((a,b)=>a[0]-b[0]),d.teams.map(t=>[t.tid,t.did]).sort((a,b)=>a[0]-b[0])]);
 return key(a)===key(b);
}
function exchange(d,teams,standings,editions=[],year=null){
 assertMembership(d,teams);
 const byDid=new Map(d.divisions.map(x=>[x.did,[]])),rank=new Map(standings.map(r=>[r.tid,r]));
 check(rank.size===standings.length,'Duplicate standings');
 for(const t of teams)byDid.get(t.did).push(t);
 const moves=[],outcomes=[],used=new Set();
 const compare=(a,b)=>rank.get(b.tid).winp-rank.get(a.tid).winp||a.tid-b.tid;
 for(const r of d.movement.slice().sort((a,b)=>a.upper-b.upper||a.lower-b.lower)){
  for(const id of [r.upper,r.lower])for(const t of byDid.get(id)){const row=rank.get(t.tid);check(row&&Number.isFinite(row.winp)&&row.winp>=0&&row.winp<=1,'Missing completed standings for club '+t.tid);}
  let upper,lower,safe,placements=[];
  if(r.competitionId){
   const matches=editions.filter(e=>e.competitionId===r.competitionId&&e.year===year&&e.split==='Summer');
   check(matches.length===1,'Missing or duplicate completed promotion edition '+r.competitionId+' for '+year);
   const edition=matches[0];placements=edition.placements;
   check(Array.isArray(placements)&&placements.length===2*r.slots&&new Set(placements).size===placements.length,'Promotion edition must rank exactly '+(2*r.slots)+' clubs');
   upper=byDid.get(r.upper).filter(t=>placements.includes(t.tid));lower=byDid.get(r.lower).filter(t=>placements.includes(t.tid));
   check(upper.length===r.slots&&lower.length===r.slots,'Promotion edition must include equal upper and lower entrants');
   if(edition.qualification?.length){
    const ids=edition.qualification.flatMap(q=>q.tids||[]);
    check(ids.length===placements.length&&new Set(ids).size===ids.length&&ids.every(id=>placements.includes(id)),'Promotion edition qualification does not reconcile with placements');
   }
   safe=new Set(placements.slice(0,r.slots));
  }else{
   const compareSummer=(a,b)=>(rank.get(b.tid).summerWinp??rank.get(b.tid).winp)-(rank.get(a.tid).summerWinp??rank.get(a.tid).winp)||a.tid-b.tid;
   upper=byDid.get(r.upper).slice().sort(r.promoteFrom?compareSummer:compare).slice(-r.slots);
   if(r.promoteFrom){
    const matches=editions.filter(e=>e.competitionId===r.promoteFrom&&e.year===year&&e.split==='Summer');
    placements=matches.length===1?matches[0].placements?.slice(0,r.slots):null;
    check(Array.isArray(placements)&&placements.length===r.slots&&new Set(placements).size===r.slots,'Missing completed automatic promotion source '+r.promoteFrom);
    lower=placements.map(tid=>byDid.get(r.lower).find(t=>t.tid===tid));
    check(lower.every(Boolean),'Automatic promotion can only advance lower division clubs');
   }else lower=byDid.get(r.lower).slice().sort(compare).slice(0,r.slots);
   safe=new Set(lower.map(t=>t.tid));
  }
  // All entrants must be disjoint, even when an incumbent survives and does not move.
  for(const t of [...upper,...lower]){check(!used.has(t.tid),'A club cannot participate in two movement rules in one offseason; use disjoint top/bottom slots');used.add(t.tid);}
  const relegated=upper.filter(t=>!safe.has(t.tid)),promoted=lower.filter(t=>safe.has(t.tid));
  check(relegated.length===promoted.length,'Unbalanced promotion results');
  for(const [rows,to] of [[relegated,r.lower],[promoted,r.upper]])for(const t of rows)moves.push({tid:t.tid,from:t.did,to,winp:rank.get(t.tid).winp,...(r.competitionId?{competitionId:r.competitionId}:{})});
  outcomes.push({upper:r.upper,lower:r.lower,slots:r.slots,mode:r.competitionId?'tournament':'automatic',...(r.competitionId?{competitionId:r.competitionId}:{}),upperEntrants:upper.map(t=>t.tid),lowerEntrants:lower.map(t=>t.tid),placements:placements.slice(),promoted:promoted.map(t=>t.tid),relegated:relegated.map(t=>t.tid),retained:upper.filter(t=>safe.has(t.tid)).map(t=>t.tid),lowerRetained:lower.filter(t=>!safe.has(t.tid)).map(t=>t.tid)});
 }
 const dest=new Map(moves.map(m=>[m.tid,m.to])),next=teams.map(t=>dest.has(t.tid)?{...t,did:dest.get(t.tid)}:{...t});
 assertMembership(d,next);
 return {teams:next,moves,outcomes};
}
// Snapshot eras are design data. All edits must preserve non-overlapping ranges.
function validateEras(rows){check(Array.isArray(rows)&&rows.length<=64,'Expected up to 64 structure eras');const sorted=rows.slice().sort((a,b)=>a.from-b.from);for(let i=0;i<sorted.length;i++){const r=sorted[i];check(r&&int(r.from,1900,9999)&&int(r.to,r.from,9999),'Invalid structure era');S.validateTopology(r.topology);if(i)check(sorted[i-1].to<r.from,'Structure eras overlap');}return rows;}
function eraFor(rows,year){return rows.find(r=>r.from<=year&&year<=r.to)||null;}
return {regions,countries,legacyCountries,extraLanguages,countryWeights,validateCountryWeights,pickCountry,generationEra,weights,validateWeights,shares,pick,validateGeneration,generationFor,validateDesign,projectTeams,assertMembership,recordedMembership,assertRestoredMembership,sameMembershipStructure,definitions,exchange,validateEras,eraFor};});
