'use strict';
// Budget amounts are the same internal units as team.budget.coaching.amount.
// Capacity never increases the contractual roster limit.
const thresholds=[10000,20000,30000,40000];
const rates={starter:1,development:.65,reserve:.35};
const finite=(n,f=0)=>Number.isFinite(n)?n:f;
function capacity(amount,maxRosterSize=10){
 return Math.max(0,Math.min(Math.floor(finite(maxRosterSize,10))-5,thresholds.filter(n=>finite(amount)>=n).length));
}
function slot(index,slots){return index<5?'starter':index<5+slots?'development':'reserve';}
function order(players){return players.slice().sort((a,b)=>finite(a.rosterOrder,666)-finite(b.rosterOrder,666)||a.pid-b.pid);}
function record(player,year,kind,multiplier=1){
 if(!Object.hasOwn(rates,kind))throw Error('Invalid development assignment');
 const old=player.developmentTraining,log=old?.season===year?old:{season:year,starter:0,development:0,reserve:0};
 const previous=Number.isFinite(log.credit)?log.credit:Object.keys(rates).reduce((n,k)=>n+finite(log[k])*rates[k],0);
 player.developmentTraining={...log,[kind]:finite(log[kind])+1,credit:previous+rates[kind]*Math.max(0,Math.min(1.15,finite(multiplier,1)))};
 return player.developmentTraining;
}
function summary(log,year,reference=0){
 if(log?.season!==year)return null;
 const counts=Object.fromEntries(Object.keys(rates).map(k=>[k,Math.max(0,finite(log[k]))]));
 const total=Object.values(counts).reduce((a,b)=>a+b,0);
 if(!total)return null;
 const denominator=Math.max(total,Math.max(0,finite(reference)));
 const credit=Number.isFinite(log.credit)?Math.max(0,Math.min(total*1.15,log.credit)):Object.keys(rates).reduce((n,k)=>n+counts[k]*rates[k],0);
 // Unrecorded time does not count as training. For partial-year records, do not extrapolate.
 return {...counts,opportunities:total,reference:denominator,rate:Math.min(1,credit/denominator)};
}
function regularGames(ts){
 const split=['wonSpring','lostSpring','wonSummer','lostSummer','wonWinter','lostWinter'].reduce((n,k)=>n+Math.max(0,finite(ts?.[k])),0);
 return Math.max(split,Math.max(0,finite(ts?.won))+Math.max(0,finite(ts?.lost)));
}
module.exports={thresholds,rates,capacity,slot,order,record,summary,regularGames};
