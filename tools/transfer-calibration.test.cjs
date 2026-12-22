'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),M=require('../src/js/common/transferCalibration.cjs');
test('demand responds to inactivity and actual market affordability without violating minimum',()=>{const base=200000;A.ok(M.demand(base,15000,{idle:1})<M.demand(base,15000,{}));A.ok(M.demand(base,15000,{wait:14,affordable:40000})<M.demand(base,15000,{wait:14}));A.equal(M.demand(15000,15000,{idle:3,wait:90,affordable:0}),15000);A.equal(M.freshDemand(200000,40000,15000,true,1),40000);});
test('opening respects budget, reserve slots, role, import quota and roster cap',()=>{const p={ratings:[{pos:'MID',ovr:80}],born:{loc:'NA'}};A.equal(M.opening(p,[],60000,{minimum:5,min:15000}),null);A.equal(M.opening(p,[],100000,{minimum:5,min:15000}).room,40000);A.equal(M.opening(p,[p],100000,{maximum:1}),null);A.equal(M.opening(p,[{...p,born:{loc:'EU'}}],100000,{region:'EU',restricted:true,quota:5}),null);});
test('winning starters have continuity advantage; real opportunity encourages voluntary movement',()=>{const context={ambition:'development',starter:false,winRate:.45,incumbentSalary:50000,alternativeSalary:50000,alternativeStarter:true};A.ok(M.exitChance(context)>.2);A.equal(M.exitChance({...context,starter:true,winRate:.85,champion:true}),0);A.equal(M.exitChance({...context,alternativeStarter:false}),0);A.ok(M.exitChance({...context,champion:true,winRate:.8})<M.exitChance(context));});
test('retention offers preserve room for minimum roster and do not force steep pay cuts',()=>{A.equal(M.retentionOffer({},[],{amount:100000,exp:2027},0,100000,15000,5),null);A.equal(M.retentionOffer({pos:'SUP'},['TOP','JGL','MID','ADC'].map(pos=>({pos})),{amount:100000,exp:2027},0,80000,15000,5).amount,80000);A.equal(M.tradePasses(10),1);A.equal(M.tradePasses(120),8);});

test('weekly affordability check never increases an already-declining ask',()=>{A.ok(M.demand(100000,15000,{wait:14,affordable:95000})<=M.demand(100000,15000,{wait:14}));let amount=180000;for(let i=1;i<=30;i++)amount=M.demand(amount,15000,{wait:i,offseason:true,affordable:i%7===0?55000:null});A.ok(amount<65000);A.ok(amount>=15000);});

test('worker affordability evaluates actual club capacity and local eligibility',async()=>{const {affordableAsk}=await import('../src/js/worker/core/transferCalibration.mjs');const p={pid:1,tid:-1,born:{loc:'NA'},ratings:[{pos:'MID',ovr:80}],contract:{amount:180000},freeAgentMood:[0,0,0]};const g={maxContract:999000};const base={tid:0,roster:[],room:115000,min:15000,minimum:5,maximum:10,region:'NA',reputation:0};const quote=M.clubAsk(180000,M.clubAppeal(p,{tid:0,starter:true},require('../src/js/common/playerEcosystem.cjs').ambition(p)).score,15000,999000);const ask=affordableAsk(p,[base],g);A.ok(Math.abs(ask-55000*180000/quote)<1e-8);A.ok(ask>=55000&&ask<65000);A.equal(affordableAsk(p,[{...base,region:'EU',restricted:true,quota:5}],g),null);A.equal(affordableAsk(p,[{...base,room:50000}],g),null);});

test('elite bridge contracts clear depleted markets before a full season is lost',()=>{
 const p={pid:170,tid:-1,ratings:[{ovr:82,pot:85,pos:'MID'}],born:{year:1996,loc:'KR'},contract:{amount:120000},studioMarketWait:28,yearsFreeAgent:0};
 const s={season:2021,minContract:15000,maxContract:999000,bridgeMarket:true,bridgeStarter:true};
 A.equal(M.affordableOffer(p,120000,45700,s),45700);
 A.equal(M.affordableOffer(p,120000,45700,{...s,bridgeStarter:false}),null);
 A.equal(M.affordableOffer(p,120000,45700,{...s,protectedOffer:true}),null);
 A.equal(M.affordableOffer({...p,studioMarketWait:7},120000,45700,s),null);
 A.equal(M.affordableOffer(p,120000,20000,s),null);
 A.equal(M.affordableOffer({...p,ratings:[{ovr:74,pos:'MID'}]},120000,45700,s),null);
 A.equal(M.marketTerm(p,45700,3,s),1);
});
test('native recruiter can offer a one-year starter bridge with room and declining market, but cannot bypass import or payroll rules',async()=>{
 const {chooseRecruit}=await import('../src/js/worker/core/management.mjs');
 const make=(pid,pos,ovr,amount,tid=0)=>({pid,tid,pos,ratings:[{ovr,pot:ovr,pos}],born:{year:2000,loc:'KR'},value:ovr,contract:{amount,exp:2022},freeAgentMood:[0,0]});
 const roster=['TOP','JGL','MID','ADC','SUP','SUP'].map((pos,i)=>make(i,pos,40,15000));
 const p={...make(170,'MID',82,120000,-1),studioMarketWait:28,yearsFreeAgent:0};
 const s={season:2021,tid:1,region:'KR',nativeIdentity:true,minimum:5,maximum:10,budget:135700,cap:200000,minContract:15000,maxContract:999000,upgradeWindow:true,bridgeMarket:true,marketRecoveryOnly:true,developmentSlots:0};
 const choice=chooseRecruit([p],roster,90000,s);A.equal(choice?.player.pid,170);A.equal(choice.amount,45700);A.equal(choice.bridge,true);
 A.equal(chooseRecruit([p],roster,90000,{...s,budget:110000}),null);
 A.equal(chooseRecruit([p],roster,90000,{...s,protectedPids:new Set([170])}),null);
 A.equal(chooseRecruit([p],roster,90000,{...s,regionalRestrictions:true,region:'NA',importRestriction:5}),null);
 A.equal(chooseRecruit([{...p,studioMarketWait:7}],roster,90000,s),null);
 A.equal(chooseRecruit([p],roster,90000,{...s,upgradeWindow:false}),null);
});
test('actual autoSign recovers an unsigned star for the current season without forcing a roster cut',async()=>{
 const fs=require('node:fs'),m=await import('../src/js/worker/core/management.mjs');
 const source=fs.readFileSync('src/js/worker/core/freeAgents.js','utf8'),body=source.slice(source.indexOf('async function autoSign('),source.indexOf('\n/**',source.indexOf('async function autoSign(')));
 const make=(pid,pos,ovr,amount,tid)=>({pid,tid,pos,ratings:[{ovr,pot:ovr,pos}],born:{year:2000,loc:'KR'},value:ovr,contract:{amount,exp:2022},freeAgentMood:[0,0]});
 const roster=['TOP','JGL','MID','ADC','SUP','SUP'].map((pos,i)=>make(i,pos,40,15000,1));
 const star={...make(170,'MID',82,120000,-1),studioMarketWait:30,yearsFreeAgent:0},players=roster.concat(star);
 const g={studioProject:{matchEngineVersion:3},phase:0,season:2021,PHASE:{PRESEASON:0,AFTER_TRADE_DEADLINE:5,PLAYOFFS:6,MSI:2,FREE_AGENCY:9},daysLeft:0,userTids:[0],teamCountryCache:['KR','KR'],teamNamesCache:['User','Team'],teamAbbrevsCache:['U','T'],minRosterSize:5,maxRosterSize:10,minContract:15000,maxContract:999000,salaryCap:200000,divs:[]};
 let stats=0;
 const idb={getCopies:{teamsPlus:async()=>[{tid:1,strategy:'contending'}]},cache:{teams:{getAll:async()=>[{tid:1}],get:async tid=>({tid})},teamSeasons:{indexGet:async()=>({hype:.5})},players:{indexGetAll:async(_,tid)=>players.filter(p=>p.tid===tid),put:async()=>{}},markDirtyIndexes:()=>{}}};
 const team={getPayroll:async tid=>[players.filter(p=>p.tid===tid).reduce((n,p)=>n+p.contract.amount,0)],rosterAutoSort:async()=>{}};
 const deps={...m,Identity:require('../src/js/common/playerIdentity.cjs'),Market:M,Academy:require('../src/js/common/academyAffiliations.cjs'),FamilyAI:require('../src/js/common/organizationAcademyAI.cjs'),Talent:require('../src/js/common/playerEcosystem.cjs'),organizationSettings:()=>({nativeIdentity:true,developmentSlots:0}),trainingTarget:()=>6,budgetProjection:()=>({budget:135700,investmentAllowance:0,investmentRisk:{mode:'conservative'}}),idb,g,team,player:{setContract:(p,c)=>{p.contract=c;},addStatsRow:async()=>{stats++;}},contractNegotiation:{protectedPids:async()=>new Set()},PLAYER:{FREE_AGENT:-1},local:{autoPlaySeasons:0},random:{shuffle:()=>{}},helpers:{leagueUrl:()=>'',formatCurrency:String},logEvent:()=>{}};
 const run=new Function(...Object.keys(deps),body+'\nreturn autoSign;')(...Object.values(deps));await run({marketRecovery:true});
 A.equal(star.tid,1);A.deepEqual(star.contract,{amount:45700,exp:2021});A.equal(stats,1);A.equal(roster.every(p=>p.tid===1),true);A.equal(star.studioMarketWait,0);
});