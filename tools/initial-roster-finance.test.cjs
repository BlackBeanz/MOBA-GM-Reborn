'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const I=require('../src/js/common/initialRosterFinance.cjs'),F=require('../src/js/common/sustainableFinance.cjs');
const options={minimum:6,maximum:10,minContract:15000,cap:1000000};
const demands=n=>Array.from({length:n},(_,i)=>({amount:[95000,65000,120000,55000,45000,45000,30000,25000][i%8],exp:2026+i%3}));
test('opening rosters fit recurring revenue across 116 clubs with different tiers, markets and staffing',()=>{
 let oldDeficits=0,newDeficits=0,oldPayroll=0,newPayroll=0;
 for(let tid=0;tid<116;tid++){
  const plan=F.plan({tier:1+tid%4,hype:(tid%30)/30,budget:{coaching:{amount:5000+tid%20*1500},scouting:{amount:15000},health:{amount:10000},facilities:{amount:10000}}});
  const o=I.openingPlan(plan,options),ask=demands(o.count),contracts=I.openingContracts(ask,o),pay=contracts.reduce((n,c)=>n+c.amount,0);
  A.ok(o.count>=6&&o.count<=8);A.ok(pay<=o.target);A.ok(contracts.every((c,i)=>c.amount>=15000&&c.amount<=ask[i].amount&&c.exp===ask[i].exp));
  if(!o.structuralShortfall)A.ok(pay<=plan.income-plan.operating);
  const row={gp:0,cash:10000,revenues:{},expenses:{}};A.ok(F.open(row,plan,pay));
  A.equal(row.cash,10000+plan.income-plan.operating-pay);
  const legacy=demands(8).reduce((n,c)=>n+c.amount,0);
  oldPayroll+=legacy;newPayroll+=pay;oldDeficits+=Number(10000+plan.income-plan.operating-legacy<0);newDeficits+=Number(row.cash<0);
 }
 A.ok(newDeficits<oldDeficits);A.ok(newPayroll<oldPayroll);
 console.log('116 synthetic opening rosters: legacy payroll '+oldPayroll+', fitted '+newPayroll+'; negative opening cash '+oldDeficits+' -> '+newDeficits);
});
test('limited clubs retain the minimum and better funded clubs have more depth and salary differentiation',()=>{
 const poor=I.openingPlan({income:250000,operating:160000},options),rich=I.openingPlan({income:500000,operating:150000},options);
 A.equal(poor.count,6);A.equal(poor.target,90000);A.equal(rich.count,8);
 const pay=I.openingContracts(demands(8),rich);A.ok(pay[2].amount>pay[1].amount);A.ok(pay[2].amount>pay[5].amount);
 A.ok(I.openingContracts(demands(6),poor).every(c=>c.amount===15000));
});
test('structural operating deficits are reported rather than subsidized, hard caps enforced',()=>{
 const bad=I.openingPlan({income:100000,operating:80000},options);
 A.equal(bad.structuralShortfall,70000);A.equal(bad.target,90000);A.throws(()=>I.openingPlan({income:100000,operating:80000},{...options,cap:89999}),/configured limits/);
 const custom=I.openingPlan({income:500000,operating:0},{...options,minimum:9,maximum:9,cap:135000});A.equal(custom.count,9);A.equal(custom.target,135000);
});
test('generation path only allocates new rosters and writes signed salary history after allocation',()=>{
 const src=fs.readFileSync('src/js/worker/core/league.js','utf8');
 A.match(src,/tid2>=0&&!leagueFile\.hasOwnProperty\('players'\)&&!skipNewPhase&&Talent\.active\(g\)\?InitialRoster\.openingPlan/);
 A.match(src,/if\(opening\)\{generated\.push\(\{p,demand\}\);continue;\}/);
 A.match(src,/InitialRoster\.openingContracts\(generated\.map\(x=>x\.demand\),opening\)/);
 A.match(src,/player\.setContract\(p,contracts\[i\],true\);\s*await idb\.cache\.players\.add\(p\)/);
});
