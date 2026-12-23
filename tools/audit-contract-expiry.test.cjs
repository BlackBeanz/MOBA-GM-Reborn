'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {audit}=require('./audit-contract-expiry.cjs');
test('expiry audit distinguishes current, overdue, future and unknown contracts',()=>{
 const p=(tid,exp,amount)=>({tid,contract:{exp,amount},ratings:[{season:2026,ovr:90}]});
 const d={gameAttributes:[{key:'season',value:2026}],teams:[{tid:0},{tid:1,disabled:true}],players:[p(0,2026,100),p(0,2026,undefined),p(0,2025,100),p(0,2027,100),p(0,undefined,100),p(-1,2026,999),p(1,2026,999)]};
 const before=JSON.stringify(d);
 assert.deepEqual(audit(d),{season:2026,eliteThreshold:75,clubs:[{tid:0,expiring:2,overdue:1,future:1,unknownExpiry:1,expiringPayroll:100,missingExpiringSalary:1,eliteExpiring:2}]});
 assert.equal(JSON.stringify(d),before);
});
test('missing season fails rather than inventing a renewal window',()=>assert.throws(()=>audit({}),/season/));
