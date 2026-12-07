'use strict';
const test=require('node:test'),A=require('node:assert/strict');
const E=require('../src/editor/engine.js'),L=require('../src/editor/live-tournament.js'),T=require('../src/editor/tournament.js');
const Market=require('../src/js/common/transferCalibration.cjs'),Talent=require('../src/js/common/playerEcosystem.cjs'),Family=require('../src/js/common/organizationAcademyAI.cjs'),Recruitment=require('../src/js/common/recruitmentMarket.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const player=(pid,pos,ovr=50,pot=ovr)=>({pid,tid:-1,born:{year:2006,loc:'EU'},ratings:[{pos,ovr,pot}],contract:{amount:15000,exp:2027}});
const cup=(did,id)=>({competitionId:id,name:id,parallelGroup:'regional-wave',selection:{scope:'pool',limit:4,perConference:0,sources:[{scope:'conference',conference:1,division:did,take:4}]},plan:{version:1,stages:[{type:'singleElimination',bestOf:1,advance:1}]}});
const teams=Array.from({length:12},(_,tid)=>({tid,cid:1,did:101+Math.floor(tid/4),winp:(tid%4)/4}));
test('division-scoped cups share a conference without overlapping entrant pools',()=>{
 const rules=[cup(101,'a'),cup(102,'b'),cup(103,'c')];
 const pools=rules.map(L.parallelPool);
 A.equal(L.parallelOverlap(pools[0],pools[1]),false);
 A.equal(L.parallelOverlap(pools[0],pools[0]),true);
 A.equal(L.parallelOverlap(pools[0],{cid:1,did:null}),true);
 const cups=rules.map((r,i)=>L.create(r,teams,2026,'Spring',[],i,'pre'));
 A.equal(L.groupFixtures(cups).length,6);
 while(cups.some(c=>!c.state.finished)){const pairs=L.groupFixtures(cups);A.equal(new Set(pairs.flat()).size,pairs.length*2);for(const c of cups)if(!c.state.finished)for(const m of T.pending(c.state))T.record(c.state,m.id,m.homeTid);}
 A.equal(cups.length,3);A.ok(cups.every(c=>c.state.finished));
});
test('explicit modular matchdays are conflict-free and preserve flat schedule',()=>{
 const nodes=[{id:'round-robin',type:'roundRobin',scope:'division',rounds:2,conference:null}];
 const old=E.generate(nodes,teams),schedule=E.generate(nodes,teams,true);
 A.deepEqual(schedule.fixtures,old.fixtures);A.deepEqual(schedule.counts,old.counts);A.deepEqual(schedule.matchdays.flat(),old.fixtures);A.equal(schedule.matchdays.length,6);
 for(const day of schedule.matchdays)A.equal(new Set(day.flat()).size,day.length*2);
});
test('academy youth retention protects high-upside young players even with a stronger incumbent',()=>{
 const p=player(1,'MID',46,80);const settings={season:2026,family:{isAcademy:true,roles:{MID:{seniorBest:90}},rows:[]}};
 A.equal(Family.priorityProspect(p,settings),true);
 A.equal(Family.priorityProspect({...p,born:{year:1995}},settings),false);
});
test('vacancy reserves include missing roles even at minimum roster size',()=>{
 const roster=Array.from({length:6},(_,i)=>player(i,i<3?'TOP':'JGL'));
 const p=player(10,'MID',70,80),contract={amount:60000,exp:2028};
 A.equal(Market.retentionOffer(p,roster,contract,90000,150000,15000,6),null);
 A.equal(Recruitment.bid(p,{amount:60000,natural:true},{tid:1,budget:150000,cap:150000,minimum:6,rosterSize:6,rosterRoles:roster.map(Market.role),minContract:15000,maxContract:999000},90000,2026),null);
});
test('prospect intake responds to available young labor without eliminating generation',()=>{
 const young=Array.from({length:2383},(_,i)=>player(i,'MID',30,60));A.equal(Talent.supplyScale(244,6,[],2026),1);A.ok(Talent.supplyScale(244,6,young,2026)<.5);A.equal(Talent.supplyScale(244,6,young.concat(young),2026),.25);
});
test('emergency recruitment can fill multiple vacant roles and respects hard cap',async()=>{
 const {chooseRecruit,upgradeWindowScore}=await import('../src/js/worker/core/management.mjs');
 const roster=[player(1,'TOP'),player(2,'MID'),player(3,'ADC')].map(p=>({...p,tid:0}));
 const p=player(5,'JGL'),q=player(6,'SUP');
 const settings={season:2026,tid:0,region:'EU',minimum:6,maximum:10,budget:45000,cap:120000,minContract:15000,maxContract:999000,emergency:true,nativeIdentity:true,strategy:'contending',upgradeWindow:false};
 A.ok(chooseRecruit([p,q],roster,45000,settings));
 A.equal(chooseRecruit([p,q],roster,45000,{...settings,cap:75000}),null);
 A.ok(upgradeWindowScore({...settings,upgradeWindow:true},player(7,'MID',80),20)>0);
 A.equal(upgradeWindowScore({...settings,upgradeWindow:true},player(7,'MID',80),2),0);
});
