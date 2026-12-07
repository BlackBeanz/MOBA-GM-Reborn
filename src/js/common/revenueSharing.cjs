'use strict';
// Raw dollars. Largest-remainder allocation conserves every dollar; ties use stable order.
function allocate(total,weights){
 if(!Number.isSafeInteger(total)||total<0||weights.some(w=>!Number.isFinite(w)||w<0))throw Error('Invalid revenue allocation');
 const sum=weights.reduce((a,b)=>a+b,0);if(!sum)return weights.map(()=>0);
 const raw=weights.map(w=>total*w/sum),out=raw.map(Math.floor);
 const order=raw.map((v,i)=>({i,r:v-out[i]})).sort((a,b)=>b.r-a.r||a.i-b.i);
 for(let i=0,n=total-out.reduce((a,b)=>a+b,0);i<n;i++)out[order[i%order.length].i]++;
 return out;
}
const ids=rows=>[...new Set(rows.map(t=>t.tid))].sort((a,b)=>a-b);
function policy(entrants,clubs,prestige){
 const divisions=new Set(entrants.map(t=>t.did)),regions=new Set(entrants.map(t=>t.cid));
 if(!entrants.length||!entrants.every(t=>Number.isInteger(t.did)&&Number.isInteger(t.cid)))return null;
 // Domestic division events share with every member, including non-qualifiers.
 if(divisions.size===1&&regions.size===1&&(prestige===1||prestige===2||prestige===3)){
  const groups=[ids(clubs.filter(t=>t.did===entrants[0].did&&t.cid===entrants[0].cid))];
  return groups[0].length>1?{kind:'domestic',share:.5,groups}:null;
 }
 // International solidarity payments are divided equally among represented regions,
 // then among members of their represented divisions, not just qualified teams.
 if(regions.size>1&&prestige>=4){
  const groups=[...regions].sort((a,b)=>a-b).map(cid=>{const dids=new Set(entrants.filter(t=>t.cid===cid).map(t=>t.did));return ids(clubs.filter(t=>t.cid===cid&&dids.has(t.did)));}).filter(x=>x.length);
  return groups.length>1?{kind:'international',share:.2,groups}:null;
 }
 return null;
}
function domesticDefaultPool(base,p){
 // New domestic event sponsorship funding, scaled to actual division membership.
 return p?.kind==='domestic'?Math.max(base,12000*p.groups[0].length):base;
}
function distribute(payments,p){
 if(!p||!payments.length)return {direct:payments,shared:[]};
 const total=payments.reduce((s,x)=>s+x.amount,0),sharedTotal=Math.round(total*p.share);
 const amounts=allocate(total-sharedTotal,payments.map(x=>x.amount));
 const direct=payments.map((x,i)=>({...x,amount:amounts[i]})).filter(x=>x.amount>0);
 const byTid=new Map(),groupAmounts=allocate(sharedTotal,p.groups.map(()=>1));
 for(const [i,group] of p.groups.entries()){
  const portions=allocate(groupAmounts[i],group.map(()=>1));
  for(const [j,tid] of group.entries())byTid.set(tid,(byTid.get(tid)||0)+portions[j]);
 }
 const shared=[...byTid].map(([tid,amount])=>({tid,amount})).filter(x=>x.amount>0).sort((a,b)=>a.tid-b.tid);
 return {direct,shared};
}
module.exports={allocate,policy,domesticDefaultPool,distribute};
