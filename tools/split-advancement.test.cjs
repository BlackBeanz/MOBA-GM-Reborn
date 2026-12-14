'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),P=require('../src/editor/presets.js');
const PHASE={PRESEASON:0,REGULAR_SEASON:1,AFTER_TRADE_DEADLINE:2,MSI:3,MIDSEASON:4,SECOND_HALF:5,PLAYOFFS:6,BEFORE_DRAFT:7,RESIGN_PLAYERS:8,FREE_AGENCY:9};
test('actual manual RPC actions use split-aware guards including Spring in phase 5',async()=>{
 const M=await import('../src/js/worker/core/simulationTarget.mjs');
 const g={PHASE,phase:1,gameType:6,season:2025,seasonSplit:'Winter',studioProject:P.make('winter-circuit')},calls=[];
 let days=17,locked=false;
 const src=fs.readFileSync('src/js/worker/api/actions.js','utf8');
 const body=src.slice(src.indexOf('const finishRegularSplit ='),src.indexOf('const toolsMenu =')).replaceAll('conditions: Conditions','conditions');
 const args={RepresentativeEvents:require('../src/js/common/representativeEvents.cjs'),...M,g,lock:{get:()=>locked},updateStatus:async()=>{},season:{getDaysLeftSchedule:async()=>days},game:{play:async(...a)=>calls.push(a)},phase:{newPhase:async p=>calls.push(['phase',p])},idb:{cache:{msiSeries:{get:async()=>{throw Error('native MSI read');}},playoffSeries:{get:async()=>{throw Error('native playoffs read');}}}}};
 const menu=new Function(...Object.keys(args),body+'\nreturn playMenu;')(...Object.values(args));
 for(const [split,p] of [['Winter',1],['Spring',5],['Summer',5]]){
  g.phase=p;g.seasonSplit=split;
  await menu.untilSplitPlayoffs({});A.equal(calls.pop()[0],17);
  await menu[split==='Summer'?'untilPlayoffs':'untilMSI']({});A.equal(calls.pop()[0],17);
  locked=true;await menu.untilSplitPlayoffs({});A.equal(calls.length,0);locked=false;
  g.phase=split==='Summer'?6:3;
  await menu.throughSplitCompetitions({});A.equal(calls.pop()[0],20000);
  await menu[split==='Summer'?'throughPlayoffs':'throughMSI']({});A.equal(calls.pop()[0],20000);
  await menu.untilSplitPlayoffs({});A.equal(calls.length,0);
 }
 g.phase=5;g.seasonSplit='Spring';days=0;
 await menu.untilSplitPlayoffs({});A.equal(calls.pop()[0],1);
 g.phase=4;await menu.untilSecondHalf({});A.deepEqual(calls.pop(),['phase',5]);
 g.studioProject=null;g.phase=1;days=17;await menu.untilMSI({});A.equal(calls.pop()[0],17);
});
test('menu exposes matching split-aware RPC and actual event name',async()=>{
 const M=await import('../src/js/worker/core/simulationTarget.mjs');
 const g={PHASE,phase:5,gameType:6,season:2025,seasonSplit:'Spring',bothSplits:true,GMCoachType:0,studioProject:P.make('winter-circuit')};let options=[];
 const src=fs.readFileSync('src/js/worker/util/updatePlayMenu.js','utf8');
 const body=src.slice(src.indexOf('const updatePlayMenu ='),src.indexOf('export default updatePlayMenu')).replace(/const allOptions: [\s\S]*? = \{/,'const allOptions = {');
 const args={RepresentativeEvents:require('../src/js/common/representativeEvents.cjs'),...M,g,helpers:{leagueUrl:x=>x.join('/')},lock:{get:()=>false,unreadMessage:async()=>false,negotiationInProgress:async()=>false},local:{autoPlaySeasons:0},toUI:a=>{options=a[2].options;}};
 const run=new Function(...Object.keys(args),body+'\nreturn updatePlayMenu;')(...Object.values(args));
 // The source has a test-runtime bypass for browser workers. Shadow the global.
 await run();
 A.ok(options.some(o=>o.id==='untilSplitPlayoffs'&&o.label==='Finish Spring regular season'));
 A.ok(!options.some(o=>o.id==='untilMSI'));
 g.phase=3;
 const L=require('../src/editor/live-tournament.js'),E=require('../src/editor/engine.js');
 const rule=E.competitionSchedule(g.studioProject,2025,6,'Spring').pre[0];
 g.studioTournament=L.create(rule,P.sampleTeams('winter-circuit'),2025,'Spring',[],0,'pre');
 await run();
 A.ok(options.some(o=>o.id==='untilMainEvent'&&o.label==='Until Mid-Season Invitational'));
 A.ok(options.some(o=>o.id==='throughSplitCompetitions'));
});
