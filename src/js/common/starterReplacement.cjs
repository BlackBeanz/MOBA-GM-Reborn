'use strict';
const Market=require('./transferCalibration.cjs');
// Planning only: never release, sign, or assume a future sale has settled.
// Payroll includes all existing guaranteed and released-player obligations.
function planReplacement({roster,candidate,amount,payroll,budget,cap,minimum=5,maximum=10,season,minUpgrade=7}){
 if(!Array.isArray(roster)||!candidate||candidate.tid!==-1||roster.length!==maximum||roster.length<minimum||!Number.isInteger(season))return null;
 if(![amount,payroll,budget,cap,minUpgrade].every(Number.isFinite)||amount<=0||payroll<0||minUpgrade<0||payroll+amount>Math.min(budget,cap))return null;
 if(roster.some(p=>p.pid===candidate.pid)||Market.vacancyCount(roster,minimum)>0)return null;
 const role=Market.role(candidate);
 if(!['TOP','JGL','MID','ADC','SUP'].includes(role))return null;
 const same=roster.filter(p=>Market.role(p)===role);
 const gain=Market.ovr(candidate)-Math.max(0,...same.map(Market.ovr));
 if(gain<minUpgrade)return null;
 // Prefer an expiring same-role contract; retain its entire payroll in the
 // conservative projection until the authoritative payroll calculation changes.
 const outgoing=same.filter(p=>Number.isInteger(p.contract?.exp)&&p.contract.exp<=season)
 .sort((a,b)=>Market.ovr(a)-Market.ovr(b)||a.pid-b.pid)[0];
 if(!outgoing)return null;
 const projected=roster.filter(p=>p.pid!==outgoing.pid).concat(candidate);
 if(projected.length!==maximum||Market.vacancyCount(projected,minimum)>0)return null;
 return {outgoingPid:outgoing.pid,incomingPid:candidate.pid,amount,projectedPayroll:payroll+amount,gain,requiresConfirmedDeparture:true};
}

// Reserve a vacancy only when the expiring player is redundant and an
// affordable upgrade exists. Never count an unconfirmed signing as coverage.
function renewalUpgrade({incumbent,retained,pool,payroll,budget,cap,minimum,maximum,season,minUpgrade=7,quote,eligible=()=>true}){
 if(!Number.isInteger(incumbent?.contract?.exp)||incumbent.contract.exp>season||retained.length<minimum||retained.length>=maximum||Market.vacancyCount(retained,minimum)>0)return null;
 if(!retained.some(p=>Market.role(p)===Market.role(incumbent)))return null;
 if(![payroll,budget,cap,minUpgrade].every(Number.isFinite)||payroll<0||minUpgrade<0||typeof quote!=='function')return null;
 const best=Math.max(Market.ovr(incumbent),...retained.filter(p=>Market.role(p)===Market.role(incumbent)).map(Market.ovr));
 return pool.filter(p=>p.tid===-1&&p.pid!==incumbent.pid&&Market.role(p)===Market.role(incumbent)&&Market.ovr(p)-best>=minUpgrade&&eligible(p))
 .map(p=>({pid:p.pid,gain:Market.ovr(p)-best,amount:quote(p)}))
 .filter(p=>Number.isFinite(p.amount)&&p.amount>0&&payroll+p.amount<=Math.min(budget,cap))
 .sort((a,b)=>b.gain-a.gain||a.amount-b.amount||a.pid-b.pid)[0]||null;
}
module.exports={planReplacement,renewalUpgrade};

