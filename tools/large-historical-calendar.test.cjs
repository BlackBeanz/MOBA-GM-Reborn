'use strict';
const {test}=require('node:test'),A=require('node:assert/strict');
const E=require('../src/editor/engine.js'),L=require('../src/editor/live-tournament.js');
const rule=(id,did)=>({competitionId:id,name:id,parallelGroup:id.startsWith('spring')?'spring-regionals':'summer-regionals',selection:{scope:'pool',limit:4,perConference:0,sources:[{scope:'conference',conference:Math.floor(did/5),division:did,take:4}]},plan:{version:1,stages:[{type:'singleElimination',bestOf:1,advance:1}]}});
function profile(){
 const p=E.makeProfile('double',2020,9999,'25-division historical circuit','historical');
 for(const split of ['spring','summer']){
  const schedule=p.nodes.find(n=>n.id===split+'-schedule');
  Object.assign(schedule,{type:'roundRobin',rounds:2,scope:'division',conference:null});
  let after=schedule.id;
  for(let did=0;did<25;did++){
   const id=split+'-d'+did,edge=p.edges.find(e=>e.from===after);
   p.edges=p.edges.filter(e=>e!==edge).concat({from:after,to:id},{from:id,to:edge.to});
   p.nodes.push({id,type:'competition',x:0,y:0,extraTournament:rule(id,did)});after=id;
  }
  const anchor=p.nodes.find(n=>n.id===split+'Playoffs');
  anchor.replaceNative=true;anchor.extraTournament={competitionId:split+'-international',name:split+' international',selection:{scope:'all',limit:4,perConference:0},plan:{version:1,stages:[{type:'singleElimination',bestOf:1,advance:1}]}};
 }
 return p;
}
const project=p=>({version:22,name:'Historical circuit',modularOnly:true,yearDriven:true,profiles:[p]});
test('62-node historical calendar validates with all 25 divisions per split',()=>{
 const p=profile();A.equal(p.nodes.length,62);A.equal(p.edges.length,61);
 A.deepEqual(E.validate(project(p)),[]);
 const c=E.compileProfile(p);A.equal(c.preCompetitions.Spring.length,25);A.equal(c.preCompetitions.Summer.length,25);
 const teams=Array.from({length:100},(_,tid)=>({tid,did:Math.floor(tid/4),cid:Math.floor(tid/20),winp:(tid%4)/4}));
 A.equal(E.schedule(project(p),2025,6,'Spring',teams).fixtures.length,300);
 const cups=c.preCompetitions.Spring.map((r,i)=>L.create(r,teams,2025,'Spring',[],i,'pre'));
 const matches=L.groupFixtures(cups);A.equal(matches.length,50);A.equal(new Set(matches.flat()).size,100);
});
test('actual broken edges are rejected rather than silently reconstructed',()=>{
 const p=profile();p.edges.pop();A.throws(()=>E.compileProfile(p),/non-branching chain.*62 nodes, 60 edges/);
});
test('a concurrent group cannot reuse a division or a conference-wide pool',()=>{
 const p=profile(),a=p.nodes.find(n=>n.id==='spring-d0'),b=p.nodes.find(n=>n.id==='spring-d1');
 b.extraTournament.selection.sources[0].division=0;A.throws(()=>E.compileProfile(p),/overlapping conference/);
 b.extraTournament.selection.sources[0].division=1;delete a.extraTournament.selection.sources[0].division;A.throws(()=>E.compileProfile(p),/overlapping conference/);
});
test('oversized calendars emit a distinct node limit error',()=>{
 const p=profile();while(p.nodes.length<=128)p.nodes.push({...p.nodes.at(-1),id:'extra-'+p.nodes.length});
 A.throws(()=>E.compileProfile(p),/Calendar exceeds 128 nodes/);
});
