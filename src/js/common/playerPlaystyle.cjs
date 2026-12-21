'use strict';
// Independent behavior preferences and familiarity, not underlying ability.
const roles=['TOP','JGL','MID','ADC','SUP'];
const fields=[
 ['aggression','Aggression','Seeks combat and lane pressure'],
 ['riskTolerance','Risk tolerance','Accepts uncertain or dangerous plays'],
 ['resourcePriority','Resource priority','Prefers personal farm over redistributing resources'],
 ['roaming','Roaming','Prefers moving around the map over staying in lane'],
 ['objectiveFocus','Objective focus','Prioritizes neutral objectives and map control']
];
const keys=fields.map(x=>x[0]),version=1;
const clamp=(x,lo=0,hi=100)=>Math.max(lo,Math.min(hi,x));
const finite=(x,f=50)=>Number.isFinite(x)?x:f;
const score=x=>Math.round(clamp(x));
const valid=(v,names)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===names.length&&names.every(k=>Object.hasOwn(v,k)&&Number.isInteger(v[k])&&v[k]>=0&&v[k]<=100);
const neutral=()=>Object.fromEntries(keys.map(k=>[k,50]));
const readTendencies=row=>Object.fromEntries(keys.map(k=>[k,score(finite(row?.playerTendencies?.[k]))]));
const related={TOP:['MID','JGL'],JGL:['SUP','TOP'],MID:['TOP','ADC'],ADC:['MID','SUP'],SUP:['JGL','ADC']};
const initialRoles=primary=>Object.fromEntries(roles.map(r=>[r,r===primary?100:related[primary]?.includes(r)?60:35]));
function readRoles(row,primary=row?.pos){
 const fallback=initialRoles(primary);
 return Object.fromEntries(roles.map(r=>[r,score(finite(row?.roleProficiency?.[r],fallback[r]))]));
}
function generate(primary,rng=Math.random){
 const roleBias={TOP:[4,3,4,-4,0],JGL:[4,4,-6,12,10],MID:[3,2,6,4,0],ADC:[-3,-4,12,-10,-4],SUP:[-2,0,-12,8,8]}[primary]||[0,0,0,0,0];
 const tendencies=Object.fromEntries(keys.map((k,i)=>[k,score(50+roleBias[i]+(rng()+rng()-1)*33)]));
 const proficiency=initialRoles(primary);
 const secondary=related[primary]?.[Math.min(1,Math.floor(rng()*2))];
 for(const r of roles)if(r!==primary)proficiency[r]=score(proficiency[r]+(rng()+rng()-1)*10+(r===secondary?16:0));
 return {playerTendencies:tendencies,roleProficiency:proficiency,playerIdentityVersion:version};
}
// Never invent historic playstyles. A previously unconfigured player gets
// neutral tendencies and role-based familiarity, without changing OVR.
function initialize(row,primary=row.pos){
 return {playerTendencies:readTendencies(row),roleProficiency:readRoles(row,primary),playerIdentityVersion:version};
}
function advanceRoles(proficiency,primary,counts,coaching=1){
 const next={...proficiency};
 for(const r of roles){
  const games=Math.max(0,finite(counts?.[r],0)),v=finite(proficiency[r],35);
  // Actual competitive appearances; diminishing returns, no automatic role switch.
  const gain=Math.min(18,Math.sqrt(games)*2.2)*clamp(coaching,.65,1.45)*(1-v/125);
  next[r]=score(v+gain);
 }
 return next;
}
function rolePenalty(proficiency,primary,played){
 return roles.includes(played)?16*(1-readRoles({roleProficiency:proficiency},primary)[played]/100):0;
}
function roleLabel(v){return v>=95?'Natural':v>=80?'Comfortable':v>=65?'Secondary':v>=45?'Developing':'Unfamiliar';}
const mean=a=>a.reduce((n,v)=>n+v,0)/Math.max(1,a.length);
const normalized=v=>(v-50)/50;
function teamBehavior(rows){
 const a=rows.map(readTendencies),avg=k=>normalized(mean(a.map(r=>r[k])));
 return {aggression:avg('aggression'),risk:avg('riskTolerance'),roaming:avg('roaming'),objective:avg('objectiveFocus')};
}
// Resource preference changes allocation, not team farm supply. Stay within role caps.
function distributeFarm(values,rows,caps){
 const out=values.slice(),preferences=rows.map(p=>normalized(readTendencies(p).resourcePriority));
 const center=mean(preferences), donors=out.map((v,i)=>Math.min(v,Math.round(v*Math.max(0,center-preferences[i])*.12)));
 const receivers=preferences.map((v,i)=>Math.max(0,v-center)*Math.max(0,caps[i]-out[i]));
 let pool=donors.reduce((s,v)=>s+v,0);if(!pool||!receivers.some(v=>v>0))return out;
 const total=pool;for(let i=0;i<out.length;i++)out[i]-=donors[i];
 const weights=receivers.reduce((s,v)=>s+v,0);
 for(let i=0;i<out.length;i++){const take=Math.min(pool,Math.max(0,caps[i]-out[i]),Math.floor(total*receivers[i]/weights));out[i]+=take;pool-=take;}
 for(let i=0;pool&&i<out.length;i++){if(receivers[i]<=0)continue;const take=Math.min(pool,Math.max(0,caps[i]-out[i]));out[i]+=take;pool-=take;}
 // Restore unallocated supply to donors.
 for(let i=0;pool&&i<out.length;i++){const take=Math.min(pool,donors[i]);out[i]+=take;pool-=take;}
 return out;
}
function combatPreferences(weights,rows){
 const a=rows.map(readTendencies);
 return {kill:weights.kill.map((v,i)=>v*clamp(1+.26*normalized(a[i].aggression)+.12*normalized(a[i].riskTolerance),.65,1.4)),
 death:weights.death.map((v,i)=>v*clamp(1+.22*normalized(a[i].aggression)+.28*normalized(a[i].riskTolerance),.55,1.5)),
 assist:weights.assist.map((v,i)=>clamp(v+.07*normalized(a[i].roaming)-.04*normalized(a[i].resourcePriority),.12,.94))};
}
// Coaching instructions steer preferences; teamwork determines responsiveness.
// Role pressure and jungle attention are distinct from team-wide strategy sliders.
function coachedRows(rows,plan,attributes){
 if(plan?.enabled!==true)return rows;
 const coach=plan.coach||{},focus=roles.map(r=>finite(coach[r.toLowerCase()+'JGL'],5)),center=mean(focus);
 return rows.map((p,i)=>{
  const a=readTendencies(p),pressure=clamp((finite(coach[roles[i].toLowerCase()],5)-5)/5,-.8,1),attention=clamp((focus[i]-center)/5,-1,1);
  const response=.45+.35*finite(attributes?.[i]?.teamwork)/100;
  return {...p,playerTendencies:{...a,aggression:score(a.aggression+pressure*24*response),riskTolerance:score(a.riskTolerance+pressure*12*response),resourcePriority:score(a.resourcePriority+attention*15*response),roaming:score(a.roaming+(i===1?mean(focus.map(v=>Math.abs(v-center)))*4:attention*12)*response)}};
 });
}
// A targeted lane creates opportunity early but spends attention elsewhere.
// Only relative priority matters, and a mismatch with player preference reduces execution.
function coachingControl(rows,plan,attributes){
 if(plan?.enabled!==true)return [0,0,0];
 const c=plan.coach||{},focus=roles.map(r=>finite(c[r.toLowerCase()+'JGL'],5)),avg=mean(focus);
 const pressure=roles.map(r=>clamp((finite(c[r.toLowerCase()],5)-5)/5,-.8,1));
 const fit=mean(rows.map((p,i)=>pressure[i]*normalized(readTendencies(p).aggression)));
 const lane=mean(attributes.map((a,i)=>((focus[i]-avg)/5)*(a.laning-50)/25));
 const coordination=mean(attributes.map((a,i)=>pressure[i]*(a.teamwork-50)/50));
 return [clamp(lane*1.4+fit*.7+coordination*.4,-2,2),clamp(fit*.5+coordination*.5,-1,1),clamp(-lane*.5+fit*.3,-1,1)];
}
function addRoleGames(counts,role,games){
 const r=role==='JNG'||role==='JUNGLE'?'JGL':role==='SUPPORT'?'SUP':role;
 if(roles.includes(r)&&Number.isFinite(games)&&games>0)counts[r]=(counts[r]||0)+games;
}
// Strict modular careers persist competition statistics separately. Index only
// completed, detailed editions of the requested season; never count finals twice.
function competitionExperience(ledger,year){
 const out=new Map(),seen=new Set();
 for(const e of ledger||[]){
  if(e.year!==year||!e.detail)continue;
  const key=JSON.stringify([e.competitionId||e.name,e.year,e.split]);if(seen.has(key))continue;seen.add(key);
  for(const p of e.players||[]){
   if(!Number.isInteger(p.pid))continue;
   const a=out.get(p.pid)||{games:0,roles:{},champions:new Map()};
   a.games+=Math.max(0,finite(p.games,0));
   for(const r of p.breakdown||[]){const n=Math.max(0,finite(r.games,0));addRoleGames(a.roles,r.role,n);if(r.champion)a.champions.set(r.champion,(a.champions.get(r.champion)||0)+n);}
   out.set(p.pid,a);
  }
 }
 return out;
}
module.exports={coachedRows,coachingControl,version,roles,fields,keys,neutral,readTendencies,readRoles,generate,initialize,advanceRoles,rolePenalty,roleLabel,teamBehavior,distributeFarm,combatPreferences,addRoleGames,competitionExperience,validateTendencies:v=>valid(v,keys),validateRoles:v=>valid(v,roles)};
