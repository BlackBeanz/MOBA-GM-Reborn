'use strict';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,f)=>Number.isFinite(n)?n:f;
const tiers=Object.freeze({conservative:.90,standard:1,aggressive:1.15});
const statusLabels={draft:'Preparing offer',pending:'Awaiting reply',undecided:'Considering offer',counter:'Counteroffer received',rejected:'Rejected',withdrawn:'Withdrawn'};
const termQuote=(quote,years,referenceYears)=>quote*(1+.12*Math.abs(years-referenceYears));
function options(quote,years,start,min,max,referenceYears=years){
 if(!Number.isFinite(quote)||!Number.isInteger(start)||!Number.isInteger(years)||years<1||years>3||!Number.isFinite(min)||!Number.isFinite(max)||min<=0||max<min)return [];
 const basis=termQuote(quote,years,referenceYears);
 return Object.entries(tiers).map(([approach,factor])=>({approach,years,exp:start+years-1,amount:clamp(approach==='standard'?Math.round(basis):Math.round(basis*factor/50)*50,min,max)}));
}
function customOffer(amount,years,start,min,max){
 if(!Number.isSafeInteger(amount)||!Number.isInteger(years)||years<1||years>3||!Number.isInteger(start)||!Number.isFinite(min)||!Number.isFinite(max)||amount<min||amount>max)return null;
 return {approach:'custom',amount,years,exp:start+years-1};
}
function roll(seed){let n=2166136261;for(const c of String(seed)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}n^=n>>>16;n=Math.imul(n,0x7feb352d);n^=n>>>15;n=Math.imul(n,0x846ca68b);n^=n>>>16;return (n>>>0)/4294967296;}
function submit(w,offer,daysLeft,seed){
 if(!w||!['draft','counter'].includes(w.status)||!Number.isInteger(daysLeft)||daysLeft<=0||!offer||!(Object.hasOwn(tiers,offer.approach)||offer.approach==='custom')||!Number.isSafeInteger(offer.amount)||offer.amount<=0||!Number.isInteger(offer.exp)||!Number.isInteger(offer.years)||offer.years<1||offer.years>3)return null;
 if(w.status==='counter'&&daysLeft<=w.expires)return null;
 const attempt=(w.attempt||0)+1;
 return {...w,status:'pending',attempt,waits:0,offer:{...offer},due:Math.max(0,daysLeft-7),seed:String(seed)+':'+attempt,agreedCounter:w.status==='counter'&&offer.years===(w.quoteYears??offer.years)&&offer.amount>=w.quote,expires:undefined};
}
function resolve(w,{mood=.5,reputation=0,daysLeft,min,max,rivalGap=0,preference=0,salaryWeight=1,clubAppeal=0}){
 if(!w||!['pending','undecided'].includes(w.status)||daysLeft>w.due)return null;
 if(w.agreedCounter&&rivalGap<=.05&&clubAppeal>=-.25)return {outcome:'accepted'};
 const basis=termQuote(w.quote,w.offer.years,w.quoteYears??w.offer.years);
 const ratio=w.offer.amount/Math.max(1,basis);
 const appeal=clamp((ratio-1)*1.8*clamp(finite(salaryWeight,1),1,1.3)+clamp(finite(preference,0),-.15,.15)+clamp(finite(clubAppeal,0),-.45,.45)-.20*clamp(finite(mood,.5),0,2)+.10*clamp(finite(reputation,0),0,100)/100-.04*Math.abs(w.offer.years-(w.preferredYears??w.offer.years))-clamp(finite(rivalGap,0),0,.3),-.5,.5);
 // A speculative lowball may lead to a counter, but cannot randomly land a star at a fraction of the current ask.
 const accept=w.offer.approach==='custom'&&ratio<.65?0:clamp(.59+appeal,.12,.91);
 const counter=clamp(.24-(ratio-1)*.35,.10,.35);
 const undecided=daysLeft>0&&!w.waits ? .14 : 0;
 const r=roll(w.seed+':'+(w.waits||0));
 if(r<accept)return {outcome:'accepted'};
 if(daysLeft>0&&w.attempt<3&&r<accept+counter){
  const quote=clamp(Math.round(Math.max(basis*1.06,w.offer.amount*1.06)/50)*50,min,max);
  if(quote>w.offer.amount)return {outcome:'counter',next:{...w,status:'counter',quote,quoteYears:w.offer.years,expires:Math.max(0,daysLeft-7)}};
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
// Offers are comparable in salary, preferred term, current club mood and reputation.
// Salary is annual, not total contract value: a long term is not inherently better.
function attraction(offer,{preferredYears=2,mood=.5,reputation=0,market=1,preference=0,salaryWeight=1,clubAppeal=0}={}){
 if(!offer||!Number.isFinite(offer.amount)||offer.amount<=0||!Number.isInteger(offer.years)||offer.years<1||offer.years>3)return -Infinity;
 return Math.log(offer.amount/Math.max(1,market))*clamp(finite(salaryWeight,1),1,1.3)+clamp(finite(preference,0),-.15,.15)+clamp(finite(clubAppeal,0),-.45,.45)-.07*Math.abs(offer.years-preferredYears)-.20*clamp(finite(mood,.5),0,2)+.20*clamp(finite(reputation,0),0,100)/100;
}
function rankBids(bids,context){return (bids||[]).filter(b=>Number.isInteger(b.tid)&&Number.isFinite(attraction(b,context(b)))).map(b=>({...b,score:attraction(b,context(b))})).sort((a,b)=>b.score-a.score||a.tid-b.tid);}
function rivalWins(gap,seed){return gap>.06&&roll(seed+':rival')<clamp((gap-.06)*2.5,.10,.95);}
function rivalBid(choice,settings,payroll,years,start){
 const room=Math.min(finite(settings.budget,0),finite(settings.cap,Infinity))-payroll;
 const factor=settings.mindset?Math.max(1,settings.mindset.premium):choice.natural?1.12:1.05;
 // Public competing bids can trigger escalation, but never beyond the club's individual willingness or available funds.
 const stretch=settings.mindset?factor+Math.max(0,factor-1)*.6:factor;
 const target=Math.max(choice.amount*factor,Math.min(choice.amount*stretch,finite(settings.competingSalary,0)*1.03));
 const amount=Math.min(settings.maxContract,Math.floor(room/50)*50,Math.round(target/50)*50);
 if(!Number.isFinite(amount)||amount<choice.amount||amount<settings.minContract)return null;
 if(settings.mindset)years=Math.max(1,Math.min(3,Math.round((settings.mindset.years*2+years)/3)));
 return {tid:settings.tid,amount,years,exp:start+years-1};
}
const feedback={
 draft:{label:'Prepare offer',icon:'✎',tone:'info',instruction:'Choose a contract length and send a suggested or custom salary offer.'},
 pending:{label:'Offer sent — awaiting reply',icon:'◷',tone:'info',instruction:'Advance the in-game calendar. Waiting in real time will not produce a reply.'},
 undecided:{label:'Player is considering your offer',icon:'◷',tone:'warning',instruction:'Advance the in-game calendar for another response.'},
 counter:{label:'Counteroffer received',icon:'↔',tone:'warning',instruction:'Review the requested salary and term, then send a revised offer.'},
 rejected:{label:'Offer rejected',icon:'✕',tone:'danger',instruction:'Talks are closed for this window.'},
 accepted:{label:'Contract accepted',icon:'✓',tone:'success',instruction:'The player has signed with your organization.'},
 expired:{label:'Offer expired',icon:'✕',tone:'danger',instruction:'No agreement was reached before the deadline.'},
 unavailable:{label:'Player unavailable',icon:'✕',tone:'danger',instruction:'The player is no longer available.'},
 withdrawn:{label:'Offer withdrawn',icon:'–',tone:'warning',instruction:'You ended these talks.'},
 rival:{label:'Competing offer received',icon:'↔',tone:'warning',instruction:'A rival organization is competing for this player.'}
};
function status(w,daysLeft){
 if(!w||!feedback[w.status])return null;
 const info=feedback[w.status],deadline=w.status==='counter'?w.expires:['pending','undecided'].includes(w.status)?w.due:undefined;
 return {...info,days:Number.isFinite(daysLeft)&&Number.isFinite(deadline)?Math.max(0,daysLeft-deadline):null};
}
// Messages are persisted independently of the active negotiation row, so terminal
// results remain visible after the signing or a rival's signing deletes that row.
function recentResults(messages,tid){
 const seen=new Set(),out=[];
 for(const message of (messages||[]).slice().reverse()){
  const r=message.negotiationResult;
  if(!r||r.tid!==tid||!Number.isInteger(r.pid)||!feedback[r.outcome]||r.outcome==='rival'||seen.has(r.pid))continue;
  seen.add(r.pid);out.push({...r,mid:message.mid,year:message.year});
 }
 return out;
}
module.exports={tiers,statusLabels,options,customOffer,submit,resolve,protectedOffer,commitments,roll,termQuote,attraction,rankBids,rivalWins,rivalBid,feedback,status,recentResults};
