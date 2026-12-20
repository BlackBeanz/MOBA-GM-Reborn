'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/js/common/eliteMarket.cjs');
const bid=(tid,score,amount=100000)=>({tid,score,amount,years:2,exp:2027});
test('elite bidding survives reload and accepts a stronger later bid without moving the deadline',()=>{
 let p={tid:-1};p.studioEliteMarket=A.add(p,bid(1,.1),2025,25);
 assert.equal(p.studioEliteMarket.due,22);
 p=JSON.parse(JSON.stringify(p));
 p.studioEliteMarket=A.add(p,bid(2,.3),2025,24);
 assert.equal(p.studioEliteMarket.due,22);
 assert.equal(A.due(A.read(p,2025),23),false);
 assert.equal(A.due(A.read(p,2025),22),true);
 assert.deepEqual(A.ranked(A.read(p,2025)).map(b=>b.tid),[2,1]);
 assert.equal(A.add(p,bid(3,.5),2025,22),null);
});
test('one bid per club, bounded offers, short final window and expired seasons',()=>{
 let p={tid:-1};p.studioEliteMarket=A.add(p,bid(1,.1),2025,5);
 assert.equal(p.studioEliteMarket.due,4);
 assert.equal(A.add(p,bid(1,.3),2025,5),null);
 for(let tid=2;tid<=4;tid++)p.studioEliteMarket=A.add(p,bid(tid,.1),2025,5);
 assert.equal(A.add(p,bid(5,.5),2025,5),null);
 assert.equal(A.read(p,2026),null);assert.equal(A.read({...p,tid:1},2025),null);
 assert.equal(A.add({tid:-1},bid(1,.1),2025,4),null);
 assert.deepEqual(A.ranked(A.read(p,2025)).map(b=>b.tid),[1,2,3,4]);
});
