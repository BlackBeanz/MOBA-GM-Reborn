import ContractMarket from '../../common/contractMarket.cjs';
import Academy from '../../common/academyAffiliations.cjs';
import {clubBudget} from './sustainableFinance.mjs';
import Market from '../../common/transferCalibration.cjs';
import Talent from '../../common/playerEcosystem.cjs';
import {teamBudget,marketQuote,reputationScore,regionalStarterOverride} from './management.mjs';
import Board from '../../common/boardGovernance.cjs';
export function appealContext(g,club,row,roster,p,parent=null){
 return {tid:club?.tid,season:g.season,parent,tier:(g.divs||[]).find(d=>d.did===club?.did)?.studioTier||1,hype:row?.hype,pop:row?.pop??club?.pop,starter:Market.projectedStarter(p,roster)};
}
export async function negotiationAppeal(g,idb,p,tid){
 if(!Market.active(g))return 0;
 const [club,row,roster]=await Promise.all([idb.cache.teams.get(tid),idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season),idb.cache.players.indexGetAll('playersByTid',tid)]);
 if(!club)return 0;
 let parent=null;
 if(club.parentTid!=null){const owner=await idb.cache.teams.get(club.parentTid),r=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',club.parentTid+','+g.season);if(owner)parent={tier:(g.divs||[]).find(d=>d.did===owner.did)?.studioTier||1,hype:r?.hype,pop:r?.pop??owner.pop,reputation:reputationScore(g,owner.tid)};}
 return Market.clubAppeal(p,appealContext(g,club,row,roster,p,parent),Talent.ambition(p)).score;
}
export async function marketContexts(g,idb,{renewal=false}={}){
 const [clubs,players,released]=await Promise.all([idb.cache.teams.getAll(),idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),idb.cache.releasedPlayers.getAll()]);
 const byTid=new Map();for(const p of players){if(!byTid.has(p.tid))byTid.set(p.tid,[]);byTid.get(p.tid).push(p);}
 const result=await Promise.all(clubs.map(async club=>{const tid=club.tid,roster=byTid.get(tid)||[],record=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season),committed=renewal?roster.filter(p=>p.contract?.exp>g.season):roster;
 const payroll=[...committed,...released.filter(p=>p.tid===tid&&(!renewal||p.contract?.exp>g.season))].reduce((n,p)=>n+(Number.isFinite(p.contract?.amount)?p.contract.amount:0),0);
 // Do not assume every expiring starter leaves a vacancy. Reserve part of plausible renewal payroll.
 const expectedRenewals=renewal?roster.filter(p=>p.contract?.exp<=g.season).slice().sort((a,b)=>Market.ovr(b)-Market.ovr(a)||a.pid-b.pid).slice(0,Math.max(0,5-committed.length)):[];
 const renewalReserve=expectedRenewals.reduce((n,p)=>n+Math.max(0,p.contract?.amount||0)*.6,0);
 const region=g.teamCountryCache?.[tid],min=g.minContract||15000,minimum=Math.max(5,g.minRosterSize||5);
 const budget=Market.active(g)?clubBudget(g,club,record):teamBudget(record?.hype,g.salaryCap,min,minimum);
 return {tid,tier:(g.divs||[]).find(d=>d.did===club.did)?.studioTier||1,organizationTid:Academy.root(club),roster:committed,fullRoster:roster,record,room:budget-payroll-renewalReserve,region,min,minimum,maximum:g.maxRosterSize||10,restricted:g.regionalRestrictions,quota:regionalStarterOverride(g.studioRegionalPolicyEras,region,g.season)??g.importRestriction??3,reputation:reputationScore(g,tid)};
 }));
 const byClub=new Map(result.map(c=>[c.tid,c]));for(const c of result){const root=byClub.get(c.organizationTid);if(root&&root.tid!==c.tid)c.parent={tier:root.tier,hype:root.record?.hype,pop:root.record?.pop,reputation:root.reputation};}
 return result;
}
export function contractProjection(p,contexts,g,{base=p.contract?.amount,excludeTid=null}={}){return ContractMarket.projection(p,contexts,{base,excludeTid,min:g.minContract||15000,max:g.maxContract||999000});}
export function affordableAsk(p,contexts,g){
 let best=null;for(const c of contexts){const open=Market.opening(p,c.roster,c.room,c);if(!open)continue;
 const appeal=Market.clubAppeal(p,{tid:c.tid,season:g.season,parent:c.parent,tier:c.tier,hype:c.record?.hype,pop:c.record?.pop,starter:open.starter&&Market.projectedStarter(p,c.fullRoster)},Talent.ambition(p)).score;
 const quote=Market.clubAsk(marketQuote(p.contract.amount,p.freeAgentMood?.[c.tid],p.born?.loc,c.region,{minContract:c.min,maxContract:g.maxContract,reputation:c.reputation}),appeal,c.min,g.maxContract);
 // Convert the actual available wage to a comparable base ask; the negotiation path still enforces salary floors.
 const ask=Math.min(p.contract.amount,open.room*p.contract.amount/Math.max(c.min,quote));
 if(ask>=c.min)best=Math.max(best??0,ask);
 }
 return best;
}
export function wantsMarket(p,contract,own,contexts,g){
 if(!own)return false;
 const role=Market.role(p),same=own.fullRoster.filter(q=>Market.role(q)===role).sort((a,b)=>Market.ovr(b)-Market.ovr(a)||a.pid-b.pid),starter=same[0]?.pid===p.pid;
 const winRate=Board.record(own.record).winRate??.5;
 const champion=(g.studioCareerLedger||[]).some(e=>e.year===g.season&&e.prestige>=3&&e.champion?.tid===own.tid)||own.record?.playoffRoundsWon>=g.numPlayoffRounds&&g.numPlayoffRounds>0;
 let chance=0;
 for(const c of contexts){if((c.organizationTid??c.tid)===(own.organizationTid??own.tid)||g.userTids.includes(c.organizationTid??c.tid))continue;const open=Market.opening(p,c.roster,c.room,c);if(!open)continue;
 const ambition=Talent.ambition(p);
 const currentAppeal=Market.clubAppeal(p,{tid:own.tid,season:g.season,parent:own.parent,tier:own.tier,hype:own.record?.hype,pop:own.record?.pop,starter},ambition).score;
 const otherAppeal=Market.clubAppeal(p,{tid:c.tid,season:g.season,parent:c.parent,tier:c.tier,hype:c.record?.hype,pop:c.record?.pop,starter:open.starter&&Market.projectedStarter(p,c.fullRoster)},ambition).score;
 const quote=Market.clubAsk(marketQuote(contract.amount,p.freeAgentMood?.[c.tid],p.born?.loc,c.region,{minContract:c.min,maxContract:g.maxContract,reputation:c.reputation}),otherAppeal,c.min,g.maxContract);
 if(open.room<quote*.80)continue;
 const salary=Math.min(g.maxContract||999000,open.room,quote*(1.05+.013*Math.max(0,Math.min(35,open.upgrade))));
 chance=Math.max(chance,Market.exitChance({ambition:Talent.ambition(p),starter,winRate,champion,incumbentSalary:contract.amount,alternativeSalary:salary,incumbentRep:own.reputation,alternativeRep:c.reputation,incumbentTier:own.tier,alternativeTier:c.tier,appealGap:otherAppeal-currentAppeal,alternativeStarter:open.starter&&!c.fullRoster.some(q=>Market.role(q)===role&&Market.ovr(q)>=Market.ovr(p)+3),home:p.born?.loc===own.region,alternativeHome:p.born?.loc===c.region}));
 }
 // Stable within a single season; no repeated rolls if the transition is retried.
 let h=2166136261;for(const c of [g.season,p.pid,own.tid,'market'].join(':'))h=Math.imul(h^c.charCodeAt(0),16777619);
 return (h>>>0)/4294967296<chance;
}
