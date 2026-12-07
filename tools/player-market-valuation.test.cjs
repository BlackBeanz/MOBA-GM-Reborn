'use strict';
const {test}=require('node:test'),A=require('node:assert/strict');
const M=require('../src/js/common/transferCalibration.cjs'),W=require('../src/js/common/weeklyNegotiations.cjs');
const g={season:2025,minContract:15000,maxContract:999000};
const p=(ovr,amount=25000,wait=0,idle=0)=>({pid:1,tid:-1,born:{year:2001},ratings:[{ovr,pot:ovr,pos:'MID'}],contract:{amount},studioMarketWait:wait,yearsFreeAgent:idle});
test('reference wage is monotone in rating and independent of current demand or prior salary',()=>{
 const wages=[65,70,75,80,85,87].map(n=>M.referenceFor(p(n),g));
 A.ok(wages.every((x,i)=>!i||x>wages[i-1]));
 A.equal(M.referenceFor(p(87,25000),g),M.referenceFor(p(87,400000,40,2),g));
 A.ok(M.referenceFor(p(87),g)>150000);
});
test('elite ask floor relaxes with time but never rewrites the reference',()=>{
 const waits=[0,7,14,21,35].map(wait=>M.askFloor(p(87,25000,wait),g));
 A.ok(waits.every((x,i)=>!i||x<waits[i-1]));
 A.ok(M.askFloor(p(87,25000,90,1),g)<waits.at(-1));
 A.equal(M.askFloor(p(70),g),15000);
 A.ok(M.currentAsk(p(87,25000),g)>25000);
});
test('deeply discounted stars can sign short terms, but not cheap long contracts',()=>{
 const star=p(87),ref=M.referenceFor(star,g);
 A.equal(M.marketTerm(star,25000,3,g),1);
 A.equal(M.marketTerm(star,ref,3,g),3);
 A.equal(M.marketTerm(p(70),25000,3,g),3);
 A.equal(M.termAllowed(25000,1,ref),true);
 A.equal(M.termAllowed(25000,3,ref),false);
 A.equal(M.termAllowed(25000,3,undefined),true);
});
test('competitive offers weigh annual salary against ambition and club appeal',()=>{
 const bids=[{tid:1,amount:200000,years:1},{tid:2,amount:250000,years:1}];
 A.equal(W.rankBids(bids,()=>({market:200000}))[0].tid,2);
 A.equal(W.rankBids(bids,b=>({market:200000,clubAppeal:b.tid===1?.3:-.2}))[0].tid,1);
});
test('elite sporting ambition increases the tier preference without eliminating lower tier bids',()=>{
 const star=p(87),ordinary=p(70);
 const delta=q=>M.clubAppeal(q,{tier:1},'competition').score-M.clubAppeal(q,{tier:2},'competition').score;
 A.ok(delta(star)>delta(ordinary));
 A.ok(Number.isFinite(M.clubAppeal(star,{tier:2},'competition').score));
});
