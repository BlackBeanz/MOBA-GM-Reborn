'use strict';
const test=require('node:test'),A=require('node:assert/strict'),P=require('../src/js/common/developmentProvenance.cjs'),D=require('../src/js/common/developmentSlots.cjs');
const player=()=>({pid:1,tid:4,born:{year:2010}}),regional={tid:4},other={tid:5},academy={tid:6,parentTid:0};
const context={buyerTid:0,sellerTid:8,season:2033,clubs:[{tid:4,tier:2},{tid:5,tier:2},{tid:6,tier:2,parentTid:0},{tid:8,tier:2}]};
test('observed training attribution follows the actual club through a midseason transfer and reload',()=>{
 let p=player();
 for(let i=0;i<10;i++){D.record(p,2030,'starter');A.equal(P.record(p,2030,'starter',1,regional,2),true);}
 p=JSON.parse(JSON.stringify(p));p.tid=5;
 for(let i=0;i<20;i++){D.record(p,2030,'development');P.record(p,2030,'development',1,other,2);}
 A.equal(p.developmentTraining.starter,10);A.equal(p.developmentTraining.development,20);
 A.deepEqual(P.eligible(p,context),[{tid:5,credit:1300},{tid:4,credit:1000}]);
 A.equal(p.studioDevelopmentProvenance.entries.length,2);
});
test('no credit inferred from current roster, historical ratings, inactivity, invalid input or adult training',()=>{
 const p=player();p.ratings=[{season:2029,ovr:80}];
 A.deepEqual(P.eligible(p,context),[]);
 for(const [year,kind,mult,club,tier] of [[2034,'starter',1,regional,2],[2025,'starter',1,regional,2],[2030,'unknown',1,regional,2],[2030,'starter',0,regional,2],[2030,'starter',1,other,2],[2030,'starter',1,regional,undefined]])A.equal(P.record(p,year,kind,mult,club,tier),false);
 A.equal(p.studioDevelopmentProvenance,undefined);
});
test('compensation candidates require independent historical and current status, sufficient credit and third-party identity',()=>{
 const p=player();for(let i=0;i<8;i++)P.record(p,2030,'starter',1,regional,2);
 p.tid=6;for(let i=0;i<20;i++)P.record(p,2031,'starter',1,academy,2);
 p.tid=5;for(let i=0;i<7;i++)P.record(p,2031,'starter',1,other,2);
 A.deepEqual(P.eligible(p,context),[{tid:4,credit:800}]);
 A.deepEqual(P.eligible(p,{...context,sellerTid:4}),[]);
 A.deepEqual(P.eligible(p,{...context,buyerTid:4}),[]);
 A.deepEqual(P.eligible(p,{...context,clubs:[{tid:4,tier:2,parentTid:0}]}),[]);
 A.deepEqual(P.eligible(p,{...context,clubs:[{tid:4,tier:2,disabled:true}]}),[]);
 A.deepEqual(P.eligible(p,{...context,clubs:[{tid:4,tier:1}]}),[]);
 A.deepEqual(P.eligible(p,{...context,season:2029}),[]);
});
test('credit respects actual assignment and workload; repeated same-club entries aggregate',()=>{
 const p=player();for(let i=0;i<10;i++)P.record(p,2030,'reserve',1,regional,2);
 for(let i=0;i<10;i++)P.record(p,2030,'development',1,regional,2);
 A.equal(p.studioDevelopmentProvenance.entries.length,1);
 A.deepEqual(p.studioDevelopmentProvenance.entries[0],{season:2030,tid:4,tier:2,parentTid:null,opportunities:20,credit:1000});
 A.deepEqual(P.eligible(p,context),[{tid:4,credit:1000}]);
 const corrupted=JSON.parse(JSON.stringify(p));corrupted.studioDevelopmentProvenance.entries[0].credit=999999;
 A.deepEqual(P.eligible(corrupted,context),[]);
});
