'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),M=require('../src/js/common/organizationMindsets.cjs'),W=require('../src/js/common/weeklyNegotiations.cjs');
test('32 stable and independently weighted philosophies, deterministic assignment and valid overrides',()=>{
 A.equal(M.profiles.length,32);A.equal(new Set(M.profiles.map(p=>p.id)).size,32);
 A.equal(new Set(M.profiles.map(p=>[p.present,p.upside,p.fit,p.cost,p.retention,p.premium,p.years].join(','))).size,32);
 A.equal(new Set(Array.from({length:32},(_,tid)=>M.forClub({tid}).id)).size,32);
 A.equal(M.forClub({tid:7,season:2025,strategy:'rebuilding'}),M.forClub({tid:7,season:2026,strategy:'contending'}));
 A.equal(M.forClub({tid:8,parentTid:7}),M.forClub({tid:7}));A.equal(M.forClub({tid:7,studioMindset:'title-or-bust'}).id,'title-or-bust');A.equal(M.forClub({tid:7,studioMindset:'toString'}),M.forClub({tid:7}));
});
test('mindset changes rival annual bid and term while respecting cap and budget',()=>{
 const c={amount:100000,natural:false},settings={tid:1,budget:250000,cap:220000,minContract:15000,maxContract:200000};
 const superteam=W.rivalBid(c,{...settings,mindset:M.forClub({studioMindset:'superteam-architect'})},0,2,2030);
 const academy=W.rivalBid(c,{...settings,mindset:M.forClub({studioMindset:'academy-factory'})},0,2,2030);
 A.equal(superteam.amount,135000);A.equal(academy.amount,100000);A.equal(academy.years,3);
 A.equal(W.rivalBid(c,{...settings,mindset:M.forClub({studioMindset:'superteam-architect'})},150000,2,2030),null);
});
test('custom salaries preserve dollar precision and cannot bypass lowball or term rules',()=>{
 A.deepEqual(W.customOffer(215123,2,2030,15000,999000),{approach:'custom',amount:215123,years:2,exp:2031});
 for(const salary of [NaN,Infinity,0,15000.5,999001,'50000'])A.equal(W.customOffer(salary,2,2030,15000,999000),null);
 A.equal(W.customOffer(100000,4,2030,15000,999000),null);
 const low=W.customOffer(15000,1,2030,15000,999000);
 for(let i=0;i<100;i++){const w=W.submit({status:'draft',quote:100000,quoteYears:1},low,30,i);A.notEqual(W.resolve(w,{daysLeft:23,min:15000,max:999000}).outcome,'accepted');}
 const high=W.customOffer(250000,2,2030,15000,999000);
 const n=W.submit({status:'draft',quote:100000},high,30,1);A.deepEqual(n.offer,high);A.equal(W.submit(n,high,30,2),null);
});
test('known rival bids produce bounded escalation while conservative teams hold their price',()=>{
 const choice={amount:100000,natural:false},settings={tid:2,budget:250000,cap:250000,minContract:15000,maxContract:250000,competingSalary:160000};
 const big=M.forClub({studioMindset:'superteam-architect'}),careful=M.forClub({studioMindset:'risk-averse'});
 const bid=W.rivalBid(choice,{...settings,mindset:big},0,2,2030);A.equal(bid.amount,156000);
 A.equal(W.rivalBid(choice,{...settings,mindset:careful},0,2,2030).amount,100000);
 A.equal(W.rivalBid(choice,{...settings,mindset:big},120000,2,2030).amount,130000);
});
test('organization controls persist valid mindsets, inherit them for affiliates and enforce permissions',async()=>{
 const rows=new Map([[7,{tid:7}],[8,{tid:8,parentTid:7}],[9,{tid:9}]]),teams={get:async tid=>rows.get(tid),put:async t=>rows.set(t.tid,t)};
 const g={studioProject:{matchEngineVersion:3},userTid:7,userTids:[7]},lock={get:()=>false};
 const deps={g,lock,teams};A.equal((await M.persist(deps,7,'title-or-bust')).id,'title-or-bust');
 A.equal(M.forClub(rows.get(8),rows.get(7)).id,'title-or-bust');await A.rejects(M.persist(deps,9,'moneyball'),/cannot edit/);
 await A.rejects(M.persist(deps,7,'bad'),/Invalid/);g.godMode=true;await A.rejects(M.persist(deps,8,'moneyball'),/parent/);
 A.equal((await M.persist(deps,9,'moneyball')).id,'moneyball');await M.persist(deps,7,null);A.equal(rows.get(7).studioMindset,undefined);
 await A.rejects(M.persist({...deps,lock:{get:()=>true}},7,'moneyball'),/Pause/);
});
test('recruitment utility responds to the organization philosophy on identical player inputs',async()=>{
 const {recruitmentScore}=await import('../src/js/worker/core/management.mjs');
 const young={pid:1,tid:-1,ratings:[{pos:'MID',ovr:58,pot:95}],born:{year:2007,loc:'NA'},contract:{amount:40000},value:58};
 const veteran={pid:2,tid:-1,ratings:[{pos:'MID',ovr:72,pot:72}],born:{year:2000,loc:'NA'},contract:{amount:40000},value:72};
 const settings={season:2026,nativeIdentity:true,strategy:'rebuilding',region:'NA',minContract:15000};
 const diff=id=>{const s={...settings,mindset:M.forClub({studioMindset:id})};return recruitmentScore(young,[],40000,s)-recruitmentScore(veteran,[],40000,s);};
 A.ok(diff('academy-factory')>diff('title-or-bust'));
});