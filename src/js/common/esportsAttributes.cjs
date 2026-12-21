'use strict';
// Canonical esports ability model. Legacy fields are compatibility data, not new abilities.
const version=1;
const fields=[
 ['mechanics','Mechanics','Precision, execution and positioning'],
 ['laning','Laning','Lane matchups and pressure'],
 ['teamfighting','Teamfighting','Execution in coordinated combat'],
 ['farming','Farming','Resource acquisition and last hitting'],
 ['macro','Macro','Map reading, rotations and strategic decisions'],
 ['objectiveControl','Objective control','Preparation and execution around objectives'],
 ['consistency','Consistency','Reliability of performance'],
 ['teamwork','Teamwork','Coordination and enabling teammates']
];
const keys=fields.map(x=>x[0]);
const weights={
 TOP:[.19,.23,.15,.15,.10,.06,.07,.05],
 JGL:[.15,.07,.12,.10,.20,.20,.07,.09],
 MID:[.22,.19,.16,.13,.13,.05,.07,.05],
 ADC:[.23,.15,.22,.18,.06,.03,.08,.05],
 SUP:[.12,.10,.17,.04,.19,.14,.08,.16]
};
const clamp=(n,lo=0,hi=100)=>Math.max(lo,Math.min(hi,n));
const finite=(n,f)=>typeof n==='number'&&Number.isFinite(n)?n:f;
const rating=n=>Math.round(clamp(n));
const weightFor=role=>weights[role]||Array(8).fill(1/8);
function overall(a,role){const w=weightFor(role);return rating(keys.reduce((n,k,i)=>n+finite(a?.[k],50)*w[i],0));}
function validate(a){return !!a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k)&&Number.isInteger(a[k])&&a[k]>=0&&a[k]<=100);}
const mapping={
 mechanics:{blk:.45,tp:.35,drb:.20},
 laning:{dnk:.75,tp:.25},
 teamfighting:{ft:.75,tp:.25},
 farming:{stl:.80,dnk:.20},
 macro:{ins:.55,hgt:.25,endu:.20},
 objectiveControl:{drb:.45,ins:.35,endu:.20},
 consistency:{spd:.70,stre:.30},
 teamwork:{jmp:.75,endu:.25}
};
// Legacy role profiles have deliberately low values in unrelated skills. Center
// the translated profile on the original OVR to avoid a mass change in roster strength.
function translate(row,role=row?.pos){
 const base=rating(finite(row?.ovr,50)),w=weightFor(role);
 const raw=keys.map(k=>Object.entries(mapping[k]).reduce((n,[old,p])=>n+clamp(finite(row?.[old],base))*p,0));
 const center=raw.reduce((n,v,i)=>n+v*w[i],0);
 const values=raw.map(v=>base+(v-center)*.55);
 let lo=-100,hi=100;
 for(let i=0;i<24;i++){const mid=(lo+hi)/2,avg=values.reduce((n,v,j)=>n+clamp(v+mid)*w[j],0);if(avg<base)lo=mid;else hi=mid;}
 return Object.fromEntries(keys.map((k,i)=>[k,rating(values[i]+(lo+hi)/2)]));
}
function read(row,role=row?.pos){
 if(validate(row?.gameplayAttributes))return {...row.gameplayAttributes};
 const fallback=translate(row,role);
 return Object.fromEntries(keys.map(k=>[k,rating(finite(row?.gameplayAttributes?.[k],fallback[k]))]));
}
// Generation preserves the established talent curve and initial role allocation;
// adds a small independent specialty variation around that translated profile.
function generate(row,role,rng=Math.random){
 const a=translate(row,role),w=weightFor(role);
 const offsets=keys.map(()=>((rng()+rng())-1)*9),center=offsets.reduce((n,v,i)=>n+v*w[i],0);
 return Object.fromEntries(keys.map((k,i)=>[k,rating(a[k]+offsets[i]-center)]));
}
function develop(a,{age,potential,role,coaching=1,games=null,trainingRate=null,retirement=true,growthRate=1,professionalTraining=false},rng=Math.random){
 const current=overall(a,role),room=Math.max(0,finite(potential,current)-current);
 // A professional bench still learns; minutes and dedicated slots remain valuable.
 const exposure=Number.isFinite(trainingRate)?clamp(.40+.80*trainingRate,.40,1.20):games===null?1:clamp(.48+Math.sqrt(Math.max(0,finite(games,0)))*.105,.48,1.20);
 const staff=clamp(finite(coaching,1),.65,1.45);
 const young=age<=20?2.0:age<=23?1.4:age<=25?.45:0;
 const curve={
 mechanics:age<=23?0:age<=26?-.6:-1.2-Math.max(0,age-29)*.18,
 laning:age<=24?0:-.5-Math.max(0,age-28)*.12,
 teamfighting:age<=25?.2:-.45-Math.max(0,age-29)*.12,
 farming:age<=25?.2:-.35,
 macro:age<=27?.9:age<=31?.4:-.3,
 objectiveControl:age<=27?.65:age<=31?.25:-.35,
 consistency:age<=28?.65:age<=32?.15:-.4,
 teamwork:age<=29?.7:age<=33?.15:-.25
 };
 return Object.fromEntries(keys.map(k=>{
  const upside=age<=20?Math.min(11,room*.27):age<=23?Math.min(9,room*.24):age<=25?Math.min(5,room*.18):0;
  const learning=(young*Math.min(1,room/8)+upside)*(.65+.35*(100-a[k])/100)*exposure*staff*(professionalTraining?1.15:1);
  const aging=retirement?curve[k]:Math.max(0,curve[k]);
  const variance=(rng()+rng()-1)*(age<=23?2.7:1.8);
  const change=learning+aging+variance;
  return [k,rating(a[k]+(change>0?change*clamp(finite(growthRate,1),0,1):change))];
 }));
}
// Amateur entry ability is lower, but latent potential and role profile survive.
function prospectBaseline(a){return Object.fromEntries(keys.map(k=>[k,rating(a[k]*.60)]));}
function centerOnOverall(a,role,target){
 const w=weightFor(role);target=rating(target);let lo=-100,hi=100;
 for(let i=0;i<24;i++){const mid=(lo+hi)/2,avg=keys.reduce((n,k,j)=>n+clamp(a[k]+mid)*w[j],0);if(avg<target)lo=mid;else hi=mid;}
 return Object.fromEntries(keys.map(k=>[k,rating(a[k]+(lo+hi)/2)]));
}
function adjust(a,amount){return Object.fromEntries(keys.map(k=>[k,rating(a[k]+amount)]));}
// Keep legacy screens and mechanics usable by applying change, not replacing
// historical individual ratings with lossy reconstructions.
const mirror={hgt:'macro',stre:'consistency',spd:'consistency',jmp:'teamwork',endu:'macro',ins:'macro',dnk:'laning',ft:'teamfighting',tp:'mechanics',blk:'mechanics',stl:'farming',drb:'objectiveControl'};
function apply(row,a,role=row.pos,{mirrorDelta=false}={}){
 const before=read(row,role);
 if(mirrorDelta)for(const [old,k] of Object.entries(mirror))if(Number.isFinite(row[old]))row[old]=rating(row[old]+a[k]-before[k]);
 row.gameplayAttributes={...a};row.gameplayAttributeVersion=version;row.ovr=overall(a,role);
 row.pot=Math.max(row.ovr,rating(finite(row.pot,row.ovr)));
 return row;
}
function displayed(row,fuzz=0){const a=read(row);return Object.fromEntries(keys.map(k=>[k,rating(a[k]+finite(fuzz,0))]));}
module.exports={version,fields,keys,weights,overall,validate,translate,read,generate,develop,prospectBaseline,centerOnOverall,adjust,apply,displayed};
