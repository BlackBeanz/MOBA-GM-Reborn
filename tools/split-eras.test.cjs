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
