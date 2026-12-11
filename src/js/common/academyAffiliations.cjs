'use strict';

// A club is still a separate competition participant. Only the root organization
// has roster authority. Never infer affiliations from names, divisions or logos.
const {crestPath,developmentCrestPath}=require('./clubCrest.cjs');
const roles=Object.freeze(['TOP','JGL','MID','ADC','SUP']);
const identityFields=Object.freeze(['country','countrySpecific','studioHomeCountry','studioLanguage','imgURLCountry','imgURL','imgURLStadium']);
const role=p=>p?.ratings?.at(-1)?.pos||p?.pos;
const rating=p=>p?.ratings?.at(-1)||{};
const root=t=>t?.parentTid??t?.tid;
function index(teams){
 const byTid=new Map(teams.map(t=>[t.tid,t]));
 if(byTid.size!==teams.length)throw Error('Duplicate team ID in affiliations');
 for(const t of teams){
  if(t.parentTid==null)continue;
  const p=byTid.get(t.parentTid);
  if(!Number.isSafeInteger(t.parentTid)||!p||p.tid===t.tid||p.parentTid!=null)throw Error('Academy '+t.tid+' requires an existing independent parent club');
  if(t.country&&p.country&&t.country!==p.country)throw Error('Academy '+t.tid+' and parent must share a competitive region');
  if(t.did===p.did)throw Error('Academy '+t.tid+' must compete in a separate division from its parent');
 }
 return byTid;
}
function inherit(teams){
 const byTid=index(teams);
 return teams.map(t=>{
  if(t.parentTid==null)return t;
  const p=byTid.get(t.parentTid),out={...t};
  for(const k of identityFields){if(p[k]!==undefined)out[k]=p[k];}
  const generatedLogo=developmentCrestPath(t.region,p.region,t.tid);
  if(generatedLogo.startsWith('/img/clubs/development/')&&t.imgURL===generatedLogo&&p.imgURL===crestPath(p.region,p.tid))out.imgURL=generatedLogo;
  out.strategy=p.strategy??t.strategy;
  // Unique name, abbrev, tid, cid/did, budget, coach and all statistics stay local.
  return out;
 });
}
function inheritColors(presentation,teams){
 const colors={...presentation.colors};
 for(const t of teams.filter(t=>t.parentTid!=null)){
  if(colors[t.parentTid]!==undefined)colors[t.tid]=colors[t.parentTid];
  else delete colors[t.tid];
 }
 return {...presentation,colors};
}
function family(teams,tid){
 const byTid=index(teams),selected=byTid.get(tid);
 if(!selected)return [];
 const parent=root(selected);
 return [byTid.get(parent),...teams.filter(t=>t.parentTid===parent).sort((a,b)=>a.tid-b.tid)];
}
function linked(a,b){return !!a&&!!b&&a.tid!==b.tid&&root(a)===root(b)&&(a.parentTid==null||b.parentTid==null);}
const controlled=(t,userTids)=>!!t&&userTids.includes(root(t));
function coverage(roster,minimum=5){
 return roster.length>=minimum&&roles.every(r=>roster.some(p=>role(p)===r));
}
function validRoster(roster,ctx){
 if(!coverage(roster,ctx.minimum)||roster.length>ctx.maximum)return false;
 if(roster.some(p=>!Number.isFinite(p.contract?.amount)||p.contract.amount<0))return false;
 const payroll=roster.reduce((s,p)=>s+p.contract.amount,ctx.deadPayroll||0);
 if(payroll>ctx.budget||payroll>ctx.cap)return false;
 if(ctx.localMinimum>0){
  const local=roster.filter(p=>(ctx.birthRegion?p.born?.loc:rating(p).region??p.born?.loc)===ctx.region);
  if(new Set(local.map(role).filter(r=>roles.includes(r))).size<ctx.localMinimum)return false;
 }
 return true;
}
function rosterIssues(roster,ctx){
 const missing=roles.filter(r=>!roster.some(p=>role(p)===r)).length;
 const local=new Set(roster.filter(p=>(ctx.birthRegion?p.born?.loc:rating(p).region??p.born?.loc)===ctx.region).map(role).filter(r=>roles.includes(r))).size;
 const invalid=roster.some(p=>!Number.isFinite(p.contract?.amount)||p.contract.amount<0);
 const payroll=invalid?Infinity:roster.reduce((n,p)=>n+p.contract.amount,ctx.deadPayroll||0);
 return {missing,short:Math.max(0,ctx.minimum-roster.length),local:Math.max(0,(ctx.localMinimum||0)-local),payroll,invalid};
}
function repairRejection(a,b,from,to,nextA,nextB,ctxA,ctxB){
 const x=rosterIssues(from,ctxA),y=rosterIssues(to,ctxB),u=rosterIssues(nextA,ctxA),v=rosterIssues(nextB,ctxB);
 const promotion=a.parentTid===b.tid,repairsSenior=promotion&&(v.missing<y.missing||v.short<y.short);
 for(const [before,after,rows,ctx,isDonor] of [[x,u,nextA,ctxA,promotion],[y,v,nextB,ctxB,false]]){
  if(after.invalid)return 'invalid-contract';
  if(rows.length>ctx.maximum)return 'roster-maximum';
  if(after.missing>before.missing)return 'role-coverage';
  if(after.local>before.local)return 'regional-eligibility';
  if(after.payroll>ctx.cap&&after.payroll>before.payroll)return 'salary-cap';
  if(after.short>before.short&&!(isDonor&&repairsSenior&&rows.length>=5&&after.missing===0&&after.short<=before.short+1))return 'roster-minimum';
 }
 // Reallocation of existing obligations is allowed, but never adds new family wages.
 // The donor must save at least the amount of any increased senior payroll. Bound
 // the senior exception to three minimum contracts or 45% of budget (whichever is smaller).
 const seniorAllowance=promotion?Math.min(3*(ctxB.minContract||0),.45*ctxB.budget):0;
 if(u.payroll>ctxA.budget&&u.payroll>x.payroll)return 'source-budget';
 if(v.payroll>ctxB.budget&&v.payroll>y.payroll){
  if(!promotion||v.payroll>Math.max(y.payroll,ctxB.budget+seniorAllowance)||u.payroll+v.payroll>x.payroll+y.payroll+1e-6)return 'destination-budget';
 }
 return null;
}
function planMove(a,b,from,to,pid,swapPid,ctxA,ctxB,{repair=false}={}){
 if(!linked(a,b))throw Error('Only parent–academy assignments are permitted');
 const p=from.find(p=>p.pid===pid),q=swapPid==null?null:to.find(p=>p.pid===swapPid);
 if(!p||p.tid!==a.tid||(swapPid!=null&&(!q||q.tid!==b.tid)))throw Error('Player assignment changed');
 const nextA=from.filter(x=>x.pid!==pid).concat(q?[q]:[]),nextB=to.filter(x=>x.pid!==swapPid).concat(p);
 if(repair){
  const reason=repairRejection(a,b,from,to,nextA,nextB,ctxA,ctxB);
  if(reason){const error=Error('Academy assignment blocked: '+reason);error.reason=reason;throw error;}
 }else if(!validRoster(nextA,ctxA)||!validRoster(nextB,ctxB))throw Error('Both squads must retain role coverage, roster limits, regional eligibility and affordable payroll');
 return [{pid:p.pid,tid:b.tid},...(q?[{pid:q.pid,tid:a.tid}]:[])];
}
function bestSwap(parent,child,senior,academy,seniorCtx,academyCtx,score,season){
 let best=null;
 // Compare same-role players, keeping two viable rosters and prioritizing senior
 // readiness while giving younger prospects competitive playing time.
 const utility=p=>score(p,role(p));
 for(const a of senior)for(const b of academy){
  if(role(a)!==role(b)||!roles.includes(role(a)))continue;
  const r=role(a),seniorBest=Math.max(...senior.filter(p=>role(p)===r).map(utility));
  const gain=utility(b)-seniorBest;
  if(gain<4)continue; // A senior reserve is not automatically a promotion opportunity.
  const beforeAcademy=Math.max(...academy.filter(p=>role(p)===r).map(utility));
  const afterAcademy=Math.max(utility(a),...academy.filter(p=>role(p)===r&&p.pid!==b.pid).map(utility));
  const youth=p=>Math.max(0,Math.min(1,(25-(season-(p.born?.year??season-25)))/8))*Math.max(0,(rating(p).pot??0)-(rating(p).ovr??0));
  const value=gain-.25*Math.max(0,beforeAcademy-afterAcademy)+.15*(youth(a)-youth(b));
  if(best&&value<=best.value)continue;
  try{const moves=planMove(parent,child,senior,academy,a.pid,b.pid,seniorCtx,academyCtx);best={value,moves,pid:a.pid,swapPid:b.pid};}catch(_){}
 }
 return best;
}
module.exports={roles,identityFields,role,root,index,inherit,inheritColors,family,linked,controlled,coverage,validRoster,rosterIssues,repairRejection,planMove,bestSwap};
