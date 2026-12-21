import Board from '../../common/boardGovernance.cjs';
import Finance from '../../common/financePresentation.cjs';
import Live from '../../../editor/live-tournament.js';
import {regionalStarterOverride} from './tradeValuation.mjs';
import {projectRoster,matchReadiness,organizationSettings} from './organizationStrategy.mjs';
const roles=['TOP','JGL','MID','ADC','SUP'];
const active=g=>g.studioProject?.matchEngineVersion===3;
const young=(p,year)=>Number.isFinite(p?.born?.year)&&year-p.born.year<=23;
const youth=(roster,year)=>roster.filter(p=>young(p,year)).length;
const cashMargin=row=>{const f=Finance.seasonRow(row);return Number.isFinite(f?.profit)&&Number.isFinite(f?.revenue)&&f.revenue>0?f.profit/f.revenue:null;};
export async function snapshot(g,idb,partial=false){
 const clubs=await idb.cache.teams.getAll(),club=clubs.find(t=>t.tid===g.userTid);if(!club)throw Error('Board club not found');
 const peers=clubs.filter(t=>t.did===club.did),group=peers.length>1?peers:clubs.filter(t=>t.cid===club.cid);
 const all=await idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),rosters=new Map();
 for(const p of all){const list=rosters.get(p.tid)||[];list.push(p);rosters.set(p.tid,list);}
 const released=await idb.cache.releasedPlayers.getAll();
 const rows=group.map(t=>{const roster=rosters.get(t.tid)||[],settings={...organizationSettings(t,g),region:t.country,regionalRestrictions:g.regionalRestrictions,localStarterOverride:regionalStarterOverride(g.studioRegionalPolicyEras,t.country,g.season)},lineup=projectRoster(roster,settings,false).starters;
 return {tid:t.tid,strength:lineup.reduce((n,p,i)=>n+matchReadiness(p,roles[i]),0)/5,payroll:[...roster,...released.filter(p=>p.tid===t.tid)].reduce((n,p)=>n+(Number.isFinite(p.contract?.amount)?p.contract.amount:0),0)};});
 const me=rows.find(t=>t.tid===club.tid),others=rows.filter(t=>t.tid!==club.tid),mean=key=>others.length?others.reduce((n,p)=>n+p[key],0)/others.length:me[key];
 const div=(g.divs||[]).find(d=>d.did===club.did),prior=Live.reputation((g.studioCareerLedger||[]).filter(e=>e.year<g.season),g.season).find(t=>t.tid===club.tid)?.score||0;
 return Board.objective({tid:club.tid,year:g.season,division:div?.name||'Regional league',tier:div?.studioTier||1,strength:me.strength,peerStrength:mean('strength'),payroll:me.payroll,peerPayroll:mean('payroll'),reputation:prior,strategy:club.strategy,youth:youth(rosters.get(club.tid)||[],g.season),partial});
}
const pct=n=>Number.isFinite(n)?Math.round(n*100)+'%':'Not recorded';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function objectives(o){return '<p><strong>Mandate:</strong> '+Board.labels[o.mandate]+' · '+esc(o.division)+' (tier '+o.tier+')</p><p>Target win rate: '+pct(o.winTarget)+' · Financial margin: '+pct(o.marginTarget)+' or better · At least '+o.youthTarget+' rostered players aged 23 or under.</p>';}
async function message(idb,g,state,kind,options){
 if(options.silent)return;
 const key=['board',state.tid,g.season,kind].join(':'),existing=await idb.getCopies.messages({limit:50});if(existing.some(m=>m.reportKey===key))return;
 const review=state.reviews.find(r=>r.year===g.season),text=kind==='mandate'?objectives(state.objective)+'<p>Objectives are fixed for this season. Board confidence: '+state.confidence+'/100.</p>':objectives(review.objective)+'<p>Actual win rate: '+pct(review.actual.winRate)+' · Financial margin: '+pct(review.actual.margin)+' · Young rostered players: '+(review.actual.youth??'Not recorded')+'.</p><p>Review score: '+(review.score??'Not recorded')+' · Confidence: '+review.confidence+'/100 ('+Board.security(review.confidence)+'). '+(review.provisional?'This review is informational because the season baseline or results were incomplete.':review.dismissed?'The board has terminated your appointment. <a href="'+options.url(['new_team'])+'">Review available positions</a>.':review.delta<0?'Performance fell below expectations.':'Review complete.')+'</p>';
 await idb.cache.messages.add({read:false,requiresRead:!!review?.dismissed,from:'Organization board',year:g.season,category:'owner',subject:kind==='mandate'?'Season objectives':review.dismissed?'Board decision: appointment terminated':'Annual board review',reportKey:key,text});
}
export async function beginBoard(g,idb,league,options={}){
 if(!active(g))return null;
 const existing=g.studioBoard;
 if(Board.validState(existing,g.userTid)&&existing.objective?.year===g.season){await message(idb,g,existing,'mandate',options);return existing;}
 const state=Board.begin(existing,await snapshot(g,idb,!!options.partial));
 await league.setGameAttributes({studioBoard:state,showFirstOwnerMessage:false});await message(idb,g,state,'mandate',options);return state;
}
export async function boardAssessment(g,idb,state){
 const completed=state.reviews.find(r=>r.year===g.season);
 if(completed)return completed;
 const row=await idb.cache.teamSeasons.indexGet('teamSeasonsBySeasonTid',g.season+','+g.userTid),roster=await idb.cache.players.indexGetAll('playersByTid',g.userTid);
 const ledger=Live.careerLedger(g.studioCareerLedger,g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory);
 return Board.evaluate(state.objective,{record:Board.record(row),competition:Board.competition(ledger,g.season,g.userTid),margin:cashMargin(row),youth:youth(roster,g.season)});
}
export async function reviewBoard(g,idb,league,options={}){
 if(!active(g))return null;
 let state=g.studioBoard;if(!Board.validState(state,g.userTid)||state.objective?.year!==g.season){state=Board.begin(state,await snapshot(g,idb,true));}
 const assessed=await boardAssessment(g,idb,state);
 const protectedJob=options.silent||g.godMode||g.season<g.gracePeriodEnd||(g.userTids||[]).length!==1;
 const next=Board.finish(state,assessed,{protectedJob});
 const review=next.reviews.find(r=>r.year===g.season);
 // Keep compatibility fields available to old views, but never use them to dismiss V3 managers.
 const mood=Object.fromEntries([['wins','competition'],['playoffs','competition'],['money','finance']].map(([k,s])=>[k,review.scores[s]==null?0:(review.scores[s]-50)/50]));
 await league.setGameAttributes({studioBoard:next,ownerMood:mood,...(review.dismissed?{gameOver:true,showFirstOwnerMessage:true}:{})});
 await message(idb,g,next,'review',options);return next;
}
