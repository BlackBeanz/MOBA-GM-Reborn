'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const C=require('../src/js/common/contractMarket.cjs'),M=require('../src/js/common/transferCalibration.cjs'),W=require('../src/js/common/weeklyNegotiations.cjs'),R=require('../src/js/common/recruitmentMarket.cjs');
const p={pid:1,tid:-1,studioAmbition:'earnings',born:{loc:'EU',year:2004},contract:{amount:80406,exp:2026},ratings:[{season:2024,pos:'MID',ovr:72,pot:90},{season:2025,pos:'MID',ovr:85,pot:90}]};
const club=(tid,room,ovr=45)=>({tid,organizationTid:tid,room,minimum:5,maximum:10,min:15000,region:'EU',restricted:true,quota:3,roster:['TOP','JGL','MID','ADC','SUP'].map((pos,i)=>({pid:100+tid*5+i,tid,born:{loc:'EU'},ratings:[{pos,ovr}],contract:{amount:15000}}))});
test('price discovery uses credible openings, actual payroll room, and excludes affiliated duplicates',()=>{
 const a=club(2,39302),b=club(3,30000),same={...club(4,35000),organizationTid:2},closed=club(5,200000,90),noMoney=club(6,10000);
 const f=C.projection(p,[a,b,same,closed,noMoney]);A.equal(f.clubs,2);A.ok(f.expected<39302&&f.expected>30000);A.ok(f.top<=39302);A.equal(C.projection(p,[a,same],{excludeTid:2}).clubs,0);
});
test('offseason repricing converges quickly toward observed affordable market',()=>{
 let amount=80406;for(const [wait,daysLeft] of [[1,30],[4,27],[7,24],[10,21],[13,18],[16,15],[19,12],[22,9],[25,6],[28,3],[29,2],[30,1]])amount=C.repricedAsk(amount,15000,{expected:38000},{wait,daysLeft,offseason:true});
 A.ok(amount<=38500&&amount>=38000);A.equal(C.repricedAsk(40000,15000,{expected:null},{offseason:true,daysLeft:1}),40000);
 A.equal(C.repricedAsk(30000,15000,{expected:40000},{offseason:true}),30000);
});
test('breakout extension demands respond to real market, decline impossible asks and preserve salary floor',()=>{
 const strong=C.renewalAsk(p,80000,{expected:140000},2025,15000,999000),weak=C.renewalAsk(p,80000,{expected:35000},2025,15000,999000);
 A.ok(strong>=125000);A.ok(weak<=41300);A.ok(C.renewalAsk(p,80000,{expected:0},2025,15000,999000)>=15000);
});
test('custom terms accept large valid premiums and reject invalid salary or expiration inputs',()=>{
 A.deepEqual(C.customOffer(250000,3,2026,15000,999000),{approach:'custom',amount:250000,years:3,exp:2028});
 for(const x of [14999,999001,Infinity,NaN,25000.5,'25000'])A.equal(C.customOffer(x,2,2026,15000,999000),null);
 A.equal(C.customOffer(250000,4,2026,15000,999000),null);
 const ctx={marketAlternative:140000,clubAppeal:-.3,mood:.5,preferredYears:2,salaryWeight:1.3};
 A.equal(C.directDecision({amount:80000,years:2},80000,ctx,15000,999000).accepted,false);
 A.equal(C.directDecision({amount:200000,years:2},80000,ctx,15000,999000).accepted,true);
});
test('large custom bids overcome club disadvantages, extreme lowballs do not sign',()=>{
 let high=0,low=0;const ctx={mood:.8,clubAppeal:-.35,salaryWeight:1.3,daysLeft:23,min:15000,max:999000};
 for(let i=0;i<100;i++){const w={status:'draft',quote:80000,quoteYears:2,preferredYears:2};for(const [amount,key] of [[200000,'high'],[15000,'low']]){const n=W.submit(w,C.customOffer(amount,2,2026,15000,999000),30,'seed'+i);const result=W.resolve(n,ctx);if(result.outcome==='accepted'){if(key==='high')high++;else low++;}}}
 A.ok(high>=95);A.equal(low,0);
});
test('recruitment reserve does not create funds and star bids can exceed old salary premium',()=>{
 const roster=club(2,100000).roster,ctx={tid:2,season:2025,budget:300000,region:'EU',restricted:true,quota:3,maximum:10,min:15000};
 A.equal(C.recruitmentReserve(roster,[p],ctx),45000);
 A.equal(C.recruitmentReserve(roster,[{...p,ratings:[{pos:'MID',ovr:45}]}],ctx),0);
 const settings={tid:2,minimum:6,rosterSize:6,budget:300000,cap:300000,minContract:15000,maxContract:999000,roleUpgrade:30,recruitmentReserve:45000};
 const choice={amount:80000,natural:false},elite=R.bid(p,choice,settings,180000,2025);A.ok(elite.amount>92000&&elite.amount<=120000);
 A.equal(R.bid({...p,ratings:[{pos:'MID',ovr:55}]},choice,settings,180000,2025),null);
});
