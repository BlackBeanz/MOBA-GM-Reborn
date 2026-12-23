'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {snapshot,distribution}=require('./audit-market-snapshot.cjs');
test('snapshot separates current status, asks and salaries without mutating save',()=>{
 const player=(pid,tid,amount)=>({pid,tid,contract:{amount},ratings:[{season:2025,ovr:90},{season:2026,ovr:90}],stats:[{season:2024,gp:10}]});
 const d={gameAttributes:{season:2026},teams:[{tid:0},{tid:1}],players:[player(1,0,100),player(2,-1,500),player(3,-3,900),player(4,0,undefined)]};
 const before=JSON.stringify(d);
 const s=snapshot(d);
 assert.deepEqual(s.inactiveCurrentStatus,{signed:2,free:1,other:1});
 assert.equal(s.signedSalary.median,100);
 assert.equal(s.signedSalary.missing,1);
 assert.equal(s.freeAgentAsk.max,500);
 assert.deepEqual(s.clubs,[{tid:0,rosterSize:2,knownAnnualPayroll:100,missingSalary:1},{tid:1,rosterSize:0,knownAnnualPayroll:0,missingSalary:0}]);
 assert.equal(JSON.stringify(d),before);
});
test('empty and invalid salary observations are not zero salaries',()=>{
 assert.deepEqual(distribution([undefined,-1,NaN]),{count:0,missing:3,min:null,median:null,p90:null,max:null});
});
