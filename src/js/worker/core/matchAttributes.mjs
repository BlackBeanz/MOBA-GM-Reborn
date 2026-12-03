// Version 3 match engine input boundary. This is intentionally not a player-rating migration.
import {clamp, num, roles} from './gameplay.mjs';
export const attributeNames=['mechanics','laning','teamfighting','farming','macro','objectiveControl','consistency','teamwork'];
export function playerAttributes(player){
 const fallback=clamp(num(player.ovr,50),0,100),input=player.gameplayAttributes;
 return Object.fromEntries(attributeNames.map(k=>[k,clamp(num(input?.[k],fallback),0,100)]));
}
export function stagePower(a,stage){
 const weights=[
  {mechanics:.25,laning:.42,farming:.18,macro:.10,teamwork:.05},
  {mechanics:.15,teamfighting:.23,macro:.30,objectiveControl:.20,teamwork:.12},
  {mechanics:.20,teamfighting:.36,macro:.23,objectiveControl:.09,teamwork:.12}
 ][stage];
 return Object.entries(weights).reduce((s,[k,v])=>s+a[k]*v,0);
}
export function roleFarmRate(a,role,opponent){
 const base=[7.85,5.39,8.38,9.24,1.03][role];
 return base*clamp(1+(a.farming-50)*.003+(a.farming-opponent.farming)*.003,.68,1.30);
}
export function v3CombatWeights(legacy,attributes,opposing){
 return {kill:legacy.kill.map((w,i)=>w*clamp(1+(attributes[i].mechanics+attributes[i].teamfighting-opposing[i].mechanics-opposing[i].teamfighting)*.004,.5,1.5)),
 death:legacy.death.map((w,i)=>w*clamp(1+(opposing[i].mechanics-attributes[i].mechanics)*.006,.6,1.4)),
 assist:legacy.assist.map((w,i)=>clamp(w+(attributes[i].teamwork-50)*.003,.12,.94))};
}
