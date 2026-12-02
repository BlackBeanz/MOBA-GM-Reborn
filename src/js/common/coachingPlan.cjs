'use strict';
const Tactics=require('./teamTactics.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const keys=roles.map(r=>r.toLowerCase());
const fields=[...keys,...keys.map(k=>k+'JGL')];
const valid=v=>Number.isInteger(v)&&v>=1&&v<=10;
const neutral=()=>Object.fromEntries(fields.map(k=>[k,5]));
function normalizeCoach(input){return Object.fromEntries(fields.map(k=>[k,valid(input?.[k])?input[k]:5]));}
function readPlan(team){return {enabled:team?.studioCoachEnabled===true,coach:normalizeCoach(team?.coach),tactics:Tactics.normalize(team?.studioTeamTactics)};}
function validatePlan(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.enabled!=='boolean'||Object.keys(input).some(k=>!['enabled','coach','tactics'].includes(k)))throw Error('Invalid coaching plan.');
 const c=input.coach;
 if(!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).length!==fields.length||Object.keys(c).some(k=>!fields.includes(k))||fields.some(k=>!Object.hasOwn(c,k)||!valid(c[k])))throw Error('Every coaching instruction must be a whole number from 1 to 10.');
 return {enabled:input.enabled,coach:normalizeCoach(c),...(Object.hasOwn(input,'tactics')?{tactics:Tactics.validate(input.tactics)}:{})};
}
function legacyCoach(changes){return Object.fromEntries(roles.flatMap(r=>[[r.toLowerCase(),changes?.['coach'+r]],[r.toLowerCase()+'JGL',changes?.['coach'+r+'jgl']]]));}
const presets={
 balanced:{label:'Balanced',coach:neutral()},
 cautious:{label:'Protect carries',coach:{...neutral(),top:4,jgl:6,mid:5,adc:3,sup:4}},
 pressure:{label:'Mid-jungle pressure',coach:{...neutral(),top:5,jgl:8,mid:8,adc:5,sup:5}},
 bot:{label:'Bot-side focus',coach:{...neutral(),adc:7,sup:7,topJGL:3,midJGL:4,jglJGL:5,adcJGL:9,supJGL:9}},
 top:{label:'Top-side focus',coach:{...neutral(),top:8,topJGL:9,midJGL:6,jglJGL:5,adcJGL:3,supJGL:3}}
};
function applyCombatPlan(weights,plan){
 if(plan?.enabled!==true)return weights;
 const c=normalizeCoach(plan.coach);
 if(fields.every(k=>c[k]===5))return weights;
 const focusMean=keys.reduce((s,k)=>s+c[k+'JGL'],0)/5;
 // Relative participation only: no direct change to winner, duration, total kills or objectives.
 const delta=keys.map(k=>(c[k]-5)/5),focus=keys.map(k=>(c[k+'JGL']-focusMean)/5);
 return {kill:weights.kill.map((w,i)=>w*(1+.28*delta[i])*(1+.18*focus[i])),
 death:weights.death.map((w,i)=>w*(1+.28*delta[i])),
 assist:weights.assist.map((w,i)=>Math.max(.25,Math.min(.88,w+.05*focus[i])))};
}
function checkAccess(g,lock,tid){
 if(!Number.isInteger(tid)||tid!==g.userTid||!Array.isArray(g.userTids)||!g.userTids.includes(tid)||g.gameOver)throw Error('Only the currently controlled organization can change its coaching plan.');
 if(lock.get('gameSim')||lock.get('newPhase'))throw Error('Pause simulation and wait for the phase transition before saving coaching instructions.');
}
async function persist({g,lock,teams},tid,input){
 const plan=validatePlan(input);checkAccess(g,lock,tid);
 const t=await teams.get(tid);checkAccess(g,lock,tid);
 if(!t||t.tid!==tid)throw Error('Organization not found.');
 const tactics=plan.tactics||Tactics.normalize(t.studioTeamTactics);
 await teams.put({...t,coach:{...t.coach,...plan.coach},studioCoachEnabled:plan.enabled,studioTeamTactics:tactics});
 return {...plan,tactics};
}
module.exports={roles,keys,fields,neutral,normalizeCoach,readPlan,validatePlan,legacyCoach,presets,applyCombatPlan,checkAccess,persist};
