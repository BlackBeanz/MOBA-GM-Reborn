const test=require('node:test'),A=require('node:assert/strict');
const E=require('../src/editor/engine.js'),P=require('../src/editor/presets.js'),L=require('../src/editor/live-tournament.js'),T=require('../src/editor/tournament.js'),Eco=require('../src/editor/ecosystem.js');
const setup=()=>{const project=P.make('na-promotion-playoff'),teams=P.sampleTeams('na-promotion-playoff').map(t=>({...t,winp:1-(t.tid%6)*.15})),rules=E.competitionSchedule(project,2023,0,'Summer');return {project,teams,standings:teams.map(t=>({tid:t.tid,winp:t.winp})),rules};};
test('promotion preset qualifies the bottom incumbent and current challenger champion; rejects a stale champion',()=>{
 const {project,teams,rules}=setup();A.deepEqual(E.validate(project),[]);A.equal(project.version,22);
 const rule=rules.post.find(r=>r.competitionId==='na-promotion-series');A.ok(rule);
 const prior={year:2022,split:'Summer',order:0,competitionId:'challenger-championship',name:'Challenger',summaryOnly:true,placements:[9,8,7,6]};
 A.throws(()=>L.prepare(rule,teams,{year:2023,split:'Summer',order:2,archive:[prior]}),/Missing current-season/);
 const completed={...prior,year:2023,placements:[8,9,6,7]};
 const cup=L.create(rule,teams,2023,'Summer',[prior,completed],2,'post');
 A.deepEqual(cup.state.teams.map(t=>t.tid),[5,8]);A.equal(cup.qualification.length,2);
 const pending=L.preflight(rule,teams,{year:2023,split:'Summer',order:2,archive:[]},new Map([['challenger-championship',{type:'singleElimination',finalEntrants:4}]]));A.equal(pending.teams.length,2);
});
test('actual best-of-five result controls balanced offseason movement and can retain the incumbent',()=>{
 const {project,teams,standings,rules}=setup(),rule=rules.post.find(r=>r.competitionId==='na-promotion-series');
 const source={year:2023,split:'Summer',order:0,competitionId:'challenger-championship',name:'Challenger',summaryOnly:true,placements:[8,9,6,7]};
 for(const winner of [5,8]){
  const cup=L.create(rule,teams,2023,'Summer',[source],2,'post');
  while(!cup.state.finished){for(const m of T.pending(cup.state))T.record(cup.state,m.id,winner);}
  A.equal(cup.state.games,3);
  const ledger=L.careerLedger([],[],cup,[]);
  const tr=E.leagueTransition(project,2024,0,teams,standings,ledger);
  A.equal(tr.teams.filter(t=>t.did===0).length,6);A.equal(tr.teams.filter(t=>t.did===1).length,4);
  A.equal(tr.moves.length,winner===8?2:0);
  A.equal(tr.teams.find(t=>t.tid===winner).did,0);
 }
 A.throws(()=>E.leagueTransition(project,2024,0,teams,standings,[]),/Missing or duplicate completed promotion edition/);
});
test('promotion rejects corrupt placements, wrong division entrants and wrong season',()=>{
 const {project,teams,standings}=setup(),base={year:2023,split:'Summer',competitionId:'na-promotion-series',placements:[8,5]};
 for(const records of [[{...base,placements:[8,8]}],[{...base,placements:[8,9]}],[{...base,year:2022}],[base,base]])A.throws(()=>E.leagueTransition(project,2024,0,teams,standings,records),/Promotion edition|promotion edition/);
 const invalid=structuredClone(project);invalid.profiles[0].leagueDesign.movement[0].competitionId='no-such-event';A.ok(E.validate(invalid).some(e=>e.includes('Promotion event')));
});
test('ranked sources can select second-from-bottom and skip prior placements',()=>{
 const {teams}=setup();const rule={competitionId:'qualification',name:'Qualification',plan:{version:1,stages:[{type:'singleElimination',bestOf:3,advance:1}]},selection:{scope:'pool',limit:2,perConference:0,sources:[{scope:'conference',conference:0,division:0,order:'bottom',skip:1,take:1},{scope:'prior',sourceId:'challenger',currentYear:true,skip:1,take:1}]}};
 const archive=[{year:2023,split:'Summer',order:0,competitionId:'challenger',name:'Challenger',summaryOnly:true,placements:[8,9,6,7]}];
 A.deepEqual(L.prepare(rule,teams,{year:2023,split:'Summer',order:2,archive}).teams.map(t=>t.tid),[4,9]);
});
