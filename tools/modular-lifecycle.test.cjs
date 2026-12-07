'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),E=require('../src/editor/engine.js'),P=require('../src/editor/presets.js');
const M=import('../src/js/worker/core/modularLifecycle.mjs');
test('every built-in preset compiles into a strict no-fallback modular season',async()=>{
 const {compileModularSeason}=await M;
 for(const p of P.presets){
  const project=P.make(p.id),teams=P.sampleTeams(p.id),type=p.typeid===-1?0:p.typeid;
  const season=compileModularSeason(project,p.startYear||2026,type,teams);
  A.equal(season.splits.length,p.splits);
  A.equal(season.events.filter(e=>e.kind==='annual-preseason').length,1);
  A.equal(season.events.filter(e=>e.kind==='annual-contracts').length,1);
  A.equal(season.events.filter(e=>e.kind==='next-year').length,1);
  for(const split of season.splits){
   const regular=season.events.find(e=>e.kind==='regular-season'&&e.split===split);
   A.ok(regular.fixtures.length>0);
   A.ok(season.events.some(e=>e.kind==='competition'&&e.split===split));
  }
  A.equal(season.events.filter(e=>e.kind==='management-break').length,p.splits-1);
  if(p.id==='na-promotion'){A.equal(season.events.find(e=>e.kind==='regular-season').fixtures.length,42);A.equal(season.events.filter(e=>e.kind==='competition').length,2);}
 }
});
test('strict career admission rejects native schedules, native championships, missing years and Winter before execution',async()=>{
 const {assertModularCalendar}=await M;
 A.throws(()=>assertModularCalendar(null,2026,0),/required/);
 A.throws(()=>assertModularCalendar(E.makeProject(),2026,0),/explicit modular schedule/);
 const p=P.make('na-classic');delete p.profiles[0].nodes.find(n=>n.type==='summerPlayoffs').replaceNative;
 A.throws(()=>assertModularCalendar(p,2026,0),/modular championship/);
 const gap=P.make('na-classic');gap.profiles[0].to=2027;
 A.throws(()=>assertModularCalendar(gap,2026,0),/through 9999/);
 A.throws(()=>assertModularCalendar(P.make('na-classic'),2026,6),/through 9999/);
 const winter=E.addSplitEra(P.make('worlds-2019'),'worlds-2019',2025,3,P.sampleTeams('worlds-2019'));
 A.throws(()=>assertModularCalendar(winter,2026,6),/preview only/);
});

test('strict runtime schedules match the compiled season and refuse native competition fallback',async()=>{
 const {regularSchedule,competitionRules,isModularOnly,compileModularSeason}=await M;
 for(const preset of P.presets){
  const project=P.make(preset.id),teams=P.sampleTeams(preset.id),year=preset.startYear||2026,type=preset.typeid===-1?0:preset.typeid;
  A.equal(isModularOnly(project),true);
  const compiled=compileModularSeason(project,year,type,teams);
  for(const split of compiled.splits){
   const event=compiled.events.find(e=>e.kind==='regular-season'&&e.split===split);
   A.deepEqual(regularSchedule(project,year,type,split,teams),{fixtures:event.fixtures,counts:event.counts,matchdays:event.matchdays});
   const rules=competitionRules(project,year,type,split);
   A.equal(rules.replaceNative,true);
   A.equal(compiled.events.filter(e=>e.split===split&&e.position==='replacement').length,1);
  }
 }
 const legacy=E.makeProject();
 A.equal(isModularOnly(legacy),false);
 A.equal(competitionRules(legacy,2026,0,'Summer').replaceNative,false);
 const strict={...legacy,modularOnly:true};
 A.throws(()=>regularSchedule(strict,2026,0,'Summer',P.sampleTeams('na-classic')),/explicit modular schedule/);
 A.throws(()=>competitionRules(strict,2026,0,'Summer'),/cannot fall back/);
 A.throws(()=>E.assertProject({...legacy,modularOnly:false}),/explicit true/);
});
