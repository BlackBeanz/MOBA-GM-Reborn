const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), {performance}=require('node:perf_hooks');
const mod=import('../src/js/worker/core/fastSim.mjs');
const source=fs.readFileSync(path.join(__dirname,'../src/js/worker/core/game.js'),'utf8');
const draftSource=fs.readFileSync(path.join(__dirname,'../src/js/worker/core/draft.js'),'utf8');
const makeOrder=new Function(draftSource.slice(draftSource.indexOf('async function setDraftOrder('),draftSource.indexOf('/**\n * Simulate draft picks until')).replace('conditions: Conditions','conditions')+'\nreturn setDraftOrder;')();
const roles=['TOP','JGL','MID','ADC','SUP'];
const keys='gs min fg fga fgp tp trb pf pts oppTw drb tov riftKills firstBlood stl ft fta courtTime'.split(' ');
const stats=()=>Object.fromEntries(keys.map(k=>[k,0]));
function fixture(dota=false){
 const champions=Array.from({length:140},(_,i)=>({name:`C${i}`,nameReal:`Champion ${i}`,hid:i,ratings:{early:.5,synergy:{},counter:{}}}));
 const patch=champions.map((c,i)=>({champion:c.name,cpid:i,rank:.45+(i%10)*.01,role:(dota?['OFF','ROAM','MID','SAFE','SUP']:roles)[i%5]}));
 const team=(id,ovr=60)=>({id,stat:{...stats(),ptsQtrs:[]},player:Array.from({length:7},(_,i)=>({id:id*10+i,pos:roles[i%5],ovr,injury:{type:'Healthy'},stat:stats(),champions:champions.map(c=>({name:c.name,skill:50+c.hid%10}))}))});
 return {champions,patch,team};
}
function seeded(){let n=123456789;return()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);}
function check(r,pool){
 assert.equal(r.team[0].stat.pts+r.team[1].stat.pts,1);
 assert.equal(r.team[0].stat.fg,r.team[1].stat.fga);assert.equal(r.team[1].stat.fg,r.team[0].stat.fga);
 assert.equal(r.team[0].stat.firstBlood+r.team[1].stat.firstBlood,1);
 for(const t of r.team){
  assert.equal(t.player.filter(p=>p.stat.min>0).length,5);assert.equal(t.ban.filter(b=>b.ban).length,5);
  assert.equal(t.stat.pf,t.stat.ptsQtrs[0]+t.stat.ptsQtrs[1]+t.stat.ptsQtrs[2]+t.stat.ptsQtrs[4]);
  assert.equal(t.stat.drb,t.stat.ptsQtrs[6]);assert.equal(t.stat.tov,t.stat.ptsQtrs[7]);
  for(const p of t.player.slice(0,5)){assert.ok(pool.rows.some(row=>row.cpid===p.stat.cpid&&row.champion===p.stat.champPicked));for(const [k,v] of Object.entries(p.stat))if(typeof v==='number')assert.ok(Number.isFinite(v),k);}
 }
 const d=r.team[0].draft.champions.drafted;assert.equal(d.length,20);assert.equal(new Set(d.map(x=>x.draft.name)).size,20);
}
test('fast match results fit legacy draft and stat shape, both LoL and Dota; shared pool never mutates',async()=>{
 const {createFastPool,simulateFast}=await mod;const rng=seeded();
 for(const dota of [false,true]){const f=fixture(dota),pool=createFastPool(f.champions,f.patch), before=JSON.stringify(f.champions);for(let i=0;i<100;i++){const game={gid:i,homeTid:0,awayTid:1};game.champions={drafted:await makeOrder([],game)};check(simulateFast(game,f.team(0),f.team(1),pool,rng),pool);}assert.equal(JSON.stringify(f.champions),before);assert.equal(pool.rows.length,140);}
});
test('completed and partial manual draft choices retained',async()=>{
 const {createFastPool,simulateFast}=await mod;const f=fixture(),pool=createFastPool(f.champions,f.patch),game={gid:1,homeTid:0,awayTid:1};game.champions={drafted:await makeOrder([],game)};
 const first=game.champions.drafted.find(d=>d.draft.pick==='PICK');Object.assign(first.draft,{name:'C0',cpid:0});first.pid=0;
 const r=simulateFast(game,f.team(0),f.team(1),pool,seeded());check(r,pool);assert.equal(r.team[0].player[0].stat.champPicked,'C0');const manual=r.team[0].draft.champions.drafted;game.champions.drafted=manual;const replay=simulateFast(game,f.team(0),f.team(1),pool,seeded());assert.deepEqual(replay.team[0].draft.champions.drafted.map(x=>x.draft.name),manual.map(x=>x.draft.name));
});
test('stronger teams win more often, no ties, empty pool fails explicitly',async()=>{
 const {createFastPool,simulateFast}=await mod;const f=fixture(),pool=createFastPool(f.champions,f.patch),rng=seeded(),game={gid:1,homeTid:0,awayTid:1};game.champions={drafted:await makeOrder([],game)};
 let wins=0;for(let i=0;i<500;i++)wins+=simulateFast(game,f.team(0,85),f.team(1,45),pool,rng).team[0].stat.pts;assert.ok(wins>450,wins);assert.throws(()=>simulateFast(game,f.team(0),f.team(1),createFastPool([],[]),rng),/No available champion/);
});
test('synthetic throughput: 1000 matches (draft plus aggregate engine, excludes DB and UI)',async()=>{
 const {createFastPool,simulateFast}=await mod;const f=fixture(),pool=createFastPool(f.champions,f.patch),rng=seeded();const game={gid:1,homeTid:0,awayTid:1};game.champions={drafted:await makeOrder([],game)};
 const inputs=Array.from({length:1000},()=>[f.team(0),f.team(1)]);const start=performance.now();for(const [home,away] of inputs)simulateFast(game,home,away,pool,rng);console.log(`1000 matches: ${(performance.now()-start).toFixed(1)} ms (synthetic engine only)`);
});
// Run the actual scheduling function (only its Flow signature stripped) with minimal in-memory stubs.
const playSource=source.slice(source.indexOf('async function play(numDays:'),source.lastIndexOf('export default')).replace('numDays: number, conditions: Conditions, start?: boolean = true, gidPlayByPlay?: number, target?: any','numDays, conditions, start = true, gidPlayByPlay, target');
async function scheduler({fail=false}={}){
 const state={locked:false,status:[],errors:[],saved:0};const lock={get:k=>k==='gameSim'?state.locked:false,set:(k,v)=>{if(k==='gameSim')state.locked=v;},canStartGames:async()=>{state.locked=true;return true;}};
 const g={phase:2,PHASE:{PLAYOFFS:5,MSI:3,MIDSEASON:4},gameType:0,season:2019,userTid:0,userTids:[0],numTeams:2};
 const {nextRegularPhase}=await import('../src/js/worker/core/modularLifecycle.mjs');const args={RepresentativeEvents:require('../src/js/common/representativeEvents.cjs'),Health:require('../src/js/common/playerHealth.cjs'),applyMatchdayHealth:async()=>[],nextRegularPhase,g,lock,local:{autoPlaySeasons:0},updateStatus:async s=>state.status.push(s),updatePlayMenu:async()=>{},logEvent:o=>state.errors.push(o),team:{checkRosterSizes:async()=>undefined},freeAgents:{decreaseDemands:async()=>{if(fail)throw Error('injected roster failure');},autoSign:async()=>{}},season:{getSchedule:async()=>[]},phase:{newPhase:async()=>{}},idb:{cache:{flush:async()=>{state.saved++;}}},performance,console:{error:()=>{},log:()=>{},info:()=>{}},setTimeout};
 const play=new Function(...Object.keys(args),playSource+'\nreturn play;')(...Object.values(args));return {play,state};
}
test('actual scheduler preflight timer is defined and idle is restored when no matches remain',async()=>{const {play,state}=await scheduler();await play(1,{});await new Promise(r=>setTimeout(r,80));assert.equal(state.saved,1);assert.equal(state.locked,false);assert.equal(state.status.at(-1),'Idle');assert.equal(state.errors.length,0);});
test('actual scheduler catches async errors and unlocks instead of hanging',async()=>{const {play,state}=await scheduler({fail:true});await play(1,{});await new Promise(r=>setTimeout(r,80));assert.equal(state.locked,false);assert.match(state.status.at(-1),/failed/);assert.equal(state.errors.length,1);});
test('actual scheduler completes a scheduled match and invokes original save hooks with a compatible result',async()=>{
 const {createFastPool,simulateFast}=await mod;const {makeJob,runSimulationBatch}=await import('../src/js/worker/core/simBatch.mjs');const f=fixture();const schedule=[{gid:99,homeTid:0,awayTid:1}];const state={locked:false,status:[],errors:[],games:[],flush:0};const g={phase:2,PHASE:{PLAYOFFS:5,MSI:3,MIDSEASON:4},gameType:0,season:2019,seasonSplit:'Spring',userTid:0,userTids:[0],numTeams:2};
 const roster=tid=>f.team(tid).player.map((p,i)=>({...p,pid:p.id,tid,rosterOrder:i,ratings:[{season:2019,ovr:p.ovr,pos:p.pos,skills:[]}],firstName:'Player',lastName:String(p.id),userID:String(p.id),injury:{type:'Healthy',gamesRemaining:0},gamesUntilTradable:0}));const players=[...roster(0),...roster(1)];
 const cache={champions:{getAll:async()=>f.champions},championPatch:{getAll:async()=>f.patch},teams:{get:async()=>({cid:0,did:0})},teamSeasons:{indexGet:async()=>({won:0,lost:0,expenses:{health:{rank:1}}})},players:{indexGetAll:async(k,tid)=>Array.isArray(tid)?players:players.filter(p=>p.tid===tid)},teamStats:{indexGet:async()=>({})},playerStats:{indexGet:async(k,pid)=>({playoffs:false,tid:Math.floor(pid/10),seasonSplit:'Spring'})},schedule:{delete:async gid=>schedule.splice(schedule.findIndex(g=>g.gid===gid),1)},flush:async()=>{state.flush++;}};
 const lock={get:k=>k==='gameSim'?state.locked:false,set:(k,v)=>{if(k==='gameSim')state.locked=v;},canStartGames:async()=>{state.locked=true;return true;}};
 const runtime=await import('../src/js/common/runtimeBuild.mjs');const {nextRegularPhase}=await import('../src/js/worker/core/modularLifecycle.mjs');const args={RepresentativeEvents:require('../src/js/common/representativeEvents.cjs'),Health:require('../src/js/common/playerHealth.cjs'),applyMatchdayHealth:async()=>[],nextRegularPhase,BUILD_ID:runtime.BUILD_ID,requestedEngineVersion:runtime.engineVersion,assertMatchBatch:runtime.assertMatchBatch,league:{setGameAttributes:async a=>Object.assign(g,a)},g,lock,local:{autoPlaySeasons:0},updateStatus:async s=>state.status.push(s),updatePlayMenu:async()=>{},logEvent:o=>state.errors.push(o),team:{checkRosterSizes:async()=>undefined},freeAgents:{decreaseDemands:async()=>{},autoSign:async()=>{}},season:{getSchedule:async()=>schedule.slice()},phase:{newPhase:async()=>{}},idb:{cache},PLAYER:{FREE_AGENT:-1},finances:{updateRanks:async()=>{}},draft:{setDraftOrder:makeOrder},createFastPool,makeJob,runSimulationBatch,compactDraft:x=>x,recordBatch:()=>{},writeTeamStats:async r=>{check(r,createFastPool(f.champions,f.patch));return 1000;},writePlayerStats:async()=>{},writeGameStats:async r=>{state.games.push(r.gid);},player:{killOne:async()=>{}},toUI:async()=>{},performance,console:{error:e=>state.errors.push(e),log:()=>{},info:()=>{}},setTimeout};
 const load=source.slice(source.indexOf('async function loadTeams(schedule)'),source.indexOf('/**\n * Play one or more days'));
 const play=new Function(...Object.keys(args),load+'\n'+playSource+'\nreturn play;')(...Object.values(args));await play(1,{});await new Promise(r=>setTimeout(r,100));assert.deepEqual(state.games,[99]);assert.equal(schedule.length,0);assert.equal(state.locked,false);assert.equal(state.flush,1);assert.equal(state.status.at(-1),'Idle');assert.equal(state.errors.length,0);
});
