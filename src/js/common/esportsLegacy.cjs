'use strict';
const Live=require('../../editor/live-tournament.js');
const Representative=require('./representativeHonors.cjs');
const cap=(n,max)=>Math.min(max,Math.max(0,n));
// Only recorded achievements; no extrapolation for imported careers.
function evaluate(p,stats,ledger,events,year){
 const seasons=new Set(),elite=new Set(),native=new Set(),champions=new Map(),individual=new Map();
 for(const r of stats||[])if(Number.isInteger(r.season)&&r.season<=year&&r.gp>0)seasons.add(r.season);
 for(const r of p.ratings||[])if(seasons.has(r.season)&&r.ovr>=80)elite.add(r.season);
 for(const a of p.awards||[]){
  if(!Number.isInteger(a.season)||a.season>year||typeof a.type!=='string')continue;
  const type=a.type.toLowerCase(),key=a.season+':'+type;if(native.has(key))continue;native.add(key);
  if(/champion|won championship/.test(type)&&!/mvp|undefeated/.test(type))champions.set('native:'+a.season,4);
  else if(/most valuable|\bmvp\b/.test(type))individual.set(key,5);
  else if(/all.league|all.pro|all.tournament/.test(type))individual.set(key,3);
 }
 const entry=Live.honorIndex(ledger).get(p.pid);
 for(const y of entry?.years||[])if(y<=year)seasons.add(y);
 for(const r of p.ratings||[])if(seasons.has(r.season)&&r.ovr>=80)elite.add(r.season);
 for(const {edition:e,honor:h} of entry?.honors||[]){
  if(e.year>year)continue;
  const key=Live.editionKey(e),prestige=Number.isInteger(e.prestige)&&e.prestige>=1&&e.prestige<=5?e.prestige:2;
  if(h.type==='Champion player'){champions.set(key,prestige*1.5);if(e.replacesNative)champions.delete('native:'+e.year);}
  if(['Tournament MVP','Finals MVP','All-Tournament team'].includes(h.type))individual.set(key+':'+h.type,prestige*(h.type==='Tournament MVP'?1.2:.6));
 }
 const rep=Representative.career((events||[]).filter(e=>e?.scheduled&&e.year<=year),p.pid);
 const international=rep.rows.filter(r=>r.mode==='national').reduce((n,r)=>n+(r.honor==='Gold'?4:r.honor==='Silver'?2:0)+(r.individualAwards||[]).reduce((s,a)=>s+(a.type==='Tournament MVP'?3:1),0),0);
 const components={championships:cap([...champions.values()].reduce((a,b)=>a+b,0),30),individual:cap([...individual.values()].reduce((a,b)=>a+b,0),25),elite:cap(elite.size*4,20),longevity:cap(seasons.size*1.5,15),international:cap(international,10)};
 const score=Object.values(components).reduce((a,b)=>a+b,0);
 return {version:1,score,components,seasons:seasons.size,eliteSeasons:elite.size,eligible:seasons.size>=3&&score>=55};
}
module.exports={evaluate};
