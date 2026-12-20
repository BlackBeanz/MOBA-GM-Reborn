import Economy from '../../common/sustainableFinance.cjs';
import Risk from '../../common/investmentRisk.cjs';
import Board from '../../common/boardGovernance.cjs';
import {reputationScore} from '../../common/competitiveEconomy.mjs';
import {teamBudget} from './management.mjs';
export function financePlan(g,club,row){const division=(g.divs||[]).find(d=>d.did===club?.did);return Economy.plan({hype:row?.hype,pop:row?.pop??club?.pop,tieredMarket:(g.divs||[]).some(d=>d.studioTier>1),reputation:reputationScore(g,club?.tid),tier:division?.studioTier||1,leagueOperatingCost:division?.studioOperatingCost,budget:{...club?.budget,coaching:{...club?.budget?.coaching,amount:(club?.budget?.coaching?.amount||0)+(g.studioCoachCareerEnabled===true?(g.studioCoachCareer?.coaches||[]).find(c=>c.tid===club?.tid)?.contract?.salary||0:0)}},minContract:g.minContract,minimum:g.minRosterSize});}
export function budgetProjection(g,club,row){if(!Economy.active(g))return null;const plan=financePlan(g,club,row);
 // The latest season's actual prizes, or last season's prizes until replaced by new earnings.
 const current=row?.studioPrizeMoney||0,previous=row?.studioPreviousPrizeMoney||0;
 const actual=row?.studioFinance?.settled||g.phase===g.PHASE?.FREE_AGENCY||g.phase===g.PHASE?.RESIGN_PLAYERS||current>=previous;
 const prizes=actual?current:previous,shared=actual?row?.studioRevenueShare||0:row?.studioPreviousRevenueShare||0;
 const division=(g.divs||[]).find(d=>d.did===club?.did);
 const independentRegional=!!club&&club.parentTid==null&&(division?.studioTier||1)>1;
 const championshipInvestment=!!club&&club.parentTid==null&&(division?.studioTier||1)===1;
 const offseason=g.phase===g.PHASE?.FREE_AGENCY||g.phase===g.PHASE?.RESIGN_PLAYERS;
 const titleWindow=championshipInvestment&&offseason?Economy.championshipWindow(g.studioCareerLedger,club.tid,g.season):null;
 const limits=Economy.payrollBudget(plan,{cash:row?.cash,prizes,shared,cap:g.salaryCap,minContract:g.minContract||15000,minimum:g.minRosterSize||6,independentRegional,championshipInvestment,strategy:club?.strategy,winRate:Board.record(row).winRate,titleWindow:!!titleWindow});
 const champion=championshipInvestment&&offseason&&(g.studioCareerLedger||[]).some(e=>e?.year===g.season&&e.prestige===5&&e.champion?.tid===club.tid&&e.placements?.[0]===club.tid);
 const investmentRisk=Risk.profile({cash:row?.cash,net:plan.income-plan.operating,credit:limits.creditLimit,eligible:limits.investmentEligible,premier:championshipInvestment,champion,finalist:!!titleWindow,strategy:club?.strategy,winRate:Board.record(row).winRate,minContract:g.minContract||15000,minimum:g.minRosterSize||6,cap:g.salaryCap});
 return {...limits,championshipWindow:titleWindow,investmentRisk,income:plan.income,operating:plan.operating,prizes,shared};}
export function clubBudget(g,club,row){return budgetProjection(g,club,row)?.budget??teamBudget(row?.hype,g.salaryCap,g.minContract,g.minRosterSize);}
export async function openFinance(g,idb,team){if(!Economy.active(g))return;const clubs=await idb.cache.teams.getAll();for(const club of clubs){const row=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',club.tid+','+g.season);if(!row||row.studioFinance)continue;const payroll=(await team.getPayroll(club.tid))[0];if(Economy.open(row,financePlan(g,club,row),payroll))await idb.cache.teamSeasons.put(row);}}
export async function sampleFinance(g,idb,team,results){if(!Economy.active(g))return;const byTid=new Map();for(const r of results)for(const t of r.team||[]){if(!Number.isInteger(t.id))continue;const ids=byTid.get(t.id)||[];ids.push(r.gid);byTid.set(t.id,ids);}
 for(const [tid,gids] of byTid){const row=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season);if(row?.studioFinance?.version!==1||row.studioFinance.settled)continue;if(Economy.sample(row,(await team.getPayroll(tid))[0],gids))await idb.cache.teamSeasons.put(row);}}
export async function closeFinance(g,idb,team){if(!Economy.active(g))return;const rows=await idb.cache.teamSeasons.indexGetAll('teamSeasonsBySeasonTid',[String(g.season),g.season+',Z']);for(const row of rows){if(row.studioFinance?.version!==1||row.studioFinance.settled)continue;if(Economy.close(row,(await team.getPayroll(row.tid))[0]))await idb.cache.teamSeasons.put(row);}}
