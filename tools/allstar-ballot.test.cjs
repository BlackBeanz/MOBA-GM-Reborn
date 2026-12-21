'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../src/js/common/representativeSelection.cjs');
const clubs=Array.from({length:6},(_,tid)=>({tid,cid:0}));
const roles=['TOP','JGL','MID','ADC','SUP'];
const player=(pid,role,ovr,history=[])=>({pid,tid:pid,userID:'P'+pid,born:{country:'Canada'},ratings:[{pos:role,ovr}],stats:history,awards:[]});
test('modern regional ballot rewards career exposure without changing national selection',()=>{
 const players=roles.map((r,i)=>player(i,r,85));
 players.push(player(5,'MID',75,[{season:2024,gp:200,fg:300,fga:200,fgp:900}]));
 const modern=R.select(players,clubs,{mode:'regional',allStarYear:2025})[0];
 const normal=R.select(players,clubs,{mode:'national',allStarYear:2025})[0];
 assert.equal(modern.starters.find(p=>p.role==='MID').pid,5);
 assert.equal(normal.starters.find(p=>p.role==='MID').pid,2);
 assert.equal(modern.starters.find(p=>p.role==='MID').ballot.performance,50);
});
test('ballots do not use future statistics or awards',()=>{
 const p=player(0,'TOP',80),before=R.allStarBallot([p],clubs,2025).get(0);
 p.stats=[{season:2026,gp:1000,fg:100,fga:1,fgp:100}];p.awards=[{season:2026,type:'MVP'}];
 assert.deepEqual(R.allStarBallot([p],clubs,2025).get(0),before);
});
test('explicit null national eligibility excludes player but not regional candidate',()=>{
 const players=roles.map((r,i)=>player(i,r,85));players[0].representativeCountry=null;
 assert.equal(R.select(players,clubs,{mode:'national'})[0].eligible,false);
 assert.equal(R.select(players,clubs,{mode:'regional'})[0].eligible,true);
});
