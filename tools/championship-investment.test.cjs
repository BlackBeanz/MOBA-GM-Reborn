'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/js/common/sustainableFinance.cjs');
const plan={income:500000,operating:200000};
const options={minimum:6,minContract:15000,championshipInvestment:true,strategy:'rebuilding',winRate:.3,cash:300000};
test('cash-rich losing club can authorize a bounded deficit',()=>{
 const r=E.payrollBudget(plan,options);
 assert.equal(r.investmentEligible,true);
 assert.equal(r.creditLimit,105000);
 assert.equal(r.budget,705000);
 assert.equal(options.cash+plan.income-plan.operating-r.budget,-105000);
});
test('cash-poor and already indebted clubs cannot authorize new title investment',()=>{
 for(const cash of [0,50000,-100000]){
  const r=E.payrollBudget(plan,{...options,cash});
  assert.equal(r.investmentEligible,false);
  assert.equal(r.investmentAllowance,0);
  if(cash<0)assert.ok(r.recoveryReserve>0);
 }
});
test('salary cap and tier exclusion remain binding',()=>{
 assert.equal(E.payrollBudget(plan,{...options,cap:400000}).budget,400000);
 assert.equal(E.payrollBudget(plan,{...options,championshipInvestment:false}).investmentAllowance,0);
});
test('previous prize allowances are not added to the investment ceiling',()=>{
 const a=E.payrollBudget(plan,options),b=E.payrollBudget(plan,{...options,prizes:100000});
 assert.equal(a.budget,b.budget);
});
