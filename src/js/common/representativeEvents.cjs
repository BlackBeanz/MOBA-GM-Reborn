'use strict';
// Standalone exhibitions. All team/game IDs below are edition-local, never database IDs.
const T=require('../../editor/tournament.js'),C=require('../../editor/international-circuit.js'),R=require('./representativeSelection.cjs');
const Career=require('./headCoachCareer.cjs');
const Relay=require('./regionalRelay.cjs');
const Identity=require('./representativeIdentity.cjs');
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
function allStar2013Plan(){const m=(id,name,a,b)=>({id:'m'+id,name,a,b,bestOf:3});return {version:1,stages:[{type:'graph',bestOf:3,advance:1,graph:{version:1,name:'Shanghai 2013',entrants:5,final:'m6',schedule:'ready',matches:[m(1,'Opening A','seed:1','seed:2'),m(2,'Opening B','seed:3','seed:4'),m(3,'Last chance','loss:m1','loss:m2'),m(4,'Semifinal A','win:m1','seed:5'),m(5,'Semifinal B','win:m2','win:m3'),m(6,'Grand final','win:m4','win:m5')]}}]};}
function create({year,mode,count,players,clubs,conferences=[],divisions=[],regions,champions,patch,tuning,coaches=[]}){
 const editionMode=mode,variant=mode==='relay2017'?'rift-rivals-2017':mode==='allstar2013'?'all-star-2013':null;
 if(variant==='rift-rivals-2017')mode='relay';if(variant==='all-star-2013')mode='regional';
 if(!Number.isInteger(year)||year<1900||year>9999)throw Error('Invalid exhibition year.');
 const relay=mode==='relay'?Relay.select({players,clubs,divisions,conferences,regions,clubsPerRegion:variant==='rift-rivals-2017'?3:4}):null;
 const historicalAllStar=variant==='all-star-2013';
 if(historicalAllStar&&(!Array.isArray(regions)||regions.length!==5||new Set(regions).size!==5||regions.some(cid=>!Number.isSafeInteger(cid)||cid<0)))throw Error('Choose five distinct regions in NA, China, EU, Korea, SEA order.');
 if(historicalAllStar)count=5;
 const format=relay?null:historicalAllStar?allStar2013Plan():plan(count),eligible=relay?[]:R.select(players,clubs,{mode,reserveCount:2,...(editionMode==='regional'?{allStarYear:year}:{}),...(historicalAllStar?{keys:regions}:{} )}).filter(e=>e.eligible);
 if(!historicalAllStar)eligible.sort((a,b)=>b.strength-a.strength||a.key.localeCompare(b.key));
 if(!relay&&eligible.length<count)throw Error('Only '+eligible.length+' complete representative teams available; choose a smaller field.');
 const byPid=new Map(players.map(p=>[p.pid,p])),names=new Map(conferences.map(c=>[String(c.cid),c.name])),clubNames=new Map(clubs.map(c=>[c.tid,c.region||c.name||c.abbrev]));
 const squads=relay?relay.squads:eligible.slice(0,count).map((e,i)=>({tid:i,key:e.key,name:mode==='regional'?names.get(e.key)||'Region '+e.key:e.key,players:e.starters.map(p=>({...p,club:clubNames.get(p.clubTid)||'Club #'+p.clubTid})),reserves:e.reserves.map(p=>({...p,club:clubNames.get(p.clubTid)||'Club #'+p.clubTid}))}));
 if(mode==='national')for(const s of squads)s.coach=Career.representativeCoach(coaches,{mode,key:s.key,year});
 if(!relay)for(const s of squads)s.identity=Identity.identity(mode,s.name,mode==='regional'?(conferences.find(c=>String(c.cid)===s.key)?.abbrev||s.key):s.key);
 if(relay)for(const side of relay.sides)side.identity=Identity.identity('regional',side.name,conferences.find(c=>c.cid===side.cid)?.abbrev||side.cid);
 const entrants=squads.map(({tid,key,name})=>({tid,key,name,abbrev:name}));
 const lineup=squads.map(s=>({id:s.tid,cid:s.tid,did:s.tid,tier:1,won:0,lost:0,healthRank:15,player:s.players.map(p=>playerInput(byPid.get(p.pid),p)),stat:{...zeros(),ptsQtrs:[0]}}));
 const reserveInputs=Object.fromEntries(squads.filter(s=>s.reserves?.length).map(s=>[s.tid,s.reserves.map(p=>playerInput(byPid.get(p.pid),p))]));
 const champRows=(champions||[]).map(({name,nameReal,hid,role,lane,ratings})=>({name,nameReal,hid,role,lane,ratings:{early:ratings?.early,mid:ratings?.mid,late:ratings?.late,counter:ratings?.counter,synergy:ratings?.synergy}}));
 const champNames=new Set(champRows.map(c=>c.name)),patchRows=(patch||[]).filter(r=>champNames.has(r.champion)&&Number.isInteger(r.cpid)).map(({champion,cpid,rank,role})=>({champion,cpid,rank,role}));
 if(new Set(patchRows.map(r=>r.champion)).size<20)throw Error('At least 20 distinct champions with patch data are required.');
 return copy({version:1,id:editionMode+'-'+year,year,mode,...(variant?{variant}:{}),name:variant==='rift-rivals-2017'?'Rift Rivals 2017 NA–EU rules':historicalAllStar?'All-Star Shanghai 2013 rules':relay?'Rift Rivals-style relay':mode==='national'?'Nations Cup exhibition':'Regional All-Star exhibition',squads,...(relay?{regions:relay.sides}:{}),state:relay?(variant==='rift-rivals-2017'?Relay.state2017():Relay.state()):T.start(format,entrants),matches:[],lineup,reserveInputs,champions:champRows,patch:patchRows,tuning});
}
function pending(event){
 if(!event||event.version!==1)throw Error('Unsupported representative edition.');
 return (event.mode==='relay'?(event.variant==='rift-rivals-2017'?Relay.pending2017(event):Relay.pending(event)):T.pending(event.state)).map((m,i)=>({...m,gid:event.matches.length+i+1}));
}
function seed(event,gid){let h=2166136261;for(const ch of event.id+':'+gid)h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
// Deterministic, edition-local rotation. Never change club rosters or the original call-up list.
function matchLineup(event,team,gid){
 const result=copy(team),s=event.squads.find(s=>s.tid===team.id);
 if(event.mode==='relay'||!s?.reserves?.length||gid<2)return result;
 const candidates=event.reserveInputs?.[team.id]||[],cap=event.mode==='regional'?2:5;
 const games=event.matches.filter(m=>m.homeTid===team.id||m.awayTid===team.id).length;
 // Rotate one reserve every third team appearance, if the active club cap permits.
 if(games%3!==2)return result;
 for(let offset=0;offset<candidates.length;offset++){
  const reserve=candidates[(Math.floor(games/3)+offset)%candidates.length],i=result.player.findIndex(p=>p.pos===reserve.pos);
  if(i<0)continue;
  const slots=s.players.map(p=>p.pid===result.player[i].id?s.reserves.find(q=>q.pid===reserve.id):p);
  if(slots.some(p=>!p))continue;
  const counts=new Map();for(const p of slots)counts.set(p.clubTid,(counts.get(p.clubTid)||0)+1);
  if([...counts.values()].some(n=>n>cap))continue;
  result.player[i]=copy(reserve);break;
 }
 return result;
}
function recordWave(event,results){
 const fixtures=pending(event);
 if(!fixtures.length||!Array.isArray(results)||results.length!==fixtures.length)throw Error('Incomplete representative match wave.');
 const next=copy(event),squads=new Map(event.squads.map(s=>[s.tid,s]));
 const records=fixtures.map((m,i)=>{
  const r=results[i],teams=r?.team;
  if(r?.gid!==m.gid||r.matchFlow?.engineVersion!==3||!['goldDiff10','goldDiff15','goldDiffEnd'].every(k=>Number.isFinite(r.matchFlow[k]))||teams?.length!==2||teams[0].id!==m.homeTid||teams[1].id!==m.awayTid||!([0,1].includes(teams[0].stat?.pts)&&[0,1].includes(teams[1].stat?.pts))||teams[0].stat.pts+teams[1].stat.pts!==1)throw Error('Invalid representative match result.');
  const sides=teams.map(t=>{
   const squad=squads.get(t.id),base=event.lineup?.find(q=>q.id===t.id);
   const expected=base?matchLineup(event,base,m.gid).player.map(p=>({pid:p.id,role:p.pos})):squad.players;
   if(t.player?.length!==5||new Set(t.player.map(p=>p.id)).size!==5||!expected.every(p=>t.player.some(q=>q.id===p.pid&&q.stat?.gs===1&&q.posPlayed===p.role)))throw Error('Representative lineup mismatch.');
   return {tid:t.id,players:expected.map(p=>{const q=t.player.find(q=>q.id===p.pid),s=q.stat;if(!['fg','fga','fgp'].every(k=>Number.isFinite(s[k])&&s[k]>=0))throw Error('Invalid representative player stats.');return {pid:p.pid,role:p.role,kills:s.fg,deaths:s.fga,assists:s.fgp,champion:s.champPicked||null};})};
  });
  return {gid:m.gid,seriesId:m.id,homeTid:m.homeTid,awayTid:m.awayTid,winner:teams.find(t=>t.stat.pts===1).id,minutes:Number.isFinite(r.matchFlow.minutes)?r.matchFlow.minutes:null,sides};
 });
 if(next.mode==='relay'){(next.variant==='rift-rivals-2017'?Relay.record2017:Relay.record)(next,records);next.matches.push(...records);}else for(const r of records){T.record(next.state,r.seriesId,r.winner);next.matches.push(r);}
 if(next.state.finished){delete next.lineup;delete next.reserveInputs;delete next.champions;delete next.patch;delete next.tuning;}
 return next;
}
function activeModular(g){if(g.PHASE&&g.phase!==g.PHASE.MSI)return null;return (Array.isArray(g.studioRepresentativeEvents)?g.studioRepresentativeEvents:[]).find(e=>e?.scheduled&&e.id==='world-cup-'+g.season&&e.year===g.season&&g.seasonSplit==='Winter'&&!e.state?.finished)||null;}
function publicView(event){
 const {lineup,reserveInputs,champions,patch,tuning,state,...rest}=event;
 if(event.skippedReason)return copy({...rest,groups:[],finished:true,champion:null,stage:0,stages:[],stageLabel:null,pending:[],history:[]});
 if(event.variant==='rift-rivals-2017')return copy({...rest,groups:event.regions.map(r=>({name:r.name,rows:r.tids.map(tid=>({tid,w:state.groupWins[tid],l:Math.min(state.wave,6)-state.groupWins[tid]})).sort((a,b)=>b.w-a.w||a.tid-b.tid)})),finished:state.finished,champion:state.finished?state.finalTids[state.winner]:null,winningRegion:state.winner===null?null:event.regions[state.winner].name,relayScore:state.finalScore,stage:state.stageIndex+1,stages:['Cross-region groups','Grand final'],stageLabel:state.stageIndex===0?'Cross-region group stage':'Best-of-five final',pending:pending(event),history:[]});
 if(event.mode==='relay')return copy({...rest,groups:[],finished:state.finished,champion:null,winningRegion:state.winner===null?null:event.regions[state.winner].name,relayScore:state.score,stage:state.stageIndex+1,stages:['Club relay','Tiebreak'],stageLabel:state.stageIndex===0?'Four club matches':'Top-seed decider',pending:pending(event),history:[]});
 const groupStage=state.history.find(h=>h.type==='roundRobin')||(state.plan.stages[state.stageIndex].type==='roundRobin'?state.stage:null);
 const groups=groupStage?(groupStage.groups||[]).map((ids,i)=>({name:'Group '+String.fromCharCode(65+i),rows:T.rank({...groupStage,records:groupStage.groupRecords||groupStage.records},ids).map(({tid,w,l,gw,gl})=>({tid,w,l,gw,gl}))})):[];
 const bracketStages=state.history.filter(h=>h.type==='graph'||h.type==='singleElimination');
 if(!state.finished&&['graph','singleElimination'].includes(state.plan.stages[state.stageIndex].type))bracketStages.push({...state.stage,index:state.stageIndex});
 const seen=new Set(),series=bracketStages.flatMap(h=>[...(h.rounds||[]).flatMap(r=>(r.matches||[]).map(m=>({...m,label:m.graphName||r.label||'Round '+(r.round+1)}))),...(h.current||[]).map(m=>({...m,label:m.graphName||h.label||'Round '+(h.round+1)}))]).filter(m=>{if(seen.has(m.id))return false;seen.add(m.id);return true;}).map(({id,a,b,aWins,bWins,bestOf,winner,label})=>({id,a,b,aWins,bWins,bestOf,winner,label}));
 return copy({...rest,bracketState:state,groups,series,finished:state.finished,champion:state.finished?state.qualified[0]:null,stage:state.stageIndex+1,stages:state.plan.stages.map(s=>s.type),stageLabel:state.stage?.label||null,pending:pending(event),history:state.history});
}
module.exports={plan,create,pending,seed,recordWave,publicView,activeModular,matchLineup};
