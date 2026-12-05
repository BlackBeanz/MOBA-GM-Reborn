const test=require('node:test');
const assert=require('node:assert/strict');
const A=require('../src/editor/roster-adapter.js');
const E=require('../src/editor/engine.js');
const L=require('../src/editor/live-tournament.js');
const Setup=require('../src/js/ui/components/newLeagueSetup.cjs');
function source(counts){
 let tid=0;
 const teams=counts.flatMap((n,cid)=>Array.from({length:n},()=>({tid:tid++,cid,did:cid,region:'Club '+tid,abbrev:'C'+tid,seasons:[{season:2020,seasonSplit:'Summer',gp:0}]})));
 return {teams,players:teams.map(t=>({pid:t.tid,tid:t.tid,firstName:'Test',userID:'P'+t.tid,born:{year:2000,country:'Canada'},contract:{amount:500,exp:2022},ratings:[{season:2020,seasonSplit:'Summer',ovr:70}]})),gameAttributes:[{key:'phase',value:0},{key:'season',value:2020},{key:'startingSeason',value:2020},{key:'gameType',value:'5'},{key:'GMCoachType',value:0},{key:'PHASE',value:{PRESEASON:0}},{key:'confs',value:counts.map((n,cid)=>({cid,name:'League '+cid}))}],schedule:[]};
}
test('fit unequal conferences, preserve identities and pass New Career validation',()=>{
 const raw=source([3,7,11]),before=JSON.stringify(raw),r=A.adapt(raw,{splits:3});
 assert.equal(JSON.stringify(raw),before);
 assert.deepEqual(r.file.teams.map(t=>[t.tid,t.cid,t.did]),raw.teams.map(t=>[t.tid,t.cid,t.did]));
 assert.deepEqual(r.file.players.map(p=>[p.pid,p.tid,p.born,p.contract]),raw.players.map(p=>[p.pid,p.tid,p.born,p.contract]));
 assert.equal(r.file.players[0].ratings[0].seasonSplit,'Winter');
 assert.equal(Setup.isCareer(r.file),false);
 assert.equal(Setup.savedAttrs(r.file).PHASE,undefined);
 assert.deepEqual(r.regions.map(x=>x.playoffTeams),[2,5,7]);
 assert.equal(E.seasonPlan(r.project,2020,r.typeid).count,3);
 const state={name:'Fit test',format:'custom',customize:'custom-rosters',leagueFile:r.file,studioProject:r.project,typeid:r.typeid,yearid:0,startingSeason:2020,teams:r.file.teams,tid:0,champid:0,patchid:0,difficulty:1,GMCoachid:0,randomizeRosters:false};
 assert.equal(Setup.validate(state),null);
 assert.equal(Setup.payload(state)[10].studioProject.name,r.project.name);
});
test('legacy 123-club topology has full fixtures and legal qualification',()=>{
 const raw=source([10,10,10,17,10,8,8,8,8,8,8,8,10]);
 for(const splits of [1,2,3]){
 const r=A.adapt(raw,{splits});
 assert.equal(r.file.teams.length,123);
 assert.equal(r.fixtures.Summer,1114);
 if(splits===3)assert.equal(r.fixtures.Winter,557);
 const rules=E.competitionSchedule(r.project,2020,r.typeid,'Summer'),worlds=rules.post.find(r=>r.competitionId==='worlds');
 assert.equal(worlds.selection.limit,24);
 const archive=rules.pre.map((rule,order)=>({version:1,year:2020,split:'Summer',competitionId:rule.competitionId,name:rule.name,order,summaryOnly:true,placements:raw.teams.filter(t=>t.cid===rule.selection.sources[0].conference).slice(0,rule.selection.limit).map(t=>t.tid)}));
 const entrants=L.prepare(worlds,raw.teams,{year:2020,split:'Summer',archive,order:archive.length}).teams;
 assert.equal(new Set(entrants.map(t=>t.tid)).size,24);
 }
});
test('reject active careers, missing opponents, tier flattening and redating',()=>{
 const played=source([2,3]);played.teams[0].seasons[0].gp=1;
 assert.throws(()=>A.adapt(played),/untouched/);
 assert.throws(()=>A.adapt(source([1,3])),/at least two/);
 const tier=source([3,4]);tier.teams[0].did=2;
 assert.throws(()=>A.adapt(tier),/tier/);
 assert.throws(()=>A.adapt(source([3,4]),{year:2021}),/redate/);
 assert.throws(()=>A.adapt(source(Array(15).fill(2)),{splits:2}),/40-node/);
});
test('single league uses domestic championship without invented international event',()=>{
 const r=A.adapt(source([5]),{splits:1});
 assert.equal(r.typeid,0);
 assert.equal(r.fixtures.Summer,20);
 assert.equal(E.competitionSchedule(r.project,2020,0,'Summer').post[0].selection.limit,3);
});
