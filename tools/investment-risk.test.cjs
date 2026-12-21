'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const R=require('../src/js/common/investmentRisk.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const roster=roles.map((pos,pid)=>({pid,ratings:[{pos,ovr:70}],contract:{amount:25000,exp:2028}}));
const star={pid:99,ratings:[{pos:'MID',ovr:90}]};
const setup={cash:200000,net:170000,credit:50000,eligible:true,premier:true,minimum:5,minContract:15000,cap:500000};
test('funded weak teams and finalists gamble; champions retain a dynasty; debt enters recovery',()=>{
 assert.equal(R.profile({...setup,winRate:.3}).mode,'allIn');
 assert.equal(R.profile({...setup,finalist:true}).mode,'allIn');
 assert.equal(R.profile({...setup,champion:true}).mode,'dynasty');
 assert.equal(R.profile({...setup,cash:-10000,champion:true}).mode,'recovery');
 assert.equal(R.profile({...setup,eligible:false,strategy:'rebuilding'}).mode,'conservative');
 assert.equal(R.profile({...setup,premier:false,eligible:false,strategy:'contending'}).mode,'competitive');
});
test('funded title gamble admits a one-year star but limits risky multi-year guarantees',()=>{
 const risk=R.profile({...setup,winRate:.3});
 const args={start:2026,roster,candidate:star,risk};
 assert.equal(R.affordableTerm({...args,amount:220000,years:3}),1);
 assert.equal(R.affordableTerm({...args,amount:150000,years:3}),2);
 assert.equal(R.affordableTerm({...args,amount:60000,years:3}),3);
 assert.equal(R.affordableTerm({...args,amount:220000,years:1}),1);
});
test('future obligations and dead wages count; expiring deals leave minimum-role reserves',()=>{
 const risk=R.profile({...setup,cash:0,credit:0,eligible:false});
 const released=[{amount:45000,exp:2027,released:true}];
 const args={start:2026,roster,candidate:star,amount:60000,years:3,risk};
 assert.equal(R.affordableTerm({...args,released}),1);
 const rows=R.forecast({start:2026,roster:roster.map(p=>({...p,contract:{...p.contract,exp:2026}})),released,candidate:star,contract:{amount:60000,exp:2028},risk});
 assert.equal(rows[0].dead,45000);assert.equal(rows[1].dead,45000);assert.equal(rows[2].dead,0);
 assert.equal(rows[1].reserve,60000);assert.equal(rows[2].payroll,120000);
});
test('existing deficits do not prohibit a financially neutral extension',()=>{
 const risk=R.profile({...setup,cash:-10000,net:50000});
 const rest=roster.filter(p=>p.ratings[0].pos!=='MID');
 assert.equal(R.affordableTerm({start:2026,roster:rest,candidate:star,amount:15000,years:3,risk}),3);
});
