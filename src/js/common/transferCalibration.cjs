'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=(n,d=0)=>Number.isFinite(n)?n:d;
const role=p=>p.ratings?.at?.(-1)?.pos||p.pos;
const ovr=p=>finite(p.ratings?.at?.(-1)?.ovr,finite(p.ratings?.ovr,0));
const active=g=>g.studioProject?.matchEngineVersion===3;
// Reference wage is a fresh estimate, never a player's previous wage or decayed ask.
function referenceWage(p,{min=15000,max=999000,season}={}){
 min=Math.max(1,finite(min,15000));max=Math.max(min,finite(max,999000));
 const r=p.ratings?.at?.(-1)||p.ratings||{},rating=clamp(ovr(p),0,100);
 const age=finite(p.age,finite(season,0)-finite(p.born?.year,finite(season,0)-23));
 const upside=clamp(finite(r.pot,rating)-rating,0,15);
 const quality=clamp((rating-50)/50,0,1);
 const ageFactor=age<23?1.04:age>29?.92:1;
 const estimate=min+(max-min)*.42*quality**2.2*ageFactor*(1+upside*.004);
 return clamp(Math.round(estimate/50)*50,min,max);
}
function referenceFor(p,g){return referenceWage(p,{min:g.minContract,max:g.maxContract,season:g.season});}
function askFloor(p,settings={}){
 const ref=referenceWage(p,{min:settings.minContract,max:settings.maxContract,season:settings.season});
 if(ovr(p)<75)return settings.minContract||15000;
 const wait=Math.max(0,finite(p.studioMarketWait)),idle=Math.max(0,finite(p.yearsFreeAgent));
 const factor=idle>=1?.18:wait>=35?.22:wait>=21?.35:wait>=14?.48:wait>=7?.62:.78;
 return Math.max(settings.minContract||15000,Math.round(ref*factor/50)*50);
}
function currentAsk(p,settings={}){return Math.max(finite(p.contract?.amount,settings.minContract||15000),askFloor(p,settings));}
// A proven unemployed starter can take a one-season bridge deal instead of losing a full year.
function bridgeCandidate(p){return p?.tid===-1&&ovr(p)>=75&&(finite(p.studioMarketWait)>=21||finite(p.yearsFreeAgent)>=1);}
function bridgeFloor(p,settings={}){
 const wait=finite(p.studioMarketWait),idle=finite(p.yearsFreeAgent),ref=referenceWage(p,{min:settings.minContract,max:settings.maxContract,season:settings.season});
 const factor=idle>=1?.18:wait>=35?.22:wait>=28?.25:wait>=25?.35:.45;
 return Math.max(settings.minContract||15000,Math.ceil(ref*factor/50)*50);
}
// Late-market reservation wage is distinct from the public asking wage.
 // No early lowballing; concessions require observed time without employment.
function affordableOffer(p,quote,room,settings={}){
 const min=settings.minContract||15000;
 if(!Number.isFinite(quote)||quote<min||!Number.isFinite(room)||room<min)return null;
 if(room>=quote)return quote;
 if(p.tid!==-1||settings.protectedOffer)return null;
 if(settings.bridgeMarket&&settings.bridgeStarter&&bridgeCandidate(p)){
  const amount=Math.floor(room/50)*50;
  if(amount>=bridgeFloor(p,settings))return amount;
 }
 if(!settings.flexibleOffers)return null;
 const wait=Math.max(0,finite(p.studioMarketWait)),idle=Math.max(0,finite(p.yearsFreeAgent));
 if(wait<14&&idle<1)return null;
 const factor=idle>=1?.60:wait>=35?.70:wait>=21?.82:.92;
 const floor=Math.max(min,askFloor(p,settings),quote*factor);
 const amount=Math.floor(room/50)*50;
 return amount>=floor?amount:null;
}
// Short discounted contracts preserve future bargaining power without blocking emergency employment.
function termAllowed(amount,years,reference,elite=true){return !elite||years===1||!Number.isFinite(reference)||amount>=reference*.65;}
function marketTerm(p,amount,years,settings={}){
 return termAllowed(amount,years,referenceWage(p,{min:settings.minContract,max:settings.maxContract,season:settings.season}),ovr(p)>=75)?years:1;
}
// Final signing boundary shared by renewals, user offers, emergency repairs and auctions.
function finalizeContract(p,contract,start,settings={}){
 if(!Number.isInteger(start)||!Number.isFinite(contract?.amount)||!Number.isInteger(contract.exp))return contract;
 if(ovr(p)<75)return contract;
 const years=Math.max(1,Math.min(3,contract.exp-start+1));
 return {...contract,exp:start+marketTerm(p,contract.amount,years,settings)-1};
}
function vacancyCount(roster,minimum){
 const covered=new Set(roster.map(role).filter(r=>['TOP','JGL','MID','ADC','SUP'].includes(r)));
 return Math.max(0,minimum-roster.length,5-covered.size);
}
function vacancyReserve(p,roster,minimum,min){return vacancyCount(roster.concat(p),minimum)*min;}
// Essential roster repair can exceed the operating envelope only by the exact minimum-cost shortage.
function repairCeiling(roster,payroll,{minimum,minContract,budget,cap=Infinity}){
 return Math.min(cap,Math.max(budget,payroll+vacancyCount(roster,minimum)*minContract));
}
function tradePasses(numTeams){return Math.max(1,Math.min(8,Math.ceil(finite(numTeams,10)/12)));}
function demand(amount,min,{wait=0,idle=0,offseason=false,affordable=null}={}){
 amount=Math.max(min,finite(amount,min));
 const rate=idle>=1?.955:wait>=21?.96:wait>=7?.975:offseason?.98:.985;
 let next=Math.max(min,Math.round(amount*rate));
 // A real opening with a finite salary ceiling is evidence of a thin market, not a universal wage cut.
 if(Number.isFinite(affordable)&&affordable>=min&&affordable<next&&wait>=7){
  const target=Math.max(min,affordable*.98);
  next=Math.min(next,Math.max(target,Math.round(amount*.88)));
 }
 return Math.min(amount,Math.max(min,Math.round(next)));
}
function freshDemand(generated,previous,min,alreadyFree,idle){return alreadyFree&&Number.isFinite(previous)?Math.max(min,Math.min(generated,previous*(idle>=1?1:1.05))):generated;}
function opening(p,roster,room,{min=15000,maximum=10,minimum=5,region,restricted=false,quota=3}={}){
 if(roster.length>=maximum||room<min)return null;
 if(restricted&&region&&p.born?.loc!==region&&roster.filter(q=>q.born?.loc!==region).length>=5-clamp(quota,0,5))return null;
 const peers=roster.filter(q=>role(q)===role(p)),best=Math.max(0,...peers.map(ovr)),starter=!peers.length||ovr(p)>=best+3;
 if(!starter&&roster.length>=minimum)return null;
 const reserved=Math.max(0,minimum-roster.length-1)*min;
 const available=room-reserved;
 return available>=min?{room:available,starter,upgrade:ovr(p)-best}:null;
}
function retentionOffer(p,roster,contract,payroll,budget,min,minimum){
 const reserved=vacancyReserve(p,roster,minimum,min),room=budget-payroll-reserved;
 if(room<min)return null;
 const ask=finite(contract.amount,min);
 // Incumbent discounts are bounded. A club cannot expect a star to take a minimum contract automatically.
 const amount=Math.min(ask,Math.floor(room/50)*50);
 return amount>=Math.max(min,ask*.72)?{...contract,amount}:null;
}
// Market size is a legacy abstract population index, not literal fan count.
const marketSize=pop=>clamp(Math.log1p(Math.max(0,finite(pop,Math.sqrt(11)-1)))/Math.log(11),0,1);
function clubAppeal(p,club={},ambition='competition'){
 const h=clamp(finite(club.hype,.5),0,1),pop=marketSize(club.pop),tier=clamp(finite(club.tier,1),1,4);
 const roleFit=club.starter===true?1:club.starter===false?-1:0;
 const weights={competition:[.14,.08,.18,.16],development:[.08,.04,.09,.24],earnings:[.06,.12,.07,.07],security:[.08,.08,.06,.14],home:[.10,.06,.07,.12]}[ambition]||[.10,.08,.10,.14];
 // Center at an ordinary premier club; strong regional clubs can still compete.
 const components={hype:weights[0]*(h-.5)*2,pop:weights[1]*(pop-.5)*2,tier:-weights[2]*(tier-1)*(ovr(p)>=75?1.35:1),opportunity:weights[3]*roleFit,loyalty:club.tid===(p.tid>=0?p.tid:p.studioFormerClub)&&Number.isInteger(club.tid)? .06:0};
 return {score:clamp(Object.values(components).reduce((a,b)=>a+b,0),-.45,.45),components};
}
function projectedStarter(p,roster=[]){
 const peers=roster.filter(q=>q.pid!==p.pid&&role(q)===role(p));
 return !peers.length||ovr(p)>=Math.max(...peers.map(ovr))+2;
}
function clubAsk(amount,appeal,min,max){
 if(!Number.isFinite(amount)||!Number.isFinite(appeal))return amount;
 return clamp(Math.round(amount*clamp(1-.28*appeal,.88,1.12)/50)*50,min,max);
}
function exitChance({ambition,starter,winRate,champion=false,incumbentSalary,alternativeSalary,incumbentRep=0,alternativeRep=0,alternativeStarter=false,home=false,alternativeHome=false,incumbentTier=1,alternativeTier=1,appealGap=0}){
 const wageGain=finite(incumbentSalary)>0?alternativeSalary/incumbentSalary-1:0;
 const roleGain=!starter&&alternativeStarter,repGain=alternativeRep-incumbentRep;
 let pull=0;
 if(roleGain)pull+=.20;
 // Compare the candidate destination against the incumbent, not an absolute popularity threshold.
 pull+=clamp(finite(appealGap),-.20,.24);
 // A credible higher-tier starting job is a sporting opportunity independent of salary.
 if(alternativeStarter&&alternativeTier<incumbentTier)pull+=ambition==='competition'?.24:ambition==='development'?.18:.12;
 if(wageGain>=.18)pull+=Math.min(.25,wageGain*.35);
 if(wageGain<-.10)pull-=Math.min(.30,-wageGain*(ambition==='earnings'?1:.6));
 if(ambition==='earnings'&&wageGain>=.12)pull+=.10;
 if(ambition==='competition'&&repGain>=15)pull+=Math.min(.23,repGain/180);
 if(ambition==='development'&&roleGain)pull+=.15;
 if(ambition==='home'&&!home&&alternativeHome)pull+=.20;
 if(ambition==='security')pull*=.7;
 // No arbitrary attrition. An attractive incumbent, especially a champion starter, gets a strong continuity advantage.
 if(pull<=0)return 0;
 const loyalty=(starter?.06:0)+clamp(finite(winRate,.5)-.5,0,.5)*.30+(champion?.18:0);
 return clamp(pull-loyalty,0,.40);
}
// Prioritize proven natural-role improvements over a random interclub search.
function tierTargets(buyer,sellers,untradable=()=>false){
 if(buyer.tier!==1)return [];
 const best=Object.fromEntries(['TOP','JGL','MID','ADC','SUP'].map(r=>[r,Math.max(0,...buyer.roster.filter(p=>role(p)===r).map(ovr))]));
 return sellers.filter(s=>s.tier>buyer.tier&&s.tid!==buyer.tid&&!s.affiliate).flatMap(s=>s.roster.filter(p=>!untradable(p)&&Object.hasOwn(best,role(p))&&ovr(p)>=best[role(p)]+4).map(p=>({tid:s.tid,pid:p.pid,role:role(p),gain:ovr(p)-best[role(p)]}))).sort((a,b)=>b.gain-a.gain||a.tid-b.tid||a.pid-b.pid);
}
module.exports={active,role,ovr,referenceWage,referenceFor,askFloor,currentAsk,affordableOffer,bridgeCandidate,bridgeFloor,termAllowed,marketTerm,finalizeContract,vacancyCount,vacancyReserve,repairCeiling,marketSize,clubAppeal,projectedStarter,clubAsk,tierTargets,tradePasses,demand,freshDemand,opening,retentionOffer,exitChance};
