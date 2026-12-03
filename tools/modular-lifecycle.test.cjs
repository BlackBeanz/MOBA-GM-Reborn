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
