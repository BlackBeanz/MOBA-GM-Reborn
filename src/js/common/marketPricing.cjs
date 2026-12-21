'use strict';
const Market=require('./transferCalibration.cjs');
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Estimate a credible annual bid from a real opening, not the club's entire cash balance.
// The quote callback applies the same regional, mood and sporting appeal adjustments as recruitment.
function projectedOffer(p,c,g,quote=(amount)=>amount){
 const min=c.min||g.minContract||15000,minimum=c.minimum||5,maximum=c.maximum||10;
 if(c.roster.some(q=>q.pid===p.pid))return null;
 const open=Market.opening(p,c.roster,c.room,c);
 if(!open||!open.starter)return null;
 const role=Market.role(p),vacant=!c.roster.some(q=>Market.role(q)===role);
 if(Market.vacancyCount(c.roster,5)&&!vacant)return null;
 if(maximum-c.roster.length-1<Market.vacancyCount(c.roster.concat(p),minimum))return null;
 if(c.fullRoster&&!Market.projectedStarter(p,c.fullRoster))return null;
 const transformational=Market.ovr(p)>=80&&open.upgrade>=6;
 const reserve=Market.vacancyReserve(p,c.roster,minimum,min);
 const room=Math.min(open.room,c.room-reserve,!transformational&&!vacant&&c.roster.length>=minimum&&Number.isFinite(c.normalRoom)?c.normalRoom-reserve:Infinity);
 if(room<min)return null;
 const reference=Market.referenceFor(p,g);
 const premium=1+(vacant?.05:Math.min(.22,Math.max(0,open.upgrade)*.012))+(transformational&&c.room>c.normalRoom ? .12 : 0);
 const target=quote(reference*premium,open);
 const amount=Math.floor(Math.min(room,target,g.maxContract||999000)/50)*50;
 // A nominal opening unable to pay even 60% of the independent valuation is not a credible rival.
 if(!Number.isFinite(amount)||amount<Math.max(min,reference*.60))return null;
 return {tid:c.tid,organizationTid:c.organizationTid??c.tid,amount,starter:true};
}
// Parent/academy bids do not imply independent competition.
function rankOffers(offers=[]){
 const byOwner=new Map();
 for(const b of offers){if(!Number.isInteger(b?.tid)||!Number.isFinite(b.amount)||b.amount<=0)continue;
  const owner=b.organizationTid??b.tid,old=byOwner.get(owner);
  if(!old||b.amount>old.amount||b.amount===old.amount&&b.tid<old.tid)byOwner.set(owner,b);
 }
 return [...byOwner.values()].sort((a,b)=>b.amount-a.amount||a.tid-b.tid);
}
function renewalAsk(p,base,offers,g){
 if(Market.ovr(p)<75||!Number.isFinite(base))return base;
 const ranked=rankOffers(offers);
 if(ranked.length<2)return base;
 // Projections can justify a modest extension premium, never an unlimited auction.
 return Math.max(base,Math.min(g.maxContract||999000,Math.round(Math.min(base*1.20,ranked[1].amount*.90,Market.referenceFor(p,g)*1.40)/50)*50));
}
function nextAsk(p,g,{affordable=null,bids=[]}={}){
 const min=g.minContract||15000,max=g.maxContract||999000;
 const current=clamp(Market.currentAsk(p,g),min,max);
 let next=Market.demand(current,min,{wait:p.studioMarketWait,idle:p.yearsFreeAgent,offseason:g.phase===g.PHASE?.FREE_AGENCY,affordable});
 const ranked=rankOffers(bids);
 if(ranked.length){
  // Offers are team-specific wages; discount them before inferring a neutral asking price.
  // One live offer can slow a decline, but only two independent offers can increase the ask.
  next=Math.max(next,Math.min(current,ranked[0].amount*.90));
  if(ranked.length>=2)next=Math.max(next,Math.min(current*1.04,ranked[1].amount*.90,Market.referenceFor(p,g)*1.40));
 }
 return clamp(Math.max(Market.askFloor(p,g),Math.round(next)),min,max);
}
module.exports={projectedOffer,rankOffers,renewalAsk,nextAsk};
