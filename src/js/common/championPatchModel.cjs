'use strict';
// Fractional patch ratings represent relative viability, not integer champion tiers.
// Shared changes across a champion's roles, plus smaller role-specific changes.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const rank=x=>x!==null&&x!==''&&Number.isFinite(Number(x))?clamp(Number(x),.40,.60):.50;
function advancePatch(rows,mode,rng=Math.random){
 if(Number(mode)===1)return rows.slice();
 const changes=new Map(),large=Number(mode)===0;
 for(const r of rows){const key=r.champion;if(!changes.has(key))changes.set(key,(rng()*2-1)*(large?.025:.012));}
 return rows.map(r=>{
  const prior=rank(r.rank),shift=changes.get(r.champion),roleNoise=(rng()*2-1)*(large?.012:.005);
  let correction=(.50-prior)*(large?.25:.12);
  if(large&&prior>=.55)correction=-(.025+rng()*.025);
  else if(large&&prior<=.45)correction=.025+rng()*.025;
  return {...r,rank:Math.round(clamp(prior+shift+roleNoise+correction,.40,.60)*100000)/100000};
 });
}
module.exports={advancePatch};
