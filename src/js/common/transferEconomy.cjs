'use strict';
// Seller-side listing policy. All cash and wages are raw dollars.
const Market=require('./transferCalibration.cjs'),Talent=require('./playerEcosystem.cjs');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,f=0)=>Number.isFinite(n)?n:f;
const roles=['TOP','JGL','MID','ADC','SUP'];
function recoveryPressure(cash,budget){return Number.isFinite(cash)&&cash<0?clamp(.35+(-cash)/Math.max(60000,finite(budget,100000)),.35,1):0;}
function reserveFee(p,season,pressure=0){
 const years=clamp(finite(p.contract?.exp,season+1)-season,1,3);
 const wage=finite(p.contract?.amount,15000);
 return Math.max(5000,Math.round(wage*(.10+.06*(years-1))*(1-.4*pressure)/500)*500);
}
function listings(seller,season,untradable=()=>false){
 if(seller.affiliate||seller.controlled)return [];
 const pressure=recoveryPressure(seller.cash,seller.budget),premier=seller.tier<=1;
 // Healthy premier clubs do not list their stars merely because they have surplus depth.
 if(premier&&!pressure)return [];
 const roster=seller.roster||[],minimum=Math.max(5,seller.minimum||6);
 if(roster.length<=minimum)return [];
 return roster.filter(p=>{
  if(!Number.isInteger(p.pid)||!roles.includes(Market.role(p))||untradable(p)||!Number.isFinite(p.contract?.amount)||p.contract.amount<=0||!Number.isInteger(p.contract.exp)||p.contract.exp<=season||Market.ovr(p)<65)return false;
  const others=roster.filter(q=>q.pid!==p.pid&&Market.role(q)===Market.role(p));
  const replacement=Math.max(0,...others.map(Market.ovr));
  return others.length>0&&(!premier||replacement>=50)&&Market.ovr(p)-replacement<=(premier&&pressure>=.75?25:pressure>0?18:10);
 }).map(p=>({pid:p.pid,tid:seller.tid,role:Market.role(p),ovr:Market.ovr(p),amount:p.contract.amount,exp:p.contract.exp,reserve:reserveFee(p,season,pressure),pressure,
  priority:Market.ovr(p)+pressure*Math.min(premier?80:30,p.contract.amount/5000*(premier?Math.max(1,Math.min(3,p.contract.exp-season)):1))})).sort((a,b)=>b.priority-a.priority||a.pid-b.pid).slice(0,3);
}
function buyerGap(p,roster){return Market.ovr(p)-Math.max(0,...roster.filter(q=>Market.role(q)===Market.role(p)).map(Market.ovr));}
function playerAppeal(p,buyer,seller,season){
 const ambition=Talent.ambition(p),starter=buyerGap(p,buyer.roster)>=2;
 if(!starter)return -Infinity;
 const appeal=(c,starts)=>Market.clubAppeal(p,{tid:c.tid,tier:c.tier,hype:c.settings?.hype,pop:c.pop,starter:starts},ambition).score+
 Talent.preference(p,{region:c.settings?.region,reputation:c.reputation,age:Talent.age(p,season)});
 // Same contract follows the player. Prefer genuine sporting opportunity; do not
 // treat a transfer as a new wage negotiation or take wages from the player.
 const incumbent=Market.projectedStarter(p,seller.roster);
 return appeal(buyer,true)-appeal(seller,incumbent)+.06;
}
function bidPrice(buyerDelta,sellerDelta,reserve,budget,exchange=1000){
 if(!Number.isFinite(buyerDelta)||!Number.isFinite(sellerDelta)||!Number.isSafeInteger(reserve)||reserve<0||!Number.isFinite(budget)||exchange<=0)return null;
 const low=Math.max(reserve,Math.floor(-sellerDelta*exchange)+1,1);
 const high=Math.min(Math.floor(budget),Math.ceil(buyerDelta*exchange)-1);
 if(low>high)return null;
 // A genuine bid leaves room for the buying club's benefit.
 return Math.min(high,Math.max(low,Math.floor(low+(high-low)*.65)));
}
function rankBids(bids){return bids.filter(b=>Number.isFinite(b.appeal)&&b.appeal>=0&&Number.isSafeInteger(b.fee)&&b.fee>0).sort((a,b)=>b.fee-a.fee||b.appeal-a.appeal||a.tid-b.tid);}
module.exports={recoveryPressure,reserveFee,listings,buyerGap,playerAppeal,bidPrice,rankBids};
