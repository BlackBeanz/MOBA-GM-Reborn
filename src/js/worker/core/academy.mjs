import FamilyAI from '../../common/organizationAcademyAI.cjs';
import Academy from '../../common/academyAffiliations.cjs';
import {clubBudget} from './sustainableFinance.mjs';
import {matchReadiness} from './organizationStrategy.mjs';
import {regionalStarterOverride} from './management.mjs';

export function assignmentWindow(g){
 return g.phase===g.PHASE.PRESEASON || g.phase===g.PHASE.FREE_AGENCY ||
  (g.studioProject?.modularOnly===true&&g.phase===g.PHASE.MIDSEASON&&['Spring','Summer'].includes(g.seasonSplit));
}

async function context(g,idb,team,club,roster){
 const [record,payroll]=await Promise.all([
  idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',club.tid+','+g.season),
  team.getPayroll(club.tid),
 ]);
 const region=g.teamCountryCache?.[club.tid]??club.country;
 const override=regionalStarterOverride(g.studioRegionalPolicyEras,region,g.season);
 return {minimum:Math.max(5,g.minRosterSize||5),maximum:g.maxRosterSize||10,
  budget:clubBudget(g,club,record),minContract:g.minContract||15000,cap:Number.isFinite(g.salaryCap)?g.salaryCap:Infinity,
  deadPayroll:Math.max(0,payroll[0]-roster.reduce((s,p)=>s+(p.contract?.amount||0),0)),
  region,birthRegion:override!=null,localMinimum:g.regionalRestrictions?Math.max(0,Math.min(5,override??g.importRestriction??3)):0};
}

async function pair(g,idb,team,a,b){
 const [from,to]=await Promise.all([a,b].map(t=>idb.cache.players.indexGetAll('playersByTid',t.tid)));
 const [ctxA,ctxB]=await Promise.all([context(g,idb,team,a,from),context(g,idb,team,b,to)]);
 return {from,to,ctxA,ctxB};
}

// The existing atomic roster batch is also used for internal assignments;
// this does not call the trade market or change contract terms.
export async function moveAssignment({g,idb,team,player,helpers,lock,logEvent},fromTid,toTid,pid,swapPid,{automatic=false}={}){
 if(!assignmentWindow(g)||g.gameOver)throw Error('Academy assignments are available in preseason, between splits and free agency');
 if(!automatic&&(lock.get('gameSim')||lock.get('newPhase')))throw Error('Stop simulation before changing academy assignments');
 if(![fromTid,toTid,pid].every(Number.isSafeInteger)||(swapPid!=null&&!Number.isSafeInteger(swapPid)))throw Error('Invalid academy assignment IDs');
 const stamp=[g.lid,g.season,g.phase,g.seasonSplit,g.userTid];
 const clubs=await idb.cache.teams.getAll(),byTid=Academy.index(clubs),a=byTid.get(fromTid),b=byTid.get(toTid);
 if(!Academy.linked(a,b))throw Error('Teams do not share a parent–academy relationship');
 if(!automatic&&!Academy.controlled(a,g.userTids||[g.userTid]))throw Error('Only the parent organization can assign these players');
 const {from,to,ctxA,ctxB}=await pair(g,idb,team,a,b);
 const moves=Academy.planMove(a,b,from,to,pid,swapPid,ctxA,ctxB,{repair:true});
 const originals=moves.map(m=>from.concat(to).find(p=>p.pid===m.pid));
 const staged=[],stats=[];
 for(let i=0;i<moves.length;i++){
  const p=helpers.deepCopy(originals[i]);
  p.tid=moves[i].tid;p.ptModifier=1;
  p.rosterOrder=(p.tid===fromTid?from:to).length;
  if(g.phase!==g.PHASE.FREE_AGENCY){
   // Match game.js's latest-stat-row contract, including a reversed move.
   const previous=await idb.cache.playerStats.indexGet('playerStatsByPid',p.pid);
   if(!previous||previous.tid!==p.tid||previous.season!==g.season||previous.seasonSplit!==g.seasonSplit||previous.playoffs)stats.push(await player.addStatsRow(p,false,true));
  }
  staged.push(p);
 }
 // Check that neither the rosters nor phase changed while rows were staged.
 const latest=await pair(g,idb,team,a,b);
 const same=(x,y)=>x.length===y.length&&x.every(p=>y.includes(p));
 if(!same(from,latest.from)||!same(to,latest.to))throw Error('Roster changed while preparing assignment');
 Academy.planMove(a,b,latest.from,latest.to,pid,swapPid,latest.ctxA,latest.ctxB,{repair:true});
 const guard=()=>stamp.every((v,i)=>v===[g.lid,g.season,g.phase,g.seasonSplit,g.userTid][i])&&assignmentWindow(g)&&!g.gameOver&&(automatic||(!lock.get('gameSim')&&!lock.get('newPhase')&&Academy.controlled(a,g.userTids||[g.userTid])));
 await idb.cache.commitTradeBatch(staged,stats,[],originals,[],guard);
 await team.rosterAutoSort(fromTid);await team.rosterAutoSort(toTid);
 if(logEvent)logEvent({type:'trade',text:'Internal academy assignment: '+staged.length+' player'+(staged.length===1?'':'s')+' moved between '+'team '+a.tid+' and team '+b.tid+'.',showNotification:false,pids:moves.map(m=>m.pid),tids:[fromTid,toTid]});
 return moves;
}

export async function reviewAcademies(deps,{autoplay=false}={}){
 const {g,idb,team}=deps;
 if(!assignmentWindow(g)||g.gameOver)return [];
 const clubs=await idb.cache.teams.getAll(),byTid=Academy.index(clubs),results=[];
 // Parent-level review: choose the highest utility assignment across all children.
 // Bounded to five moves per organization; no player may move twice in this review.
 for(const group of FamilyAI.groups(clubs).filter(ids=>ids.length>1)){
  const parent=byTid.get(group[0]);
  if(!autoplay&&Academy.controlled(parent,g.userTids||[g.userTid]))continue;
  const used=new Set(),diagnostics={},accepted=[];
  for(let round=0;round<5;round++){
   let best=null;
   for(const tid of group.slice(1)){
    const child=byTid.get(tid),{from,to,ctxA,ctxB}=await pair(g,idb,team,parent,child);
    const choice=FamilyAI.bestAssignment(parent,child,from,to,ctxA,ctxB,matchReadiness,g.season,used,{repair:true,diagnostics});
    if(choice&&(!best||choice.value>best.value))best=choice;
   }
   if(!best)break;
   const moves=await moveAssignment(deps,best.fromTid,best.toTid,best.pid,best.swapPid,{automatic:true});
   for(const m of moves)used.add(m.pid);
   results.push(...moves);accepted.push({fromTid:best.fromTid,toTid:best.toTid,pid:best.pid,swapPid:best.swapPid,value:Math.round(best.value*10)/10});
  }
  // Keep only the latest review and bounded cumulative counters; no rejected-candidate event spam.
  const fresh=await idb.cache.teams.get(parent.tid),previous=fresh.studioAcademyReview?.season===g.season?fresh.studioAcademyReview:null;
  const totals={...previous?.totals};for(const [key,n] of Object.entries(diagnostics))totals[key]=(totals[key]||0)+n;
  fresh.studioAcademyReview={version:1,season:g.season,split:g.seasonSplit,phase:g.phase,daysLeft:g.daysLeft,reviews:(previous?.reviews||0)+1,assignments:(previous?.assignments||0)+accepted.length,accepted:((previous?.accepted||[]).concat(accepted)).slice(-20),last:diagnostics,totals};
  await idb.cache.teams.put(fresh);
 }
 return results;
}
