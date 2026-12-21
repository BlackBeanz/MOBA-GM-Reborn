'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const settings={nativeIdentity:true,season:2026,strategy:'contending',minimum:6,maximum:10,region:'NA',regionalRestrictions:true,importRestriction:3,minContract:15000,maxContract:999000,cap:1e9,economicBudget:400000,developmentSlots:2,coachPlan:{enabled:true},hype:.5};
function club(tid){return {tid,cash:100000,settings:{...settings},roster:[...roles,'TOP','MID','SUP'].map((pos,i)=>({pid:tid*10+i,tid,born:{year:2004,loc:'NA'},ratings:[{pos,ovr:40+(tid*7+i*3)%35,pot:80,region:'NA'}],contract:{amount:25000,exp:2028},injury:{type:'Healthy'},gamesUntilTradable:0}))};}
test('snapshot memoized V3 evaluation is identical to direct evaluation including development and roster eligibility',async()=>{
 const M=await import('../src/js/worker/core/tradeValuation.mjs'),a=club(0),b=club(1),evaluate=M.createTradeEvaluator(a.roster,a.settings);
 for(const p of b.roster)for(const q of a.roster){const actual=evaluate([p],[q.pid]),expected=M.evaluateRosterTrade(a.roster,[p],[q.pid],a.settings);A.deepEqual(actual,expected);}
 A.deepEqual(evaluate([],[]),M.evaluateRosterTrade(a.roster,[],[],a.settings));
});
test('116-club market pages visit every eligible club and preserve globally ranked offers',async()=>{
 const M=await import('../src/js/worker/core/transferMarket.mjs'),source=fs.readFileSync('src/js/worker/core/trade.js','utf8'),g={lid:1,season:2026,phase:0,userTid:0,userTids:[0],numTeams:116},contexts=Array.from({length:116},(_,tid)=>club(tid)),visited=[];
 const team={tradeContext:async tid=>{if(tid)visited.push(tid);return contexts[tid];}};
 const core=source.slice(source.indexOf('async function marketOffers('),source.indexOf('// One bounded targeted search'));
 const market=new Function('g','team','idb','findOffer','findPurchase','tradeWindowClosed','isUntradable',core+'\nreturn marketOffers;')(g,team,{cache:{teams:{get:async tid=>({tid})}}},M.findOffer,M.findPurchase,()=>false,()=>false);
 let start=0,scope=null,offers=[],pages=0;const t=performance.now();
 do{const result=await market([5],[],null,{start,scope});A.ok(result.next-start<=8);A.equal(result.total,116);scope=result.scope;start=result.next;offers=offers.concat(result.offers);pages++;}while(start<116);
 A.equal(pages,15);A.deepEqual(visited,Array.from({length:115},(_,i)=>i+1));
 const top=offers.sort((a,b)=>b.score-a.score||a.tid-b.tid).slice(0,15),legacy=await market([5],[],null);A.deepEqual(top,legacy);
 g.season++;await A.rejects(market([5],[],null,{start:8,scope}),/changed/);
 console.log('116-club market: 15 pages, '+top.length+' offers, '+Math.round(performance.now()-t)+' ms including repeat full search');
});
test('UI resets on rejection or timeout and discards canceled results',()=>{
 const src=fs.readFileSync('src/js/ui/views/TradingBlock.js','utf8');
 A.match(src,/Promise\.race/);A.match(src,/30000/);A.match(src,/clearTimeout\(timer\)/);A.match(src,/if\(token!==this\.searchToken\)return/);A.match(src,/catch\(e\)\{if\(token===this\.searchToken\)this\.setState\(\{asking:false/);
});
