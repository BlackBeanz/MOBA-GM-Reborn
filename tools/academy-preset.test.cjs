'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../src/editor/presets.js'),E=require('../src/editor/engine.js'),L=require('../src/editor/live-tournament.js');
const D=require('../src/js/common/defaultLeagueTeams.cjs'),A=require('../src/js/common/academyAffiliations.cjs'),Setup=require('../src/js/ui/components/newLeagueSetup.cjs');
const helpers={getTeamsNADefault:()=>Array.from({length:10},(_,tid)=>({tid,cid:0,did:0,country:'NA',region:'Old '+tid,name:'Old',abbrev:'T'+tid,pop:10-tid})),addPopRank:rows=>{const sorted=rows.slice().sort((a,b)=>b.pop-a.pop);return rows.map(t=>({...t,popRank:sorted.indexOf(t)+1}));}};
const project=P.make('na-academy'),teams=D.forProject(helpers,0,0,project),profile=E.select(project,2026,0),compiled=E.compileProfile(profile);
test('native academy start uses ten existing brands with ten linked squads',()=>{
 assert.equal(teams.length,20);A.index(teams);
 assert.deepEqual(teams.slice(0,10).map(t=>t.abbrev),D(helpers,0,0).map(t=>t.abbrev));
 assert.equal(new Set(teams.map(t=>t.abbrev)).size,20);
 for(const t of teams.slice(10)){const parent=teams[t.parentTid];assert.equal(t.parentTid,t.tid-10);assert.equal(t.did,1);assert.equal(parent.did,0);assert.match(t.imgURL,/^\/img\/clubs\/development\/.*-academy\.png$/);assert.equal(A.inherit(teams)[t.tid].imgURL,t.imgURL);assert.equal(t.studioDefaultColor,parent.studioDefaultColor);assert.equal(t.studioLanguage,parent.studioLanguage);assert.ok(t.pop<=parent.pop);}
});
test('calendar schedules 18 games per squad, exactly two meetings per in-division pair',()=>{
 const schedule=E.schedule(project,2026,0,'Summer',teams);
 assert.equal(schedule.fixtures.length,180);assert.ok(Object.values(schedule.counts).every(n=>n===18));const pairs=new Map();
 for(const [a,b] of schedule.fixtures){assert.equal(teams[a].did,teams[b].did);assert.notEqual(a,b);const key=[a,b].sort((x,y)=>x-y).join(':');const row=pairs.get(key)||[];row.push(a);pairs.set(key,row);}
 assert.equal(pairs.size,90);for(const row of pairs.values()){assert.equal(row.length,2);assert.notEqual(row[0],row[1]);}
 assert.deepEqual(profile.leagueDesign.movement,[]);
});
test('championship qualification and prizes remain division-specific',()=>{
 const rules=[...compiled.preCompetitions.Summer,...compiled.competitions.Summer];assert.equal(rules.length,2);
 const ranked=teams.map(t=>({...t,winp:(t.tid%10)/10}));
 for(const [i,rule] of rules.entries()){const state=L.prepare(rule,ranked);assert.equal(state.teams.length,6);assert.ok(state.teams.every(t=>t.did===(i===0?1:0)));assert.deepEqual(state.teams.map(t=>t.tid).sort((a,b)=>a-b),Array.from({length:6},(_,n)=>n+4+(i===0?10:0)));assert.equal(rule.prizes.reduce((n,p)=>n+p,0),i===0?20000:80000);}
});
test('New Career setup uses same topology and redirects academy selection to parent',()=>{
 const preview=Setup.presetTeams(helpers,'na-academy',0,0);assert.deepEqual(preview,teams);
 const state={format:'na-academy',typeid:0,yearid:0,startingSeason:2026,name:'Academy test',tid:12,teams,champid:0,patchid:0,GMCoachid:0,difficulty:1,customize:'random',leagueFile:null};
 assert.equal(Setup.validate(state),null);const args=Setup.payload(state);assert.equal(args[2],2);assert.equal(args[10].studioProject.profiles[0].id,'na-academy');
});
test('ordinary North America starts remain ten independent clubs',()=>{const ordinary=Setup.presetTeams(helpers,'na-classic',0,0);assert.equal(ordinary.length,10);assert.ok(ordinary.every(t=>t.parentTid==null));assert.equal(E.schedule(P.make('na-classic'),2026,0,'Summer',ordinary).fixtures.length,90);});
