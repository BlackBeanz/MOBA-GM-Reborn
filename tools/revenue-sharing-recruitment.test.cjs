'use strict';
const {test}=require('node:test'),A=require('node:assert/strict');
const S=require('../src/js/common/revenueSharing.cjs'),E=require('../src/js/common/sustainableFinance.cjs'),M=require('../src/js/common/transferCalibration.cjs');
const clubs=Array.from({length:24},(_,tid)=>({tid,cid:tid<12?0:1,did:tid<10?0:tid<12?2:tid<22?1:3}));
const sum=rows=>rows.reduce((n,r)=>n+r.amount,0);
test('domestic sharing includes nonqualifiers and excludes other divisions',()=>{
 const p=S.policy(clubs.slice(0,6),clubs,2);
 A.equal(p.kind,'domestic');A.equal(p.groups[0].length,10);
 const prizes=E.defaultPrizes(2,4,p);A.equal(prizes.reduce((a,b)=>a+b,0),120000);
 const {direct,shared}=S.distribute(prizes.map((amount,tid)=>({tid,place:tid+1,amount})),p);
 A.equal(sum(direct),60000);A.equal(sum(shared),60000);
 A.equal(shared.find(x=>x.tid===9).amount,6000);A.equal(shared.some(x=>x.tid===10),false);
});
test('international solidarity preserves total funding and includes domestic peers',()=>{
 const p=S.policy([clubs[0],clubs[12]],clubs,5),result=S.distribute([{tid:0,amount:1100000},{tid:12,amount:900000}],p);
 A.equal(sum(result.direct),1600000);A.equal(sum(result.shared),400000);
 A.equal(result.shared.find(x=>x.tid===9).amount,20000);
 A.equal(result.shared.find(x=>x.tid===21).amount,20000);
 A.equal(result.shared.some(x=>x.tid===10||x.tid===22),false);
});
test('custom prize totals and integer remainders are conserved',()=>{
 const p=S.policy(clubs.slice(0,6),clubs,2),result=S.distribute([{tid:0,amount:12345},{tid:1,amount:9876}],p);
 A.equal(sum(result.direct)+sum(result.shared),22221);
 A.equal(S.policy([clubs[0],clubs[12]],clubs,3),null);
 A.deepEqual(S.distribute([{tid:0,amount:50}],null),{direct:[{tid:0,amount:50}],shared:[]});
});
test('predictable share income gets a higher payroll allowance without exceeding cap',()=>{
 const p=E.plan(),direct=E.payrollBudget(p,{prizes:100000}),shared=E.payrollBudget(p,{prizes:100000,shared:100000});
 A.equal(direct.prizeAllowance,60000);A.equal(shared.prizeAllowance,85000);
 A.equal(shared.budget-direct.budget,25000);
 A.ok(E.payrollBudget(p,{prizes:100000,shared:100000,cap:200000}).budget<=200000);
});
test('all final signings enforce discounted elite term using actual first contract year',()=>{
 const p={ratings:[{ovr:87,pot:90,pos:'MID'}],born:{year:2003}},g={season:2028,minContract:15000,maxContract:999000};
 A.equal(M.finalizeContract(p,{amount:30000,exp:2031},2029,g).exp,2029);
 A.equal(M.finalizeContract(p,{amount:30000,exp:2030},2028,g).exp,2028);
 A.equal(M.finalizeContract(p,{amount:300000,exp:2031},2029,g).exp,2031);
 A.equal(M.finalizeContract({...p,ratings:[{ovr:72}]},{amount:30000,exp:2031},2029,g).exp,2031);
});
test('recruitment reserves cover missing roles and minimum bench simultaneously',()=>{
 const roster=['TOP','TOP','JGL','JGL','MID','MID'].map(pos=>({pos}));
 A.equal(M.vacancyReserve({pos:'ADC'},roster,6,15000),15000);
 A.equal(M.vacancyReserve({pos:'TOP'},roster,6,15000),30000);
 A.equal(M.vacancyReserve({pos:'MID'},[{pos:'TOP'},{pos:'JGL'}],6,15000),45000);
});
