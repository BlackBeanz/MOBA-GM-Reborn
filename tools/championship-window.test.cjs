'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/js/common/sustainableFinance.cjs');
const edition={year:2021,prestige:5,competitionId:'worlds',name:'Worlds',placements:[1,2,3,4],champion:{tid:1}};
test('only recorded runner-up opens a current-year championship window',()=>{
 assert.equal(E.championshipWindow([edition],2,2021).place,2);
 for(const tid of [1,3,4])assert.equal(E.championshipWindow([edition],tid,2021),null);
 assert.equal(E.championshipWindow([edition],2,2022),null);
 assert.equal(E.championshipWindow([{...edition,prestige:4}],2,2021),null);
 assert.equal(E.championshipWindow([{...edition,champion:{tid:3}}],2,2021),null);
});
test('funded finalist can invest even under rebuilding strategy and winning record',()=>{
 const p={income:500000,operating:200000},o={cash:300000,championshipInvestment:true,strategy:'rebuilding',winRate:.7};
 assert.equal(E.payrollBudget(p,o).investmentEligible,false);
 assert.equal(E.payrollBudget(p,{...o,titleWindow:true}).budget,705000);
 assert.equal(E.payrollBudget(p,{...o,cash:-1,titleWindow:true}).investmentEligible,false);
 assert.equal(E.payrollBudget(p,{...o,titleWindow:true,cap:400000}).budget,400000);
});
