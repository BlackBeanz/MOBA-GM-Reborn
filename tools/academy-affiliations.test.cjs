'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/js/common/academyAffiliations.cjs');
const parent={tid:0,did:0,cid:0,name:'Senior',country:'NA',studioLanguage:'English',imgURL:'parent.svg',strategy:'contending',budget:{cash:100},coach:{id:1}};
const child={tid:1,parentTid:0,did:1,cid:0,name:'Academy',country:'NA',studioLanguage:'French',imgURL:'child.svg',strategy:'rebuilding',budget:{cash:20},coach:{id:2}};
const other={tid:2,did:1,cid:0,country:'NA'};
const senior=A.roles.map((pos,i)=>({tid:0,pid:i,ratings:[{pos,ovr:65,pot:70,region:'NA'}],born:{year:2000,loc:'NA'},contract:{amount:10,exp:2028}}));
const academy=A.roles.map((pos,i)=>({tid:1,pid:i+10,ratings:[{pos,ovr:i===2?85:55,pot:90,region:'NA'}],born:{year:2008,loc:'NA'},contract:{amount:12,exp:2029}}));
const ctx={minimum:5,maximum:10,budget:100,cap:100,deadPayroll:0,region:'NA',birthRegion:true,localMinimum:3};
test('inherits identity and strategy while preserving child coach, budget and competition identity',()=>{
 const t=A.inherit([parent,child,other])[1];
 assert.equal(t.studioLanguage,'English');assert.equal(t.imgURL,'parent.svg');assert.equal(t.strategy,'contending');
 assert.equal(t.budget,child.budget);assert.equal(t.coach,child.coach);assert.equal(t.name,'Academy');assert.equal(t.did,1);assert.equal(t.tid,1);
 assert.deepEqual(A.inheritColors({colors:{0:'#112233',1:'#abcdef',2:'#334455'}},[parent,child,other]).colors,{0:'#112233',1:'#112233',2:'#334455'});
});
test('tid zero and multiple child teams resolve to the same parent',()=>{
 const child2={...other,parentTid:0};assert.deepEqual(A.family([parent,child,child2],2).map(t=>t.tid),[0,1,2]);assert.equal(A.controlled(child,[0]),true);assert.equal(A.controlled(child,[1]),false);assert.equal(A.linked(child,child2),false);
});
test('invalid or cyclic affiliation topology is rejected',()=>{
 for(const t of [{...child,parentTid:9},{...child,parentTid:1},{...child,did:0},{...child,country:'EU'}])assert.throws(()=>A.index([parent,t]));
 assert.throws(()=>A.index([parent,child,{...other,parentTid:1}]));assert.throws(()=>A.index([parent,parent]));
});
test('same-role exchange is staged without changing either original roster or contract',()=>{
 const before=JSON.stringify([senior,academy]);
 assert.deepEqual(A.planMove(parent,child,senior,academy,2,12,ctx,ctx),[{pid:2,tid:1},{pid:12,tid:0}]);assert.equal(JSON.stringify([senior,academy]),before);
});
test('one-way moves are allowed only with full roster coverage and room in destination',()=>{
 const reserve={...senior[2],pid:30};
 assert.deepEqual(A.planMove(parent,child,[...senior,reserve],academy,30,null,ctx,ctx),[{pid:30,tid:1}]);
 assert.throws(()=>A.planMove(parent,child,senior,academy,2,null,ctx,ctx),/Both squads/);
 assert.throws(()=>A.planMove(parent,child,[...senior,reserve],academy,30,null,ctx,{...ctx,maximum:5}),/Both squads/);
});
test('unrelated, stale, role-incomplete and unaffordable assignments are rejected',()=>{
 assert.throws(()=>A.planMove(parent,other,senior,academy,2,12,ctx,ctx));
 assert.throws(()=>A.planMove(parent,child,senior,academy,200,12,ctx,ctx));
 assert.throws(()=>A.planMove(parent,child,senior,academy,2,11,ctx,ctx));
 assert.throws(()=>A.planMove(parent,child,senior,academy,2,12,{...ctx,budget:51},ctx));
 assert.throws(()=>A.planMove(parent,child,senior,academy,2,12,{...ctx,cap:51},ctx));
 assert.throws(()=>A.planMove(parent,child,senior,academy,2,12,{...ctx,deadPayroll:60},ctx));
 const imports=academy.map(p=>({...p,born:{loc:'EU'}}));
 assert.throws(()=>A.planMove(parent,child,senior,imports,2,12,{...ctx,localMinimum:5},ctx));
});
test('AI promotes a genuine senior starter upgrade and does not waste a prospect on the bench',()=>{
 const score=p=>p.ratings.at(-1).ovr;
 assert.equal(A.bestSwap(parent,child,senior,academy,ctx,ctx,score,2026).swapPid,12);
 const star={...senior[2],pid:30,ratings:[{pos:'MID',ovr:95,pot:95,region:'NA'}]};
 assert.equal(A.bestSwap(parent,child,[...senior,star],academy,ctx,ctx,score,2026),null);
});
