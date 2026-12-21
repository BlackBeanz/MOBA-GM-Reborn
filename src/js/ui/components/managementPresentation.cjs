'use strict';
// Presentation only: consume displayed ratings and existing quotes, never raw hidden ability.
const roles=['TOP','JGL','MID','ADC','SUP'];
const PlayerIdentity=require('../../common/playerIdentity.cjs');
function identity(p){return PlayerIdentity.label(p);}
function mood(value){if(!Number.isFinite(value))return {label:'Unknown',tone:'neutral'};return value<.5?{label:'Eager',tone:'good'}:value<1?{label:'Open to offers',tone:'neutral'}:value<1.5?{label:'Reluctant',tone:'caution'}:{label:'Very reluctant',tone:'bad'};}
function eligibility(p,region){return !region||!p?.born?.loc?'Unknown':p.born.loc===region?'Local':'Import';}
function filterMarket(players,{role='All',eligibility:scope='All',query='',needsOnly=false,affordableOnly=false}={},region,capSpace,minContract=0){
 const q=String(query).trim().toLowerCase();
 return players.filter(p=>(role==='All'||p.ratings?.pos===role)&&(scope==='All'||eligibility(p,region)===scope)&&(!needsOnly||p.fillsNeed)&&(!affordableOnly||(Number.isFinite(p.contract?.amount)&&(p.contract.amount<=capSpace||p.contract.amount<=minContract)))&&(!q||[identity(p),p.name,p.born?.country,p.born?.loc,...(Array.isArray(p.languages)?p.languages:[])].filter(Boolean).join(' ').toLowerCase().includes(q)));
}
function offerPreview(offer,payroll,cap,minContract,resigning){
 const amount=offer.amount,projected=payroll+amount;
 return {projected,room:cap-projected,total:amount*offer.years,blocked:!resigning&&Number.isFinite(cap)&&projected>cap&&amount>minContract};
}
function starterSummary(players,region){return players.slice(0,5).map((p,i)=>({p,slot:roles[i],natural:p.ratings?.pos===roles[i],eligibility:eligibility(p,region)}));}
module.exports={roles,identity,mood,eligibility,filterMarket,offerPreview,starterSummary};
