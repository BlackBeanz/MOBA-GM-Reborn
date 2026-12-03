'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,f)=>Number.isFinite(n)?n:f;
const tiers=Object.freeze({conservative:.90,standard:1,aggressive:1.15});
const statusLabels={draft:'Preparing offer',pending:'Awaiting reply',undecided:'Considering offer',counter:'Counteroffer received',rejected:'Rejected',withdrawn:'Withdrawn'};
function options(quote,years,start,min,max){
 if(!Number.isFinite(quote)||!Number.isInteger(start)||!Number.isInteger(years)||years<1||years>3||!Number.isFinite(min)||!Number.isFinite(max)||min<=0||max<min)return [];
 return Object.entries(tiers).map(([approach,factor])=>({approach,years,exp:start+years-1,amount:clamp(approach==='standard'?Math.round(quote):Math.round(quote*factor/50)*50,min,max)}));
}
function roll(seed){let n=2166136261;for(const c of String(seed)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;n=Math.imul(n,0x846ca68b);n^=n>>>16;return (n>>>0)/4294967296;}
function submit(w,offer,daysLeft,seed){
 if(!w||!['draft','counter'].includes(w.status)||!Number.isInteger(daysLeft)||daysLeft<=0||!offer||!Object.hasOwn(tiers,offer.approach)||!Number.isFinite(offer.amount)||offer.amount<=0||!Number.isInteger(offer.exp))return null;
 if(w.status==='counter'&&daysLeft<=w.expires)return null;
 const attempt=(w.attempt||0)+1;
 return {...w,status:'pending',attempt,waits:0,offer:{...offer},due:Math.max(0,daysLeft-7),seed:String(seed)+':'+attempt,agreedCounter:w.status==='counter'&&offer.amount>=w.quote,expires:undefined};
}
function resolve(w,{mood=.5,reputation=0,daysLeft,min,max}){
 if(!w||!['pending','undecided'].includes(w.status)||daysLeft>w.due)return null;
 if(w.agreedCounter)return {outcome:'accepted'};
 const ratio=w.offer.amount/Math.max(1,w.quote);
 const appeal=clamp((ratio-1)*1.8-.20*clamp(finite(mood,.5),0,2)+.10*clamp(finite(reputation,0),0,100)/100,-.5,.5);
 const accept=clamp(.59+appeal,.12,.91);
 const counter=clamp(.24-(ratio-1)*.35,.10,.35);
 const undecided=daysLeft>0&&!w.waits ? .14 : 0;
 const r=roll(w.seed+':'+(w.waits||0));
 if(r<accept)return {outcome:'accepted'};
 if(daysLeft>0&&w.attempt<3&&r<accept+counter){
  const quote=clamp(Math.round(Math.max(w.quote*1.06,w.offer.amount*1.06)/50)*50,min,max);
  if(quote>w.offer.amount)return {outcome:'counter',next:{...w,status:'counter',quote,expires:Math.max(0,daysLeft-7)}};
 }
 if(undecided&&r<Math.min(.98,accept+counter+undecided))return {outcome:'undecided',next:{...w,status:'undecided',waits:(w.waits||0)+1,due:Math.max(0,daysLeft-7)}};
 return {outcome:'rejected',next:{...w,status:'rejected'}};
}
const protectedOffer=(w,days)=>Boolean(w&&(['pending','undecided'].includes(w.status)||w.status==='counter'&&days>w.expires));
// Reserve a club's own outstanding commitments at submission, not an unlimited market hold.
function commitments(rows,tid,pid,season,daysLeft){
 let slots=0,payroll=0;
 for(const n of rows||[]){
  if(n.tid!==tid||n.pid===pid||n.weekly?.season!==season||!protectedOffer(n.weekly,daysLeft))continue;
  const w=n.weekly,amount=w.status==='counter'?w.quote:w.offer?.amount;
  if(!Number.isFinite(amount)||amount<=0)continue;
  slots++;payroll+=amount;
 }
 return {slots,payroll};
}
module.exports={tiers,statusLabels,options,submit,resolve,protectedOffer,commitments,roll};
