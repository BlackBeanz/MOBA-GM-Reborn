'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),T=require('../src/js/common/transferEconomy.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
const p=(pid,tid,pos,ovr,amount=40000)=>({pid,tid,ratings:[{pos,ovr,pot:ovr,MMR:2200+9*ovr,region:'NA'}],born:{year:2005,loc:'NA'},studioAmbition:'competition',contract:{amount,exp:2032},gamesUntilTradable:0});
const settings={season:2030,strategy:'contending',minimum:6,maximum:10,region:'NA',minContract:15000,maxContract:999000,cap:1e9,hype:.6};
const context=(tid,tier,cash,mid,extra=[])=>({tid,tier,cash,minimum:6,settings,roster:[...roles.map((r,i)=>p(tid*100+i,tid,r,r==='MID'?mid:55)),p(tid*100+5,tid,'TOP',40),...extra]});
test('healthy premier clubs do not list talent; independent regional sellers require legal surplus',()=>{
 const seller=context(2,2,100000,80,[p(206,2,'MID',74)]);
 A.ok(T.listings(seller,2030).some(x=>x.pid===202));
 A.deepEqual(T.listings({...seller,controlled:true},2030),[]);
 A.deepEqual(T.listings({...seller,affiliate:true},2030),[]);
 A.deepEqual(T.listings({...seller,tier:1},2030),[]);
 A.deepEqual(T.listings({...seller,roster:seller.roster.slice(0,6)},2030),[]);
 A.ok(!T.listings(seller,2030,p=>p.pid===202).some(x=>x.pid===202));
 A.deepEqual(T.listings(seller,2032),[]);
});
test('financial pressure lowers reserve and increases willingness to list replaceable talent',()=>{
 const seller=context(2,2,100000,86,[p(206,2,'MID',71)]);
 A.ok(!T.listings(seller,2030).some(x=>x.pid===202));
 A.ok(T.listings({...seller,cash:-100000},2030).some(x=>x.pid===202));
 A.equal(T.recoveryPressure(100000,100000),0);
 A.ok(T.reserveFee(seller.roster[2],2030,1)<=T.reserveFee(seller.roster[2],2030,0));
});
test('bids obey price floor, treasury ceiling, mutual utility and player preference',()=>{
 A.equal(T.bidPrice(10,-4,5000,8000),6950);
 A.equal(T.bidPrice(4,-5,5000,100000),null);
 A.equal(T.bidPrice(10,-4,5000,2000),null);
 A.deepEqual(T.rankBids([{tid:3,fee:9000,appeal:-.1},{tid:2,fee:5000,appeal:.1},{tid:1,fee:6000,appeal:.1}]).map(x=>x.tid),[1,2]);
});
test('real listed purchase preserves assets, roster legality and cash conservation',async()=>{
 const M=await import('../src/js/worker/core/transferMarket.mjs');
 const seller=context(2,2,100000,80,[p(206,2,'MID',79)]),buyer=context(0,1,100000,25);
 const listing=T.listings(seller,2030).find(x=>x.pid===202);
 const bid=M.listedPurchase(buyer,seller,listing,2030);
 A.ok(bid);A.deepEqual(bid.offer[1].pids,[202]);A.deepEqual(bid.offer[0].pids,[]);
 A.ok(M.feeAdjusted(M.assessPair(bid.offer,[buyer,seller]),bid.offer).every(x=>x.valid&&x.delta>0));
 const after=M.settleCash(bid.offer,[{cash:buyer.cash},{cash:seller.cash}]);A.equal(after[0].cash+after[1].cash,200000);A.equal(after[1].studioTransferFeesReceived,bid.fee);
 A.equal(M.listedPurchase({...buyer,cash:0},seller,listing,2030),null);
 A.equal(M.listedPurchase(buyer,{...seller,roster:seller.roster.slice(0,6)},listing,2030),null);
 A.equal(M.feeBudget(2000000),250000);
});
test('worker integration retains the atomic settlement and excludes user clubs',()=>{
 const src=fs.readFileSync('src/js/worker/core/trade.js','utf8');
 A.match(src,/async function listingMarket\(excluded,limit\)/);
 A.match(src,/!g.userTids.includes\(t.tid\)/);
 A.match(src,/await processTrade\(s,offer.map\(t=>t.tid\).*false,\{pid:p.pid,bids:ranked.length\}\)/);
 A.match(src,/await idb.cache.commitTradeBatch/);
 A.match(src,/studioLastTransfer=\{season,from:tids\[j\],to:p.tid,fee:fees\[1-j\]/);
});

test('seller listings reject malformed expiry and nonpositive wages',()=>{
 const seller=context(2,2,100000,80,[p(206,2,'MID',74)]);
 const target=seller.roster.find(x=>x.pid===202);
 A.ok(T.listings(seller,2030).some(x=>x.pid===202));
 for(const contract of [{amount:40000},{amount:40000,exp:NaN},{amount:40000,exp:2032.5},{amount:0,exp:2032},{amount:-1,exp:2032}]){
  target.contract=contract;
  A.ok(!T.listings(seller,2030).some(x=>x.pid===202));
 }
});

test('repeated transfer settlements conserve treasury and cumulative fee history without mutating inputs',async()=>{
 const M=await import('../src/js/worker/core/transferMarket.mjs');
 const initial=[{cash:200000,studioTransferFeesPaid:1000},{cash:100000,studioTransferFeesReceived:1000}];
 const snapshot=JSON.parse(JSON.stringify(initial));
 const first=M.settleCash([{cash:20000},{cash:0}],initial);
 const second=M.settleCash([{cash:0},{cash:10000}],first);
 A.deepEqual(initial,snapshot);
 A.deepEqual(second.map(r=>r.cash),[190000,110000]);
 A.deepEqual(second.map(r=>r.studioTransferFeesPaid),[21000,10000]);
 A.deepEqual(second.map(r=>r.studioTransferFeesReceived),[10000,21000]);
 A.equal(second.reduce((n,r)=>n+r.cash,0),300000);
 const before=JSON.parse(JSON.stringify(second));
 for(const fees of [[50000,0],[1,1],[-1,0],[0,0.5]]){
  A.throws(()=>M.settleCash(fees.map(cash=>({cash})),second));
  A.deepEqual(second,before);
 }
});

test('indebted premier teams list expensive replaceable stars, not irreplaceable starters',()=>{
 const seller=context(2,1,-200000,90,[p(206,2,'MID',72),p(207,2,'ADC',65)]);
 seller.roster[2].contract.amount=180000;
 const listing=T.listings(seller,2030);
 A.equal(listing[0].pid,202);
 A.ok(!listing.some(x=>x.pid===201));
 A.deepEqual(T.listings({...seller,cash:0},2030),[]);
 A.deepEqual(T.listings({...seller,controlled:true},2030),[]);
 A.deepEqual(T.listings({...seller,affiliate:true},2030),[]);
 A.ok(!T.listings(seller,2030,p=>p.pid===202).some(x=>x.pid===202));
 const weak={...seller,roster:seller.roster.map(p=>p.pid===206?{...p,ratings:[{pos:'MID',ovr:49}]}:p)};
 A.ok(!T.listings(weak,2030).some(x=>x.pid===202));
});
test('recovering premier listing allows a real same-tier sale when the offer benefits both clubs',async()=>{
 const M=await import('../src/js/worker/core/transferMarket.mjs');
 const seller=context(2,1,-100000,80,[p(206,2,'MID',79)]),buyer=context(0,1,100000,25);
 seller.settings={...seller.settings,transferRecovery:1,economicBudget:250000};
 const listing=T.listings(seller,2030).find(x=>x.pid===202);
 const bid=M.listedPurchase(buyer,seller,listing,2030);
 A.ok(bid);A.deepEqual(bid.offer[1].pids,[202]);
 A.equal(M.listedPurchase(buyer,{...seller,cash:100000},listing,2030),null);
 const after=M.settleCash(bid.offer,[{cash:buyer.cash},{cash:seller.cash}]);
 A.equal(after[0].cash+after[1].cash,0);A.ok(after[1].cash>seller.cash);
});
