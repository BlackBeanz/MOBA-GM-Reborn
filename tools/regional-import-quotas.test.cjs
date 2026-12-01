'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),I=require('../src/editor/identity.js'),C=require('../src/editor/database-compiler.js');
const era=(region,fromYear,localStarters)=>({region,fromYear,residencyYears:4,languageYears:2,...(localStarters!==undefined?{localStarters}:{})});
const eras=I.validateRegionalPolicyEras([era('NA',2025,4),era('NA',2026),era('NA',2028,0),era('EU',2025,2)]);
test('regional quota eras inherit the last explicit quota, respect zero and reject invalid values',()=>{
 A.equal(I.regionalStarterOverride(eras,'NA',2024),null);A.equal(I.regionalStarterOverride(eras,'NA',2026),4);A.equal(I.regionalStarterOverride(eras,'NA',2028),0);A.equal(I.regionalStarterOverride(eras,'EU',2026),2);A.equal(I.regionalStarterOverride(eras,'KR',2026),null);
 for(const value of [-1,6,1.5,'3',null])A.throws(()=>I.validateRegionalPolicyEras([era('NA',2025,value)]),/0 to 5/);
 A.equal(I.regionalStarterOverride([era('NA',2025,6)],'NA',2026),null);
});
test('quota-aware lineup selection keeps natural roles, avoids duplicate players and uses the cheapest local substitution',async()=>{
 const {lineupOrder}=await import('../src/js/worker/core/gameplay.mjs');
 const positions=['TOP','JGL','MID','ADC','SUP','TOP','MID'],locals=[false,true,false,true,true,true,true];
 A.deepEqual(lineupOrder(positions,locals,4),[0,1,6,3,4,2,5]);A.deepEqual(lineupOrder(positions,locals,5),[5,1,6,3,4,0,2]);A.deepEqual(lineupOrder(positions),[0,1,2,3,4,5,6]);
 A.equal(new Set(lineupOrder(positions,locals,5)).size,7);
 A.deepEqual(lineupOrder(['TOP','TOP'],[false,true],2),[0,1]);
});
test('trade valuation projects the quota-aware lineup and rejects a trade that worsens the shortage',async()=>{
 const {projectedStarters,rosterRestrictions,evaluateRosterTrade}=await import('../src/js/worker/core/tradeValuation.mjs');
 const roles=['TOP','JGL','MID','ADC','SUP','TOP','MID'];const p=(i,r,loc)=>({pid:i,tid:0,pos:r,born:{loc,year:2000},ratings:[{pos:r,ovr:80-i,region:loc}],valueMMR:3000-i,contract:{amount:25000,exp:2030}});
 const roster=roles.map((r,i)=>p(i,r,[0,2].includes(i)?'EU':'NA'));const s={season:2026,region:'NA',regionalRestrictions:true,localStarterOverride:5,minimum:6,maximum:10,minContract:15000,maxContract:999000,cap:1e9};
 A.equal(projectedStarters(roster,s).filter(p=>p.born.loc==='NA').length,5);A.equal(rosterRestrictions(roster,s).imports,0);A.equal(rosterRestrictions(roster,{...s,regionalRestrictions:false}).imports,0);
 A.match(evaluateRosterTrade(roster,[{...p(100,'TOP','EU'),tid:1}],[5],s).reason,/regional/);
});
test('compiled start preserves validated policy eras and rejects incompatible starting roles',()=>{
 const spec=C.template('promotion');spec.regionalPolicyEras=[era('NA',2026,5)];const out=C.compile(spec);
 A.deepEqual(out.regionalPolicyEras,spec.regionalPolicyEras);A.deepEqual(out.gameAttributes.find(a=>a.key==='studioRegionalPolicyEras').value,spec.regionalPolicyEras);A.deepEqual(C.compile(out),out);
 spec.database.players[0].residency='KR';A.throws(()=>C.compile(spec),/needs 5 natural roles/);
});
