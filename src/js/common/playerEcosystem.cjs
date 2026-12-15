'use strict';
// No fictional tournament appearances or contracts. Amateur status is separate from legacy negative TIDs.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=(n,d=0)=>Number.isFinite(n)?n:d;
const active=g=>g.studioProject?.matchEngineVersion===3;
const windows={seed:1.0,opening:.8,midseason:.6,offseason:.6,week21:.5,week14:.5,week7:.5};
function key(year,window){return year+':'+window;}
function intakeCount(teams,supply,window){return Math.max(0,Math.round(clamp(finite(teams),0,2000)*clamp(finite(supply,1),0,5)*(windows[window]||0)));}
function age(p,year){return year-finite(p?.born?.year,year-18);}
function prospect(p,year){const old=p.studioProspect;if(old?.version===1&&Number.isInteger(old.availableYear))return old;
 return {version:1,source:'Legacy prospect',discoveredYear:year,availableYear:Math.max(year,finite(p.draft?.year,year),finite(p.born?.year,year-17)+17),developedYear:year};
}
function ready(p,year){return Number.isInteger(p.born?.year)&&age(p,year)>=17&&prospect(p,year).availableYear<=year;}
function generated(year,rng=Math.random){
 const r=rng(),age=r<.18?16:r<.55?17:r<.85?18:19,base=Math.round(12+rng()*25),roll=rng();
 // Most entrants remain ordinary; exceptional latent potential is rare, not a guaranteed star.
 const band=roll<.025?'exceptional':roll<.14?'high':'ordinary';
 const pot=band==='exceptional'?Math.round(87+rng()*10):band==='high'?Math.round(75+rng()*11):Math.round(clamp(base+12+rng()*37,base,74));
 const entryOverall=Math.min(pot,Math.round((band==='exceptional'?44:band==='high'?36:20)+rng()*(band==='ordinary'?14:10)+(age-16)*2));
 return {age,base,pot,entryOverall,availableYear:year+Math.max(0,17-age)+(rng()<.25?1:0),source:rng()<.68?'Ranked ladder':'Amateur circuit'};
}
function supplyScale(teams,minimum,freeAgents,year){
 const young=freeAgents.filter(p=>age(p,year)<=23&&age(p,year)>=17).length;
 const capacity=Math.max(1,teams*Math.max(5,minimum||6));
 const pressure=Math.max(young/capacity,freeAgents.length/capacity*.65);
 return clamp(1-pressure/.65,0,1);
}
function potentialDrift(age,noise){return Math.round(finite(noise))-(age<=23?0:age<=25?1:2);}
function preferredEliteTerm(p,year){
 const a=ambition(p),years=age(p,year),r=p.ratings?.at(-1)||{};
 if(years>=34)return 1;
 if(a==='security')return 3;
 if(a==='development'&&years<=22&&finite(r.pot)-finite(r.ovr)>=10)return 1;
 if(years>=30)return a==='home'||a==='competition'?2:1;
 return a==='competition'||a==='home'?3:2;
}
function career(p,year,{games=0}={}){
 const old=p.studioCareer?.version===1?p.studioCareer:{version:1,activeYears:0,idleYears:0,lastYear:null};
 if(old.lastYear===year)return old;
 const played=games>0;
 return {...old,lastYear:year,lastGames:Math.max(0,finite(games)),activeYears:finite(old.activeYears)+Number(played),idleYears:played?0:Math.max(finite(old.idleYears)+1,p.tid===-1?finite(p.yearsFreeAgent)+1:0)};
}
function retirementAssessment(p,year,state){
 const a=age(p,year),r=p.ratings?.at(-1)||{},ovr=finite(r.ovr,50),pot=finite(r.pot,ovr),prev=p.ratings?.findLast(x=>x.season<year),trend=prev?clamp(ovr-finite(prev.ovr,ovr),-15,15):0,idle=finite(state?.idleYears),played=finite(state?.lastGames)>0;
 const load=finite(p.studioHealth?.careerMatches)>0?clamp(finite(p.studioHealth?.careerHighLoad)/p.studioHealth.careerMatches,0,1):0;
 // Young inactive players can leave the scene, but do not automatically retire after two free-agent seasons.
 const ageRisk=a<24?0:.012+(a-24)*.022+Math.max(0,a-29)*.045+Math.max(0,a-35)*.045;
 const inactivity=idle>=2?(a<23?.012:.055)*(idle-1):0;
 const ability=a>=24?clamp((50-ovr)*.0015+(50-pot)*.001-trend*.003,-.06,.11):0;
 const health=a>=25?load*.08:0;
 const protection=played&&ovr>=65?.025:0;
 const reasons=[['Age and longevity',ageRisk],['Limited competitive opportunities',inactivity],['Declining competitive ability',Math.max(0,ability)],['Accumulated workload',health]].sort((a,b)=>b[1]-a[1]);
 return {probability:clamp(ageRisk+inactivity+ability+health-protection,0,.90),reason:reasons[0][1]>0?reasons[0][0]:'Personal decision',age:a,overall:ovr,idleYears:idle,components:{ageRisk,inactivity,ability,health,protection}};
}
function retirement(p,year,state){return retirementAssessment(p,year,state).probability;
}
const aspirations={competition:'Competitive success',security:'Contract security',earnings:'Earnings',development:'Career development',home:'Regional loyalty'};
function ambition(p){if(Object.hasOwn(aspirations,p.studioAmbition))return p.studioAmbition;const a=String(p.userID||p.firstName||'')+':'+String(p.lastName||'')+':'+String(p.born?.year||0);let h=2166136261;for(let i=0;i<a.length;i++)h=Math.imul(h^a.charCodeAt(i),16777619);return Object.keys(aspirations)[(h>>>0)%5];}
function preferredTerm(p,years){const a=ambition(p);return a==='security'?3:a==='development'?1:clamp(finite(years,2),1,3);}
function preference(p,{reputation=0,region,age:years}={}){const a=ambition(p);if(a==='competition')return .12*(clamp(reputation,0,100)/100-.5);if(a==='home')return region&&p.born?.loc===region ? .12 : region ? -.08 : 0;if(a==='development')return Number.isFinite(years)&&years<=23 ? .03 : 0;return 0;}
module.exports={active,windows,key,intakeCount,age,prospect,ready,generated,supplyScale,potentialDrift,preferredEliteTerm,career,retirement,retirementAssessment,aspirations,ambition,preferredTerm,preference};
