'use strict';
const Identity=require('./playerIdentity.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const num=n=>Number.isFinite(n)?n:null;
const name=p=>Identity.tag(p)|| (typeof p.name==='string'&&p.name?p.name:[p.firstName,p.lastName].filter(Boolean).join(' ')||'Unknown player');
function rating(p,year){return (p.ratings||[]).findLast(r=>r.season===year)||null;}
function closingRoster(players,year){return {year,rows:players.filter(p=>p.tid>=0&&Number.isInteger(p.pid)).map(p=>[p.pid,p.tid,rating(p,year)?.ovr??null,rating(p,year)?.pos||p.pos])};}
function retiredPlayer(p,year,previousTid){return {pid:p.pid,name:name(p),...(Identity.tag(p)?{userID:Identity.tag(p)}:{}),tid:previousTid??-1,age:Number.isFinite(p.born?.year)?year-p.born.year:null,hof:!!p.hof,inducted:(p.awards||[]).some(a=>a.season===year&&a.type==='Inducted into the Hall of Fame')};}
function strength(rows){return Math.round(roles.reduce((n,r)=>n+Math.max(0,...rows.filter(p=>p.pos===r).map(p=>p.ovr||0)),0)/5);}
function preview(players,clubs,year,closing){
 const prior=closing?.year===year-1?closing.rows:null,old=new Map((prior||[]).map(a=>[a[0],a]));
 const people=players.filter(p=>p.tid>=0).map(p=>{const r=rating(p,year),prev=rating(p,year-1),before=old.get(p.pid);
  if(!r||!Number.isFinite(r.ovr))return null;
  return {pid:p.pid,name:name(p),...(Identity.tag(p)?{userID:Identity.tag(p)}:{}),tid:p.tid,pos:r.pos||p.pos,ovr:r.ovr,pot:num(r.pot),change:prev&&Number.isFinite(prev.ovr)?r.ovr-prev.ovr:null,age:Number.isFinite(p.born?.year)?year-p.born.year:null,from:before?.[1]??null,rookie:!before&&(p.studioCareer?.activeYears===0||(!p.studioCareer&&p.draft?.year>=year-1&&!prev))};
 }).filter(Boolean);
 const byTid=new Map(),oldByTid=new Map();
 for(const p of people){const a=byTid.get(p.tid)||[];a.push(p);byTid.set(p.tid,a);}
 for(const [,tid,ovr,pos] of prior||[]){const a=oldByTid.get(tid)||[];a.push({ovr,pos});oldByTid.set(tid,a);}
 const teams=clubs.filter(c=>!c.disabled).map(c=>{const rows=byTid.get(c.tid)||[],oldRows=oldByTid.get(c.tid);const ovr=strength(rows);return {tid:c.tid,name:c.name,abbrev:c.abbrev,ovr,change:oldRows?ovr-strength(oldRows):null,players:rows.slice().sort((a,b)=>b.ovr-a.ovr||a.pid-b.pid).slice(0,2)};}).filter(c=>byTid.get(c.tid)?.length);
 const best=(rows,key='ovr')=>rows.slice().sort((a,b)=>b[key]-a[key]||(a.pid??a.tid)-(b.pid??b.tid)).slice(0,10);
 const rising=rows=>best(rows.filter(p=>p.change>0),'change');
 const falling=rows=>rows.filter(p=>p.change<0).sort((a,b)=>a.change-b.change||(a.pid??a.tid)-(b.pid??b.tid)).slice(0,10);
 return {year,comparison:!!prior,topPlayers:best(people),improvingPlayers:rising(people),decliningPlayers:falling(people),rookies:best(people.filter(p=>p.rookie)),moves:best(people.filter(p=>p.from!==null&&p.from!==p.tid)),topTeams:best(teams),improvingTeams:rising(teams),decliningTeams:falling(teams)};
}
function upsert(history,row){return [...(Array.isArray(history)?history:[]).filter(x=>x.year!==row.year),row].sort((a,b)=>a.year-b.year);}
module.exports={closingRoster,retiredPlayer,preview,upsert};
