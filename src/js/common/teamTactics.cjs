'use strict';
// Team-level strategy is opt-in through the existing coaching activation flag.
// All sliders are neutral at 5; coefficients are experimental, bounded and symmetric.
const fields=['tempo','aggression','objectives','carry','risk','scaling'];
const valid=v=>Number.isInteger(v)&&v>=1&&v<=10;
const neutral=()=>Object.fromEntries(fields.map(k=>[k,5]));
const normalize=input=>Object.fromEntries(fields.map(k=>[k,valid(input?.[k])?input[k]:5]));
function validate(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==fields.length||fields.some(k=>!Object.hasOwn(input,k)||!valid(input[k])))throw Error('Every team tactical instruction must be a whole number from 1 to 10.');
 return normalize(input);
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
const edge=x=>Number.isFinite(x)?clamp(x,-.15,.15):0;
const vector=plan=>{const c=plan?.enabled===true?normalize(plan.tactics):neutral();return Object.fromEntries(fields.map(k=>[k,(c[k]-5)/5]));};
const presets={
 balanced:{label:'Balanced',tactics:neutral()},
 pressure:{label:'Early pressure',tactics:{...neutral(),tempo:9,aggression:8,risk:7,scaling:2}},
 control:{label:'Objective control',tactics:{...neutral(),tempo:4,aggression:3,objectives:9,risk:3}},
 scaling:{label:'Late-game carries',tactics:{...neutral(),tempo:2,aggression:3,carry:9,scaling:9}},
 skirmish:{label:'High-risk skirmish',tactics:{...neutral(),tempo:7,aggression:9,objectives:3,risk:9}}
};
function build(plans,power,picks){
 const v=plans.map(vector);
 if(v.every(p=>fields.every(k=>p[k]===0)))return null;
 const profiles=v.map((p,t)=>{
  const comp=picks[t]||[],early=mean(comp.map(c=>edge(c?.ratings?.early))),late=mean(comp.map(c=>edge(c?.ratings?.late)));
  const earlyFit=clamp((early-late)/.15,-1,1);
  const jungleSupport=clamp(((power[t][1]+power[t][4])-(power[1-t][1]+power[1-t][4]))/40,-1,1);
  // Early pressure trades away late strength. Scaling trades away early strength.
  // Composition fit can mitigate, but not erase, the opposing-stage cost.
  const pressure=(p.tempo-p.scaling)*.5;
  const fit=pressure*earlyFit;
  return {early:pressure*3.2+fit*1.1-p.objectives*.5,
   mid:p.objectives*jungleSupport*2.2-p.aggression*.7,
   late:-pressure*3.2+fit*1.1+p.scaling*.65,
   ...p};
 });
 const diff=k=>profiles[0][k]-profiles[1][k],average=k=>(profiles[0][k]+profiles[1][k])/2;
 return {early:diff('early'),mid:diff('mid'),late:diff('late'),
  noise:clamp(1+average('risk')*.25,.75,1.25),
  persistence:clamp(1-average('risk')*.18,.82,1.18),
  duration:-average('tempo')*4+average('scaling')*1.8,
  fight:profiles.map(p=>clamp(1+.12*p.aggression-.09*p.objectives,.75,1.25)),
  objectiveShift:clamp(diff('objectives')*.08+diff('aggression')*-.025,-.16,.16),
  carry:profiles.map(p=>p.carry)};
}
// Transfer a bounded share of farm between the ADC and the other roles.
// Preserve exact integer CS supply; support is not stripped of farm.
function redistributeFarm(values,carry){
 if(!carry||!Array.isArray(values)||values.length!==5)return values;
 const out=values.slice(),other=[0,1,2],pool=other.reduce((s,i)=>s+out[i],0);
 if(carry>0&&pool>0){const take=Math.min(pool,Math.round(pool*.065*carry));let left=take;for(const k of other){const n=Math.min(left,out[k],Math.floor(take*out[k]/pool));out[k]-=n;left-=n;}for(const k of other){const n=Math.min(left,out[k]);out[k]-=n;left-=n;}out[3]+=take-left;}
 else if(carry<0){const take=Math.min(out[3],Math.round(out[3]*.16*-carry));out[3]-=take;for(let i=0;i<other.length;i++)out[other[i]]+=Math.floor(take/3)+Number(i<take%3);}
 return out;
}
module.exports={fields,neutral,normalize,validate,vector,presets,build,redistributeFarm};
