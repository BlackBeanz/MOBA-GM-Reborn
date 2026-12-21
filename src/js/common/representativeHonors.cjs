'use strict';
// Read-only career index derived from edition evidence; no native awards or stats writes.
const Identity=require('./representativeIdentity.cjs');
const modes=['national','regional','relay'];
const id=n=>Number.isSafeInteger(n)&&n>=0;
const validStat=n=>Number.isFinite(n)&&n>=0;
function summarize(event){
 if(!event||event.version!==1||!modes.includes(event.mode)||typeof event.id!=='string'||!Number.isInteger(event.year)||!Array.isArray(event.squads)||!Array.isArray(event.matches))return null;
 const squads=new Map(),players=new Map();
 for(const s of event.squads){
  if(!id(s.tid)||squads.has(s.tid)||!Array.isArray(s.players))return null;
  squads.set(s.tid,s);
  for(const p of [...s.players,...(s.reserves||[])]){if(!id(p.pid)||players.has(p.pid))return null;players.set(p.pid,{pid:p.pid,name:p.name,role:p.role,clubTid:p.clubTid,club:p.club,tid:s.tid,team:s.name,key:s.key,identity:Identity.resolve(event.mode==='national'?'national':'regional',event.mode==='relay'?event.regions?.[s.regionIndex]:s),regionIndex:s.regionIndex,games:0,wins:0,kills:0,deaths:0,assists:0,honor:null});}
 }
 const seen=new Set(),teamStats=new Map([...squads.keys()].map(tid=>[tid,{games:0,wins:0}]));
 for(const m of event.matches){
  if(!id(m.gid)||seen.has(m.gid)||!Array.isArray(m.sides)||m.sides.length!==2||m.homeTid===m.awayTid||![m.homeTid,m.awayTid].includes(m.winner))continue;
  const sideIds=new Set(m.sides.map(s=>s.tid));
  if(sideIds.size!==2||!sideIds.has(m.homeTid)||!sideIds.has(m.awayTid))continue;
  const valid=m.sides.every(s=>squads.has(s.tid)&&Array.isArray(s.players)&&s.players.length===5&&new Set(s.players.map(p=>p.pid)).size===5&&s.players.every(p=>players.get(p.pid)?.tid===s.tid&&['kills','deaths','assists'].every(k=>validStat(p[k]))));
  if(!valid)continue;seen.add(m.gid);
  for(const s of m.sides){const t=teamStats.get(s.tid);t.games++;t.wins+=Number(m.winner===s.tid);
   for(const p of s.players){const row=players.get(p.pid);row.games++;row.wins+=Number(m.winner===s.tid);row.kills+=p.kills;row.deaths+=p.deaths;row.assists+=p.assists;}
  }
 }
 const finished=event.state?.finished===true;
 // Medal/placement only when a completed edition has valid evidence for every saved match.
 const complete=finished&&seen.size>0&&seen.size===event.matches.length;
 let podium=[];
 if(complete&&event.mode==='relay'){
  const winner=event.state.winner,regions=event.regions;
  if([0,1].includes(winner)&&Array.isArray(regions)&&regions.length===2){
   const score=[0,0];for(const m of event.matches)score[squads.get(m.winner)?.regionIndex]++;
   const historical=event.variant==='rift-rivals-2017';
   const final=event.state.finalTids,finalGames=event.matches.filter(m=>m.seriesId===19),finalScore=regions.map(r=>finalGames.filter(m=>r.tids.includes(m.winner)).length);
   const justified=historical?Array.isArray(final)&&final.length===2&&final.every((tid,i)=>regions[i].tids.includes(tid))&&finalGames.every(m=>final.includes(m.homeTid)&&final.includes(m.awayTid))&&finalScore[winner]===3&&finalScore[1-winner]<3&&finalScore.every((n,i)=>n===event.state.finalScore?.[i]):score[winner]>score[1-winner];
   if(score.every((n,i)=>n===event.state.score?.[i])&&justified){
    podium=[winner,1-winner].map((i,j)=>({key:String(regions[i].cid),name:regions[i].name,identity:Identity.resolve('regional',regions[i]),honor:j?'Regional runner-up':'Regional champion'}));
    for(const p of players.values())if(p.games>0&&[0,1].includes(p.regionIndex)&&(!historical||final.includes(p.tid)))p.honor=p.regionIndex===winner?'Regional champion':'Regional runner-up';
   }
  }
 }else if(complete){
  const final=event.state.history?.at(-1),series=final?.rounds?.flatMap(r=>r.matches||[]).find(m=>m.id===final.graphFinal);
  const winner=event.state.qualified?.[0],runner=series?.a===winner?series?.b:series?.a;
  if(series?.winner===winner&&squads.has(winner)&&squads.has(runner)&&winner!==runner&&teamStats.get(winner).wins>0&&teamStats.get(runner).games>0){
   podium=[winner,runner].map((tid,i)=>({key:squads.get(tid).key,name:squads.get(tid).name,identity:Identity.resolve(event.mode,squads.get(tid)),honor:i?'Silver':'Gold'}));
   for(const p of players.values())if(p.games>0)p.honor=p.tid===winner?'Gold':p.tid===runner?'Silver':null;
  }
 }
 return {id:event.id,year:event.year,mode:event.mode,name:event.name,scheduled:event.scheduled===true,finished,podium,players:[...players.values()],games:seen.size};
}
// Edition-local individual awards derived only from completed, validated match evidence.
function individualAwards(event){
 const e=summarize(event);if(!e?.finished||!e.podium.length||!['national','regional'].includes(e.mode))return [];
 const roles=['TOP','JGL','MID','ADC','SUP'],pool=e.players.filter(p=>p.games>=2&&roles.includes(p.role));
 const totals=new Map();for(const p of e.players){if(!roles.includes(p.role)||p.games<=0)continue;const t=totals.get(p.role)||{games:0,kills:0,deaths:0,assists:0};for(const k of Object.keys(t))t[k]+=p[k];totals.set(p.role,t);}
 const quality=p=>{const t=totals.get(p.role),n=t.games-p.games;if(n<2)return null;
  const rate=(k)=>(t[k]-p[k])/n,own=(k)=>p[k]/p.games,clamp=x=>Math.max(-1,Math.min(1,x));
  const combat= Math.log((own('kills')+own('assists')+1)/(own('deaths')+1))-Math.log((rate('kills')+rate('assists')+1)/(rate('deaths')+1));
  return 50+30*p.games/(p.games+5)*(.75*clamp(combat)+.25*clamp(Math.log(1+own('kills')+own('assists'))-Math.log(1+rate('kills')+rate('assists'))))+5*(p.wins/p.games-.5);
 };
 const ranked=pool.map(p=>({...p,score:quality(p)})).filter(p=>p.score!==null).sort((a,b)=>b.score-a.score||b.games-a.games||a.pid-b.pid);
 const award=(p,type)=>({type,pid:p.pid,name:p.name,role:p.role,team:p.team,score:Math.round(p.score*100)/100});
 return ranked.length?[award(ranked[0],'Tournament MVP'),...roles.flatMap(role=>{const p=ranked.find(p=>p.role===role);return p?[award(p,'All-Tournament Team')]:[];})]:[];
}
function editions(events){
 const out=[],seen=new Set();for(const e of Array.isArray(events)?events:[]){if(seen.has(e?.id))continue;const s=summarize(e);if(s){seen.add(s.id);out.push(s);}}
 return out.sort((a,b)=>b.year-a.year||a.id.localeCompare(b.id));
}
function career(events,pid){
 const awards=new Map();for(const e of events||[]){if(!e||awards.has(e.id))continue;awards.set(e.id,individualAwards(e).filter(a=>a.pid===pid));}
 const rows=editions(events).flatMap(e=>e.players.filter(p=>p.pid===pid).map(p=>({...p,edition:e.id,year:e.year,mode:e.mode,event:e.name,scheduled:e.scheduled,finished:e.finished,individualAwards:awards.get(e.id)||[]})));
 const totals=Object.fromEntries(modes.map(mode=>[mode,{selections:0,games:0,wins:0,gold:0,silver:0,regionalTitles:0,regionalRunnerUp:0}]));
 for(const r of rows){const t=totals[r.mode];t.selections++;t.games+=r.games;t.wins+=r.wins;if(r.honor==='Gold')t.gold++;if(r.honor==='Silver')t.silver++;if(r.honor==='Regional champion')t.regionalTitles++;if(r.honor==='Regional runner-up')t.regionalRunnerUp++;}
 return {rows,totals};
}
function medalTable(events){
 const rows=new Map();
 for(const e of editions(events))for(const p of e.podium){const scope=e.scheduled?'scheduled':'exhibition',key=scope+':'+e.mode+':'+p.key;const r=rows.get(key)||{scope,mode:e.mode,key:p.key,name:p.name,identity:p.identity,titles:0,runnerUp:0};if(['Gold','Regional champion'].includes(p.honor))r.titles++;else r.runnerUp++;rows.set(key,r);}
 return [...rows.values()].sort((a,b)=>a.scope.localeCompare(b.scope)||a.mode.localeCompare(b.mode)||b.titles-a.titles||b.runnerUp-a.runnerUp||a.name.localeCompare(b.name));
}
function notablePlayerIds(events){return new Set(editions(events).flatMap(e=>e.players.filter(p=>p.games>0).map(p=>p.pid)));}
// A unified history row deliberately carries names, not native club IDs.
function eventRows(events){
 const seen=new Set(),out=[];
 for(const e of Array.isArray(events)?events:[]){
  if(seen.has(e?.id))continue;const s=summarize(e);if(!s)continue;seen.add(s.id);
  const split=['Winter','Spring','Summer'].includes(e.split)?e.split:e.scheduled&&e.id.startsWith('world-cup-')?'Winter':'Unscheduled';
  out.push({key:'representative:'+e.id,editionId:e.id,year:e.year,split,kind:'representative',scheduled:e.scheduled===true,event:e.name,order:1000,mode:e.mode,championName:s.podium[0]?.name,championIdentity:s.podium[0]?.identity,runnerName:s.podium[1]?.name,runnerIdentity:s.podium[1]?.identity,games:s.games,clubs:e.mode==='relay'?e.squads.length:undefined,entrants:e.mode==='relay'?e.regions?.length:e.squads.length,status:e.skippedReason?'Not held':s.finished?'Completed':'In progress',skippedReason:e.skippedReason,available:true});
 }
 return out;
}
module.exports={individualAwards,summarize,editions,career,medalTable,notablePlayerIds,eventRows};
