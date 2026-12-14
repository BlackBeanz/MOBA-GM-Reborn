'use strict';
// Standalone exhibitions. All team/game IDs below are edition-local, never database IDs.
const T=require('../../editor/tournament.js'),C=require('../../editor/international-circuit.js'),R=require('./representativeSelection.cjs');
const Relay=require('./regionalRelay.cjs');
const Abilities=require('./esportsAttributes.cjs'),Playstyle=require('./playerPlaystyle.cjs');
const copy=x=>JSON.parse(JSON.stringify(x));
const zeros=()=>Object.fromEntries(['gs','min','fg','fga','fgp','tp','ft','fta','trb','drb','tov','stl','pf','oppTw','firstBlood','riftKills','pts','courtTime','benchTime'].map(k=>[k,0]));
function playerInput(p,slot){
 const rating=p.ratings.at(-1),pos=rating.pos;
 return {id:p.pid,name:slot.name,userID:p.userID,pos,posPlayed:pos,ovr:rating.ovr,gameplayAttributes:Abilities.read(rating,pos),...Playstyle.initialize(rating,pos),
 champions:p.championAverage!=null&&p.championAverage!==''&&Number.isFinite(Number(p.championAverage))&&p.championAverage>=0?[]:(p.champions||[]).filter(Boolean).map(({name,skill})=>({name,skill})),championAverage:p.championAverage,skills:rating.skills||[],studioHealth:p.studioHealth,injury:p.injury||{type:'Healthy',gamesRemaining:0},injured:false,stat:{...zeros(),energy:1,champPicked:'',cpid:''}};
}
function plan(n){
 if(![4,8,16].includes(n))throw Error('Choose 4, 8 or 16 representative teams.');
 const stages=n===4?[C.knockout(4)]:[{type:'roundRobin',groups:n/4,meetings:1,bestOf:1,advance:n/2},C.knockout(n/2)];
 return {version:1,stages};
}
function create({year,mode,count,players,clubs,conferences=[],divisions=[],regions,champions,patch,tuning}){
 if(!Number.isInteger(year)||year<1900||year>9999)throw Error('Invalid exhibition year.');
 const relay=mode==='relay'?Relay.select({players,clubs,divisions,conferences,regions}):null;
 const format=relay?null:plan(count),eligible=relay?[]:R.select(players,clubs,{mode}).filter(e=>e.eligible).sort((a,b)=>b.strength-a.strength||a.key.localeCompare(b.key));
 if(!relay&&eligible.length<count)throw Error('Only '+eligible.length+' complete representative teams available; choose a smaller field.');
 const byPid=new Map(players.map(p=>[p.pid,p])),names=new Map(conferences.map(c=>[String(c.cid),c.name])),clubNames=new Map(clubs.map(c=>[c.tid,c.region||c.name||c.abbrev]));
 const squads=relay?relay.squads:eligible.slice(0,count).map((e,i)=>({tid:i,key:e.key,name:mode==='regional'?names.get(e.key)||'Region '+e.key:e.key,players:e.starters.map(p=>({...p,club:clubNames.get(p.clubTid)||'Club #'+p.clubTid}))}));
 const entrants=squads.map(({tid,key,name})=>({tid,key,name,abbrev:name}));
 const lineup=squads.map(s=>({id:s.tid,cid:s.tid,did:s.tid,tier:1,won:0,lost:0,healthRank:15,player:s.players.map(p=>playerInput(byPid.get(p.pid),p)),stat:{...zeros(),ptsQtrs:[0]}}));
 const champRows=(champions||[]).map(({name,nameReal,hid,role,lane,ratings})=>({name,nameReal,hid,role,lane,ratings:{early:ratings?.early,mid:ratings?.mid,late:ratings?.late,counter:ratings?.counter,synergy:ratings?.synergy}}));
 const champNames=new Set(champRows.map(c=>c.name)),patchRows=(patch||[]).filter(r=>champNames.has(r.champion)&&Number.isInteger(r.cpid)).map(({champion,cpid,rank,role})=>({champion,cpid,rank,role}));
 if(new Set(patchRows.map(r=>r.champion)).size<20)throw Error('At least 20 distinct champions with patch data are required.');
 return copy({version:1,id:mode+'-'+year,year,mode,name:relay?'Rift Rivals-style relay':mode==='national'?'Nations Cup exhibition':'Regional All-Star exhibition',squads,...(relay?{regions:relay.sides}:{}),state:relay?Relay.state():T.start(format,entrants),matches:[],lineup,champions:champRows,patch:patchRows,tuning});
}
function pending(event){
 if(!event||event.version!==1)throw Error('Unsupported representative edition.');
 return (event.mode==='relay'?Relay.pending(event):T.pending(event.state)).map((m,i)=>({...m,gid:event.matches.length+i+1}));
}
function seed(event,gid){let h=2166136261;for(const ch of event.id+':'+gid)h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
function recordWave(event,results){
 const fixtures=pending(event);
 if(!fixtures.length||!Array.isArray(results)||results.length!==fixtures.length)throw Error('Incomplete representative match wave.');
 const next=copy(event),squads=new Map(event.squads.map(s=>[s.tid,s]));
 const records=fixtures.map((m,i)=>{
  const r=results[i],teams=r?.team;
  if(r?.gid!==m.gid||r.matchFlow?.engineVersion!==3||!['goldDiff10','goldDiff15','goldDiffEnd'].every(k=>Number.isFinite(r.matchFlow[k]))||teams?.length!==2||teams[0].id!==m.homeTid||teams[1].id!==m.awayTid||!([0,1].includes(teams[0].stat?.pts)&&[0,1].includes(teams[1].stat?.pts))||teams[0].stat.pts+teams[1].stat.pts!==1)throw Error('Invalid representative match result.');
  const sides=teams.map(t=>{
   const expected=squads.get(t.id).players;
   if(t.player?.length!==5||new Set(t.player.map(p=>p.id)).size!==5||!expected.every(p=>t.player.some(q=>q.id===p.pid&&q.stat?.gs===1&&q.posPlayed===p.role)))throw Error('Representative lineup mismatch.');
   return {tid:t.id,players:expected.map(p=>{const q=t.player.find(q=>q.id===p.pid),s=q.stat;if(!['fg','fga','fgp'].every(k=>Number.isFinite(s[k])&&s[k]>=0))throw Error('Invalid representative player stats.');return {pid:p.pid,role:p.role,kills:s.fg,deaths:s.fga,assists:s.fgp,champion:s.champPicked||null};})};
  });
  return {gid:m.gid,seriesId:m.id,homeTid:m.homeTid,awayTid:m.awayTid,winner:teams.find(t=>t.stat.pts===1).id,minutes:Number.isFinite(r.matchFlow.minutes)?r.matchFlow.minutes:null,sides};
 });
 if(next.mode==='relay'){Relay.record(next,records);next.matches.push(...records);}else for(const r of records){T.record(next.state,r.seriesId,r.winner);next.matches.push(r);}
 if(next.state.finished){delete next.lineup;delete next.champions;delete next.patch;delete next.tuning;}
 return next;
}
function publicView(event){
 const {lineup,champions,patch,tuning,state,...rest}=event;
 if(event.mode==='relay')return copy({...rest,groups:[],finished:state.finished,champion:null,winningRegion:state.winner===null?null:event.regions[state.winner].name,relayScore:state.score,stage:state.stageIndex+1,stages:['Club relay','Tiebreak'],stageLabel:state.stageIndex===0?'Four club matches':'Top-seed decider',pending:pending(event),history:[]});
 const groupStage=state.history.find(h=>h.type==='roundRobin')||(state.plan.stages[state.stageIndex].type==='roundRobin'?state.stage:null);
 const groups=groupStage?(groupStage.groups||[]).map((ids,i)=>({name:'Group '+String.fromCharCode(65+i),rows:T.rank({...groupStage,records:groupStage.groupRecords||groupStage.records},ids).map(({tid,w,l,gw,gl})=>({tid,w,l,gw,gl}))})):[];
 return copy({...rest,groups,finished:state.finished,champion:state.finished?state.qualified[0]:null,stage:state.stageIndex+1,stages:state.plan.stages.map(s=>s.type),stageLabel:state.stage?.label||null,pending:pending(event),history:state.history});
}
module.exports={plan,create,pending,seed,recordWave,publicView};
