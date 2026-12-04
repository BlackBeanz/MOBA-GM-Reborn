'use strict';
// Game abstractions, not medical estimates.
const conditions=[
 {type:'Wrist strain',weight:25,min:2,max:6,penalty:14},
 {type:'Hand or finger strain',weight:15,min:1,max:4,penalty:12},
 {type:'Neck or shoulder tension',weight:15,min:1,max:3,penalty:7},
 {type:'Back discomfort',weight:10,min:1,max:4,penalty:8},
 {type:'Migraine',weight:10,min:1,max:2,penalty:12},
 {type:'Viral illness',weight:15,min:1,max:4,penalty:14},
 {type:'Fatigue and exhaustion',weight:7,min:1,max:3,penalty:9},
 {type:'Repetitive strain symptoms',weight:3,min:5,max:12,penalty:18}
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),healthy=()=>({type:'Healthy',gamesRemaining:0});
const rankFactor=(rank,numTeams)=>.8+.4*clamp((Number.isFinite(rank)?rank-1:Math.max(1,numTeams-1)/2)/Math.max(1,(numTeams||2)-1),0,1);
function sample(rank,numTeams,rng=Math.random){
 let n=rng()*100,c=conditions.at(-1);for(const row of conditions){n-=row.weight;if(n<0){c=row;break;}}
 return {type:c.type,gamesRemaining:Math.max(1,Math.round((c.min+(c.max-c.min)*rng())*rankFactor(rank,numTeams)))};
}
function penalty(i){return i?.type&&i.type!=='Healthy'&&i.gamesRemaining>0?conditions.find(c=>c.type===i.type)?.penalty??8:0;}
function transition(injury,{started=false,disabled=false,rank,numTeams,rate=.003},rng=Math.random){
 if(injury?.type&&injury.type!=='Healthy'&&injury.gamesRemaining>0){const remaining=injury.gamesRemaining-1;return {injury:remaining?{...injury,gamesRemaining:remaining}:healthy(),event:remaining?null:'healed'};}
 if(injury?.type&&injury.type!=='Healthy')return {injury:healthy(),event:'healed'};
 if(!disabled&&started&&rng()<rate*rankFactor(rank,numTeams))return {injury:sample(rank,numTeams,rng),event:'injured'};
 return {injury:injury||healthy(),event:null};
}
// Training decisions are matchday abstractions, not clinical workloads.
const plans={recovery:{label:'Recovery',starter:-6,reserve:-10,credit:.65},balanced:{label:'Balanced',starter:2,reserve:-5,credit:1},intensive:{label:'Intensive',starter:6,reserve:2,credit:1.15}};
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
function fatigue(state){return clamp(finite(state?.fatigue),0,100);}
function readPlan(value){return Object.hasOwn(plans,value)?value:'balanced';}
function choosePlan(club,roster,user){
 if(user)return readPlan(club?.studioTrainingPlan);
 const starters=roster.slice().sort((a,b)=>finite(a.rosterOrder,999)-finite(b.rosterOrder,999)||a.pid-b.pid).slice(0,5);
 const avg=starters.reduce((n,p)=>n+fatigue(p.studioHealth),0)/Math.max(1,starters.length);
 if(avg>=45||starters.filter(p=>penalty(p.injury)>0).length>=2)return 'recovery';
 const coach=club?.studioHeadCoachPolicy;
 if(coach&&avg>=35&&coach.financial>=75)return 'recovery';
 if(club?.strategy==='rebuilding'&&avg<20)return 'intensive';
 if(coach&&coach.development>=80&&avg<12&&roster.length>5)return 'intensive';
 return 'balanced';
}
function fatiguePenalty(state){return Math.round(clamp((fatigue(state)-20)/8,0,10));}
function readinessPenalty(p){return penalty(p?.injury)+fatiguePenalty(p?.studioHealth);}
function status(state){const n=fatigue(state);return n>=75?'Exhausted':n>=45?'Fatigued':n>=20?'Tired':'Fresh';}
function workload(state,{started,plan,rank,numTeams,season,injury}){
 const old=state||{},key=readPlan(plan),p=plans[key],delta=started?p.starter:p.reserve;
 const adjusted=delta>0?delta*rankFactor(rank,numTeams):delta/rankFactor(rank,numTeams);
 const value=clamp(Math.round(fatigue(old)+adjusted),0,100);
 return {version:1,season,fatigue:value,careerMatches:Math.max(0,finite(old.careerMatches))+Number(!!started),careerHighLoad:Math.max(0,finite(old.careerHighLoad))+Number(value>=75&&!!started)};
}
function risk(state){return 1+2*fatigue(state)/100;}
module.exports={conditions,healthy,rankFactor,sample,penalty,transition,plans,readPlan,choosePlan,fatigue,fatiguePenalty,readinessPenalty,status,workload,risk};
