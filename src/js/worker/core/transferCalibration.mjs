import Academy from '../../common/academyAffiliations.cjs';
import {budgetProjection} from './sustainableFinance.mjs';
import Pricing from '../../common/marketPricing.cjs';
import Market from '../../common/transferCalibration.cjs';
import Talent from '../../common/playerEcosystem.cjs';
import {teamBudget,marketQuote,reputationScore,regionalStarterOverride} from './management.mjs';
import Board from '../../common/boardGovernance.cjs';
export function appealContext(g,club,row,roster,p){
 return {tid:club?.tid,tier:(g.divs||[]).find(d=>d.did===club?.did)?.studioTier||1,hype:row?.hype,pop:row?.pop??club?.pop,starter:Market.projectedStarter(p,roster)};
}
// Raw-player quote for read-only market views; uses the same terms as opening negotiations.
export function displayedMarketQuote(g,p,club,row,roster,tid=g.userTid){
 const reputation=reputationScore(g,tid);
 const amount=marketQuote(Market.active(g)?Market.currentAsk(p,g):p.contract.amount,p.freeAgentMood?.[tid],p.born?.loc,g.teamCountryCache?.[tid],{minContract:g.minContract,maxContract:g.maxContract,resigning:false,reputation});
 return Talent.active(g)?Market.clubAsk(amount,club?Market.clubAppeal(p,appealContext(g,club,row,roster,p),Talent.ambition(p)).score:0,g.minContract,g.maxContract):amount;
}
export async function negotiationAppeal(g,idb,p,tid){
 if(!Market.active(g))return 0;
 const [club,row,roster]=await Promise.all([idb.cache.teams.get(tid),idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season),idb.cache.players.indexGetAll('playersByTid',tid)]);
 if(!club)return 0;
 return Market.clubAppeal(p,appealContext(g,club,row,roster,p),Talent.ambition(p)).score;
}
export async function marketContexts(g,idb,{renewal=false,reservations=[]}={}){
 const [clubs,players,released]=await Promise.all([idb.cache.teams.getAll(),idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),idb.cache.releasedPlayers.getAll()]);
 const byTid=new Map(),reservedByTid=new Map(),releasedByTid=new Map();for(const p of players){if(!byTid.has(p.tid))byTid.set(p.tid,[]);byTid.get(p.tid).push(p);}
 for(const p of released){if(!releasedByTid.has(p.tid))releasedByTid.set(p.tid,[]);releasedByTid.get(p.tid).push(p);}
 if(!renewal)for(const {p,bid} of reservations){if(!reservedByTid.has(bid.tid))reservedByTid.set(bid.tid,[]);reservedByTid.get(bid.tid).push({...p,tid:bid.tid,contract:{amount:bid.amount,exp:bid.exp}});}
 return Promise.all(clubs.map(async club=>{const tid=club.tid,roster=byTid.get(tid)||[],record=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season),committed=renewal?roster.filter(p=>p.contract?.exp>g.season):roster.concat(reservedByTid.get(tid)||[]);
 const payroll=[...committed,...(releasedByTid.get(tid)||[]).filter(p=>!renewal||p.contract?.exp>g.season)].reduce((n,p)=>n+(Number.isFinite(p.contract?.amount)?p.contract.amount:0),0);
 // Do not assume every expiring starter leaves a vacancy. Reserve part of plausible renewal payroll.
 const expectedRenewals=renewal?roster.filter(p=>p.contract?.exp<=g.season).slice().sort((a,b)=>Market.ovr(b)-Market.ovr(a)||a.pid-b.pid).slice(0,Math.max(0,5-committed.length)):[];
 const renewalReserve=expectedRenewals.reduce((n,p)=>n+Math.max(0,p.contract?.amount||0)*.6,0);
 const region=g.teamCountryCache?.[tid],min=g.minContract||15000,minimum=Math.max(5,g.minRosterSize||5);
 const projection=Market.active(g)?budgetProjection(g,club,record):null;
 const budget=projection?.budget??teamBudget(record?.hype,g.salaryCap,min,minimum),room=budget-payroll-renewalReserve;
 return {tid,tier:(g.divs||[]).find(d=>d.did===club.did)?.studioTier||1,organizationTid:Academy.root(club),roster:committed,fullRoster:roster,record,room,normalRoom:room-(projection?.investmentAllowance||0),region,min,minimum,maximum:g.maxRosterSize||10,restricted:g.regionalRestrictions,quota:regionalStarterOverride(g.studioRegionalPolicyEras,region,g.season)??g.importRestriction??3,reputation:reputationScore(g,tid)};
 }));
}
function projectedOffer(p,c,g){
 return Pricing.projectedOffer(p,c,g,(base,open)=>{
  const appeal=Market.clubAppeal(p,{tid:c.tid,tier:c.tier,hype:c.record?.hype,pop:c.record?.pop,starter:open.starter},Talent.ambition(p)).score;
  return Market.clubAsk(marketQuote(base,p.freeAgentMood?.[c.tid],p.born?.loc,c.region,{minContract:c.min,maxContract:g.maxContract,reputation:c.reputation}),appeal,c.min,g.maxContract);
 });
}
export function projectedMarket(p,contexts,g,own){
 if(Market.ovr(p)<75)return [];
 const offers=[];for(const c of contexts){if((c.organizationTid??c.tid)===(own?.organizationTid??own?.tid)||g.userTids.includes(c.organizationTid??c.tid))continue;
  const offer=projectedOffer(p,c,g);if(offer)offers.push(offer);
 }
 return Pricing.rankOffers(offers);
}
export function affordableAsk(p,contexts,g){
 let best=null;for(const c of contexts){if(g.userTids?.includes(c.organizationTid??c.tid)||c.roster.some(q=>q.pid===p.pid))continue;const open=Market.opening(p,c.roster,c.room,c);if(!open)continue;
 if(c.maximum-c.roster.length-1<Market.vacancyCount(c.roster.concat(p),c.minimum))continue;
 const vacant=!c.roster.some(q=>Market.role(q)===Market.role(p));
 if(Market.vacancyCount(c.roster,5)&&!vacant)continue;
 const reserve=Market.vacancyReserve(p,c.roster,c.minimum,c.min);
 const ordinary=Market.ovr(p)<80||open.upgrade<6;
 const room=Math.min(open.room,c.room-reserve,ordinary&&!vacant&&c.roster.length>=c.minimum&&Number.isFinite(c.normalRoom)?c.normalRoom-reserve:Infinity);if(room<c.min)continue;
 const appeal=Market.clubAppeal(p,{tid:c.tid,tier:c.tier,hype:c.record?.hype,pop:c.record?.pop,starter:open.starter&&Market.projectedStarter(p,c.fullRoster)},Talent.ambition(p)).score;
 const quote=Market.clubAsk(marketQuote(p.contract.amount,p.freeAgentMood?.[c.tid],p.born?.loc,c.region,{minContract:c.min,maxContract:g.maxContract,reputation:c.reputation}),appeal,c.min,g.maxContract);
 // Convert the actual available wage to a comparable base ask; the negotiation path still enforces salary floors.
 const estimated=Market.ovr(p)>=75?projectedOffer(p,c,g):null;
 const available=estimated?Math.min(room,estimated.amount):room;
 const ask=Math.min(p.contract.amount,available*p.contract.amount/Math.max(c.min,quote));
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
 const currentAppeal=Market.clubAppeal(p,{tid:own.tid,tier:own.tier,hype:own.record?.hype,pop:own.record?.pop,starter},ambition).score;
 const otherAppeal=Market.clubAppeal(p,{tid:c.tid,tier:c.tier,hype:c.record?.hype,pop:c.record?.pop,starter:open.starter&&Market.projectedStarter(p,c.fullRoster)},ambition).score;
 const quote=Market.clubAsk(marketQuote(Market.ovr(p)>=75?Math.max(contract.amount,Market.referenceFor(p,g)):contract.amount,p.freeAgentMood?.[c.tid],p.born?.loc,c.region,{minContract:c.min,maxContract:g.maxContract,reputation:c.reputation}),otherAppeal,c.min,g.maxContract);
 if(Market.ovr(p)<75&&open.room<quote*.9)continue;
 const estimated=Market.ovr(p)>=75?projectedOffer(p,c,g):null;
 if(Market.ovr(p)>=75&&!estimated)continue;
 const salary=estimated?estimated.amount:Math.min(open.room,quote);
 chance=Math.max(chance,Market.exitChance({ambition:Talent.ambition(p),starter,winRate,champion,incumbentSalary:contract.amount,alternativeSalary:salary,incumbentRep:own.reputation,alternativeRep:c.reputation,incumbentTier:own.tier,alternativeTier:c.tier,appealGap:otherAppeal-currentAppeal,alternativeStarter:open.starter&&!c.fullRoster.some(q=>Market.role(q)===role&&Market.ovr(q)>=Market.ovr(p)+3),home:p.born?.loc===own.region,alternativeHome:p.born?.loc===c.region}));
 }
 // Stable within a single season; no repeated rolls if the transition is retried.
 let h=2166136261;for(const c of [g.season,p.pid,own.tid,'market'].join(':'))h=Math.imul(h^c.charCodeAt(0),16777619);
 return (h>>>0)/4294967296<chance;
}
