'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),E=require('../src/editor/engine.js'),P=require('../src/editor/presets.js'),T=require('../src/editor/tournament.js'),L=require('../src/editor/live-tournament.js');
const teams=P.sampleTeams('worlds-2019');
const copy=x=>JSON.parse(JSON.stringify(x));
function draft(){const p=P.make('worlds-2019');p.version=20;p.profiles[0].winterDraft=E.makeWinterDraft(teams);return p;}
test('Winter design is serializable, opt-in and never silently starts a two-split career',()=>{
 const p=draft(),q=copy(p);A.deepEqual(E.validate(q),[]);A.throws(()=>E.assertPlayable(q),/design preview only/);
 q.version=19;A.match(E.validate(q).join(' '),/schema 20/);
 for(const id of P.presets.map(p=>p.id))A.doesNotThrow(()=>E.assertPlayable(P.make(id)));
 A.equal(E.compileWinter(P.make('worlds-2019').profiles[0],teams),null);
 const old=P.make('worlds-2019');A.deepEqual(E.schedule(p,2026,6,'Spring',teams),E.schedule(old,2026,6,'Spring',teams));
});
test('Winter compiler builds 470 regional games, 13 qualifiers and a five-team invitational',()=>{
 const p=draft(),c=E.compileWinter(p.profiles[0],teams);A.equal(c.schedule.fixtures.length,470);A.equal(c.regional.length,13);A.equal(c.international.selection.limit,5);A.equal(c.breakDays,7);
 A.ok(c.schedule.fixtures.every(([a,b])=>teams[a].cid===teams[b].cid));for(const t of teams)A.equal(c.schedule.counts[t.tid],teams.filter(x=>x.cid===t.cid).length-1);
 const q=copy(p);q.profiles[0].winterDraft.international.conferenceIds=[0,0];A.match(E.validate(q).join(' '),/distinct invited regions/);
 A.throws(()=>E.compileWinter(p.profiles[0],teams.filter(t=>t.cid!==12)),/cover every roster conference/);
});
function finish(c){while(!c.state.finished)for(const m of T.pending(c.state))T.record(c.state,m.id,Math.min(m.homeTid,m.awayTid));return c;}
test('Winter championships feed invitational; archived Winter editions qualify into later splits only',()=>{
 const c=E.compileWinter(draft().profiles[0],teams);let archive=[];
 for(const [order,rule] of c.regional.entries()){const cup=finish(L.create(rule,teams,2026,'Winter',archive,order,'pre'));archive=L.storeEdition(archive,cup);}
 const event=L.create(c.international,teams,2026,'Winter',archive,c.regional.length,'post');
 A.equal(event.state.teams.length,5);A.equal(new Set(event.state.teams.map(t=>t.cid)).size,5);
 for(const q of event.qualification)A.deepEqual(q.tids,L.placements(archive.find(e=>e.competitionId===q.source.sourceId)).slice(0,1));
 archive=L.storeEdition(archive,finish(event));
 const linked={competitionId:'spring-invite',name:'Spring qualification',selection:{scope:'prior',limit:2,perConference:0,sourceId:c.international.competitionId},plan:{version:1,stages:[{type:'singleElimination',bestOf:1,advance:1}]}};
 const spring=L.create(linked,teams,2026,'Spring',archive,0,'post');A.deepEqual(spring.state.teams.map(t=>t.tid),L.placements(event).slice(0,2));
 archive=L.storeEdition(archive,finish(spring));A.equal(L.catalog(archive,null,[])[0].split,'Spring');
 A.throws(()=>L.create({...linked,selection:{...linked.selection,sourceId:'spring-invite'}},teams,2026,'Winter',archive,100,'post'),/No completed/);
});
