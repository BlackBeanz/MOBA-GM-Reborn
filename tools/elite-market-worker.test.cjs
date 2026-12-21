'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const Market=require('../src/js/common/transferCalibration.cjs'),Weekly=require('../src/js/common/weeklyNegotiations.cjs'),Elite=require('../src/js/common/eliteMarket.cjs'),Risk=require('../src/js/common/investmentRisk.cjs');
// Exercise the actual worker functions with an isolated in-memory cache and deterministic scouting.
// The surrounding legacy module has Flow annotations and browser dependencies, so isolate the
// untyped recruitment/settlement functions rather than launching a browser.
const source=fs.readFileSync(path.join(__dirname,'../src/js/worker/core/freeAgents.js'),'utf8');
const worker=source.slice(source.indexOf('async function autoSign('),source.indexOf('/**\n * Decrease contract demands'));
assert.ok(worker.includes('async function signRivalOffer'));
function fixture(){
 const risks={};
 const g={season:2025,phase:8,PHASE:{FREE_AGENCY:8,PLAYOFFS:3,AFTER_TRADE_DEADLINE:2},daysLeft:25,studioProject:{matchEngineVersion:3},userTids:[0],minRosterSize:5,maxRosterSize:10,minContract:15000,maxContract:999000,salaryCap:999000,divs:[],teamNamesCache:['User','One','Two'],teamAbbrevsCache:['U','O','T']};
 const p={pid:99,tid:-1,firstName:'Star',born:{year:2000},ratings:[{ovr:85,pot:85,pos:'MID'}],contract:{amount:100000,exp:2027}};
 const roles=['TOP','JGL','MID','ADC','SUP'];
 const rows=new Map([[99,p]]);
 for(const tid of [1,2])for(const [i,pos] of roles.entries())rows.set(tid*10+i,{pid:tid*10+i,tid,ratings:[{ovr:60,pos}],contract:{amount:15000,exp:2027}});
 const clubs=[{tid:1},{tid:2}],budgets={1:350000,2:80000},events=[];
 const idb={getCopies:{teamsPlus:async()=>clubs},cache:{players:{indexGetAll:async(_index,key)=>[...rows.values()].filter(p=>Array.isArray(key)?p.tid>=0:p.tid===key),get:async pid=>rows.get(pid),put:async p=>rows.set(p.pid,p)},teams:{getAll:async()=>clubs,get:async tid=>clubs.find(t=>t.tid===tid)},teamSeasons:{indexGet:async(_index,key)=>({tid:Number(key.split(',')[0]),hype:.5})},markDirtyIndexes:()=>{}}};
 const team={getPayroll:async tid=>[[...rows.values()].filter(p=>p.tid===tid).reduce((s,p)=>s+p.contract.amount,0)],rosterAutoSort:async()=>{}};
 const projection=(_g,t)=>({budget:budgets[t.tid],investmentAllowance:50000,championshipWindow:true,investmentRisk:risks[t.tid]});
 const deps={Identity:require('../src/js/common/playerIdentity.cjs'),g,idb,team,Market,Weekly,Elite,Risk,Academy:{controlled:()=>false,coverage:()=>true},Race:{snapshot:()=>[],response:()=>null},FamilyAI:{},Talent:{preferredEliteTerm:()=>2,ambition:()=> 'earnings',preference:()=>0,age:()=>25},organizationSettings:()=>({nativeIdentity:true}),trainingTarget:()=>5,matchReadiness:()=>0,regionalStarterOverride:()=>undefined,budgetProjection:projection,clubBudget:(_g,t)=>budgets[t.tid],reputationScore:()=>50,chooseRecruit:(pool,roster,payroll,s)=>{const amount=s.tid===1?100000:150000;return pool.some(p=>p.pid===99)&&s.budget-payroll>=amount?{player:pool.find(p=>p.pid===99),amount,transformational:true,natural:false}:null;},local:{autoPlaySeasons:0},random:{shuffle:()=>{}},PLAYER:{FREE_AGENT:-1},contractNegotiation:{protectedPids:async()=>new Set()},player:{setContract:(p,c)=>{p.contract=c;},addStatsRow:async()=>{}},helpers:{leagueUrl:()=>'',formatCurrency:String},logEvent:e=>events.push(e)};
 const autoSign=new Function(...Object.keys(deps),worker+'\nreturn autoSign;')(...Object.values(deps));
 const advance=async day=>{g.daysLeft=day;await autoSign();};
 return {rows,budgets,events,advance,risks};
}
for(const invalid of [false,true])test('worker settles persisted competing bids '+(invalid?'with budget fallback':'in favor of the better later bid'),async()=>{
 const f=fixture();await f.advance(25);
 assert.equal(f.rows.get(99).tid,-1);assert.equal(f.rows.get(99).studioEliteMarket.bids.length,1);
 f.rows.set(99,JSON.parse(JSON.stringify(f.rows.get(99))));
 f.budgets[2]=350000;await f.advance(24);
 assert.equal(f.rows.get(99).studioEliteMarket.bids.length,2);
 assert.equal(f.rows.get(99).studioEliteMarket.due,22);
 await f.advance(23);assert.equal(f.rows.get(99).tid,-1);
 if(invalid)f.budgets[2]=80000;
 await f.advance(22);
 assert.equal(f.rows.get(99).tid,invalid?1:2);
 assert.equal(f.rows.get(99).studioEliteMarket,undefined);
 assert.equal(f.events.length,1);
});

test('worker offers a financially possible term and revalidates the guarantee at settlement',async()=>{
 const f=fixture();
 const safe=Risk.profile({cash:900000,net:350000,eligible:true,premier:true,finalist:true,minimum:5});
 const unsafe=Risk.profile({cash:0,net:75000,minimum:5});
 f.risks[1]=unsafe;await f.advance(25);
 assert.equal(f.rows.get(99).studioEliteMarket.bids[0].years,1);
 f.risks[2]=safe;f.budgets[2]=350000;await f.advance(24);
 assert.equal(f.rows.get(99).studioEliteMarket.bids.find(b=>b.tid===2).years,2);
 // The annual payroll budget is unchanged, but the longer guarantee now exceeds its runway.
 f.risks[2]=unsafe;await f.advance(22);
 assert.equal(f.rows.get(99).tid,1);assert.equal(f.rows.get(99).contract.exp,2026);
});

test('recovery mode stops discretionary recruitment when natural-role coverage is complete',async()=>{
 const f=fixture();f.risks[1]=Risk.profile({cash:-100000,net:100000,minimum:5});
 await f.advance(25);
 assert.equal(f.rows.get(99).tid,-1);assert.equal(f.rows.get(99).studioEliteMarket,undefined);
});
