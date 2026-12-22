'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),{audit}=require('./audit-elite-employment.cjs');
test('employment audit separates previous active elite cohort from current free agents',()=>{
const p=(pid,tid,ovr,gp)=>({pid,tid,userID:'P'+pid,ratings:[{season:2021,ovr},{season:2022,ovr}],stats:[{season:2020,gp:10},{season:2021,gp},{season:2021,gp:3,playoffs:true}],contract:{amount:15000}});
const d={gameAttributes:[{key:'season',value:2022}],players:[p(1,0,82,0),p(2,-1,80,15),p(3,-1,60,0)]};
const r=audit(d);A.equal(r.establishedElite,2);A.equal(r.zeroRegularSeasonGames,1);A.equal(r.zeroGameRate,.5);A.equal(r.currentEliteFreeAgents,1);A.equal(r.totalCurrentFreeAgents,2);A.equal(r.inactivePlayers[0].tag,'P1');A.equal(r.currentElite[0].tag,'P2');A.throws(()=>audit(d,{year:2022}),/completed season/);
});
