'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/js/common/headCoachCareer.cjs');
const P=require('../src/js/common/playerEcosystem.cjs');
test('retirement assessment preserves probability and explains inactivity',()=>{
 const p={born:{year:2005},ratings:[{ovr:40,pot:50}]},state={idleYears:5,lastGames:0};
 const a=P.retirementAssessment(p,2026,state);
 assert.equal(a.probability,P.retirement(p,2026,state));
 assert.equal(a.reason,'Limited competitive opportunities');
});
test('retired coaches cannot be appointed and retirement is idempotent',()=>{
 const c=C.candidate({id:'test',name:'Coach',year:2025,age:69});
 const employed=C.appoint(c,1,2025),retired=C.retireCoach(employed,2026);
 assert.equal(retired.tid,null);assert.equal(retired.retiredYear,2026);
 assert.deepEqual(C.retireCoach(retired,2027),retired);
 assert.throws(()=>C.appoint(retired,2,2027));
});
test('coach award excludes provisional and dismissed reviews',()=>{
 const coaches=[{id:'a',name:'A',reviews:[{year:2025,tid:1,score:99,provisional:true}]},{id:'b',name:'B',reviews:[{year:2025,tid:2,score:95,dismissed:true}]},{id:'c',name:'C',reviews:[{year:2025,tid:3,score:80}]}];
 assert.equal(C.coachOfYear(coaches,2025).id,'c');
 assert.equal(C.coachOfYear(coaches,2024),null);
});
test('national appointment excludes retired and foreign coaches',()=>{
 const c=C.candidate({id:'a',name:'A',year:2025});
 assert.equal(C.representativeCoach([{...c,country:'Canada',retiredYear:2024}],{mode:'national',key:'Canada',year:2025}),null);
 assert.equal(C.representativeCoach([{...c,country:'Canada'}],{mode:'national',key:'Canada',year:2025}).id,'a');
});
