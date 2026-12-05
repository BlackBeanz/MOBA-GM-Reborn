'use strict';
// Opening contracts represent an already-negotiated roster, not a collection of
// unrestricted free-agent asking prices. Use recurring income only, before prizes.
const finite=(v,d)=>Number.isFinite(v)?v:d;
function openingPlan(finance,{minimum=6,maximum=10,minContract=15000,cap=Infinity}={}){
 minimum=Math.max(5,Math.ceil(finite(minimum,6)));
 maximum=Math.floor(finite(maximum,10));
 const min=Math.max(1,Math.ceil(finite(minContract,15000))),floor=minimum*min;
 const recurring=finite(finance?.income,0)-finite(finance?.operating,0);
 const ceiling=Math.floor(finite(cap,Infinity));
 if(maximum<minimum||ceiling<floor)throw Error('Opening roster cannot meet minimum roster size and salary under the configured limits.');
 // Leave approximately 10% of positive recurring payroll capacity uncommitted.
 // A statutory minimum roster may exceed that target; expose this rather than
 // inventing income or giving every organization a starting cash subsidy.
 const target=Math.min(ceiling,Math.max(floor,Math.floor(recurring*.90)));
 const extra=Math.max(0,Math.floor((target-floor)/(3*min)));
 const count=Math.min(maximum,Math.max(minimum,8),minimum+extra);
 return {count,min,target,recurring,structuralShortfall:Math.max(0,floor-recurring)};
}
function openingContracts(demands,plan){
 if(demands.length!==plan.count)throw Error('Opening salary allocation requires the complete generated roster.');
 const base=demands.length*plan.min;
 if(base>plan.target)throw Error('Opening payroll exceeds its minimum funding envelope.');
 const asks=demands.map(d=>Math.max(plan.min,Math.floor(finite(d?.amount,plan.min))));
 // Reserve all minimum wages first, and distribute remaining payroll in
 // proportion to the market value above the floor. Bench players command a
 // smaller premium, but never lose their guaranteed minimum.
 const extras=asks.map((amount,i)=>(amount-plan.min)*(i<5?1:.55));
 const total=extras.reduce((n,x)=>n+x,0),scale=total>0?Math.min(1,(plan.target-base)/total):0;
 return demands.map((d,i)=>({...d,amount:Math.min(asks[i],plan.min+Math.floor(extras[i]*scale))}));
}
module.exports={openingPlan,openingContracts};
