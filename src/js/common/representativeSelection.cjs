'use strict';
// Pure selection layer. Does not create clubs, move contracts, or schedule matches.
const Health=require('./playerHealth.cjs');
const Awards=require('./esportsAwards.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const id=x=>Number.isSafeInteger(x)&&x>=0;
const string=x=>typeof x==='string'&&x.trim()?x.trim():null;
function candidate(p,clubs,mode,ballot){
 const r=Array.isArray(p.ratings)?p.ratings.at(-1):null,club=clubs.get(p.tid);
 if(!id(p.pid)||!club||club.disabled||!roles.includes(r?.pos)||!Number.isFinite(r.ovr)||Health.penalty(p.injury)>0)return null;
 const key=mode==='national'?(p.representativeCountry===null?null:string(p.representativeCountry===undefined?p.born?.country:p.representativeCountry)):id(club.cid)?String(club.cid):null;
 if(!key)return null;
 return {pid:p.pid,clubTid:p.tid,role:r.pos,key,score:ballot?.get(p.pid)?.score??(r.ovr-Health.fatiguePenalty(p.studioHealth)),readiness:r.ovr-Health.fatiguePenalty(p.studioHealth),ballot:ballot?.get(p.pid),name:p.userID||[p.firstName,p.lastName].filter(Boolean).join(' ')||'Player #'+p.pid};
}
// Bipartite feasibility: remaining roles must fit available club slots.
// This prevents a greedy high-rated pick from blocking a scarce role.
function feasible(remaining,lists,used,cap){
 const assigned=new Map();
 function visit(role,seen){
  for(const c of lists[role]){
   for(let i=used.get(c.clubTid)||0;i<cap;i++){
    const key=c.clubTid+':'+i;if(seen.has(key))continue;seen.add(key);
    const other=assigned.get(key);
    if(!other||visit(other,seen)){assigned.set(key,role);return true;}
   }
  }return false;
 }
 return remaining.every(r=>visit(r,new Set()));
}
function assemble(key,players,cap,reserveCount){
 const lists=Object.fromEntries(roles.map(role=>[role,players.filter(p=>p.role===role).sort((a,b)=>b.score-a.score||a.pid-b.pid)])),used=new Map(),starters=[];
 if(!feasible(roles,lists,used,cap))return {key,eligible:false,missing:roles.filter(r=>!lists[r].length),reason:'Incomplete legal lineup'};
 for(const [i,role] of roles.entries()){
  for(const p of lists[role]){
   const count=used.get(p.clubTid)||0;if(count>=cap)continue;
   used.set(p.clubTid,count+1);
   if(feasible(roles.slice(i+1),lists,used,cap)){starters.push(p);break;}
   used.set(p.clubTid,count);
  }
 }
 const selected=new Set(starters.map(p=>p.pid)),reserves=[],covered=new Set();
 // Prefer role coverage, then readiness; club cap applies to active starters only.
 const pool=players.filter(p=>!selected.has(p.pid)).sort((a,b)=>b.score-a.score||a.pid-b.pid);
 while(reserves.length<reserveCount&&pool.length){const i=pool.findIndex(p=>!covered.has(p.role));const p=pool.splice(i<0?0:i,1)[0];covered.add(p.role);reserves.push(p);}
 const slot=({pid,clubTid,role,name,ballot})=>({pid,clubTid,role,name,...(ballot?{ballot}:{})});
 return {key,eligible:true,starters:starters.map(slot),...(reserveCount?{reserves:reserves.map(slot)}:{}),strength:Math.round(starters.reduce((n,p)=>n+p.readiness,0)/5*100)/100};
}
// Simulated fan sentiment, not actual votes: career exposure and honors are observable proxies.
function allStarBallot(players,clubs,year){
 const clamp=n=>Math.max(0,Math.min(100,n));
 const byTid=new Map(clubs.map(c=>[c.tid,c]));
 const eligible=players.filter(p=>candidate(p,byTid,'regional'));
 const season=eligible.flatMap(p=>{const row=Awards.seasonTotals(p.stats,year);return row?[{pid:p.pid,tid:p.tid,ratings:p.ratings.at(-1),stats:row.stats}]:[];});
 const observed=new Map(Awards.rank(season,clubs).map(p=>[p.pid,p.awardScore]));
 return new Map(eligible.map(p=>{
  const games=(p.stats||[]).filter(r=>r.season<=year&&!r.playoffs&&Number.isFinite(r.gp)&&r.gp>0).reduce((n,r)=>n+r.gp,0);
  const honors=(p.awards||[]).filter(a=>Number.isInteger(a.season)&&a.season<year).length;
  const reputation=clamp(30+12*Math.log1p(games/20)+8*Math.log1p(honors));
  const popularity=clamp(.65*reputation+.35*p.ratings.at(-1).ovr);
  const performance=clamp(observed.get(p.pid)??50);
  const score=.5*popularity+.35*performance+.15*reputation;
  return [p.pid,{score,popularity,performance,reputation,observed:observed.has(p.pid)}];
 }));
}
function select(players,clubs,{mode,keys,perClub,reserveCount=0,allStarYear}={}){
 if(!['national','regional'].includes(mode))throw Error('Choose national or regional selection');
 if(!Number.isInteger(reserveCount)||reserveCount<0||reserveCount>5)throw Error('Reserve count must be 0–5');
 const cap=perClub??(mode==='regional'?2:5);
 if(!Number.isInteger(cap)||cap<1||cap>5)throw Error('Club cap must be 1–5');
 const ballot=mode==='regional'&&Number.isInteger(allStarYear)?allStarBallot(players,clubs,allStarYear):null;
 const byTid=new Map(clubs.map(c=>[c.tid,c])),groups=new Map(),seen=new Set();
 if(byTid.size!==clubs.length)throw Error('Duplicate club ID');
 for(const p of players){if(seen.has(p.pid))throw Error('Duplicate player ID');seen.add(p.pid);const c=candidate(p,byTid,mode,ballot);if(!c)continue;const list=groups.get(c.key)||[];list.push(c);groups.set(c.key,list);}
 const chosen=keys===undefined?[...groups.keys()].sort():keys.map(String);
 if(new Set(chosen).size!==chosen.length)throw Error('Duplicate representative entry');
 return chosen.map(key=>assemble(key,groups.get(key)||[],cap,reserveCount));
}
module.exports={roles,select,allStarBallot};
