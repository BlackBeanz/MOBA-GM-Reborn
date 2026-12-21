/* Match-level evidence for modular competitions. Legacy games store, no native stat writes. */
import T from '../../../editor/tournament.js';
import Live from '../../../editor/live-tournament.js';
import {compactDraft} from './fastData.mjs';

const num=n=>typeof n==='number'&&Number.isFinite(n);
const str=s=>typeof s==='string';
const clone=x=>JSON.parse(JSON.stringify(x));
const fields=(obj,keys)=>Object.fromEntries(keys.filter(k=>num(obj?.[k])||str(obj?.[k])).map(k=>[k,obj[k]]));
// Keep observed scalar stats (including champion IDs) and objective counts, not simulation internals.
function stats(stat={}){
 const out=Object.fromEntries(Object.entries(stat||{}).filter(([k,v])=>num(v)||str(v)));
 if(Array.isArray(stat?.ptsQtrs)&&stat.ptsQtrs.every(num))out.ptsQtrs=stat.ptsQtrs.slice();
 return out;
}
function side(t,club){
 const players=(Array.isArray(t.player)?t.player:[]).filter(p=>Number.isInteger(p?.id)).map(p=>({
  ...stats(p.stat),pid:p.id,...fields(p,['name','userID']),
  ...(str(p.posPlayed)&&p.stat?.gs===1?{pos:p.posPlayed}:str(p.pos)?{pos:p.pos}:{}),
 }));
 return {...stats(t.stat),tid:t.id,...fields(club,['abbrev','region','name','regionCode','conferenceName','cid','did']),players,
  ...(Array.isArray(t.ban)?{ban:t.ban.filter(b=>str(b?.ban)).map(b=>({ban:b.ban}))}:{})};
}
export function matchKey(cup,seriesId,gameNumber){return JSON.stringify([Live.editionKey(cup),cup.state.stageIndex,seriesId,gameNumber]);}
export function buildMatchRecords(cup,results){
 const state=cup.state,pending=new Map(T.pending(state).map(m=>[`${m.homeTid}:${m.awayTid}`,m]));
 const clubs=new Map(state.teams.map(t=>[t.tid,t])),gids=new Set();
 if(results.length!==pending.size||!pending.size)throw Error('Incomplete match capture batch');
 return results.map(r=>{
  const [a,b]=r.team||[],pair=`${a?.id}:${b?.id}`,m=pending.get(pair);
  if(r.team?.length!==2||!m||!Number.isSafeInteger(r.gid)||r.gid<0||gids.has(r.gid)||!num(a.stat?.pts)||!num(b.stat?.pts)||a.stat.pts===b.stat.pts)throw Error('Invalid or duplicate match capture result');
  gids.add(r.gid);pending.delete(pair);
  const actual=state.stage.current.find(s=>s.id===m.id),gameNumber=m.score[0]+m.score[1]+1;
  const teams=[side(a,clubs.get(a.id)),side(b,clubs.get(b.id))],winner=a.stat.pts>b.stat.pts?0:1;
  const starters=r.team.flatMap(t=>(Array.isArray(t.player)?t.player:[]).filter(p=>p?.stat?.gs===1));
  const complete=starters.length===10&&r.team.every(t=>(Array.isArray(t.player)?t.player:[]).filter(p=>p?.stat?.gs===1).length===5)&&new Set(starters.map(p=>p.id)).size===10&&starters.every(p=>Number.isInteger(p.id)&&[p.stat.fg,p.stat.fga,p.stat.fgp].every(v=>num(v)&&v>=0));
  const competition={version:1,key:matchKey(cup,m.id,gameNumber),editionKey:Live.editionKey(cup),competitionId:Live.identity(cup),name:cup.name,stageIndex:state.stageIndex,stageType:state.plan.stages[state.stageIndex].type,round:state.stage.round,seriesId:m.id,gameNumber,bestOf:m.bestOf,...(str(state.stage.label)?{roundLabel:state.stage.label}:{}),...fields(actual,['graphId','graphName','label']),...(actual?.tiebreaker?{tiebreaker:true}:{}),...(actual?.graphReset?{reset:true}:{})};
  const summary=t=>({tid:t.tid,...fields(t,['pts','pf','abbrev','region','name','regionCode'])});
  const record={gid:r.gid,season:cup.year,seasonSplit:cup.split,playoffs:true,playoffType:cup.name,competition,coverage:{starterKda:complete},teams,won:summary(teams[winner]),lost:summary(teams[1-winner]),...fields(r,['overtimes'])};
  const drafted=a.draft?.champions?.drafted;
  if(Array.isArray(drafted)&&drafted.every(d=>d&&d.draft&&typeof d.draft==='object'))record.draft=compactDraft(drafted);
  if(r.matchFlow&&typeof r.matchFlow==='object')record.matchFlow=fields(r.matchFlow,['early','mid','late','minutes','engineVersion','playerIdentityVersion','buildId','goldDiff10','goldDiff15','goldDiffEnd','statScale','killRate','farmRate','durationScale','volatility','objectiveRate']);
  return clone(record);
 });
}
// Verify actual schedule gid, not only the oriented matchup. Prevent replaying a BO series game.
export async function prepareMatchWrites(cache,cups,batches){
 const schedule=await cache.schedule.getAll(),byPair=new Map(schedule.map(g=>[`${g.homeTid}:${g.awayTid}`,g.gid]));
 const rows=cups.flatMap(c=>buildMatchRecords(c,batches.get(c))),ids=new Set();
 if(rows.length!==schedule.length)throw Error('Match capture does not match scheduled game count');
 for(const r of rows){
  if(ids.has(r.gid)||byPair.get(`${r.teams[0].tid}:${r.teams[1].tid}`)!==r.gid||await cache.games.get(r.gid))throw Error('Stale or duplicate scheduled game ID '+r.gid);
  ids.add(r.gid);
 }
 return rows;
}
