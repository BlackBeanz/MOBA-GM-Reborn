'use strict';
// Presentation-only replay. The worker's saved final box score remains authoritative.
const numeric=['min','fg','fga','fgp','fgAtRim','fgaAtRim','fgpAtRim','fgLowPost','fgaLowPost','fgMidRange','fgaMidRange','tp','tpa','ft','fta','orb','drb','trb','ast','tov','stl','blk','pf','pts','oppJM','oppTw','riftKills','riftAssists','firstBlood'];
const allowed=new Set(numeric);
const Analysis=require('./matchAnalysis.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
const isNumber=v=>typeof v==='number'&&Number.isFinite(v);
const increment=(obj,key,amt)=>{obj[key]=(isNumber(obj[key])?obj[key]:0)+amt;};
function initialize(final,events){
 const out=clone(final);
 // Strip results from the in-progress snapshot, even though the underlying match has already been saved.
 delete out.won;delete out.lost;delete out.winnerTid;delete out.matchFlow;delete out.coverage;delete out.draft;
 out.time='0:00';out.gameOver=false;out.stage='Draft';
 for(const t of out.teams||[]){
  for(const key of numeric)t[key]=0;
  t.ptsQtrs=Array(8).fill(0);
  t.ban=Array.from({length:Math.max(5,t.ban?.length||0)},()=>({ban:''}));
  // Keep bench indices intact: stat and substitution events refer to original roster positions.
  for(const [i,p] of (t.players||[]).entries()){
   if(!p)continue;
   if(p.injury?.type!=='Healthy'&&p.min>0)p.injury={type:'Healthy',gamesRemaining:0};
   for(const key of numeric)p[key]=0;
   p.champPicked='';delete p.cpid;delete p.hid;p.inGame=i<5;
  }
 }
 return out;
}
function category(e){
 const text=String(e?.text??'').toLowerCase();
 if(/\bbanned\b|\bpicked\b/.test(text))return 'draft';
 if(/destroyed the (nexus|ancient)$/.test(text))return 'finish';
 if(/\b(tower|turret|inhibitor|barracks|dragon|baron|roshan|rift herald)\b/.test(text)&&/\b(killed|destroyed|secured)\b/.test(text))return 'objective';
 if(/\b(killed|killing)\b/.test(text))return 'combat';
 return 'other';
}
function objectiveSlot(text){
 const s=String(text).toLowerCase();
 if(s.includes('destroyed')){
  if(s.includes('outer tower'))return 0;
  if(s.includes('inner tower'))return 1;
  if(/(?:inhibitor|barracks) tower/.test(s))return 2;
  if(/(?:inhibitor|barracks)/.test(s))return 3;
  if(/(?:nexus|ancient) tower/.test(s))return 4;
  if(/(?:nexus|ancient)$/.test(s))return 5;
 }
 if(s.includes('killed')){
  if(/\bdragon\b/.test(s))return 6;
  if(/\b(baron|roshan)\b/.test(s))return 7;
 }
 return -1;
}
function apply(box,e,index){
 if(!e||typeof e!=='object')return null;
 const team=Number.isInteger(e.t)?box.teams?.[e.t]:undefined,p=Number.isInteger(e.p)?team?.players?.[e.p]:undefined;
 if(e.type==='stat'&&team){
  if(e.s==='ban'&&Number.isInteger(e.p)&&e.p>=0&&e.p<team.ban.length){team.ban[e.p].ban=String(e.amt??'');}
  else if(['champPicked','cpid','hid'].includes(e.s)&&p){p[e.s]=e.amt;}
  else if(allowed.has(e.s)&&p&&isNumber(e.amt)){increment(team,e.s,e.amt);increment(p,e.s,e.amt);}
  return null;
 }
 if(e.type==='sub'&&team){for(const player of team.players||[]){if(!player)continue;if(player.pid===e.on)player.inGame=true;else if(player.pid===e.off)player.inGame=false;}return null;}
 if(e.type!=='text')return null;
 const kind=['draft','combat','objective','finish','other'].includes(e.kind)?e.kind:category(e),text=String(e.text??''),slot=Number.isInteger(e.objectiveSlot)&&e.objectiveSlot>=0&&e.objectiveSlot<8?e.objectiveSlot:objectiveSlot(text);
 if(team&&slot>=0)team.ptsQtrs[slot]=(team.ptsQtrs[slot]||0)+1;
 if(typeof e.time==='string')box.time=e.time;
 if(kind!=='draft'&&text!=='time'&&box.stage==='Draft')box.stage='Match';
 if(text==='time'){if(box.time!=='0:00')box.stage='Match';return null;}
 return {id:index,time:box.time,tid:team?.tid,abbrev:team?.abbrev,text,kind};
}
// Budget bounds both work per tick and DOM history. No Array.shift() or direct DOM mutation.
function advance(box,events,cursor,{maxEvents=1200,stopAtText=true,telemetry=null}={}){
 const feed=[];let count=0;
 while(cursor<events.length&&count<maxEvents){const event=events[cursor],row=apply(box,event,cursor);if(telemetry)Analysis.observe(telemetry,box,event);cursor++;count++;if(row){feed.push(row);if(stopAtText)break;}}
 return {cursor,feed,done:cursor>=events.length};
}
function finalize(box,final){
 if(!final)return {...box,gameOver:true,stage:'Final'};
 const result=clone(final);
 // Preserve observed objective breakdown and last displayed clock if historical record lacks duration.
 for(const t of result.teams||[]){const played=box.teams?.find(x=>x.tid===t.tid);if(!Array.isArray(t.ptsQtrs)||t.ptsQtrs.length!==8)t.ptsQtrs=played?.ptsQtrs||[];}
 const duration=result.matchFlow?.minutes;
 result.time=isNumber(duration)?Analysis.clock(Math.round(duration*60)):box.time;
 result.gameOver=true;result.stage='Final';return result;
}
function progress(cursor,total){return total>0?Math.min(100,Math.max(0,cursor/total*100)):0;}
module.exports={initialize,advance,finalize,category,objectiveSlot,progress};
