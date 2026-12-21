'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const M=require('../src/js/common/transferCalibration.cjs');
const p={tid:-1,ratings:[{ovr:80,pot:80,pos:'MID'}],born:{year:2000},contract:{amount:100000}};
const s={season:2025,minContract:15000,maxContract:999000,flexibleOffers:true};
test('late free agents can accept progressively discounted affordable offers',()=>{
 for(const [wait,room,want] of [[0,95000,null],[14,92000,92000],[21,82000,82000],[35,70000,70000],[35,69950,null]])assert.equal(M.affordableOffer({...p,studioMarketWait:wait},100000,room,s),want);
 assert.equal(M.affordableOffer({...p,yearsFreeAgent:1},100000,60000,s),60000);
});
test('protected negotiations and existing salary floors remain binding',()=>{
 const late={...p,studioMarketWait:35};
 assert.equal(M.affordableOffer(late,100000,75000,{...s,protectedOffer:true}),null);
 assert.equal(M.affordableOffer(late,100000,75000,{...s,flexibleOffers:false}),null);
 assert.equal(M.affordableOffer({...late,tid:1},100000,75000,s),null);
 assert.equal(M.affordableOffer(late,100000,14999,s),null);
 assert.equal(M.affordableOffer(late,100000,105000,s),100000);
 assert.equal(M.marketTerm(late,70000,3,s),1);
});
