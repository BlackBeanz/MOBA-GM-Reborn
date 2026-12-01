'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),I=require('../src/editor/identity.js'),fs=require('node:fs'),vm=require('node:vm');
const era=(region,fromYear,residencyYears,languageYears)=>({region,fromYear,residencyYears,languageYears});
const policies=I.validateRegionalPolicyEras([era('EU',2027,0,1),era('NA',2025,2,0),era('EU',2025,3,2)]);
test('regional eras select the most recent applicable start year with global fallback',()=>{
 A.deepEqual(I.regionalPolicyFor(policies,'EU',2024,4,2),{residencyYears:4,languageYears:2});
 A.deepEqual(I.regionalPolicyFor(policies,'EU',2026,4,2),{residencyYears:3,languageYears:2});
 A.deepEqual(I.regionalPolicyFor(policies,'EU',2027,4,2),{residencyYears:0,languageYears:1});
 A.deepEqual(I.regionalPolicyFor(policies,'NA',2026,4,2),{residencyYears:2,languageYears:0});
 A.deepEqual(I.regionalPolicyFor(policies,'KR',2027,4,2),{residencyYears:4,languageYears:2});
});
test('reject malformed, duplicate and unsupported policy eras without mutating input',()=>{
 for(const value of [null,{},[era('ZZ',2025,2,2)],[era('NA',2025,-1,2)],[era('NA',2025,2,1.5)],[era('NA',2025,51,2)],[era('NA',0,2,2)],[era('NA',2025,2,2),era('NA',2025,3,2)],[{...era('NA',2025,2,2),unexpected:true}]])A.throws(()=>I.validateRegionalPolicyEras(value));
 const source=[era('NA',2027,2,2),era('NA',2025,3,2)];const before=structuredClone(source);I.validateRegionalPolicyEras(source);A.deepEqual(source,before);
});
test('annual progression applies destination policy, preserves nationality, and never replays prior years',()=>{
 const p={pid:1,tid:1,born:{country:'Korea',loc:'KR'},languages:['Korean']};
 const team={tid:1,country:'NA',studioLanguage:'English'};
 const advance=year=>I.advance(p,team,[{tid:1,season:year,gp:1}],null,{1:'NA'},year,4,2,policies);
 A.ok(advance(2024));A.equal(p.born.loc,'KR');A.ok(advance(2025));A.equal(p.born.loc,'NA');A.equal(p.born.country,'Korea');A.deepEqual(p.languages,['Korean']);A.equal(advance(2025),false);
});
test('zero disables grants but preserves prior eligibility and progress; no games means no grant',()=>{
 const p={pid:1,tid:1,born:{country:'Korea',loc:'KR'},languages:['Korean']};
 const team={tid:1,country:'EU',studioLanguage:'English'};
 A.ok(I.advance(p,team,[{tid:1,season:2027,gp:1}],null,{1:'EU'},2027,4,2,policies));
 A.equal(p.born.loc,'KR');A.deepEqual(p.languages,['Korean','English']);A.equal(p.studioResidency.years,1);
 A.ok(I.advance(p,team,[],null,{1:'EU'},2028,4,2,policies));A.equal(p.studioResidency.years,0);
});
test('worker policy update requires God Mode, idle simulation and valid values before persistence',async()=>{
 const src=fs.readFileSync('src/js/worker/api/index.js','utf8');
 const body=src.slice(src.indexOf('const updateGameAttributes ='),src.indexOf('const updateMultiTeamMode =')).replace('gameAttributes: GameAttributes','gameAttributes');
 let writes=0,locked=false;const g={godMode:false};
 const fn=vm.runInNewContext(body+'\nupdateGameAttributes',{g,Identity:I,lock:{get:()=>locked},league:{setGameAttributes:async()=>{writes++;}}});
 await A.rejects(fn({studioRegionalPolicyEras:policies}),/God Mode/);g.godMode=true;locked=true;
 await A.rejects(fn({studioRegionalPolicyEras:policies}),/Stop simulation/);locked=false;
 await A.rejects(fn({studioRegionalPolicyEras:[era('NA',2025,51,2)]}),/thresholds/);
 await A.rejects(fn({importRestriction:6}),/0 to 5/);A.equal(writes,0);
 await fn({studioRegionalPolicyEras:policies,importRestriction:3});A.equal(writes,1);
});
