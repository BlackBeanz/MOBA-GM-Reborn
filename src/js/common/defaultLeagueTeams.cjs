'use strict';
// Shared roster selection for New Career preview and authoritative league creation.
function legacyTeams(helpers,id,year){switch(Number(id)){case 0:return helpers.getTeamsNADefault();case -1:return helpers.getTeamsEUDefault();case 1:return helpers.getTeamsDefault();case -2:return helpers.getTeamsDefaultEU();case 2:return helpers.getTeamsLCKDefault();case 3:return helpers.getTeamsLPLDefault();case 4:return helpers.getTeamsLMSDefault();case 5:return Number(year)===2019?helpers.getTeamsWorlds2019():helpers.getTeamsWorldsDefault();case 6:return Number(year)===2019?helpers.getTeamsWorlds2019():helpers.getTeamsWorldsDefault();case 7:return helpers.getTeamsWorldsLadderDefault();default:throw Error('Unknown league format');}}
const R=require('../../editor/roster-model.js');
const {crestPath}=require('./clubCrest.cjs');
function defaultTeams(helpers,id,year){return R.modernTeams(legacyTeams(helpers,id,year)).map(t=>({...t,imgURL:crestPath(t.region,t.tid)}));}
// Era-specific starting club pools are independent of the inherited roster switches.
const Presets=require('../../editor/presets.js');
defaultTeams.forProject=function(helpers,id,year,project){
 if(project?.profiles?.[0]?.id==='eu-regional-ecosystem'){
  const senior=defaultTeams(helpers,-1,year);
  return helpers.addPopRank(Presets.europeanTeams(senior).map(t=>t.parentTid!=null||t.imgURL?t:{...t,imgURL:crestPath(t.region,t.tid)}));
 }

 const variant=Presets.presets.find(p=>p.id===project?.profiles?.[0]?.id&&p.academyBaseId);
 if(variant){
  const senior=defaultTeams.forProject(helpers,id,year,Presets.make(variant.academyBaseId));
  const teams=Presets.historicalAcademyTeams(senior,variant);
  if(teams.length!==variant.teams)throw Error('Historical academy roster count differs from calendar');
  return helpers.addPopRank(teams);
 }
 if(['na-academy','na-mixed-tier2'].includes(project?.profiles?.[0]?.id)){
  const mixed=project.profiles[0].id==='na-mixed-tier2';
  const senior=defaultTeams(helpers,0,year).map((t,tid)=>({...t,tid,cid:0,did:0}));
  if(senior.length!==10)throw Error('Academy preset requires ten senior clubs');
  const academy=senior.map(t=>({...t,tid:t.tid+10,parentTid:t.tid,did:1,
   region:t.region+' Academy',name:t.name+' Academy',abbrev:t.abbrev+'A',
   pop:Math.max(1,(Number.isFinite(t.pop)?t.pop:1)*.45)}));
  if(mixed){
   const independents=[['Cascade Rivals','Cascade','CSR'],['Harbor Five','Harbor','HBF'],['Prairie Circuit','Prairie','PRC'],['Summit Collective','Summit','SMC']];
   for(let i=0;i<4;i++){
    const tid=16+i,[region,name,abbrev]=independents[i],base=academy[6+i];
    // Use ordinary independent identity with a fresh crest, not a parent clone.
    academy[6+i]={tid,cid:0,did:1,region,name,abbrev,country:'NA',countrySpecific:'USA',studioHomeCountry:'United States',studioLanguage:'English',imgURLCountry:senior[0].imgURLCountry,imgURL:crestPath(region,tid),pop:base.pop};
   }
  }
  return helpers.addPopRank([...senior,...academy]);
 }
 const preset=Presets.presets.find(p=>p.id===project?.profiles?.[0]?.id&&p.rosterRegions);
 if(!preset)return defaultTeams(helpers,id,year);
 const base=defaultTeams(helpers,6,2019),used=new Set();let tid=0;
 const out=preset.rosterRegions.flatMap(r=>{
  const pool=r.countryCounts?Object.entries(r.countryCounts).flatMap(([country,n])=>base.filter(t=>t.country===country).slice(0,n)):base.filter(t=>r.countries.includes(t.country));
  if(!pool.length)throw Error('Missing club identity pool for '+r.code);
  return Array.from({length:r.count},(_,i)=>{
   const t=pool[i%pool.length],extra=i>=pool.length;
   const region=extra?r.code+' Horizon '+(i+1):t.region,abbrev=extra?r.code+(i+1):t.abbrev;
   const club={...t,tid:tid++,cid:r.cid,did:r.cid,region,name:extra?region:t.name,abbrev,pop:extra?Math.max(1,t.pop*.65):t.pop};
   if(used.has(club.abbrev))club.abbrev=r.code+(i+1);
   used.add(club.abbrev);
   club.imgURL=crestPath(club.region,club.tid);
   return club;
  });
 });
 return helpers.addPopRank(out);
};
defaultTeams.legacy=legacyTeams;
module.exports=defaultTeams;
