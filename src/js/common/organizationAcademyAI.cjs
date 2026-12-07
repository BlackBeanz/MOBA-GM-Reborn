'use strict';
// Ownership is orthogonal to competitive tier. A root with no children is an
// independent organization at any tier. No financial or roster pooling.
const A=require('./academyAffiliations.cjs');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rating=p=>p?.ratings?.at(-1)||p?.ratings||{};
const age=(p,year)=>Number.isFinite(p.age)?p.age:year-(p.born?.year??year-24);
const upside=p=>Math.max(0,(rating(p).pot??rating(p).ovr??0)-(rating(p).ovr??0));
const prospect=(p,year)=>upside(p)*clamp((26-age(p,year))/9,0,1);
function groups(clubs,order=clubs.map(t=>t.tid)){
 const byId=A.index(clubs),out=[],seen=new Set();
 for(const tid of order){const root=A.root(byId.get(tid));if(root==null||seen.has(root))continue;seen.add(root);out.push([root,...clubs.filter(t=>t.parentTid===root).map(t=>t.tid).sort((a,b)=>a-b)]);}
 return out;
}
function snapshot(clubs,rosters,tid,season,score){
 const family=A.family(clubs,tid);
 if(family.length<2)return null;
 const parent=family[0],isAcademy=tid!==parent.tid;
 const rows=family.flatMap(t=>(rosters.get(t.tid)||[]).map(p=>({p,tid:t.tid,role:A.role(p),ready:score(p,A.role(p)),prospect:prospect(p,season)})));
 const roles=Object.fromEntries(A.roles.map(role=>{
 const senior=rows.filter(r=>r.role===role&&r.tid===parent.tid),academy=rows.filter(r=>r.role===role&&r.tid!==parent.tid);
 return [role,{seniorBest:Math.max(0,...senior.map(r=>r.ready)),seniorCount:senior.length,academyBest:Math.max(0,...academy.map(r=>r.ready)),academyCount:academy.length,academyUpside:Math.max(0,...academy.map(r=>r.prospect)),seniorUpside:Math.max(0,...senior.map(r=>r.prospect))}];
 }));
 return {root:parent.tid,isAcademy,season,strategy:parent.strategy,roles,rows};
}
// Only incremental preference. All actual signings still go through the existing
// local affordability, role coverage, regional eligibility and roster constraints.
function recruitAdjustment(p,roster,s,ready){
 const f=s.family;if(!f)return 0;const r=f.roles[A.role(p)];if(!r)return 0;
 const youth=prospect(p,s.season),localCount=roster.filter(q=>A.role(q)===A.role(p)).length;
 if(f.isAcademy){
  const path=clamp((ready+youth*.65-r.seniorBest+12)/20,0,1);
  const gap=r.academyCount===0?8:r.academyUpside<8?4:0;
  return clamp(youth*(f.strategy==='rebuilding'?.95:.65)+path*7+gap-Math.max(0,age(p,s.season)-24)*2.5-localCount*3,-22,30);
 }
 // Don't buy redundant bench talent when an affiliated prospect already fills
 // that succession path. A real senior starter upgrade remains attractive.
 const improvement=ready-r.seniorBest;
 return clamp((r.academyCount?Math.max(0,improvement)*.12:0)-(improvement<3&&r.academyBest>=ready-5?10:0)-(improvement<3&&r.academyUpside>=youth+3?6:0),-16,8);
}
function retainAdjustment(p,s){
 const f=s.family;if(!f)return 0;const r=f.roles[A.role(p)];if(!r)return 0;
 const youth=prospect(p,s.season),row=f.rows.find(x=>x.p.pid===p.pid),ready=row?.ready??rating(p).ovr??0;
 const other=f.rows.filter(x=>x.p.pid!==p.pid&&x.role===A.role(p));
 if(f.isAcademy)return clamp(youth*1.1+(ready+youth*.65>=r.seniorBest-8?8:0)-(other.some(x=>x.tid===row?.tid&&x.prospect>youth+8&&x.ready>=ready)?6:0),-6,28);
 return clamp(youth*.35-(r.academyBest>=ready+4&&other.some(x=>x.tid===f.root&&x.ready>=ready)?10:0),-10,12);
}
function priorityProspect(p,s){return !!s.family&&s.family.isAcademy&&((age(p,s.season)<=22&&upside(p)>=12)||prospect(p,s.season)>=8&&retainAdjustment(p,s)>=10);}
// Choose the best legal internal assignment, including direct moves and a
// development-first demotion of a senior reserve. Never assume the other squad
// can pay or register an incoming player.
function bestAssignment(parent,child,senior,academy,seniorCtx,academyCtx,score,season,used=new Set(),{repair=false,diagnostics=null}={}){
 let best=null;
 const count=key=>{if(diagnostics)diagnostics[key]=(diagnostics[key]||0)+1;};
 const missing=rows=>A.roles.filter(r=>!rows.some(p=>A.role(p)===r)).length;
 const short=rows=>Math.max(0,seniorCtx.minimum-rows.length);
 const scores=new Map([...senior,...academy].map(p=>[p.pid,score(p,A.role(p))]));const ready=p=>scores.get(p.pid);
 const lineup=rows=>Object.fromEntries(A.roles.map(r=>[r,Math.max(0,...rows.filter(p=>A.role(p)===r).map(ready))]));
 const beforeS=lineup(senior),beforeA=lineup(academy);
 const dev=(rows,best)=>rows.reduce((sum,p)=>sum+prospect(p,season)*(ready(p)>=best[A.role(p)]-.01?1:.35),0);
 function consider(a,b,from,to,p,q,ca,cb){
  if(used.has(p.pid)||q&&used.has(q.pid))return;
  count('considered');
  const nextFrom=from.filter(x=>x.pid!==p.pid).concat(q?[q]:[]),nextTo=to.filter(x=>x.pid!==q?.pid).concat(p);
  const ns=a.tid===parent.tid?nextFrom:nextTo,na=a.tid===parent.tid?nextTo:nextFrom;
  const afterS=lineup(ns),afterA=lineup(na);
  const sumDelta=(x,y)=>A.roles.reduce((n,r)=>n+x[r]-y[r],0);
  const seniorDelta=sumDelta(afterS,beforeS),academyDelta=sumDelta(afterA,beforeA);
  const vacancyGain=missing(senior)-missing(ns),sizeGain=short(senior)-short(ns);
  if(seniorDelta<-.01&&!vacancyGain){count('senior-strength');return;}
  const emergency=repair&&(vacancyGain>0||sizeGain>0);
  const youthDelta=dev(ns,afterS)+dev(na,afterA)-dev(senior,beforeS)-dev(academy,beforeA);
  const value=seniorDelta+(repair ? .10 : .25)*academyDelta+(parent.strategy==='rebuilding'?.75:.50)*youthDelta-.5*(q?2:1)+(repair?75*vacancyGain+30*sizeGain:0);
  if(!emergency&&(value<3||seniorDelta<4&&youthDelta<5)){count('utility');return;}
  count('beneficial');
  let moves;try{moves=A.planMove(a,b,from,to,p.pid,q?.pid,ca,cb,{repair});}catch(e){count(e.reason||'strict-roster');return;}
  count('legal');
  if(!best||value>best.value)best={value,moves,fromTid:a.tid,toTid:b.tid,pid:p.pid,swapPid:q?.pid??null};
 }
 for(const p of academy){consider(child,parent,academy,senior,p,null,academyCtx,seniorCtx);for(const q of senior)if(A.role(p)===A.role(q)||repair&&missing(senior)>0&&!senior.some(s=>A.role(s)===A.role(p)))consider(child,parent,academy,senior,p,q,academyCtx,seniorCtx);}
 for(const p of senior)consider(parent,child,senior,academy,p,null,seniorCtx,academyCtx);
 return best;
}
module.exports={groups,snapshot,prospect,recruitAdjustment,retainAdjustment,priorityProspect,bestAssignment};
