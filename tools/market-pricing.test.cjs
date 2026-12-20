'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/js/common/transferCalibration.cjs'),P=require('../src/js/common/marketPricing.cjs');
const g={season:2025,minContract:15000,maxContract:999000,phase:8,PHASE:{FREE_AGENCY:8}};
const star={pid:99,tid:-1,ratings:[{ovr:85,pot:85,pos:'MID'}],born:{year:2000,loc:'NA'},contract:{amount:160000},studioMarketWait:7};
const roles=['TOP','JGL','MID','ADC','SUP'];
const roster=roles.map((pos,i)=>({pid:i,tid:1,ratings:[{ovr:65,pos}],born:{loc:'NA'},contract:{amount:15000}}));
const c={tid:1,organizationTid:1,room:350000,normalRoom:120000,roster,fullRoster:roster,min:15000,minimum:5,maximum:6,region:'NA',restricted:true,quota:3};
test('title investment makes an independent star upgrade credible, not an arbitrary high cash quote',()=>{
 const bid=P.projectedOffer(star,c,g),ref=M.referenceFor(star,g);
 assert.ok(bid.amount>ref);assert.ok(bid.amount<=ref*1.35);
 assert.equal(P.projectedOffer(star,{...c,room:50000,normalRoom:50000},g),null);
 assert.equal(P.projectedOffer(star,{...c,maximum:5},g),null);
 assert.equal(P.projectedOffer(star,{...c,roster:roster.concat(star),maximum:10},g),null);
 const equal=roster.map(p=>M.role(p)==='MID'?{...p,ratings:[{ovr:86,pos:'MID'}]}:p);
 assert.equal(P.projectedOffer(star,{...c,roster:equal,fullRoster:equal},g),null);
 const imported=roster.map((p,i)=>i<2?{...p,born:{loc:'EU'}}:p);
 assert.equal(P.projectedOffer({...star,born:{...star.born,loc:'EU'}},{...c,roster:imported,fullRoster:imported},g),null);
});
test('normal-budget optional signings and reserved natural-role vacancies remain binding',()=>{
 const player={...star,ratings:[{ovr:78,pot:78,pos:'MID'}]};
 assert.equal(P.projectedOffer(player,{...c,normalRoom:30000},g),null);
 const missing=roster.filter(p=>M.role(p)!=='SUP');
 assert.equal(P.projectedOffer(star,{...c,roster:missing,fullRoster:missing},g),null);
});
test('independent projected offers justify a bounded renewal premium; affiliates count once',()=>{
 const bids=[{tid:1,organizationTid:1,amount:250000},{tid:2,organizationTid:1,amount:260000}];
 assert.equal(P.renewalAsk(star,160000,bids,g),160000);
 bids.push({tid:3,organizationTid:3,amount:250000});
 const amount=P.renewalAsk(star,160000,bids,g);
 assert.ok(amount>160000&&amount<=192000);
 assert.equal(P.renewalAsk({...star,ratings:[{ovr:65,pos:'MID'}]},160000,bids,g),160000);
});
test('actual independent bids can raise expectations; one bidder and speculative room cannot',()=>{
 const a={tid:1,organizationTid:1,amount:230000},b={tid:2,organizationTid:2,amount:220000};
 const single=P.nextAsk(star,g,{bids:[a]});assert.equal(single,160000);
 assert.equal(P.nextAsk(star,g,{bids:[a,{...b,organizationTid:1}]}),single);
 assert.equal(P.nextAsk(star,g,{bids:[a,b]}),166400);
 assert.ok(P.nextAsk(star,g,{affordable:90000})<160000);
 assert.ok(P.nextAsk({...star,contract:{amount:999000}},g,{bids:[{...a,amount:999000},{...b,amount:999000}]})<=999000);
 const old={...star,studioMarketWait:40,yearsFreeAgent:1,contract:{amount:1000}};
 assert.ok(P.nextAsk(old,g,{affordable:15000})>=M.askFloor(old,g));
});
