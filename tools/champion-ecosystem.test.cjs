'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const C=require('../src/js/common/championCatalogue.cjs'),S=require('../src/js/common/championSpecialization.cjs');
function legacyData(path,name){const src=fs.readFileSync(path,'utf8');return new Function(src.replace(/export\s*\{[\s\S]*$/,'')+';return '+name+';')();}
const legacy=legacyData('src/js/data/championsLOL.js','champion').map((r,i)=>({hid:i,name:r[0],nameReal:r[1],role:r[2],ratings:{counter:r.slice(13,161),synergy:r.slice(161,309)}}));
const patch=legacyData('src/js/data/championPatchLOL.js','championPatch').map((r,i)=>({cpid:i,role:r[0],champion:legacy.find(c=>c.nameReal===r[1])?.name??r[1],rank:r[2]}));
test('modern LoL catalogue has 173 champions, stable existing IDs and complete role rows',()=>{
 const before=JSON.stringify([legacy,patch]);
 const modern=C.expand(legacy,patch,2026);
 A.equal(modern.champions.length,173);A.equal(modern.patch.length,232);
 A.equal(new Set(modern.champions.map(c=>c.name.trim())).size,173);
 A.ok(modern.champions.every((c,i)=>c.hid===i&&c.ratings.counter.length===173&&c.ratings.synergy.length===173&&modern.patch.some(r=>r.champion===c.name)));
 A.ok(modern.patch.every((r,i)=>r.cpid===i&&modern.champions.some(c=>c.name===r.champion)&&['TOP','JGL','MID','ADC','SUP'].includes(r.role)));
 for(const c of legacy){A.equal(modern.champions[c.hid].name,c.name);A.deepEqual(modern.champions[c.hid].ratings.counter.slice(0,148),c.ratings.counter);A.deepEqual(modern.champions[c.hid].ratings.synergy.slice(0,148),c.ratings.synergy);}
 for(const r of patch)if(r.champion!=='The Razor')A.deepEqual(modern.patch[r.cpid],r);
 A.equal(JSON.stringify([legacy,patch]),before);
});
test('release-year filtering and mastery alignment do not overwrite existing proficiency',()=>{
 const early=C.expand(legacy,patch,2020),modern=C.expand(legacy,patch,2026);
 A.equal(early.champions.length,153);A.ok(!early.champions.some(c=>c.name==='Viego'));
 const m=C.alignMastery([{name:'Sett',skill:91},{name:'Aatrox',skill:84}],modern.champions,70);
 A.equal(m.length,173);A.equal(m[0].skill,84);A.equal(m[147].skill,91);A.equal(m[172].skill,62);
});
test('specialization and stage composition reward comfort and fit while keeping unknown classes neutral',()=>{
 const p={ovr:70,gameplayAttributes:{mechanics:90,farming:90,teamwork:50,macro:50}};
 A.ok(S.specialization(p,{role:'Marksman'},95)>S.specialization(p,{role:'Marksman'},40)+6);
 A.ok(S.affinity(p,{role:'Marksman'})>S.affinity(p,{role:'Warden'}));
 A.equal(S.specialization(p,{role:'Unknown'},95),0);
 const scale=S.composition(['Vanguard','Enchanter','Marksman','Battlemage','Marksman'].map(role=>({role})));
 const early=S.composition(['Assassin','Diver','Juggernaut','Artillery','Catcher'].map(role=>({role})));
 A.ok(early[0]>scale[0]&&scale[2]>early[2]);A.ok([...scale,...early].every(x=>Math.abs(x)<=2.5));
 A.deepEqual(S.composition(Array(5).fill({role:'Unknown'})),[0,0,0]);
});
