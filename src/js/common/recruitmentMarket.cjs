'use strict';
const Weekly=require('./weeklyNegotiations.cjs');
const Market=require('./transferCalibration.cjs');
const Talent=require('./playerEcosystem.cjs');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function context(p,club,year,years,reputation=0,region){
 const ambition=Talent.ambition(p);
 return {preferredYears:Talent.preferredTerm(p,years),market:Math.max(1,p.contract?.amount||1),mood:Math.max(0,(Number.isFinite(p.freeAgentMood?.[club.tid])?p.freeAgentMood[club.tid]:.5)-.35*clamp(reputation/100,0,1)),reputation,preference:Talent.preference(p,{reputation,region,age:Talent.age(p,year)}),salaryWeight:ambition==='earnings'?1.3:1,clubAppeal:Market.clubAppeal(p,club,ambition).score};
}
function bid(p,choice,settings,payroll,season){
 const min=settings.minContract,max=settings.maxContract;
 const missing=Array.isArray(settings.rosterRoles)?['TOP','JGL','MID','ADC','SUP'].filter(r=>!settings.rosterRoles.includes(r)&&r!==Market.role(p)).length:0;
 const reserve=Math.max(0,settings.minimum-(settings.rosterSize||0)-1,missing)*min;
 const gain=Math.max(0,Number.isFinite(settings.roleUpgrade)?settings.roleUpgrade:0);
 const elite=Market.ovr(p)>=70&&gain>=7;
 const room=Math.min(settings.budget,settings.cap)-payroll-reserve-(!elite&&!choice.natural&&(settings.rosterSize||0)>=settings.minimum?Math.max(0,settings.recruitmentReserve||0):0);
 const premium=elite?Math.min(.35,.08+gain*.009):(choice.natural?.08:.03);
 const amount=Math.min(max,Math.floor(room),Math.round(choice.amount*(1+premium)));
 if(!Number.isFinite(amount)||amount<choice.amount||amount<min)return null;
 const base=clamp((p.contract?.exp||season+1)-season,1,3),years=Talent.preferredTerm(p,base);
 return {tid:settings.tid,amount,years,exp:season+years};
}
// One bid per organization for a player. Sorting uses the same salary/ambition
// utility as the human weekly market, not a preference for the first bidder.
function rank(bids){
 const rows=(bids||[]).filter(b=>Number.isInteger(b.tid)&&Number.isFinite(Weekly.attraction(b,b.context))).map(b=>({...b,score:Weekly.attraction(b,b.context)})).sort((a,b)=>b.score-a.score||a.tid-b.tid);
 const seen=new Set();return rows.filter(b=>{const root=b.organizationTid??b.tid;if(seen.has(root))return false;seen.add(root);return true;});
}
async function clear(auctions,sign){
 const results=[];
 for(const [pid,bids] of [...auctions].sort((a,b)=>a[0]-b[0])){
  const ranked=rank(bids);
  for(const offer of ranked){if(await sign(pid,offer,ranked.length)){results.push({pid,tid:offer.tid,amount:offer.amount,bidders:ranked.length});break;}}
 }
 return results;
}
// A contracted player compares the actual existing deal to the destination.
// This is consent to carry the contract, not permission to rewrite its terms.
function consent(p,source,destination,year){
 const amount=p.contract?.amount,years=clamp((p.contract?.exp||year)-year+1,1,3);
 if(!Number.isFinite(amount)||amount<=0)return {accepted:false,gap:null,reason:'Invalid existing personal terms'};
 const offer={amount,years};
 const from=context(p,source,year,years,source.reputation,source.region);
 const to=context(p,destination,year,years,destination.reputation,destination.region);
 const gap=Weekly.attraction(offer,to)-Weekly.attraction(offer,from);
 // Bounded tolerance for neutral moves; no random reroll on repeated identical offers.
 return {accepted:gap>=-.12,gap,reason:gap<-.12?'Player declines the destination on existing personal terms':null};
}
module.exports={context,bid,rank,clear,consent};
