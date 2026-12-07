'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=(n,d=0)=>Number.isFinite(n)?n:d;
const role=p=>p.ratings?.at?.(-1)?.pos||p.pos;
const ovr=p=>finite(p.ratings?.at?.(-1)?.ovr,finite(p.ratings?.ovr,0));
const active=g=>g.studioProject?.matchEngineVersion===3;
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
 const reserved=Math.max(0,minimum-roster.length-1)*min,room=budget-payroll-reserved;
 if(room<min)return null;
 const ask=finite(contract.amount,min);
 // Incumbent discounts are bounded. A club cannot expect a star to take a minimum contract automatically.
 const amount=Math.min(ask,Math.floor(room/50)*50);
 return amount>=Math.max(min,ask*.72)?{...contract,amount}:null;
}
function exitChance({ambition,starter,winRate,champion=false,incumbentSalary,alternativeSalary,incumbentRep=0,alternativeRep=0,alternativeStarter=false,home=false,alternativeHome=false,incumbentTier=1,alternativeTier=1}){
 const wageGain=finite(incumbentSalary)>0?alternativeSalary/incumbentSalary-1:0;
 const roleGain=!starter&&alternativeStarter,repGain=alternativeRep-incumbentRep;
 let pull=0;
 if(roleGain)pull+=.20;
 // A credible higher-tier starting job is a sporting opportunity independent of salary.
 if(alternativeStarter&&alternativeTier<incumbentTier)pull+=ambition==='competition'?.24:ambition==='development'?.18:.12;
 if(wageGain>=.18)pull+=Math.min(.25,wageGain*.35);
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
module.exports={active,role,ovr,tierTargets,tradePasses,demand,freshDemand,opening,retentionOffer,exitChance};
