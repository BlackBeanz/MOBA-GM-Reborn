import Economy from '../../common/sustainableFinance.cjs';
import {reputationScore} from '../../common/competitiveEconomy.mjs';
import {teamBudget} from './management.mjs';
export function financePlan(g,club,row){const division=(g.divs||[]).find(d=>d.did===club?.did);return Economy.plan({hype:row?.hype,reputation:reputationScore(g,club?.tid),tier:division?.studioTier||1,leagueOperatingCost:division?.studioOperatingCost,budget:club?.budget,minContract:g.minContract,minimum:g.minRosterSize});}
export function budgetProjection(g,club,row){if(!Economy.active(g))return null;const plan=financePlan(g,club,row);
 // The latest season's actual prizes, or last season's prizes until replaced by new earnings.
 const prizes=row?.studioFinance?.settled||g.phase===g.PHASE?.FREE_AGENCY||g.phase===g.PHASE?.RESIGN_PLAYERS?row?.studioPrizeMoney||0:Math.max(row?.studioPrizeMoney||0,row?.studioPreviousPrizeMoney||0);
 const limits=Economy.payrollBudget(plan,{cash:row?.cash,prizes,cap:g.salaryCap,minContract:g.minContract||15000,minimum:g.minRosterSize||6});
 return {...limits,income:plan.income,operating:plan.operating,prizes};}
export function clubBudget(g,club,row){return budgetProjection(g,club,row)?.budget??teamBudget(row?.hype,g.salaryCap,g.minContract,g.minRosterSize);}
export async function openFinance(g,idb,team){if(!Economy.active(g))return;const clubs=await idb.cache.teams.getAll();for(const club of clubs){const row=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',club.tid+','+g.season);if(!row||row.studioFinance)continue;const payroll=(await team.getPayroll(club.tid))[0];if(Economy.open(row,financePlan(g,club,row),payroll))await idb.cache.teamSeasons.put(row);}}
export async function sampleFinance(g,idb,team,results){if(!Economy.active(g))return;const byTid=new Map();for(const r of results)for(const t of r.team||[]){if(!Number.isInteger(t.id))continue;const ids=byTid.get(t.id)||[];ids.push(r.gid);byTid.set(t.id,ids);}
 for(const [tid,gids] of byTid){const row=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season);if(row?.studioFinance?.version!==1||row.studioFinance.settled)continue;if(Economy.sample(row,(await team.getPayroll(tid))[0],gids))await idb.cache.teamSeasons.put(row);}}
export async function closeFinance(g,idb,team){if(!Economy.active(g))return;const rows=await idb.cache.teamSeasons.indexGetAll('teamSeasonsBySeasonTid',[String(g.season),g.season+',Z']);for(const row of rows){if(row.studioFinance?.version!==1||row.studioFinance.settled)continue;if(Economy.close(row,(await team.getPayroll(row.tid))[0]))await idb.cache.teamSeasons.put(row);}}
