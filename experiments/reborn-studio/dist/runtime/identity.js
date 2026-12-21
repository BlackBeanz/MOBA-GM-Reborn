/* Identity and prospective eligibility, shared by Studio and the worker. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./ecosystem.js'));else root.StudioIdentity=factory(root.StudioEcosystem);})(typeof globalThis!=='undefined'?globalThis:this,function(Eco){
'use strict';
const regions=Object.keys(Eco.regions),countries=Object.values(Eco.countries).flat().sort();
const countryRegion=new Map(Object.entries(Eco.countries).flatMap(([r,cs])=>cs.map(c=>[c,r])));
const regionLanguage={NA:'English',EU:'English',KR:'Korean',CN:'Chinese',TW:'Chinese',VNM:'Vietnamese',SEA:'English',JP:'Japanese',BR:'Portuguese',LatAm:'Spanish',CIS:'Russian',OCE:'English',TR:'Turkish'};
const countryLanguage={...Eco.extraLanguages,Germany:'German',Romania:'Romanian',Spain:'Spanish',Greece:'Greek',Armenia:'Armenian',Bulgaria:'Bulgarian',Netherlands:'Dutch',Poland:'Polish',Belgium:'Dutch',Denmark:'Danish',Hungary:'Hungarian',Norway:'Norwegian',Sweden:'Swedish',France:'French',Italy:'Italian',Switzerland:'German',Iceland:'Icelandic',Philippines:'Filipino'};
const validText=(v,max=100)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\u0000-\u001f\u007f<>]/.test(v);
function cleanLanguages(list){return [...new Set((Array.isArray(list)?list:[]).filter(v=>validText(v,60)).map(v=>v.trim()))];}
function homeRegion(country){return countryRegion.get(country)||null;}
function workingLanguage(team){if(validText(team?.studioLanguage,60))return team.studioLanguage.trim();const home=team?.studioHomeCountry;if(homeRegion(home)===team?.country&&Object.hasOwn(countryLanguage,home))return countryLanguage[home];return regions.includes(team?.country)?regionLanguage[team.country]:null;}
function profile(p){return {pid:p.pid,tid:p.tid,firstName:p.firstName||'',lastName:p.lastName||'',userID:p.userID||'',country:p.born?.country||'',residency:p.born?.loc||'',homeRegion:homeRegion(p.born?.country),languages:cleanLanguages(p.languages),progress:p.studioResidency||null,role:p.ratings?.at(-1)?.pos||p.pos||'',ovr:p.ratings?.at(-1)?.ovr};}
function editPlayer(p,patch,year){
 if(!p||!p.born||!Array.isArray(p.ratings)||!p.ratings.length||!patch||typeof patch!=='object'||Array.isArray(patch))throw Error('Invalid player identity');
 const out={...p,born:{...p.born}};
 for(const [key,value] of Object.entries(patch)){
  if(['firstName','lastName','userID'].includes(key)){if(!validText(value))throw Error('Invalid '+key);out[key]=value.trim();}
  else if(key==='country'){if(!validText(value)||(!countries.includes(value)&&value!==p.born.country))throw Error('Select a supported nationality');out.born.country=value;}
  else if(key==='residency'){if(!regions.includes(value)&&value!==p.born.loc)throw Error('Select a supported eligibility region');out.born.loc=value;}
  else if(key==='languages'){if(!Array.isArray(value)||value.length>32||value.some(v=>!validText(v,60)))throw Error('Use up to 32 nonempty language labels');out.languages=cleanLanguages(value);}
  else throw Error('Identity editing cannot modify '+key);
 }
 if(out.born.loc!==p.born.loc){delete out.studioResidency;}
 // Mirror only the current snapshot; never rewrite old rating history or champion skill.
 const last=p.ratings.at(-1);
 if(p.tid!==-3&&last.season>=year&&(Object.hasOwn(patch,'residency')||Object.hasOwn(patch,'languages'))){out.ratings=p.ratings.slice();out.ratings[out.ratings.length-1]={...last,...(Object.hasOwn(patch,'residency')?{region:out.born.loc}:{}),...(Object.hasOwn(patch,'languages')?{languages:out.languages.slice()}:{} )};}
 return out;
}
function editTeam(t,patch){if(!t||!patch||typeof patch!=='object'||Array.isArray(patch))throw Error('Invalid organization identity');const out={...t};for(const [k,v] of Object.entries(patch)){
 if(['region','name','abbrev'].includes(k)){if(!validText(v,k==='abbrev'?24:160))throw Error('Invalid '+k);out[k]=v.trim();}
 else if(k==='studioLanguage'){if(v!==''&&!validText(v,60))throw Error('Invalid working language');if(v==='')delete out.studioLanguage;else out.studioLanguage=v.trim();}
 else if(k==='studioHomeCountry'){if(v!==''&&(!validText(v)||homeRegion(v)!==t.country))throw Error('Home country must belong to the existing eligibility region');if(v==='')delete out.studioHomeCountry;else out.studioHomeCountry=v;}
 else if(k==='imgURL'){if(typeof v!=='string'||v.length>2048||(v&&!/^(https?:\/\/|\/[^/]|(?:img|logos)\/)/i.test(v)))throw Error('Logo must be HTTP(S) or a local image path');out[k]=v;}
 else throw Error('Identity editing cannot modify '+k);
 }return out;}
function participation(ledger,year){const map=new Map();for(const e of ledger||[]){if(e.year!==year)continue;for(const p of e.players||[]){if(!Number.isInteger(p.pid)||!Number.isInteger(p.tid)||!(p.games>0))continue;if(!map.has(p.pid))map.set(p.pid,new Set());map.get(p.pid).add(p.tid);}}return map;}
// Each era replaces both thresholds for a region from its first season onward.
function validateRegionalPolicyEras(input){
 if(!Array.isArray(input)||input.length>256)throw Error('Regional policies must be an array of at most 256 eras.');
 const seen=new Set();
 return input.map(row=>{
  if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['region','fromYear','residencyYears','languageYears','localStarters'].includes(k)))throw Error('Invalid regional policy era.');
  const {region,fromYear,residencyYears,languageYears,localStarters}=row;
  if(!regions.includes(region)||!Number.isInteger(fromYear)||fromYear<1||fromYear>9999)throw Error('Use a valid region and starting year (1–9999).');
  if(![residencyYears,languageYears].every(v=>Number.isInteger(v)&&v>=0&&v<=50))throw Error('Policy thresholds must be whole numbers from 0 to 50.');
  if(Object.hasOwn(row,'localStarters')&&(!Number.isInteger(localStarters)||localStarters<0||localStarters>5))throw Error('Local starter minimum must be a whole number from 0 to 5.');
  const key=region+':'+fromYear;if(seen.has(key))throw Error('Duplicate regional policy start year: '+key);seen.add(key);
  return {region,fromYear,residencyYears,languageYears,...(localStarters!==undefined?{localStarters}:{})};
 }).sort((a,b)=>a.region.localeCompare(b.region)||a.fromYear-b.fromYear);
}
function regionalPolicyFor(eras,region,year,requirement,languageRequirement){
 let best=null;
 for(const era of eras||[])if(era.region===region&&era.fromYear<=year&&(!best||era.fromYear>best.fromYear))best=era;
 return best?{residencyYears:best.residencyYears,languageYears:best.languageYears}:{residencyYears:requirement,languageYears:languageRequirement};
}
// Omission retains the last explicit quota; zero is an explicit unrestricted quota.
function regionalStarterOverride(eras,region,year){
 if(!Array.isArray(eras)||!eras.length)return null;
 let valid;try{valid=validateRegionalPolicyEras(eras);}catch{return null;}
 let best=null;
 for(const row of valid)if(row.region===region&&row.fromYear<=year&&Object.hasOwn(row,'localStarters')&&(!best||row.fromYear>best.fromYear))best=row;
 return best?best.localStarters:null;
}
function advance(p,team,stats,modularTids,teamRegions,year,requirement,languageRequirement=2,policyEras=[]){
 if(!p?.born||!Number.isInteger(year)||p.studioResidency?.lastYear>=year)return false;
 const prev=p.studioResidency,region=team?.country;
 const policy=regionalPolicyFor(policyEras,region,year,requirement,languageRequirement);
 requirement=policy.residencyYears;languageRequirement=policy.languageYears;
 const tids=new Set([...(stats||[]).filter(r=>r.season===year&&r.gp>0).map(r=>r.tid),...(modularTids||[])]);
 const eligible=p.tid>=0&&regions.includes(region)&&tids.size>0&&[...tids].every(t=>teamRegions[t]===region);
 const lang=eligible&&tids.has(p.tid)?workingLanguage(team):null;
 const consecutive=prev?.lastYear===year-1&&prev.region===region;
 const years=eligible?(consecutive?Math.min(999,(Number.isInteger(prev.years)?prev.years:0)+1):1):0;
 const languageYears=lang?(consecutive&&prev.language===lang?Math.min(999,(Number.isInteger(prev.languageYears)?prev.languageYears:0)+1):1):0;
 if(!eligible&&!prev)return false;
 p.studioResidency={version:1,lastYear:year,region:eligible?region:null,years,language:lang,languageYears};
 if(eligible&&Number.isInteger(requirement)&&requirement>0&&years>=requirement)p.born={...p.born,loc:region};
 const languages=cleanLanguages(p.languages);
 if(lang&&Number.isInteger(languageRequirement)&&languageRequirement>0&&languageYears>=languageRequirement&&!languages.includes(lang))p.languages=[...languages,lang];
 return true;
}
function attributes(save){return Array.isArray(save.gameAttributes)?Object.fromEntries(save.gameAttributes.map(x=>[x.key,x.value])):save.gameAttributes||{};}
function indexes(save){if(!save||!Array.isArray(save.teams)||!Array.isArray(save.players)||!save.gameAttributes||save.teams.length<2||save.teams.length>256||save.players.length>100000)throw Error('Open a full league export (2–256 organizations, up to 100,000 players)');const map=(rows,key)=>{const m=new Map();for(const r of rows){if(!r||!Number.isInteger(r[key])||r[key]<0||m.has(r[key]))throw Error('Missing or duplicate '+key);m.set(r[key],r);}return m;};const teams=map(save.teams,'tid'),players=map(save.players,'pid');if([...players.values()].some(p=>p.tid>=0&&!teams.has(p.tid)))throw Error('Player references missing organization');return {teams,players};}
function apply(save,patch){const idx=indexes(save),attrs=attributes(save),players=new Map(),teams=new Map(),colors={...(attrs.clubPresentation?.colors||{})};if(attrs.phase!==0||!Number.isInteger(attrs.season))throw Error('Edited career export requires a preseason save');if(!patch||!Array.isArray(patch.players)||!Array.isArray(patch.teams))throw Error('Invalid identity changes');for(const row of patch.players){if(players.has(row.pid)||!idx.players.has(row.pid))throw Error('Unknown or duplicate player');players.set(row.pid,editPlayer(idx.players.get(row.pid),row.identity,attrs.season));}for(const row of patch.teams){if(teams.has(row.tid)||!idx.teams.has(row.tid))throw Error('Unknown or duplicate organization');teams.set(row.tid,editTeam(idx.teams.get(row.tid),row.identity||{}));if(Object.hasOwn(row,'color')){if(row.color===null)delete colors[row.tid];else if(typeof row.color==='string'&&/^#[0-9a-f]{6}$/i.test(row.color))colors[row.tid]=row.color.toLowerCase();else throw Error('Invalid color');}}
 const updatedTeams=save.teams.map(t=>teams.get(t.tid)||t),updatedPlayers=save.players.map(p=>players.get(p.pid)||p);
 // Abbreviations remain unique for legacy URL routing. Do not reject existing duplicates unless changed.
 for(const t of teams.values())if(t.abbrev!==idx.teams.get(t.tid).abbrev&&updatedTeams.some(x=>x.tid!==t.tid&&x.abbrev.toLowerCase()===t.abbrev.toLowerCase()))throw Error('Duplicate organization abbreviation');
 const updates={...(patch.players.some(r=>Object.keys(r.identity||{}).length)||patch.teams.some(r=>Object.keys(r.identity||{}).length)?{godModeInPast:true}:{}),clubPresentation:{...(attrs.clubPresentation||{}),version:1,names:attrs.clubPresentation?.names==='compact'?'compact':'full',accents:attrs.clubPresentation?.accents!==false,colors}};
 if(teams.size){for(const [key,field] of [['teamRegionsCache','region'],['teamNamesCache','name'],['teamAbbrevsCache','abbrev']]){const cache=(attrs[key]||[]).slice();for(const t of updatedTeams)cache[t.tid]=t[field];updates[key]=cache;}}
 const gameAttributes=Array.isArray(save.gameAttributes)?[...save.gameAttributes.map(x=>Object.hasOwn(updates,x.key)?{...x,value:updates[x.key]}:x),...Object.entries(updates).filter(([k])=>!save.gameAttributes.some(x=>x.key===k)).map(([key,value])=>({key,value}))]:{...attrs,...updates};
 return {...save,teams:updatedTeams,players:updatedPlayers,gameAttributes};}
return {regions,countries,homeRegion,cleanLanguages,workingLanguage,profile,editPlayer,editTeam,participation,advance,validateRegionalPolicyEras,regionalPolicyFor,regionalStarterOverride,attributes,indexes,apply};});

