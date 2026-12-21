'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Market=require('../src/js/common/transferCalibration.cjs'),Pricing=require('../src/js/common/marketPricing.cjs'),Elite=require('../src/js/common/eliteMarket.cjs');
const source=fs.readFileSync(path.join(__dirname,'../src/js/worker/core/freeAgents.js'),'utf8');
const start=source.indexOf('async function decreaseDemands()');
const body=source.slice(start,source.indexOf('/**\n * Get contract amount',start));
test('worker uses valid persistent bids and preserves protected negotiation quotes',async()=>{
 const g={season:2025,phase:8,daysLeft:24,PHASE:{FREE_AGENCY:8},studioProject:{matchEngineVersion:3},minContract:15000,maxContract:999000};
 const bid=(tid,amount)=>({tid,amount,score:1,years:2,exp:2027});
 const p={pid:99,tid:-1,ratings:[{ovr:85,pot:85,pos:'MID'}],born:{year:2000},contract:{amount:160000,exp:2027},studioMarketWait:6,freeAgentMood:[0],injury:{gamesRemaining:0},studioEliteMarket:{season:2025,due:22,bids:[bid(1,230000),bid(2,220000),bid(3,900000)]}};
 const locked={...p,pid:100,contract:{...p.contract},freeAgentMood:[0]};
 let reservations=[];
 const deps={g,Market,Pricing,Elite,PLAYER:{FREE_AGENT:-1},Academy:{root:t=>t.tid},contractNegotiation:{protectedPids:async()=>new Set([100]),rivalMarket:async()=>new Map()},
  eligibleRival:async(_pid,b)=>b.tid!==3,marketContexts:async(_g,_idb,options)=>{reservations=options.reservations;return [];},affordableAsk:()=>90000,
  idb:{cache:{players:{indexGetAll:async()=>[p,locked],put:async()=>{}},teams:{getAll:async()=>[{tid:1},{tid:2},{tid:3}]}}}};
 const decrease=new Function(...Object.keys(deps),body+'\nreturn decreaseDemands;')(...Object.values(deps));
 await decrease();
 assert.equal(p.contract.amount,166400);assert.equal(locked.contract.amount,160000);
 assert.equal(p.studioMarketWait,7);assert.equal(locked.studioMarketWait,7);
 assert.deepEqual(reservations.map(x=>x.bid.tid),[1,2]);
});

test('market context subtracts outstanding bids and released wages before forecasting another opening',async()=>{
 const src=fs.readFileSync(path.join(__dirname,'../src/js/worker/core/transferCalibration.mjs'),'utf8');
 const code=src.slice(src.indexOf('export async function marketContexts('),src.indexOf('export function wantsMarket(')).replace(/export /g,'');
 const g={season:2025,studioProject:{matchEngineVersion:3},minContract:15000,maxContract:999000,maxRosterSize:10,minRosterSize:5,userTids:[0],divs:[],teamCountryCache:{1:'NA',2:'NA'},regionalRestrictions:false};
 const roles=['TOP','JGL','MID','ADC','SUP'];
 const players=roles.map((pos,pid)=>({pid,tid:1,ratings:[{ovr:65,pos}],contract:{amount:15000,exp:2027}}));
 const star={pid:99,tid:-1,ratings:[{ovr:85,pot:85,pos:'MID'}],contract:{amount:160000,exp:2027},born:{year:2000,loc:'NA'}};
 const idb={cache:{teams:{getAll:async()=>[{tid:1},{tid:2}]},players:{indexGetAll:async()=>players},releasedPlayers:{getAll:async()=>[{tid:1,contract:{amount:25000,exp:2027}}]},teamSeasons:{indexGet:async()=>({hype:.5})}}};
 const deps={g,idb,Market,Pricing,Academy:{root:t=>t.tid},budgetProjection:()=>({budget:350000,investmentAllowance:100000}),teamBudget:()=>350000,reputationScore:()=>50,regionalStarterOverride:()=>undefined,marketQuote:a=>a,Talent:{ambition:()=> 'earnings'}};
 const {marketContexts,projectedMarket}=new Function(...Object.keys(deps),code+'\nreturn {marketContexts,projectedMarket};')(...Object.values(deps));
 const contexts=await marketContexts(g,idb,{reservations:[{p:star,bid:{tid:1,amount:180000,exp:2027}}]});
 assert.equal(contexts[0].room,70000);assert.equal(contexts[0].normalRoom,-30000);
 assert.equal(contexts[0].roster.length,6);assert.equal(contexts[0].fullRoster.length,5);
 assert.ok(!projectedMarket(star,contexts,g).some(b=>b.tid===1));
 assert.ok(projectedMarket(star,contexts,g).some(b=>b.tid===2));
});
