'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const make=(pid,tid,pos,amount=15000)=>({pid,tid,pos,ratings:[{season:2024,pos,ovr:45,pot:60,region:'NA'}],born:{year:2003,loc:'NA'},contract:{amount,exp:2025},freeAgentMood:[1,1,1,1],firstName:'P',lastName:String(pid),value:45});
const settings={nativeIdentity:true,offseason:true,coreOnly:true,season:2024,tid:1,minimum:6,maximum:10,region:'NA',regionalRestrictions:true,importRestriction:3,minContract:15000,maxContract:999000,budget:90000,cap:90000,developmentSlots:2,strategy:'rebuilding'};
test('minimum-budget club can afford a starting five despite mood premiums and reserves its bench',async()=>{
 const M=await import('../src/js/worker/core/management.mjs'),pool=roles.map((r,i)=>make(i,-1,r)).concat(make(5,-1,'MID')),roster=[];
 let payroll=0;for(let i=0;i<5;i++){const q=M.chooseRecruit(pool,roster,payroll,settings);A.ok(q);A.equal(q.amount,15000);q.player.tid=1;roster.push(q.player);payroll+=q.amount;}
 A.equal(new Set(roster.map(p=>p.pos)).size,5);A.equal(M.chooseRecruit(pool,roster,payroll,settings),null);
 const q=M.chooseRecruit(pool,roster,payroll,{...settings,coreOnly:false,emergency:true});A.ok(q);A.equal(q.amount,15000);
});
test('late deadline relief covers minimum roster needs but neither optional signings nor hard cap violations',async()=>{
 const M=await import('../src/js/worker/core/management.mjs'),pool=roles.map((r,i)=>make(i,-1,r)),s={...settings,coreOnly:false,emergency:true,budget:90000,cap:120000},roster=[make(20,1,'TOP',60000)];
 let payroll=60000;
 // Cannot spend beyond cap while reserving all five remaining mandatory slots.
 A.equal(M.chooseRecruit(pool,roster,payroll,s),null);
 const q=M.chooseRecruit(pool,roster,payroll,{...s,cap:150000});A.ok(q);A.equal(q.amount,15000);A.notEqual(q.player.pos,'TOP');
 const full=roles.map((r,i)=>make(30+i,1,r)).concat(make(35,1,'MID'));
 A.equal(M.chooseRecruit(pool,full,90000,s),null);
 A.deepEqual(M.offseasonRecruitment(full,20,6).missing,[]);
 A.equal(M.offseasonRecruitment(full,7,6).mandatory,false);
});
test('actual offseason worker fills cores early, saves bench signings for final week and skips human clubs',async()=>{
 const M=await import('../src/js/worker/core/management.mjs'),Org=await import('../src/js/worker/core/organizationStrategy.mjs');
 const players=[make(100,0,'TOP'),...roles.map((r,i)=>make(300+i,3,r)),...['TOP','JGL','MID','ADC','TOP','MID'].map((r,i)=>make(200+i,2,r)),...Array.from({length:60},(_,i)=>make(1000+i,-1,roles[i%5]))];
 const g={season:2024,phase:8,PHASE:{FREE_AGENCY:8,PLAYOFFS:6,MSI:2,AFTER_TRADE_DEADLINE:5},daysLeft:21,numTeams:4,userTids:[0],minRosterSize:6,maxRosterSize:10,minContract:15000,maxContract:999000,salaryCap:150000,studioProject:{matchEngineVersion:3},teamCountryCache:Array(4).fill('NA'),teamNamesCache:Array(4).fill('Club'),teamAbbrevsCache:Array(4).fill('C'),regionalRestrictions:true,importRestriction:3};
 const roster=tid=>players.filter(p=>p.tid===tid),writes=[];
 const idb={getCopies:{teamsPlus:async()=>Array.from({length:4},(_,tid)=>({tid,strategy:'rebuilding',seasonAttrs:{hype:.1}}))},cache:{players:{indexGetAll:async(_,tid)=>roster(tid),put:async p=>writes.push(p.pid)},teams:{get:async tid=>({tid})},teamSeasons:{indexGet:async()=>({cash:-50000})},markDirtyIndexes:()=>{}}};
 const args={...M,...Org,clubBudget:()=>90000,organizationSettings:()=>({nativeIdentity:true,developmentSlots:2}),reputationScore:()=>0,g,idb,team:{getPayroll:async tid=>[roster(tid).reduce((n,p)=>n+p.contract.amount,0)],rosterAutoSort:async()=>{}},player:{setContract:(p,c)=>{p.contract=c;},addStatsRow:async()=>{}},contractNegotiation:{protectedPids:async()=>new Set()},PLAYER:{FREE_AGENT:-1},local:{autoPlaySeasons:0},random:{shuffle:()=>{}},helpers:{leagueUrl:()=>'',formatCurrency:String},logEvent:()=>{}};
 const src=fs.readFileSync('src/js/worker/core/freeAgents.js','utf8'),body=src.slice(src.indexOf('async function autoSign()'),src.indexOf('// Revalidate the rival'));
 const run=new Function(...Object.keys(args),body+'\nreturn autoSign;')(...Object.values(args));
 await run();A.equal(roster(1).length,5);A.equal(new Set(roster(1).map(p=>p.pos)).size,5);A.equal(roster(3).length,5);A.equal(roster(0).length,1);
 // Club 2's six contracted players leave it at the ordinary budget. Deadline relief
 // must fix its missing support without replacing anyone or exceeding the hard cap.
 g.daysLeft=7;await run();for(const tid of [1,2,3]){A.ok(roster(tid).length>=6);A.equal(new Set(roster(tid).map(p=>p.pos)).size,5);A.ok(roster(tid).reduce((n,p)=>n+p.contract.amount,0)<=150000);}
 A.equal(roster(0).length,1);A.equal(new Set(writes).size,writes.length);
});
