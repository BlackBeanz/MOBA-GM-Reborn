const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../src/js/common/developmentSlots.cjs'),A=require('../src/js/common/esportsAttributes.cjs');
test('coaching budget unlocks capacity without extending contractual roster limit',()=>{
 for(const [budget,slots] of [[0,0],[9999,0],[10000,1],[20000,2],[30000,3],[40000,4],[90000,4]])assert.equal(D.capacity(budget),slots);
 assert.equal(D.capacity(50000,7),2);assert.equal(D.capacity(50000,5),0);assert.equal(D.capacity(NaN),0);
 assert.deepEqual(Array.from({length:10},(_,i)=>D.slot(i,2)),['starter','starter','starter','starter','starter','development','development','reserve','reserve','reserve']);
});
test('training follows player through transfers and counts mixed assignments without inflating appearances',()=>{
 const p={pid:4,tid:0,stats:{gp:0}};
 for(let i=0;i<10;i++)D.record(p,2023,'development');
 for(let i=0;i<10;i++)D.record(p,2023,'reserve');
 p.tid=1;for(let i=0;i<10;i++)D.record(p,2023,'starter');
 assert.equal(p.stats.gp,0);assert.equal(D.summary(p.developmentTraining,2023,30).rate,2/3);
 assert.equal(D.summary(p.developmentTraining,2023,40).rate,.5);
 assert.equal(D.summary(p.developmentTraining,2024),null);
 D.record(p,2024,'reserve');assert.equal(D.summary(p.developmentTraining,2024).rate,.35);
});
test('equal age potential coaching and randomness give starter > development > reserve learning',()=>{
 const a=Object.fromEntries(A.keys.map(k=>[k,45]));
 const sim=rate=>A.develop(a,{age:19,potential:85,role:'MID',coaching:1,games:0,trainingRate:rate},()=>.5);
 const [starter,dev,reserve]=[1,.65,.35].map(sim).map(r=>A.overall(r,'MID'));
 assert.ok(starter>dev&&dev>reserve,[starter,dev,reserve]);
 const v=Object.fromEntries(A.keys.map(k=>[k,80]));
 const aging=rate=>A.develop(v,{age:34,potential:80,role:'MID',trainingRate:rate},()=>.5);
 assert.deepEqual(aging(1),aging(.35));
});
test('schedule reference and roster order remain deterministic',()=>{
 assert.equal(D.regularGames({wonSpring:8,lostSpring:10,wonSummer:9,lostSummer:9,won:17,lost:19}),36);
 assert.deepEqual(D.order([{pid:5,rosterOrder:1},{pid:2,rosterOrder:1},{pid:3,rosterOrder:0}]).map(p=>p.pid),[3,2,5]);
});
