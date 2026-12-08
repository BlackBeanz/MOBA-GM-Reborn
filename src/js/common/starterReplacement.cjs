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
module.exports={planReplacement};
