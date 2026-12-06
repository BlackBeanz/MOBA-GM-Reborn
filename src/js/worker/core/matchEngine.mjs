import {clamp} from './gameplay.mjs';
import {playerAttributes,stagePower,roleFarmRate} from './matchAttributes.mjs';
import Tactics from '../../common/teamTactics.cjs';
import Playstyle from '../../common/playerPlaystyle.cjs';
export const MATCH_ENGINE_VERSION=3;
const normal=rng=>Math.sqrt(-2*Math.log(Math.max(1e-12,1-rng())))*Math.cos(2*Math.PI*rng());
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
const sum=a=>a.reduce((s,v)=>s+v,0);
const logistic=x=>1/(1+Math.exp(-x));
const csValue=[22,29,22,22,18];
// Gold is expressed in whole game currency units internally. No winner bonus.
export function teamGold(minutes,cs,kills,towers,dragons,barons,heralds){
 return Math.round(2500+minutes*625+sum(cs.map((x,i)=>x*csValue[i]))+450*kills+550*towers+100*dragons+1500*barons+150*heralds);
}
export function allocateGold(total,minutes,players){
 const weights=players.map((p,i)=>500+minutes*125+p.stat.tp*csValue[i]+300*p.stat.fg+150*p.stat.fgp);
 const sumWeights=sum(weights),out=weights.map(w=>Math.floor(total*w/sumWeights));
 let remaining=total-sum(out);for(let i=0;remaining>0;i=(i+1)%5,remaining--)out[i]++;
 return out;
}
// One bounded three-stage simulation. Farm, kills, objectives and gold
// precede the winner draw, and feed forward into subsequent control.
export function simulateMatchState({teams,power,picks,tactics,tuning},rng){
 const cfg={statScale:1,killRate:1,farmRate:1,durationScale:1,volatility:1,objectiveRate:1,...tuning};
 const attributes=teams.map(t=>t.player.slice(0,5).map(playerAttributes));
 const cs=Array.from({length:2},()=>Array(5).fill(0)),kills=[0,0],towers=[0,0],dragons=[0,0],barons=[0,0],heralds=[0,0];
 const stages=[],gold=[2500,2500];
 const behaviorRows=teams.map((t,i)=>Playstyle.coachedRows(t.player.slice(0,5),t.coachPlan,attributes[i]));
 const behavior=behaviorRows.map(Playstyle.teamBehavior);
 const coaching=teams.map((t,i)=>Playstyle.coachingControl(t.player.slice(0,5),t.coachPlan,attributes[i]));
 const fight=(tactics?.fight||[1,1]).map((v,t)=>clamp(v*(1+.16*behavior[t].aggression+.06*behavior[t].risk-.06*behavior[t].objective),.6,1.5)),intensity=clamp(Math.exp(.23*normal(rng)-.02645)*mean(fight),.45,2.1);
 const noise=()=>normal(rng)*7.8*cfg.volatility*(tactics?.noise??1)*clamp(1+.22*mean(behavior.map(b=>b.risk)),.8,1.2)*clamp(1+(50-mean(attributes.flat().map(a=>a.consistency)))*.007,.65,1.35);
 // A modest strength advantage must not become a near-certain win through repeated feedback.
 // Diminishing returns to large effective-power gaps. Strong favorites stay strong,
 // but repeatedly feeding an unbounded advantage into every stage erases upsets.
 const base=18*Math.tanh((mean(power[0])-mean(power[1]))/22)+.6;
 // Shared map-day execution persists across stages but is independent between maps.
 const form=clamp(normal(rng)*4.8*cfg.volatility,-15,15);
 const stageKeys=['early','mid','late'];
 let elapsed=0,prior=0,minutes=0;
 for(let stage=0;stage<3;stage++){
  const key=stageKeys[stage];
  const ratingDiff=mean(attributes[0].map(a=>stagePower(a,stage)-mean(Object.values(a))))-mean(attributes[1].map(a=>stagePower(a,stage)-mean(Object.values(a))));
  const composition=mean(picks[0].map(c=>clamp(Number(c?.ratings?.[key])||0,-.15,.15)))-mean(picks[1].map(c=>clamp(Number(c?.ratings?.[key])||0,-.15,.15)));
  const economy=clamp((gold[0]-gold[1])/1100,-16,16);
  const roamingShift=(behavior[0].roaming-behavior[1].roaming)*(stage===0?-1.1:stage===1?1.1:0);
  const control=base+form+roamingShift+coaching[0][stage]-coaching[1][stage]+ratingDiff*.55+composition*65+prior*.14*(tactics?.persistence??1)+economy*.38+(tactics?.[key]??0)+noise();
  if(stage===2)minutes=Math.round(clamp((32.5-.10*Math.abs(control)+4.7*normal(rng)+3*(-Math.log(Math.max(1e-12,1-rng()))-1)+(tactics?.duration??0))*cfg.durationScale,16,65)*10)/10;
  const duration=stage===0?10:stage===1?5:minutes-elapsed,end=elapsed+duration;
  // Counts are integer and generated from a common tempo; per-side share is determined by control.
  const expected=duration*[.62,.98,1.03][stage]*cfg.statScale*cfg.killRate*intensity;
  const total=Math.round(clamp(expected+Math.sqrt(Math.max(1,expected))*normal(rng),0,Math.min(100-sum(kills),Math.ceil(duration*4))));
  const share=clamp(logistic(control/14+(fight[0]-fight[1])*.6),.06,.94);
  const blue=Math.round(clamp(total*share+Math.sqrt(total*share*(1-share))*normal(rng),0,total));
  kills[0]+=blue;kills[1]+=total-blue;
  for(let t=0;t<2;t++){
   let farm=attributes[t].map((a,i)=>Math.round(duration*roleFarmRate(a,i,attributes[1-t][i])*cfg.farmRate*cfg.statScale*clamp(1+(rng()-.5)*.22+(t===0?control:-control)*.003,.65,1.35)));
   // Individual farm cannot exceed a broad gameplay cap, even under extreme sliders.
   farm=farm.map((x,i)=>clamp(x,0,Math.ceil(duration*[13,10,13,14,4][i])));
   if(tactics?.carry[t])farm=Tactics.redistributeFarm(farm,tactics.carry[t]);
   farm=Playstyle.distributeFarm(farm,behaviorRows[t],farm.map((v,i)=>Math.max(v,Math.ceil(duration*[13,10,13,14,4][i]))));
   for(let i=0;i<5;i++)cs[t][i]+=farm[i];
  }
  // Map progression is contested; a stronger side converts a larger share of opportunities.
  const objectiveShare=clamp(logistic((control+((kills[0]-kills[1])*.22))/11)+(tactics?.objectiveShift??0)+.06*(behavior[0].objective-behavior[1].objective),.09,.91);
  const towerExpected=duration*[.12,.36,.42][stage]*cfg.objectiveRate;
  const towerCount=Math.round(clamp(towerExpected+Math.sqrt(towerExpected)*normal(rng)*.7,0,18-sum(towers)));
  const mapShare=clamp(logistic((control+(kills[0]-kills[1])*.32)/7)+(tactics?.objectiveShift??0),.04,.96);
  for(let i=0;i<towerCount;i++){const side=rng()<mapShare?0:1;if(towers[side]<9)towers[side]++;}
  // Shared spawn windows, no duplicated neutral objectives. 2023 reference rules.
  const capture=(out,start,interval,limit,prob)=>{
   for(let time=start;time<=end&&time<=limit;time+=interval)if(time>elapsed&&rng()<clamp(prob*cfg.objectiveRate,.1,.98))out[rng()<objectiveShare?0:1]++;
  };
  capture(dragons,5,5,60,.74);
  capture(heralds,8,6,19,.98);
  capture(barons,20,6,65,.60);
  for(let t=0;t<2;t++)gold[t]=teamGold(end,cs[t],kills[t],towers[t],dragons[t],barons[t],heralds[t]);
  stages.push({control,goldDifference:gold[0]-gold[1]});
  prior=control;elapsed=end;
 }
 // Conversion depends on ability, realized resources and map control, not a preselected winner.
 const endPressure=base*.15+stages[2].control*.26+clamp((gold[0]-gold[1])/900,-20,20)*.50+(kills[0]-kills[1])*1.15+(towers[0]-towers[1])*.85+(barons[0]-barons[1])*1.15+(dragons[0]-dragons[1])*.4;
 const winner=rng()<logistic(endPressure/5)?0:1;
 // Closing a match requires a route through three lane towers and two nexus towers.
 towers[winner]=Math.min(11,Math.max(3,towers[winner])+2);
 for(let t=0;t<2;t++)gold[t]=teamGold(minutes,cs[t],kills[t],towers[t],dragons[t],barons[t],heralds[t]);
 return {winner,early:stages[0].control,mid:stages[1].control,late:stages[2].control,base,minutes,kills,towers,dragons,barons,heralds,cs,gold,attributes,behaviorRows,goldDiff10:stages[0].goldDifference,goldDiff15:stages[1].goldDifference,goldDiffEnd:gold[0]-gold[1]};
}
