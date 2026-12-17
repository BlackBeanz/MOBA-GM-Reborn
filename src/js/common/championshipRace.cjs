'use strict';
const Market=require('./transferCalibration.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
function strength(roster){
 const best=roles.map(role=>Math.max(0,...(roster||[]).filter(p=>Market.role(p)===role).map(Market.ovr)));
 return {best,complete:best.every(n=>n>0),mean:best.reduce((a,b)=>a+b,0)/5};
}
// Snapshot actual signed roster changes, not bids or speculative transactions.
function snapshot(clubs,players,divisions,season){
 const tiers=new Map((divisions||[]).map(d=>[d.did,d.studioTier||1])),byTid=new Map();
 for(const p of players||[])if(p.tid>=0){const rows=byTid.get(p.tid)||[];rows.push(p);byTid.set(p.tid,rows);}
 return (clubs||[]).filter(c=>c.parentTid==null&&(tiers.get(c.did)||1)===1).map(c=>{
 const roster=byTid.get(c.tid)||[],s=strength(roster);
 const arrivals=roster.filter(p=>Market.ovr(p)>=80&&p.studioFormerClub!==c.tid&&Number.isInteger(p.studioFormerClub)&&p.studioFormerClub>=0&&p.salaries?.some(r=>r.season===season+1)).map(p=>p.pid);
 return {tid:c.tid,cid:c.cid,...s,arrivals};
 });
}
function response(rows,tid){
 const own=rows.find(r=>r.tid===tid);
 if(!own?.complete||own.mean<65)return null;
 const rival=rows.filter(r=>r.tid!==tid&&r.cid===own.cid&&r.complete&&r.arrivals.length&&r.mean>=own.mean-3&&r.mean<=own.mean+12).sort((a,b)=>b.mean-a.mean||a.tid-b.tid)[0];
 if(!rival)return null;
 return {rivalTid:rival.tid,gap:Math.round((rival.mean-own.mean)*10)/10,arrivals:rival.arrivals.slice()};
}
module.exports={strength,snapshot,response};
