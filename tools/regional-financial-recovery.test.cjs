'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const E=require('../src/js/common/sustainableFinance.cjs'),F=require('../src/js/common/financePresentation.cjs');
const plan={income:400000,operating:180000};
const opts={minContract:15000,minimum:6,cash:-60000,prizes:20000,shared:20000,cap:1000000};
test('independent regional debt recovery is limited to discretionary payroll and outstanding debt',()=>{
 const regular=E.payrollBudget(plan,opts),regional=E.payrollBudget(plan,{...opts,independentRegional:true});
 A.equal(regular.recoveryReserve,0);
 A.equal(regional.recoveryReserve,28080);
 A.equal(regional.budget,regular.budget-28080);
 A.equal(E.payrollBudget(plan,{...opts,independentRegional:true,cash:-1000}).recoveryReserve,1000);
 A.equal(E.payrollBudget(plan,{...opts,independentRegional:true,cash:10000}).recoveryReserve,0);
 A.equal(E.payrollBudget({income:50000,operating:100000},{...opts,prizes:0,shared:0,independentRegional:true}).budget,90000);
 A.equal(E.payrollBudget(plan,{...opts,independentRegional:true,cap:80000}).budget,80000);
});
test('net result includes transfer fees once, separate from operating income and prize shares',()=>{
 const r={season:2030,tid:1,cash:45000,revenues:{sponsor:{amount:200000}},expenses:{salary:{amount:180000},travel:{amount:60000}},studioPrizeMoney:10000,studioRevenueShare:4000,studioTransferFeesReceived:75000,studioTransferFeesPaid:20000};
 const before=JSON.stringify(r),v=F.seasonRow(r);
 A.equal(v.revenue,210);A.equal(v.expenses,240);A.equal(v.profit,-30);A.equal(v.netResult,25);
 A.equal(v.transferReceived,75);A.equal(v.transferPaid,20);A.equal(v.cash,45);A.equal(JSON.stringify(r),before);
 A.equal(F.seasonRow({...r,studioTransferFeesReceived:undefined,studioTransferFeesPaid:undefined}).netResult,-30);
 A.equal(F.seasonRow({...r,revenues:undefined}).netResult,null);
});
test('live budget projection distinguishes independent regional clubs, academies and premier clubs',async()=>{
 const {budgetProjection}=await import('../src/js/worker/core/sustainableFinance.mjs');
 const g={studioProject:{matchEngineVersion:3},season:2030,divs:[{did:0,studioTier:1},{did:1,studioTier:2}],minContract:15000,minRosterSize:6,salaryCap:1000000,studioCareerLedger:[]};
 const row={cash:-60000,hype:.5,pop:1};
 const regional=budgetProjection(g,{tid:1,did:1},row),academy=budgetProjection(g,{tid:1,did:1,parentTid:0},row),premier=budgetProjection(g,{tid:0,did:0},row);
 A.ok(regional.recoveryReserve>0);A.equal(academy.recoveryReserve,0);A.ok(premier.recoveryReserve>0);A.equal(premier.investmentAllowance,0);
 A.equal(regional.budget,academy.budget-regional.recoveryReserve);
 const funded=budgetProjection(g,{tid:1,did:1},{...row,cash:10000,studioTransferFeesReceived:70000});
 A.equal(funded.recoveryReserve,0);A.equal(funded.prizes,0);
});
