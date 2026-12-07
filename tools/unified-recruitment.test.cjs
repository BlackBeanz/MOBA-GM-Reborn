'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const R=require('../src/js/common/recruitmentMarket.cjs'),M=require('../src/js/common/transferCalibration.cjs'),Talent=require('../src/js/common/playerEcosystem.cjs'),Weekly=require('../src/js/common/weeklyNegotiations.cjs'),Academy=require('../src/js/common/academyAffiliations.cjs'),FamilyAI=require('../src/js/common/organizationAcademyAI.cjs');
const p={pid:100,tid:-1,studioAmbition:'competition',born:{year:2008,loc:'EU'},ratings:[{pos:'MID',ovr:70,pot:90}],contract:{amount:30000,exp:2037},freeAgentMood:[0,0,0,0]};
const settings={tid:1,minimum:6,rosterSize:4,budget:150000,cap:150000,minContract:15000,maxContract:999000};
test('AI bids reserve minimum roster wages and use preferred term',()=>{
 const b=R.bid(p,{amount:30000,natural:true},settings,100000,2036);
 A.deepEqual(b,{tid:1,amount:32400,years:1,exp:2037});
 A.equal(R.bid(p,{amount:40000,natural:true},settings,100000,2036),null);
 const security=R.bid({...p,studioAmbition:'security'},{amount:30000,natural:false},settings,100000,2036);A.equal(security.years,3);
});
const offer=(tid,amount,clubAppeal,organizationTid=tid)=>({tid,amount,years:1,exp:2037,organizationTid,context:{market:30000,preferredYears:1,mood:0,clubAppeal}});
test('market chooses attractive bid rather than arrival order, one offer per organization',()=>{
 const bids=[offer(0,32000,-.2),offer(1,30000,.25),offer(2,35000,-.1,1)];
 A.deepEqual(R.rank(bids).map(b=>b.tid),[1,0]);A.deepEqual(R.rank(bids.slice().reverse()).map(b=>b.tid),[1,0]);
 A.equal(R.rank([offer(0,70000,-.2),bids[1]])[0].tid,0);
});
test('clearing tries next valid bidder and never signs the same player twice',async()=>{
 const attempts=[];const result=await R.clear(new Map([[100,[offer(1,35000,.3),offer(2,30000,.1),offer(0,30000,0)]],[101,[offer(1,30000,.3)]]]),async(pid,b)=>{attempts.push([pid,b.tid]);return b.tid!==1;});
 A.deepEqual(attempts,[[100,1],[100,2],[101,1]]);A.deepEqual(result,[{pid:100,tid:2,amount:30000,bidders:3}]);
});
test('academy pathway attracts young high-upside players without promising senior starts',()=>{
 const young={...p,born:{year:2016},studioAmbition:'development'};
 const academy={tid:2,season:2036,tier:2,hype:.15,pop:2,starter:true},parent={tier:1,hype:.8,pop:8,reputation:80};
 A.ok(M.clubAppeal(young,{...academy,parent},'development').score>M.clubAppeal(young,academy,'development').score);
 A.equal(M.clubAppeal({...young,born:{year:2007}},{...academy,parent},'development').components.pathway,undefined);
 A.ok(M.clubAppeal(young,{...academy,parent,starter:false},'development').components.pathway<M.clubAppeal(young,{...academy,parent},'development').components.pathway);
 A.equal(M.clubAppeal(young,{...academy,parent:{...parent,tier:2}},'development').components.pathway,undefined);
});
test('contracted players reject undesirable transfers and retain actual wage and term',()=>{
 const player={...p,tid:1,contract:{amount:60000,exp:2038}},current={tid:1,season:2036,tier:1,hype:.9,pop:10,starter:true,reputation:80,region:'EU'},bench={tid:2,season:2036,tier:2,hype:.1,pop:2,starter:false,reputation:0,region:'EU'};
 const before=JSON.stringify(player);A.equal(R.consent(player,current,bench,2036).accepted,false);A.equal(R.consent({...player,tid:2}, {...bench,starter:true},current,2036).accepted,true);A.equal(JSON.stringify(player),before);
});
test('actual free agency worker submits multiple AI bids and settles the preferred club once',async()=>{
 const src=fs.readFileSync('src/js/worker/core/freeAgents.js','utf8'),a=src.indexOf('async function autoSign('),body=src.slice(a,src.indexOf('\n/**',a));
 const target={...p,pid:900,tid:-1,contract:{amount:30000,exp:2037},born:{year:2015,loc:'EU'},studioAmbition:'competition'};
 const clubs=[{tid:0,did:0},{tid:1,did:0},{tid:2,did:1}],players=[target],events=[],signings=[];
 const g={season:2036,phase:8,PHASE:{FREE_AGENCY:8,PLAYOFFS:4,MSI:3,AFTER_TRADE_DEADLINE:2},daysLeft:21,userTids:[0],studioProject:{matchEngineVersion:3},divs:[{did:0,studioTier:1},{did:1,studioTier:2}],minRosterSize:5,maxRosterSize:6,minContract:15000,maxContract:999000,salaryCap:500000,teamCountryCache:['EU','EU','EU'],teamNamesCache:['User','Premier','Regional'],teamAbbrevsCache:['U','P','R']};
 const idb={getCopies:{teamsPlus:async()=>clubs.map(t=>({...t,strategy:'contending',seasonAttrs:{hype:.5}}))},cache:{teams:{getAll:async()=>clubs,get:async tid=>clubs.find(t=>t.tid===tid)},teamSeasons:{indexGet:async(_,key)=>({hype:key.startsWith('1,')?.9:.2,pop:5})},players:{get:async pid=>players.find(p=>p.pid===pid),indexGetAll:async(_,tid)=>players.filter(p=>p.tid===tid),put:async p=>signings.push(p.pid)},markDirtyIndexes:()=>{}}};
 const deps={g,idb,ContractMarket:require('../src/js/common/contractMarket.cjs'),Recruitment:R,Market:M,Talent,Weekly,Academy,FamilyAI,organizationSettings:()=>({nativeIdentity:true}),trainingTarget:()=>5,matchReadiness:p=>M.ovr(p),clubBudget:()=>200000,regionalStarterOverride:()=>undefined,reputationScore:()=>0,chooseRecruit:pool=>pool.length?{player:pool[0],amount:30000,natural:true}:null,contractNegotiation:{protectedPids:async()=>new Set()},team:{getPayroll:async tid=>[players.filter(p=>p.tid===tid).reduce((n,p)=>n+p.contract.amount,0)],rosterAutoSort:async()=>{}},player:{setContract:(p,c)=>{p.contract=c}},PLAYER:{FREE_AGENT:-1},local:{autoPlaySeasons:0},random:{shuffle:a=>a.reverse()},helpers:{leagueUrl:()=>'',formatCurrency:String},logEvent:e=>events.push(e)};
 const run=new Function(...Object.keys(deps),body+'\nreturn autoSign;')(...Object.values(deps));await run();A.equal(target.tid,1);A.deepEqual(signings,[900]);A.equal(events.length,1);A.match(events[0].text,/2 organization offers/);await run();A.deepEqual(signings,[900]);
});
test('targeted cash negotiation fixes the exact player and respects seller replacement coverage',async()=>{
 const {negotiatePurchase,feeBudget}=await import('../src/js/worker/core/transferMarket.mjs');
 const roles=['TOP','JGL','MID','ADC','SUP'];
 const make=(pid,pos,ovr)=>({pid,tid:pid>=100?1:0,pos,born:{year:2010,loc:'EU'},ratings:[{pos,ovr,pot:ovr,region:'EU'}],contract:{amount:15000,exp:2038}});
 const s={season:2036,minimum:5,maximum:10,region:'EU',minContract:15000,maxContract:999000,cap:500000,strategy:'contending',economicBudget:500000};
 const buyer={tid:0,cash:400000,settings:s,roster:roles.map((r,i)=>make(i,r,r==='MID'?30:60))};
 const seller={tid:1,cash:100000,settings:s,roster:roles.map((r,i)=>make(100+i,r,r==='MID'?80:60)).concat(make(110,'MID',78))};
 const result=negotiatePurchase(buyer,seller,102);A.ok(result.offer);A.deepEqual(result.offer[1].pids,[102]);A.ok(result.offer[0].cash<=feeBudget(buyer.cash));A.ok(result.negotiation.fee>=result.negotiation.floor&&result.negotiation.fee<=result.negotiation.ceiling);
 A.equal(negotiatePurchase(buyer,{...seller,roster:seller.roster.filter(p=>p.pid!==110)},102).reason,'seller-roster');
 A.equal(negotiatePurchase(buyer,seller,102,()=>true).reason,'unavailable');
});
