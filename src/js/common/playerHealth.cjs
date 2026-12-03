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
module.exports={conditions,healthy,rankFactor,sample,penalty,transition};
