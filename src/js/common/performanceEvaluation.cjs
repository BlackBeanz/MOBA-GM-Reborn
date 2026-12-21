'use strict';
// Relative observed combat performance, not a talent rating or a causal impact estimate.
// Compare within edition and played role; exclude the player (including other clubs).
const roles=['TOP','JGL','MID','ADC','SUP'];
const fields=['games','kills','deaths','assists'];
const valid=r=>r&&Number.isInteger(r.games)&&r.games>0&&fields.slice(1).every(k=>Number.isFinite(r[k])&&r[k]>=0);
const zero=()=>({games:0,kills:0,deaths:0,assists:0});
const add=(a,b)=>{for(const k of fields)a[k]+=b[k];return a;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const subtract=(a,b)=>Object.fromEntries(fields.map(k=>[k,a[k]-b[k]]));
const rate=(r,k)=>r[k]/r.games;
const kda=r=>Math.log((r.kills+r.assists+r.games)/(r.deaths+r.games));
const activity=r=>Math.log(1+rate(r,'kills')+rate(r,'assists'));
const deaths=r=>Math.log(1+rate(r,'deaths'));
const bounded=v=>clamp(v,-1,1);
function contrast(p,peer){
 return {efficiency:bounded(kda(p)-kda(peer)),activity:bounded(activity(p)-activity(peer)),survival:bounded(deaths(peer)-deaths(p))};
}
function collect(entries,{year,split,event,season,byClub=false}={}){
 const totals=new Map(),seen=new Set();
 for(const e of entries||[]){
  if(!e||!Number.isInteger(e.year)||year!==undefined&&year!==''&&String(e.year)!==String(year)||split&&e.split!==split||season!==undefined&&(e.year<season-1||e.year>season)||!Array.isArray(e.players))continue;
  const identity=e.competitionId||'legacy:'+String(e.name||'Unnamed cup').trim().toLowerCase();
  if(event&&event!==identity)continue;
  const edition=JSON.stringify([identity,e.year,e.split]);if(seen.has(edition))continue;seen.add(edition);
  const group=new Map(),own=new Map(),stints=new Map(),invalid=new Set(),duplicates=new Set();
  for(const p of e.players){
   if(!p||!Number.isInteger(p.pid)||!Number.isInteger(p.games)||p.games<=0)continue;
   const pk=p.pid+':'+p.tid;if(duplicates.has(pk)){invalid.add(p.pid);continue;}duplicates.add(pk);
   const rows=Array.isArray(p.breakdown)?p.breakdown:[];
   if(rows.some(r=>!valid(r))||rows.reduce((n,r)=>n+r.games,0)>p.games||fields.slice(1).some(k=>Number.isFinite(p[k])&&rows.reduce((n,r)=>n+r[k],0)>p[k])){invalid.add(p.pid);continue;}
   for(const r of rows){
    if(!roles.includes(r.role))continue;
    const key=JSON.stringify([p.pid,p.tid??null,r.role]);
    const x=stints.get(key)||{pid:p.pid,tid:p.tid,role:r.role,...zero()};
    add(x,r);stints.set(key,x);
   }
  }
  for(const p of stints.values()){
   if(invalid.has(p.pid))continue;
   const k=p.pid+':'+p.role;
   own.set(k,add(own.get(k)||zero(),p));
   group.set(p.role,add(group.get(p.role)||zero(),p));
  }
  const recency=season!==undefined&&e.year!==season ? .5 : 1;
  for(const p of stints.values()){
   if(invalid.has(p.pid))continue;
   const other=subtract(group.get(p.role),own.get(p.pid+':'+p.role));if(other.games<5)continue;
   const key=byClub?p.pid+':'+p.tid+':'+p.role:p.pid+':'+p.role;
   const x=totals.get(key)||{games:0,weight:0,efficiency:0,activity:0,survival:0};
   const weight=p.games*recency,c=contrast(p,other);
   x.games+=p.games;x.weight+=weight;
   for(const k of ['efficiency','activity','survival'])x[k]+=c[k]*weight;
   totals.set(key,x);
  }
 }
 const result=new Map();
 for(const [key,x] of totals){
  if(x.games<5)continue;
  const shrink=x.weight/(x.weight+20),avg=k=>x[k]/x.weight;
  const efficiency=avg('efficiency'),activity=avg('activity'),survival=avg('survival');
  const score=50+30*shrink*(.65*efficiency+.2*activity+.15*survival);
  result.set(key,{games:x.games,score,bonus:(score-50)/10,confidence:shrink,efficiency:50+30*shrink*efficiency,activity:50+30*shrink*activity,survival:50+30*shrink*survival});
 }
 return result;
}
module.exports={collect};
