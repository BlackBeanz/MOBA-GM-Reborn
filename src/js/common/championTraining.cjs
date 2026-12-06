'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
function adaptability(p){
 const stored=p.studioChampionTraining?.adaptability;
 if(Number.isFinite(stored))return clamp(stored,0,100);
 const r=p.ratings?.at(-1)||{},a=r.gameplayAttributes||{},ovr=finite(r.ovr,50);
 // Stable individual variation independent of scouting and current match RNG.
 const seed=(Math.imul(finite(p.pid,0)+1,2654435761)>>>0)/4294967296;
 return Math.round(clamp(50+(finite(a.macro,ovr)-50)*.28+(finite(a.mechanics,ovr)-50)*.18+(seed-.5)*34,20,90));
}
function credit(summary){return clamp(finite(summary?.rate)*finite(summary?.reference),0,90);}
function hasOverride(p){return p.championAverage!=null&&p.championAverage!==''&&Number.isFinite(Number(p.championAverage))&&Number(p.championAverage)>=0;}
function advance(p,{year,games=new Map(),training=null,focusIds=[],finish=false,overallChange=0}={}){
 if(!Number.isInteger(year)||hasOverride(p)||!Array.isArray(p.champions)||!p.champions.length)return false;
 const previous=p.studioChampionTraining;
 if(previous?.season>year||previous?.finalizedYear>=year)return false;
 const current=previous?.season===year?previous:{};
 const adapt=adaptability(p),r=p.ratings?.at(-1)||{},ovr=finite(r.ovr,50),age=year-finite(p.born?.year,year-23);
 const factor=clamp(.65+adapt*.007+clamp((23-age)*.018,-.18,.12),.55,1.4);
 // Legacy catalogue names may contain trailing whitespace. Normalize evidence,
 // not stored champion IDs or names. Aliased checkpoint entries represent the
 // same cumulative evidence, so take the maximum rather than double-crediting.
 const normalized=new Map();
 for(const [name,n] of games){if(typeof name==='string'){const k=name.trim();normalized.set(k,(normalized.get(k)||0)+Math.max(0,finite(n)));}}
 games=normalized;
 const applied=new Map();
 for(const [name,n] of Object.entries(current.games||{})){const k=name.trim();applied.set(k,Math.max(finite(applied.get(k)),finite(n)));}
 const nextGames=new Map(applied);
 const practice=credit(training),newCredit=Math.max(0,practice-finite(current.credit));
 if(!finish&&current.season===year&&newCredit===0&&![...games].some(([name,n])=>finite(n)>finite(applied.get(name))))return false;
 const available=[...new Set(focusIds)].map(i=>p.champions[i]).filter(c=>typeof c?.name==='string'&&Number.isFinite(c.skill));
 // Top patch choices are supplied in rank order. Prefer usable but not mastered
 // picks; a small rank bonus breaks ties in favor of current meta priorities.
 const focus=available.map((c,i)=>({c,score:Math.max(0,95-c.skill)*.1-Math.max(0,ovr-22-c.skill)*.16-i*.38})).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.c.name);
 const focusSet=new Set(focus),trained=new Set(current.trained||[]),gains=[];
 if(newCredit>0)for(const name of focus)trained.add(name);
 for(const c of p.champions){
  if(typeof c?.name!=='string'||!Number.isFinite(c.skill))continue;
  const old=c.skill,before=Math.max(0,finite(applied.get(c.name.trim()))),total=Math.max(before,finite(games.get(c.name.trim())));
  if(total>0)nextGames.set(c.name.trim(),total);
  const learning=1.65*(Math.sqrt(total)-Math.sqrt(before))*factor;
  const practiceGain=focusSet.has(c.name)?newCredit*.24*factor/Math.max(1,focus.length):0;
  const headroom=clamp((105-old)/40,.18,1.2);
  let delta=(learning+practiceGain)*headroom;
  if(finish){
   delta+=clamp(finite(overallChange)*.22,-2,2);
   // Neglected high mastery fades slowly; never erase a signature champion in one year.
   if(total===0&&!trained.has(c.name))delta-=clamp((old-(ovr-12))*.035,0,2);
  }
  if(delta===0)continue;
  const exact=clamp(old+finite(c.masteryCarry)+delta,0,100);
  c.skill=Math.round(exact);c.masteryCarry=Math.round((exact-c.skill)*10000)/10000;
  if(c.skill!==old)gains.push({name:c.name,change:c.skill-old});
 }
 p.studioChampionTraining={version:1,adaptability:adapt,season:year,credit:Math.max(practice,finite(current.credit)),games:Object.fromEntries(nextGames),focus:newCredit>0?focus.slice():current.focus||[],trained:[...trained],lastGains:gains.sort((a,b)=>Math.abs(b.change)-Math.abs(a.change)||a.name.localeCompare(b.name)).slice(0,6),finalizedYear:finish?year:previous?.finalizedYear??null};
 return true;
}
function profile(p){
 if(hasOverride(p))return {override:Number(p.championAverage),adaptability:null,top:[],focus:[]};
 const log=p.studioChampionTraining;
 return {adaptability:adaptability(p),top:(p.champions||[]).filter(c=>typeof c?.name==='string'&&Number.isFinite(c.skill)).slice().sort((a,b)=>b.skill-a.skill||a.name.localeCompare(b.name)).slice(0,8).map(({name,skill})=>({name,skill})),focus:log?.focus||[],lastGains:log?.lastGains||[],season:log?.season??null};
}
module.exports={adaptability,credit,advance,profile,hasOverride};
