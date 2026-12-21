'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Market=require('../src/js/common/transferCalibration.cjs'),Weekly=require('../src/js/common/weeklyNegotiations.cjs'),Finance=require('../src/js/common/sustainableFinance.cjs');
const p={pid:100,tid:1,studioFormerClub:3,pos:'MID',ratings:[{pos:'MID',ovr:70}]};
const big={tid:0,hype:.0615,pop:10.0373,tier:1,starter:true},hot={tid:7,hype:.8301,pop:3.0112,tier:1,starter:true};
test('actual European save examples: competitive player favors momentum, earnings player favors market size',()=>{
 const appeal=(c,a)=>Market.clubAppeal(p,c,a).score;
 assert.ok(appeal(hot,'competition')>appeal(big,'competition'));
 assert.ok(appeal(big,'earnings')>appeal(hot,'earnings'));
});
test('a regional starting role can beat a premier bench, ambition changes weighting',()=>{
 const regional={tid:9,tier:2,hype:.8,pop:3,starter:true},bench={tid:0,tier:1,hype:.8,pop:3,starter:false};
 assert.ok(Market.clubAppeal(p,regional,'development').score>Market.clubAppeal(p,bench,'development').score);
 assert.ok(Market.clubAppeal(p,{...bench,starter:true},'competition').score>Market.clubAppeal(p,regional,'competition').score);
});
test('incumbent loyalty uses actual current club; unsigned player retains former club preference',()=>{
 assert.equal(Market.clubAppeal(p,{tid:1}).components.loyalty,.06);
 assert.equal(Market.clubAppeal(p,{tid:3}).components.loyalty,0);
 assert.equal(Market.clubAppeal({...p,tid:-1},{tid:3}).components.loyalty,.06);
});
test('offer rankings consider appeal and allow salary to overcome it',()=>{
 const ctx=tid=>({market:50000,preferredYears:2,mood:0,clubAppeal:tid===7?.25:-.1});
 const bids=[{tid:0,amount:55000,years:2},{tid:7,amount:50000,years:2}];
 assert.equal(Weekly.rankBids(bids,b=>ctx(b.tid))[0].tid,7);
 assert.equal(Weekly.rankBids([{...bids[0],amount:85000},bids[1]],b=>ctx(b.tid))[0].tid,0);
 assert.ok(Market.clubAsk(50000,.45,15000,999000)<50000);
 assert.ok(Market.clubAsk(50000,-.45,15000,999000)>50000);
 assert.equal(Market.clubAsk(15000,.45,15000,999000),15000);
});
test('renewal market decisions weigh the incumbent and keep probability bounded',()=>{
 const args={ambition:'competition',starter:true,winRate:.5,incumbentSalary:50000,alternativeSalary:50000,alternativeStarter:true};
 assert.ok(Market.exitChance({...args,appealGap:.24})>Market.exitChance(args));
 assert.equal(Market.exitChance({...args,appealGap:-.2}),0);
 assert.ok(Market.exitChance({...args,appealGap:100})<=.4);
 assert.ok(Market.exitChance({...args,ambition:'earnings',appealGap:.24,alternativeSalary:35000})<Market.exitChance({...args,ambition:'earnings',appealGap:.24}));
});
test('tiered commercial boost increases premier recurring payroll but keeps old single-tier model',()=>{
 const args={hype:.5,pop:4,reputation:20};
 const base=Finance.plan(args),senior=Finance.plan({...args,tieredMarket:true,tier:1}),regional=Finance.plan({...args,tieredMarket:true,tier:2});
 assert.deepEqual(Finance.plan({...args,pop:10}),base);
 assert.ok(senior.income>base.income&&senior.income>regional.income);
 assert.ok(Finance.payrollBudget(senior).budget>Finance.payrollBudget(regional).budget);
 assert.equal(senior.operating,base.operating);
});

test('worker loads live club season records and identifies actual roster opportunity',async()=>{
 const {negotiationAppeal,wantsMarket}=await import('../src/js/worker/core/transferCalibration.mjs');
 const g={studioProject:{matchEngineVersion:3},season:2035,divs:[{did:0,studioTier:1},{did:1,studioTier:2}],userTids:[],maxContract:999000,minContract:15000};
 const clubs=[{tid:0,did:0},{tid:7,did:0}];
 const idb={cache:{teams:{get:async tid=>clubs.find(c=>c.tid===tid)},teamSeasons:{indexGet:async(_,key)=>key.startsWith('0,')?big:hot},players:{indexGetAll:async()=>[]}}};
 const player={...p,tid:-1,studioAmbition:'competition'};
 assert.ok(await negotiationAppeal(g,idb,player,7)>await negotiationAppeal(g,idb,player,0));
 const old={tid:1,tier:2,roster:[p],fullRoster:[p],record:{hype:.1,pop:2},room:100000,min:15000,minimum:5,maximum:10,reputation:0};
 const noRoom={...old,tid:7,tier:1,roster:[],fullRoster:[],record:hot,room:0};
 assert.equal(wantsMarket({...p,studioAmbition:'competition',contract:{amount:50000}},{amount:50000},old,[noRoom],g),false);
});
