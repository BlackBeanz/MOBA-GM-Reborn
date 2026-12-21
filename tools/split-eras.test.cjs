'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),E=require('../src/editor/engine.js'),P=require('../src/editor/presets.js');
test('era timeline selects two, three, two and one split by year',()=>{
 const teams=P.sampleTeams('worlds-2019'),base=P.make('worlds-2019');let p=E.addSplitEra(base,base.profiles[0].id,2025,3,teams);
 p=E.addSplitEra(p,'era-2025',2028,2,teams);p=E.addSplitEra(p,'era-2028',2032,1,teams);
 A.deepEqual([2024,2025,2027,2028,2032].map(y=>E.splitCount(E.eraProfile(p,y,6))),[2,3,3,2,1]);
 A.equal(E.schedule(p,2025,6,'Winter',teams).fixtures.length,470);A.equal(E.schedule(p,2025,6,'Spring',teams).fixtures.length,940);
 A.throws(()=>E.schedule(p,2028,6,'Winter',teams),/no Winter/);A.throws(()=>E.schedule(p,2032,6,'Spring',teams),/no Spring/);
 A.equal(E.schedule(p,2032,6,'Summer',teams).fixtures.length,940);
 A.equal(base.profiles.length,1);A.equal(E.splitCount(base.profiles[0]),2);A.throws(()=>E.assertPlayable(p),/preview only/);
 A.deepEqual(E.validate(JSON.parse(JSON.stringify(p))),[]);
 const invalid=JSON.parse(JSON.stringify(p));invalid.profiles[1].from=2024;A.match(E.validate(invalid).join(' '),/Overlapping years/);
});
test('same native mode era changes remain playable; previous schema keeps game-type lanes',()=>{const base=P.make('na-classic'),p=E.addSplitEra(base,base.profiles[0].id,2027,1);A.doesNotThrow(()=>E.assertPlayable(p));A.equal(E.eraProfile(p,2027,0).id,'era-2027');A.equal(E.select(E.makeProject(),2027,6).mode,'double');A.equal(E.select(E.makeProject(),2027,0).mode,'single');A.throws(()=>E.addSplitEra(E.makeProject(),'single-default',2027,2),/Overlapping years/);});

const fs=require('node:fs');
test('fully modular mixed one/two split calendar selects by year without changing the base roster type',()=>{
 const two=P.make('global-circuit'),p=E.addSplitEra(two,two.profiles[0].id,2025,1,P.sampleTeams('global-circuit'));
 const old=p.profiles[0],next=p.profiles[1],summer=E.compileProfile(old).chain;
 const i=summer.findIndex(n=>n.type==='summer');next.nodes=[{...summer[0]},...summer.slice(i).map(n=>JSON.parse(JSON.stringify(n)))];next.edges=next.nodes.slice(1).map((n,j)=>({from:next.nodes[j].id,to:n.id}));
 const later=JSON.parse(JSON.stringify(old));later.id='return-double';later.from=2027;later.to=9999;next.to=2026;p.profiles.push(later);
 const teams=P.sampleTeams('global-circuit');
 A.doesNotThrow(()=>E.assertPlayable(p));A.doesNotThrow(()=>E.validateEraRoster(p,2024,6,teams));
 A.deepEqual([2024,2025,2026,2027].map(y=>E.seasonPlan(p,y,6).firstSplit),['Spring','Summer','Summer','Spring']);
 A.equal(E.select(p,2025,6).mode,'single');A.equal(E.select(p,2027,6).mode,'double');
 A.equal(E.schedule(p,2025,6,'Summer',teams).fixtures.length,500);
 A.equal(E.cups(p,2025,6,'Summer').length,7);A.equal(E.cups(p,2025,6,'Spring').length,0);
 A.equal(E.seasonPlan(null,2025,6).firstSplit,'Spring');
 A.equal(E.seasonPlan(null,2025,0).firstSplit,'Summer');
 const bad=JSON.parse(JSON.stringify(p));bad.profiles[1].nodes.find(n=>n.type==='summerPlayoffs').replaceNative=undefined;
 A.throws(()=>E.assertPlayable(bad),/modular championships/);
 // Exercise actual no-games callback branch extracted from worker.
 const source=fs.readFileSync('src/js/worker/core/game.js','utf8'),a=source.indexOf('const twoSplits=g.studioProject?.yearDriven'),b=source.indexOf("await updateStatus('Saving...');",a),body=source.slice(a,b);
 const run=new Function('g','season','phase','conditions','gidPlayByPlay','nextRegularPhase','return (async()=>{'+body+'})()');
 return (async()=>{const {nextRegularPhase}=await import('../src/js/worker/core/modularLifecycle.mjs');const PHASE={REGULAR_SEASON:1,AFTER_TRADE_DEADLINE:2,SECOND_HALF:5,MSI:3,MIDSEASON:4,PLAYOFFS:6};for(const year of [2024,2025,2027]){const plan=E.seasonPlan(p,year,6),g={PHASE,phase:1,gameType:6,studioProject:p,seasonSplit:plan.firstSplit,bothSplits:plan.bothSplits};let called;await run(g,{getSchedule:async()=>[]},{newPhase:async v=>called=v},{},undefined,nextRegularPhase);A.equal(called,plan.bothSplits?PHASE.MSI:PHASE.PLAYOFFS);}})();
});
