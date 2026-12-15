'use strict';
// All amounts are raw dollars. Recurring income is not tied to number of maps played.
const Sharing=require('./revenueSharing.cjs');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=(v,d=0)=>Number.isFinite(v)?v:d;
const active=g=>g.studioProject?.matchEngineVersion===3;
const staffKeys=['scouting','coaching','health','facilities'];
const overheadKeys=['administration','travel','teamOperations'];
const total=o=>Object.values(o).reduce((n,v)=>n+v,0);
function plan({hype=.5,reputation=0,tier=1,budget={},minContract=15000,minimum=6,leagueOperatingCost,pop,tieredMarket=false}={}){
 const h=clamp(finite(hype,.5),0,1),rep=clamp(finite(reputation)/100,0,1),level=clamp(finite(tier,1),1,4),scale=1/(1+.22*(level-1)),base=Math.max(15000,finite(minContract,15000))/15000;
 const revenues={sponsor:Math.round((195000+105000*h+105000*rep)*scale*base),merch:Math.round((20000+45000*h+40000*rep)*scale*base),nationalTv:Math.round(105000*scale*base),localTv:0,ticket:0};
 // Premier visibility and a bounded market-size commercial effect apply only in mixed-tier leagues.
 if(tieredMarket){
  const size=Number.isFinite(pop)?clamp(Math.log1p(Math.max(0,pop))/Math.log(11),0,1):.5;
  const market=.90+.20*size;
  revenues.sponsor=Math.round(revenues.sponsor*market*(level===1?1.20:1));
  revenues.merch=Math.round(revenues.merch*market);
  if(level===1)revenues.nationalTv=Math.round(revenues.nationalTv*1.30);
 }
 const expenses={administration:Math.round(65000*scale*base),travel:Math.round(50000*scale*base),teamOperations:Math.round((45000+5000*Math.max(5,minimum)+35000*rep)*scale*base)};
 // League-defined annual overhead replaces the three legacy overhead components.
 const overhead=Number.isFinite(leagueOperatingCost)&&leagueOperatingCost>=0?Math.round(leagueOperatingCost):Math.round((level===1?145000:level===2?100000:level===3?65000:40000)*base);
 expenses.administration=Math.round(overhead*.4);expenses.travel=Math.round(overhead*.25);expenses.teamOperations=overhead-expenses.administration-expenses.travel+Math.round(35000*rep*scale*base);
 for(const k of staffKeys)expenses[k]=Math.max(0,Math.round(finite(budget[k]?.amount)));
 return {revenues,expenses,income:total(revenues),operating:total(expenses)};
}
// Only actual recorded top-level international results can open a finalist window.
function championshipWindow(ledger,tid,year){
 if(!Number.isInteger(tid)||!Number.isInteger(year))return null;
 const editions=(Array.isArray(ledger)?ledger:[]).filter(e=>e?.year===year&&e.prestige===5&&Array.isArray(e.placements)&&e.placements.length>=2&&e.champion?.tid===e.placements[0]);
 const final=editions.find(e=>e.placements[1]===tid&&e.placements[0]!==tid);
 return final?{year,competitionId:final.competitionId,name:final.name,place:2}:null;
}
function payrollBudget(p,{cash=0,prizes=0,shared=0,cap=Infinity,minContract=15000,minimum=6,independentRegional=false,championshipInvestment=false,strategy,winRate,titleWindow=false}={}){
 const floor=Math.max(5,minimum)*minContract;
 const sustainable=Math.max(floor,(p.income-p.operating)*.97);
 // Prize income is volatile: commit only part to recurring wages. Reserve draw is deliberately bounded.
 const shareIncome=clamp(finite(shared),0,Math.max(0,finite(prizes)));
 const prizeAllowance=.60*Math.max(0,finite(prizes)-shareIncome)+.85*shareIncome;
 const reserveAllowance=Math.min(100000,Math.max(0,finite(cash)-2*(p.operating+floor))*.04);
 // Independent regional clubs in debt retain part of discretionary recurring income.
 // Never treat transfer receipts as annual earnings or reduce the minimum roster floor.
 const available=Math.max(floor,sustainable+prizeAllowance+reserveAllowance);
 const recoveryReserve=(independentRegional||championshipInvestment)&&Number.isFinite(cash)&&cash<0?Math.min(Math.max(0,-cash),.20*Math.max(0,available-floor)):0;
 // A funded premier club can gamble on a title bid. No projected prize is booked as revenue.
 const eligible=championshipInvestment&&Number.isFinite(cash)&&cash>=Math.max(floor,p.operating*.5)&&(titleWindow||strategy==='contending'||Number.isFinite(winRate)&&winRate<.45);
 const creditLimit=eligible?Math.round(Math.max(0,p.income-p.operating)*.35):0;
 // Cash already contains prior prize receipts: do not add the usual prize or reserve allowances again.
 const riskCeiling=eligible?Math.max(floor,p.income-p.operating)+Math.min(cash+creditLimit,p.income*1.25):0;
 const normalBudget=Math.max(floor,available-recoveryReserve),budget=Math.round(Math.min(finite(cap,Infinity),Math.max(normalBudget,riskCeiling)));
 return {sustainable:Math.round(sustainable),prizeAllowance:Math.round(prizeAllowance),reserveAllowance:Math.round(reserveAllowance),recoveryReserve:Math.round(recoveryReserve),investmentAllowance:Math.max(0,budget-Math.round(Math.min(finite(cap,Infinity),normalBudget))),creditLimit,investmentEligible:eligible,titleWindow:!!titleWindow,budget};
}
// Starting contracts are negotiated from the same sustainable envelope as AI renewals.
// Preserve the salary floor and relative wage premiums; no extra prize assumptions.
function openingContracts(demands,budget,minContract){
 const floor=Math.max(1,Math.ceil(minContract)),base=demands.length*floor;
 const available=Math.max(0,Math.floor(budget)-base);
 const extras=demands.map(d=>Math.max(0,Math.floor(finite(d,floor))-floor));
 const sum=total(extras),scale=sum?Math.min(1,available/sum):0;
 return extras.map(n=>floor+Math.floor(n*scale));
}
const pools={1:0,2:80000,3:350000,4:850000,5:2000000};
function defaultPrizes(prestige,entrants,policy){
 const base=pools[prestige];if(!base||!Number.isInteger(entrants)||entrants<1)return undefined;
 const pool=Sharing.domesticDefaultPool(base,policy);
 const shares=entrants>=4?[.55,.25,.12,.08]:entrants>=2?[.70,.30]:[1];
 const values=shares.map(x=>Math.floor(pool*x));values[0]+=pool-total(values);return values;
}
function add(row,section,key,amount){const o=row[section];if(!o[key])o[key]={amount:0,rank:1};o[key].amount+=amount;}
function open(row,p,payroll){
 if(row.studioFinance?.version===1)return false;
 if(finite(row.gp)>0||Object.values(row.expenses||{}).some(v=>finite(v?.amount)>0))return false; // imported midseason stays on previous accounting
 for(const [k,v] of Object.entries(p.revenues))add(row,'revenues',k,v);
 for(const [k,v] of Object.entries(p.expenses))add(row,'expenses',k,v);
 const salary=Math.max(0,finite(payroll));add(row,'expenses','salary',salary);row.cash+=p.income-p.operating-salary;
 row.studioFinance={version:1,plan:p,openingPayroll:salary,samples:0,payrollTotal:0,settled:false,lastGids:[]};return true;
}
function sample(row,payroll,gids){const f=row.studioFinance;if(f?.version!==1||f.settled)return false;
 const ids=gids.filter(Number.isInteger);if(ids.length&&ids.every(x=>f.lastGids.includes(x)))return false;
 f.samples++;f.payrollTotal+=Math.max(0,finite(payroll));f.lastGids=ids;return true;}
function close(row,payroll){const f=row.studioFinance;if(f?.version!==1||f.settled)return false;
 const actual=f.samples?Math.round(f.payrollTotal/f.samples):Math.max(0,finite(payroll,f.openingPayroll)),delta=actual-f.openingPayroll;
 add(row,'expenses','salary',delta);row.cash-=delta;row.payrollEndOfSeason=payroll;f.settled=true;f.actualPayroll=actual;return true;}
module.exports={active,plan,championshipWindow,payrollBudget,openingContracts,defaultPrizes,open,sample,close,staffKeys,overheadKeys};
