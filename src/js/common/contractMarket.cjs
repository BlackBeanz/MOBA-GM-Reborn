'use strict';
// Dollar-denominated price discovery. A projection is not a binding offer.
const Market=require('./transferCalibration.cjs');
const Talent=require('./playerEcosystem.cjs');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=(n,d)=>Number.isFinite(n)?n:d;
const round=n=>Math.round(n/50)*50;
function projection(p,clubs,{base=p.contract?.amount,min=15000,max=999000,excludeTid=null}={}){
 const ask=clamp(finite(base,min),min,max),offers=[],seen=new Map();
 for(const c of clubs||[]){
  if(c.tid===excludeTid||c.organizationTid===excludeTid)continue;
  const open=Market.opening(p,c.roster||[],c.room,c);
  if(!open||!open.starter&&Market.ovr(p)>=65)continue;
  // Bidders value genuine upgrades; a full payroll ceiling is not a predicted bid.
  const gain=clamp(open.upgrade,0,35);
  const ceiling=Math.min(max,open.room,ask*(1.05+.013*gain));
  if(ceiling<min)continue;
  const amount=Math.max(min,Math.min(Math.floor(ceiling),round(ceiling)));
  const row={tid:c.tid,amount,upgrade:open.upgrade,starter:open.starter};
  const root=c.organizationTid??c.tid,old=seen.get(root);
  if(!old||row.amount>old.amount)seen.set(root,row);
 }
 offers.push(...seen.values());offers.sort((a,b)=>b.amount-a.amount||a.tid-b.tid);
 const top=offers[0]?.amount??null,second=offers[1]?.amount??null;
 const expected=top===null?null:Math.max(min,round(second===null?top*.92:.65*top+.35*second));
 return {expected,top,clubs:offers.length,offers:offers.slice(0,3)};
}
function renewalAsk(p,generated,forecast,year,min,max){
 const base=clamp(finite(generated,min),min,max),old=finite(p.contract?.amount,min);
 const rows=p.ratings||[],now=Market.ovr(p),prev=rows.filter(r=>r.season<year).at(-1)?.ovr??now;
 // Breakout players can request a substantial raise, but a declined player
 // cannot use a historical overpayment as a permanent minimum salary.
 const growth=Math.max(0,now-prev),raise=growth>=4?Math.min(1.65,1+growth*.045):1;
 const ambition=Talent.ambition(p),credible=forecast.expected;
 const desired=Math.max(base*(growth>=4?1.08:1),Math.min(base*1.55,old*raise),credible===null?min:credible*(ambition==='earnings'?1.04:.98));
 // If projected demand is weak, accept that the current ability formula is not the market.
 const cap=credible===null?base:Math.max(min,credible*1.18);
 return clamp(round(Math.min(desired,cap)),min,max);
}
function repricedAsk(amount,min,forecast,{wait=0,daysLeft=30,offseason=false}={}){
 const target=forecast?.expected;
 if(!offseason||!Number.isFinite(target)||target>=amount)return amount;
 // Immediate discovery, followed by faster concessions as the deadline nears.
 const rate=daysLeft<=3?.80:daysLeft<=7?.55:wait<=2?.45:.30;
 return Math.max(min,Math.min(amount,round(amount-(amount-target)*rate)));
}
// Hold a modest portion of discretionary payroll for a plausible star upgrade.
// Never release an existing contract or reserve funds needed for the minimum roster.
function recruitmentReserve(roster,candidates,{tid,season,region,restricted=false,quota=3,budget,min=15000,maximum=10}={}){
 if(!Number.isFinite(budget)||budget<=min*5||roster.length>=maximum)return 0;
 const roleBest=Object.fromEntries(['TOP','JGL','MID','ADC','SUP'].map(r=>[r,Math.max(0,...roster.filter(p=>Market.role(p)===r).map(Market.ovr))]));
 const imports=roster.filter(p=>p.born?.loc!==region).length;
 const opportunity=candidates.some(p=>p.tid!==tid&&Market.ovr(p)>=70&&Object.hasOwn(roleBest,Market.role(p))&&Market.ovr(p)>=roleBest[Market.role(p)]+7&&(!restricted||!region||p.born?.loc===region||imports<5-clamp(quota,0,5))&&(p.tid<0||p.contract?.exp<=season));
 return opportunity?Math.max(0,Math.min(60000,Math.round(budget*.15))):0;
}
function customOffer(amount,years,start,min,max){
 if(!Number.isSafeInteger(amount)||amount<min||amount>max||!Number.isInteger(years)||years<1||years>3||!Number.isInteger(start))return null;
 return {approach:'custom',amount,years,exp:start+years-1};
}
function reservation(quote,context={}){
 const weight=clamp(finite(context.salaryWeight,1),1,1.3);
 const adjustment=clamp(finite(context.clubAppeal,0),-.45,.45)+clamp(finite(context.preference,0),-.15,.15)-.20*clamp(finite(context.mood,.5),0,2)+.10*clamp(finite(context.reputation,0),0,100)/100;
 const alternative=finite(context.marketAlternative,0);
 return Math.max(quote*Math.exp(-adjustment/weight),alternative*.90);
}
function directDecision(offer,quote,context,min,max){
 const termQuote=quote*(1+.12*Math.abs(offer.years-(context.preferredYears??offer.years)));
 const needed=clamp(Math.ceil(reservation(termQuote,context)/50)*50,min,max);
 return {accepted:offer.amount>=needed,counter:needed};
}
module.exports={projection,renewalAsk,repricedAsk,recruitmentReserve,customOffer,reservation,directDecision};
