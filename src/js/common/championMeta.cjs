'use strict';
const Specialization=require('./championSpecialization.cjs');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const themes=['engage','protect','scaling','poke','split','pressure'];
function rngFor(key){
 let h=2166136261;for(const c of String(key)){h=Math.imul(h^c.charCodeAt(0),16777619);}
 return ()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296;};
}
function nextMeta(champions,rows,mode,previous,key,rng=rngFor(key)){
 if(previous?.key===key)return null;
 if(Number(mode)===1)return null;
 const large=Number(mode)===0,choices=themes.filter(t=>t!==previous?.theme);
 const theme=choices[Math.floor(rng()*choices.length)];
 const byName=new Map(champions.map(c=>[c.name,c]));
 const shifts=new Map(),featured=new Set(),champs=[...new Set(rows.map(r=>r.champion))].sort();
 // A handful of individual buffs create contested picks across roles.
 for(const name of champs){shifts.set(name,(rng()*2-1)*(large?.022:.012));if(rng()<(large?.09:.055))featured.add(name);}
 const patch=rows.map(r=>{
  const tag=Specialization.identity(byName.get(r.champion))?.[0];
  const old=Number.isFinite(Number(r.rank))?clamp(Number(r.rank),.40,.60):.50;
  const target=.50+(tag===theme?(large?.065:.035):0)+(featured.has(r.champion)?(large?.065:.035):0);
  const rank=clamp(old+(target-old)*(large?.75:.48)+shifts.get(r.champion)+(rng()*2-1)*.007,.40,.60);
  return {...r,rank:Math.round(rank*100000)/100000,metaVersion:1};
 });
 const changes=patch.map((r,i)=>({name:r.champion,role:r.role,change:Math.round((r.rank-(Number(rows[i].rank)||.5))*10000)/10000})).sort((a,b)=>b.change-a.change);
 return {patch,meta:{version:1,key,theme,buffs:changes.slice(0,8),nerfs:changes.slice(-8).reverse()}};
}
module.exports={nextMeta,rngFor};
