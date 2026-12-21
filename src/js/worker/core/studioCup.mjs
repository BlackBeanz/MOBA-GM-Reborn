/* Isolated tournament bridge: actual game sim, separate stats, native phase lifecycle. */
import Economy from '../../common/sustainableFinance.cjs';
import Sharing from '../../common/revenueSharing.cjs';
import Studio from '../../../editor/engine.js';
import {competitionRules} from './modularLifecycle.mjs';
import Live from '../../../editor/live-tournament.js';
import {beginModularWorldCup} from './representativeMatches.mjs';
import {prepareMatchWrites} from './competitionMatches.mjs';
function latest(g){return Live.current(g.studioTournament,g.season,g.seasonSplit);}
export function active(g){const c=latest(g);return c?.position==='pre'&&c.nativeStarted?null:c;}
export function replacesNative(g){return rules(g).replaceNative;}
export function config(g){return Studio.cup(g.studioProject,g.season,g.gameType,g.seasonSplit);}
export async function entrants(g,idb){const teams=await idb.cache.teams.getAll();return Promise.all(teams.map(async t=>{const r=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',`${t.tid},${g.season}`);if(!r)throw Error('Missing season for cup entrant '+t.tid);const suffix=['Winter','Spring','Summer'].includes(g.seasonSplit)?g.seasonSplit:'Summer';const w=r['won'+suffix]??r.won??0,l=r['lost'+suffix]??r.lost??0;const label=Live.conferenceLabel(t,g.confs,g.divs);return {tid:t.tid,cid:t.cid,did:t.did,abbrev:t.abbrev,region:t.region,name:t.name,...(label?{regionCode:label.code,conferenceName:label.name}:{}),winp:w+l?w/(w+l):0};}));}
function rules(g){return competitionRules(g.studioProject,g.season,g.gameType,g.seasonSplit);}
function archiveFor(g){return Live.storeEdition(g.studioCompetitionArchive,g.studioTournament);}
function wave(g){const c=active(g);return c?[c,...(g.studioTournamentPeers||[])]:[];}
function groupRules(g,order,position){const {pre,post}=rules(g);const list=position==='pre'?pre:post,offset=position==='pre'?0:pre.length;const first=list[order-offset];if(!first?.parallelGroup)return [];const result=[];for(let i=order-offset+1;i<list.length&&list[i].parallelGroup===first.parallelGroup;i++)result.push({rule:list[i],order:i+offset});return result;}
export async function preflight(g,idb){
 const {pre,post}=rules(g),cs=[...pre,...post];if(!cs.length)return;const teams=await entrants(g,idb),earlier=new Map();
 for(const [order,c] of cs.entries()){
  const state=Live.preflight(c,teams,{year:g.season,split:g.seasonSplit,archive:archiveFor(g),order},earlier);
  const stages=state.plan.stages;earlier.set(Live.identity(c),{type:stages.at(-1).type,entrants:state.teams.length,finalEntrants:stages.length===1?state.teams.length:stages.at(-2).advance});
 }
}
async function launch(g,idb,season,league,rule,order,position,flush=true){
 const archive=archiveFor(g),teams=await entrants(g,idb),cup=Live.create(rule,teams,g.season,g.seasonSplit,archive,order,position);
 const movement=Studio.select(g.studioProject,g.season,g.gameType)?.leagueDesign?.movement||[];
 const validatePromotion=c=>{const m=movement.find(r=>r.competitionId===Live.identity(c));if(!m)return;const entrants=c.state.teams;if(entrants.length!==2*m.slots||entrants.filter(t=>t.did===m.upper).length!==m.slots||entrants.filter(t=>t.did===m.lower).length!==m.slots)throw Error('Promotion event requires equal qualified upper and lower division entrants');};
 validatePromotion(cup);
 if(position==='replacement')cup.replacesNative=true;
 const peers=groupRules(g,order,position).map(r=>Live.create(r.rule,teams,g.season,g.seasonSplit,archive,r.order,position));
 peers.forEach(validatePromotion);
 const all=[cup,...peers];if(g.studioProject?.matchEngineVersion===3)for(const c of all){c.awardVersion=2;if(c.prizes===undefined&&!movement.some(m=>m.competitionId===Live.identity(c)))c.studioDefaultPrizeEligible=true;}
 const ids=all.flatMap(c=>c.state.teams.map(t=>t.tid));if(new Set(ids).size!==ids.length)throw Error('Concurrent entrant pools overlap');
 await season.setSchedule(Live.groupFixtures(all));await league.setGameAttributes({studioTournament:cup,studioTournamentPeers:peers,studioCompetitionArchive:archive});if(flush)await idb.cache.flush();return false;
}
// Called during native playoff initialization, after bracket setup but before any native playoff match.
// Phase.finalize flushes the first pre-cup checkpoint with the phase change.
export async function startPre(g,idb,season,league){const {pre,post,replaceNative}=rules(g);if(pre.length)return launch(g,idb,season,league,pre[0],0,'pre',false);if(replaceNative)return launch(g,idb,season,league,post[0],0,'replacement',false);return season.newSchedulePlayoffsDay();}
async function nativeDay(g,idb,season,league,pre,post){if(replacesNative(g))return launch(g,idb,season,league,post[0],pre.length,'replacement');const over=await season.newSchedulePlayoffsDay();if(!over)return false;return post.length?launch(g,idb,season,league,post[0],pre.length,'post'):true;}
export async function scheduleDay(g,idb,season,league){
 const c=active(g),{pre,post}=rules(g);if(c){if(!c.state.finished){await season.setSchedule(Live.groupFixtures(wave(g)));return false;}
  const next=(c.order??0)+1;if(c.position==='pre'){
   if(pre[next])return launch(g,idb,season,league,pre[next],next,'pre');
   if(replacesNative(g))return launch(g,idb,season,league,post[0],pre.length,'replacement');
   // Checkpoint native schedule and the consumed pre-cup marker together. No cup stats reach the native bracket.
   const over=await season.newSchedulePlayoffsDay();await league.setGameAttributes({studioTournament:{...c,nativeStarted:true},studioTournamentPeers:[]});await idb.cache.flush();
   if(!over)return false;return post.length?launch(g,idb,season,league,post[0],pre.length,'post'):true;
  }
  return post[next-pre.length]?launch(g,idb,season,league,post[next-pre.length],next,'post'):beginModularWorldCup(g,idb,league);
 }
 return nativeDay(g,idb,season,league,pre,post);
}
async function prizeDeltas(g,idb,next){
 const policy=Economy.active(g)?Sharing.policy(next.state.teams,await idb.cache.teams.getAll(),next.prestige):null;
 if(next.studioDefaultPrizeEligible&&next.prizes===undefined){
  const prizes=Economy.defaultPrizes(next.prestige,Live.placements(next).length,policy);
  if(prizes)next.prizes=prizes;
 }
 const payments=Live.prizePayments(next);if(!payments.length)return [];
 if((g.studioCareerLedger||[]).some(e=>Live.editionKey(e)===Live.editionKey(next)))throw Error('Competition already settled');
 const {direct,shared}=Sharing.distribute(payments,policy);
 next.prizePayments=direct;
 if(shared.length)next.revenueSharePayments=shared;
 return direct.map(p=>({...p,year:next.year,shared:0})).concat(shared.map(p=>({...p,year:next.year,shared:p.amount})));
}
// Revenue sharing can pay the same club from multiple concurrent editions.
async function prizeRows(g,idb,cups){
 const byKey=new Map();
 for(const c of cups)for(const p of await prizeDeltas(g,idb,c)){
  const key=p.tid+','+p.year,old=byKey.get(key)||{tid:p.tid,amount:0,shared:0};
  old.amount+=p.amount;old.shared+=p.shared;byKey.set(key,old);
 }
 return Promise.all([...byKey].map(async ([key,p])=>{
  const row=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',key);
  if(!row||!Number.isFinite(row.cash)||!Number.isFinite(row.studioPrizeMoney??0)||!Number.isFinite(row.studioRevenueShare??0))throw Error('Invalid team finance row for prize '+p.tid);
  return {...row,cash:row.cash+p.amount,studioPrizeMoney:(row.studioPrizeMoney??0)+p.amount,studioRevenueShare:(row.studioRevenueShare??0)+p.shared};
 }));
}
export async function settlePrizes(g,idb,next){for(const row of await prizeRows(g,idb,[next]))await idb.cache.teamSeasons.put(row);}
export async function saveDay(g,idb,season,league,results,captureMatches=false,updateHealth=async()=>{}){
 const cups=wave(g);if(!cups.length||cups.every(c=>c.state.finished))throw Error('No active Studio cup');
 const pending=cups.filter(c=>!c.state.finished),owners=new Map();for(const c of pending)for(const [a,b] of Live.fixtures(c)){const k=`${a}:${b}`;if(owners.has(k))throw Error('Duplicate concurrent fixture');owners.set(k,c);}
 Live.groupFixtures(cups);const batches=new Map(pending.map(c=>[c,[]]));for(const r of results){const [a,b]=r.team||[],c=owners.get(`${a?.id}:${b?.id}`);if(!c)throw Error('Unexpected concurrent result');batches.get(c).push(r);}
 const next=cups.map(c=>c.state.finished?c:Live.recordBatch(c,batches.get(c))),completed=next.filter((c,i)=>c.state.finished&&!cups[i].state.finished);
 // Validate all recipients before writes; aggregate overlapping revenue shares.
 const payments=await prizeRows(g,idb,completed);
 const matches=captureMatches?await prepareMatchWrites(idb.cache,pending,batches):[];
 // Persist compact coverage even when users later delete detailed box scores.
 if(captureMatches){
  const coverage=new Map();for(const row of matches){const k=row.competition.editionKey,v=coverage.get(k)||{capturedGames:0,starterKdaGames:0};v.capturedGames++;v.starterKdaGames+=Number(row.coverage.starterKda);coverage.set(k,v);}
  for(const c of next){const v=coverage.get(Live.editionKey(c));if(!v)continue;const old=c.matchCapture||{};c.matchCapture={version:1,capturedGames:(old.capturedGames||0)+v.capturedGames,starterKdaGames:(old.starterKdaGames||0)+v.starterKdaGames};}
 }
 for(const row of matches)await idb.cache.games.add(row);
 for(const row of payments)await idb.cache.teamSeasons.put(row);
 let archive=g.studioCompetitionArchive,ledger=g.studioCareerLedger,history=g.studioTournamentHistory;
 for(const c of completed){ledger=Live.careerLedger(ledger,archive,c,history);history=Live.archive(history,c);archive=Live.storeEdition(archive,c);}
 const sorted=next.slice().sort((a,b)=>(a.order??0)-(b.order??0));const primary=sorted.find(c=>!c.state.finished)||sorted.at(-1),peers=sorted.filter(c=>c!==primary);
 const attrs={studioTournament:primary,studioTournamentPeers:peers};if(completed.length)Object.assign(attrs,{studioCareerLedger:ledger,studioTournamentHistory:history,studioCompetitionArchive:archive});
 await season.setSchedule(Live.groupFixtures(sorted));await league.setGameAttributes(attrs);await updateHealth();await idb.cache.flush();
 if(primary.state.finished){const {pre,post}=rules(g);if(primary.position==='pre'||post[(primary.order??0)+1-pre.length])return scheduleDay(g,idb,season,league);
  return beginModularWorldCup(g,idb,league);}return primary.state.finished;
}
// Build a transient toast from the pre-matchday edition, even when saving
// the result launches a successor event or changes the primary competition.
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function managedResultNotices(g,results,leagueUrl){
 const cups=wave(g),notices=[];
 for(const r of results){
  const [a,b]=r.team||[];
  if(!a||!b||![a.id,b.id].includes(g.userTid))continue;
  const cup=cups.find(c=>!c.state.finished&&Live.fixtures(c).some(([x,y])=>x===a.id&&y===b.id));
  if(!cup||!Number.isFinite(a.stat?.pts)||!Number.isFinite(b.stat?.pts)||a.stat.pts===b.stat.pts)continue;
  const own=a.id===g.userTid?a:b,opp=own===a?b:a,won=own.stat.pts>opp.stat.pts;
  const club=cup.state.teams.find(t=>t.tid===opp.id),abbrev=g.teamAbbrevsCache?.[g.userTid]||cup.state.teams.find(t=>t.tid===g.userTid)?.abbrev;
  const url=escapeHTML(leagueUrl(['game_log',abbrev,cup.year,r.gid]));
  const score=[won?own:opp,won?opp:own].map(t=>t.stat.pf);
  const label=score.every(Number.isFinite)?score.join('-'):'Match report';
  notices.push({type:won?'gameWon':'gameLost',text:`<span style="color: ${won?'green':'red'}; font-weight: bold; padding-right: 3px">${won?'W':'L'}</span> <a href="${url}">${escapeHTML(label)}</a> Your team ${won?'defeated':'lost to'} ${escapeHTML(club?.region||club?.name||g.teamRegionsCache?.[opp.id]||'Club #'+opp.id)} · ${escapeHTML(cup.name)}.`,saveToDb:false,tids:[a.id,b.id]});
 }
 return notices;
}
export {Live};
