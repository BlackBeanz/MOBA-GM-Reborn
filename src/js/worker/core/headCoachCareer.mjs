import Career from '../../common/headCoachCareer.cjs';
import Board from '../../common/boardGovernance.cjs';
import Finance from '../../common/financePresentation.cjs';
import Live from '../../../editor/live-tournament.js';
import {organizationSettings,projectRoster,matchReadiness} from './organizationStrategy.mjs';
import {regionalStarterOverride} from './management.mjs';
const roles=['TOP','JGL','MID','ADC','SUP'];
const youth=(roster,year)=>roster.filter(p=>Number.isFinite(p.born?.year)&&year-p.born.year<=23).length;
const copy=v=>JSON.parse(JSON.stringify(v));
async function context(g,idb){
 const [clubs,players,released]=await Promise.all([idb.cache.teams.getAll(),idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),idb.cache.releasedPlayers.getAll()]);
 const rosters=new Map();for(const p of players){const r=rosters.get(p.tid)||[];r.push(p);rosters.set(p.tid,r);}
 const rows=await Promise.all(clubs.map(async club=>{const roster=rosters.get(club.tid)||[],s={...organizationSettings(club,g),region:club.country,regionalRestrictions:g.regionalRestrictions,localStarterOverride:regionalStarterOverride(g.studioRegionalPolicyEras,club.country,g.season)},lineup=projectRoster(roster,s,false).starters;
 return {club,roster,strength:lineup.reduce((n,p,i)=>n+matchReadiness(p,roles[i]),0)/5,payroll:[...roster,...released.filter(p=>p.tid===club.tid)].reduce((n,p)=>n+(Number.isFinite(p.contract?.amount)?p.contract.amount:0),0),record:await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',club.tid+','+g.season)};}));
 const prior=new Map(Live.reputation((g.studioCareerLedger||[]).filter(e=>e.year<g.season),g.season).map(r=>[r.tid,r.score]));
 return {rows,players,objective(r,partial=false){let peers=rows.filter(q=>q.club.did===r.club.did&&q.club.tid!==r.club.tid);if(!peers.length)peers=rows.filter(q=>q.club.cid===r.club.cid&&q.club.tid!==r.club.tid);const mean=k=>peers.length?peers.reduce((n,q)=>n+q[k],0)/peers.length:r[k],d=(g.divs||[]).find(d=>d.did===r.club.did);
 return {...Board.objective({tid:r.club.tid,year:g.season,division:d?.name||'Regional league',tier:d?.studioTier||1,strength:r.strength,peerStrength:mean('strength'),payroll:r.payroll,peerPayroll:mean('payroll'),reputation:prior.get(r.club.tid)||0,strategy:r.club.strategy,youth:youth(r.roster,g.season),partial}),cashStart:Finance.seasonRow(r.record)?.cash??null,payrollStart:r.payroll/1000};}};
}
function pool(g){return g.studioCoachCareer?.version===1&&Array.isArray(g.studioCoachCareer.coaches)?copy(g.studioCoachCareer.coaches):[];}
function generated(coaches,players,region,year,tid){
 let n=0,id;do{id='g:'+year+':'+tid+':'+n++;}while(coaches.some(c=>c.id===id));
 const local=players.filter(p=>p.born?.loc===region&&p.firstName&&p.lastName),names=local.length?local:players.filter(p=>p.firstName&&p.lastName);
 const used=new Set(coaches.map(c=>c.name));
 let name;
 for(let attempt=0;attempt<64;attempt++){
  const a=names[Career.hash(id,'first',attempt)%names.length],b=names[Career.hash(id,'last',attempt)%names.length];
  if(a&&b&&!used.has(a.firstName+' '+b.lastName)){name=a.firstName+' '+b.lastName;break;}
 }
 if(!name){name='Coach '+id.slice(2);while(used.has(name))name+='-';}
 return Career.candidate({id,name,region,year,age:29+Career.hash(id,'age')%18});
}
async function save(g,idb,league,coaches,rows){
 await league.setGameAttributes({studioCoachCareer:{version:1,coaches}});
 for(const r of rows){const c=coaches.find(x=>x.tid===r.club.tid),policy=Career.policy(c,c?.board?.objective||c?.interimObjective);if(JSON.stringify(r.club.studioHeadCoachPolicy??null)!==JSON.stringify(policy)){r.club.studioHeadCoachPolicy=policy;await idb.cache.teams.put(r.club);}}
}
export async function startCoachSeason(g,idb,league,retiredTid,{partial=false,offseason=false,notice=()=>{}}={}){
 if(!Career.active(g))return;
 const {rows,players,objective}=await context(g,idb),coaches=pool(g),users=new Set(g.userTids||[g.userTid]),year=g.season+Number(offseason);
 for(let i=0;i<coaches.length;i++)if(coaches[i].tid!=null&&(users.has(coaches[i].tid)||!rows.some(r=>r.club.tid===coaches[i].tid)))coaches[i]=Career.leave(coaches[i],g.season,'club change');
 for(let i=0;i<coaches.length;i++)if(Career.retirementEligible(coaches[i],year))coaches[i]=Career.retireCoach(coaches[i],year);
 const existing=new Set(coaches.map(c=>c.id)),retired=await idb.getCopies.players({retired:true});
 // Only genuinely retired players with professional experience; no duplicate identities.
 for(const p of retired.filter(p=>p.retiredYear!=null).sort((a,b)=>(b.retiredYear||0)-(a.retiredYear||0)||a.pid-b.pid)){const c=Career.fromPlayer(p,g.season);if(c&&g.season-c.bornYear<70&&!existing.has(c.id)&&coaches.filter(x=>x.tid==null&&x.retiredYear==null&&x.origin==='Former player').length<rows.length*2){coaches.push(c);existing.add(c.id);}}
 // Keep a small regional pool even when all clubs are staffed. This gives
 // boards competing candidates and lets former coaches return to employment.
 const regions=new Map();for(const r of rows)if(!users.has(r.club.tid)){const region=r.club.country;const list=regions.get(region)||[];list.push(r.club.tid);regions.set(region,list);}
 const replenish=()=>{
 for(const [region,tids] of regions){
  const target=Math.max(2,Math.ceil(tids.length/2)),available=()=>coaches.filter(c=>c.tid==null&&c.retiredYear==null&&c.region===region&&c.availableYear<=year&&year-c.bornYear<70).length;
  for(let n=available();n<target;n++)coaches.push(generated(coaches,players,region,year,tids[n%tids.length]));
 }
 };
 replenish();
 for(const r of rows){const tid=r.club.tid;if(users.has(tid))continue;const o={...objective(r,partial),year};let i=coaches.findIndex(c=>c.tid===tid);
 if(i>=0){const c=coaches[i];if(!c.contract)coaches[i]=Career.renew(c,year,o.tier);else if(c.contract.end<year){const last=c.reviews.at(-1);if(!last||last.provisional||last.score>=50)coaches[i]=Career.renew(c,year,o.tier);else {coaches[i]=Career.leave(c,year-1,'contract expired');i=-1;}}}
 if(i<0){
 const available=coaches.map((c,i)=>({c,i})).filter(x=>x.c.tid==null&&x.c.retiredYear==null&&x.c.availableYear<=year&&year-x.c.bornYear<70&&!(x.c.appointments.at(-1)?.tid===tid&&['dismissed','contract expired'].includes(x.c.appointments.at(-1)?.reason)&&x.c.appointments.at(-1)?.end>=year-1)).sort((a,b)=>Career.fit(b.c,o,r.club.country,year)-Career.fit(a.c,o,r.club.country,year)||a.c.id.localeCompare(b.c.id));if(!available.length){coaches.push(generated(coaches,players,r.club.country,year,tid));i=coaches.length-1;}else i=available[0].i;coaches[i]=Career.appoint(coaches[i],tid,year,o.tier);notice({tid,name:coaches[i].name,year});if(offseason)coaches[i].interimObjective=o;}
 if(!offseason)coaches[i]=Career.begin(coaches[i],o);
 }
 replenish();
 await save(g,idb,league,coaches,rows);
}
export async function reviewCoachSeason(g,idb,league,{notice=()=>{}}={}){
 if(!Career.active(g))return;
 const {rows}=await context(g,idb),coaches=pool(g),users=new Set(g.userTids||[g.userTid]);
 const ledger=Live.careerLedger(g.studioCareerLedger,g.studioCompetitionArchive,g.studioTournament,g.studioTournamentHistory);
 for(const r of rows){const tid=r.club.tid;if(users.has(tid))continue;const i=coaches.findIndex(c=>c.tid===tid);if(i<0||coaches[i].board?.objective?.year!==g.season)continue;
 const c=coaches[i],f=Finance.seasonRow(r.record),margin=Number.isFinite(f?.profit)&&f.revenue>0?f.profit/f.revenue:null;
 const record=Board.record(r.record),development=Career.developmentOutcome(r.roster,g.season,c.board.objective.youthTarget,record.games);
 const assessment=Career.assess(c.board.objective,{record,competition:Board.competition(ledger,g.season,tid),margin,youth:youth(r.roster,g.season),development,cash:f?.cash});
 const result=Career.review(c,assessment);if(!result.changed)continue;
 coaches[i]=result.dismissed?Career.leave(result.coach,g.season,'dismissed'):result.coach;
 if(result.dismissed)notice({tid,name:c.name,score:assessment.score,confidence:result.coach.board.confidence});
 }
 await save(g,idb,league,coaches,rows);
}
export function clubCoach(g,tid){if(!Career.active(g))return null;const coaches=g.studioCoachCareer?.coaches||[],current=coaches.find(c=>c.tid===tid),history=coaches.flatMap(c=>c.appointments.filter(a=>a.tid===tid&&a.end!=null).map(a=>({id:c.id,name:c.name,...a}))).sort((a,b)=>b.end-a.end).slice(0,5);return {current:current||null,history,user:(g.userTids||[g.userTid]).includes(tid)};}
