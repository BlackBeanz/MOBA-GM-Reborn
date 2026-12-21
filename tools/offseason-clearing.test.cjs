'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const M=require('../src/js/common/transferCalibration.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const p=(pid,pos,tid=-1,ovr=55,amount=15000)=>({pid,pos,tid,ratings:[{pos,ovr,pot:ovr}],born:{year:2006,loc:'NA'},contract:{amount,exp:2031},freeAgentMood:[0,0],value:ovr});
const settings={season:2030,tid:1,region:'NA',minimum:6,maximum:7,budget:90000,cap:200000,minContract:15000,maxContract:999000,emergency:true,vacancyOnly:true,nativeIdentity:true};
test('vacancies count missing natural roles even at minimum headcount',()=>{
 const roster=[p(1,'TOP'),p(2,'TOP'),p(3,'JGL'),p(4,'MID'),p(5,'ADC'),p(6,'ADC')];
 A.equal(M.vacancyCount(roster,6),1);A.equal(M.vacancyCount(roster.concat(p(7,'SUP')),6),0);
 A.equal(M.vacancyReserve(p(7,'TOP'),roster,6,15000),15000);
});
test('emergency ceiling funds exact essential minimum and respects hard cap',()=>{
 const roster=[p(1,'TOP'),p(2,'TOP')];
 A.equal(M.vacancyCount(roster,6),4);
 A.equal(M.repairCeiling(roster,30000,settings),90000);
 A.equal(M.repairCeiling(roster,90000,settings),150000);
 A.equal(M.repairCeiling(roster,90000,{...settings,cap:100000}),100000);
});
test('real recruitment prioritizes missing roles, protects final slot and stops optional vacancy signings',async()=>{
 const {chooseRecruit}=await import('../src/js/worker/core/management.mjs');
 const roster=[p(1,'TOP',1),p(2,'TOP',1),p(3,'JGL',1),p(4,'MID',1),p(5,'ADC',1),p(6,'ADC',1)];
 const support=p(10,'SUP'),star=p(11,'MID',-1,88);
 const s={...settings,budget:200000};
 A.equal(chooseRecruit([star],roster,90000,s),null);
 A.equal(chooseRecruit([star,support],roster,90000,s)?.player.pid,10);
 const complete=roles.map((r,i)=>p(i,r,1)).concat(p(6,'TOP',1));
 A.equal(chooseRecruit([star],complete,90000,s),null);
 A.equal(chooseRecruit([support],roster,90000,{...settings,repairCeiling:100000}),null);
});
test('late market schedule clears essential vacancies before general recruitment and after final negotiations',()=>{
 const src=fs.readFileSync('src/js/worker/core/freeAgents.js','utf8');
 A.ok(src.indexOf('await autoSign({vacancyOnly:true})')<src.indexOf('await contractNegotiation.resolveWeekly(g.daysLeft)'));
 A.match(src,/if\(g.daysLeft===0\)\{if\(Market.active\(g\)\)await autoSign\(\{vacancyOnly:true\}\);await autoSign\(\);\}/);
 A.match(src,/if\(vacancyOnly\)return !held.has\(p.pid\)/);
 A.match(src,/if\(w&&\(!canBid\|\|eliteBid\|\|w.bids.length>=Elite.MAX_BIDS/);
});

test('full-roster replacement plans require confirmed expiry and retain all payroll',()=>{
 const {planReplacement}=require('../src/js/common/starterReplacement.cjs');
 const roster=roles.map((r,i)=>p(i,r,1)).concat(p(6,'MID',1,45));
 roster[5].contract.exp=2030;
 const args={roster,candidate:p(10,'MID',-1,85),amount:40000,payroll:90000,budget:130000,cap:150000,minimum:6,maximum:6,season:2030};
 A.deepEqual(planReplacement(args),{outgoingPid:6,incomingPid:10,amount:40000,projectedPayroll:130000,gain:30,requiresConfirmedDeparture:true});
 A.equal(planReplacement({...args,budget:129999}),null);
 A.equal(planReplacement({...args,cap:129999}),null);
 A.equal(planReplacement({...args,candidate:p(10,'MID',-1,60)}),null);
 A.equal(planReplacement({...args,candidate:p(10,'MID',2,85)}),null);
 roster[5].contract.exp=2031;
 A.equal(planReplacement(args),null);
});

test('renewal upgrade never sacrifices essential coverage or guaranteed contracts',()=>{
 const {renewalUpgrade}=require('../src/js/common/starterReplacement.cjs');
 const retained=roles.map((r,i)=>p(i,r,1));
 const incumbent=p(6,'MID',1,60);incumbent.contract.exp=2030;
 const star=p(10,'MID',-1,85);
 const args={incumbent,retained,pool:[star],payroll:75000,budget:120000,cap:120000,minimum:5,maximum:6,season:2030,quote:()=>40000};
 A.deepEqual(renewalUpgrade(args),{pid:10,gain:25,amount:40000});
 A.equal(renewalUpgrade({...args,retained:retained.filter(q=>q.pos!=='MID')}),null);
 A.equal(renewalUpgrade({...args,budget:114999}),null);
 A.equal(renewalUpgrade({...args,eligible:()=>false}),null);
 incumbent.contract.exp=2031;A.equal(renewalUpgrade(args),null);
});

test('renewal worker reserves optional vacancies after independent AI reaches training target',()=>{
 const src=fs.readFileSync('src/js/worker/core/phase.js','utf8');
 A.match(src,/club.parentTid==null&&!clubs.some\(c=>c.parentTid===tid\)&&!g.userTids.includes\(tid\)/);
 A.match(src,/independent&&retained.length>=target&&contract\?Replacement.renewalUpgrade/);
 A.match(src,/quote:q=>chooseRecruit\(\[q\],retained,payroll,upgradeSettings\)\?\.amount/);
 A.match(src,/worthKeeping&&contract&&!exploring&&!upgrade&&payroll\+contract.amount<=budget/);
});

test('renewal planning excludes previously targeted players without reserving actual signings',()=>{
 const src=fs.readFileSync('src/js/worker/core/phase.js','utf8');
 A.match(src,/const plannedUpgradePids=new Set\(\);/);
 A.match(src,/pool:players\.filter\(q=>!plannedUpgradePids\.has\(q\.pid\)\)/);
 A.match(src,/if\(upgrade&&worthKeeping&&!exploring&&payroll\+contract\.amount<=budget\)plannedUpgradePids\.add\(upgrade\.pid\)/);
});

test('renewal planning falls back to affordable unclaimed upgrades without mutating players',()=>{
 const {renewalUpgrade}=require('../src/js/common/starterReplacement.cjs');
 const retained=roles.map((r,i)=>p(i,r,1));
 const incumbent=p(6,'MID',1,60);incumbent.contract.exp=2030;
 const pool=[p(10,'MID',-1,95),p(11,'MID',-1,90),p(12,'MID',-1,85),p(13,'MID',-1,85)];
 const before=JSON.stringify({retained,incumbent,pool});
 const args={incumbent,retained,pool,payroll:75000,budget:130000,cap:120000,minimum:5,maximum:6,season:2030,quote:q=>q.pid===10?50000:40000};
 A.equal(renewalUpgrade(args).pid,11);
 const claimed=new Set([11]);
 A.equal(renewalUpgrade({...args,pool:pool.filter(q=>!claimed.has(q.pid))}).pid,12);
 A.equal(renewalUpgrade({...args,pool:pool.slice().reverse().filter(q=>!claimed.has(q.pid))}).pid,12);
 A.equal(renewalUpgrade({...args,eligible:()=>false}),null);
 A.equal(JSON.stringify({retained,incumbent,pool}),before);
});
