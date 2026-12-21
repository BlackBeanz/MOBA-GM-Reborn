'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../src/js/common/championshipRace.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const roster=(tid,ovr=80,age=26)=>roles.map((pos,i)=>({pid:tid*10+i,tid,pos,born:{year:2021-age},ratings:[{pos,ovr}]}));
const edition={year:2021,prestige:5,placements:[1,2,3,4],champion:{tid:1}};
test('champion and finalist preserve core ahead of aging roster classification',()=>{
 const a=R.lifecycle(roster(1),[edition],1,2021),b=R.lifecycle(roster(2),[edition],2,2021);
 assert.equal(a.mode,'dynasty');assert.equal(b.mode,'revenge');
 assert.equal(R.retentionPriority(roster(1)[0],a),18);
 assert.equal(R.retentionPriority({pid:999},a),0);
});
test('last dance requires strong complete veteran starting lineup',()=>{
 assert.equal(R.lifecycle(roster(3),[],3,2021).mode,'lastDance');
 assert.equal(R.lifecycle(roster(3,74),[],3,2021).mode,'ordinary');
 assert.equal(R.lifecycle(roster(3,80,22),[],3,2021).mode,'ordinary');
 assert.equal(R.lifecycle(roster(3).slice(0,4),[],3,2021).mode,'ordinary');
});
test('rival pressure requires actual elite arrival in competitive domestic peer',()=>{
 const clubs=[{tid:1,cid:0,did:0},{tid:2,cid:0,did:0},{tid:3,cid:1,did:1},{tid:4,cid:0,did:2,parentTid:1},{tid:5,cid:0,did:0}];
 const players=roster(1,80).concat(roster(2,82),roster(3,85),roster(4,90),roster(5,55));
 const star=players.find(p=>p.tid===2);star.studioFormerClub=9;star.salaries=[{season:2022,amount:100000}];
 const rows=R.snapshot(clubs,players,[{did:0,studioTier:1},{did:1,studioTier:1},{did:2,studioTier:2}],2021);
 assert.equal(R.response(rows,1).rivalTid,2);
 for(const tid of [2,3,4,5])assert.equal(R.response(rows,tid),null);
 assert.equal(R.response(R.snapshot(clubs,players,[],2022),1),null);
});
