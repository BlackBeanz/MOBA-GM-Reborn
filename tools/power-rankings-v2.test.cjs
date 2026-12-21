const test=require('node:test');
const assert=require('node:assert/strict');
const M=require('../src/js/common/powerRankingModel.cjs');
const teams=[0,1,2,3].map(tid=>({tid,cid:tid<2?0:1,region:'Club '+tid,seasonAttrs:{won:0,lost:0}}));
const players=teams.flatMap(t=>['TOP','JGL','MID','ADC','SUP'].map((pos,i)=>({tid:t.tid,pid:t.tid*5+i,pos,valueNoPot:60})));
const confs=[{cid:0,name:'A'},{cid:1,name:'B'}];
const game=(gid,w,l,year=2026)=>({gid,season:year,won:{tid:w},lost:{tid:l}});
const calc=(opts={})=>M.calculateV2(teams,players,confs,{year:2026,...opts});
const club=(r,id)=>r.teams.find(t=>t.tid===id);
test('equal preseason talent is neutral; outcomes drive strength',()=>{
 const a=calc();assert(a.teams.every(t=>t.powerScore===50));
 const r=calc({games:Array.from({length:12},(_,i)=>game(i,1,0))});
 assert(club(r,1).powerScore>club(r,0).powerScore);
 assert.equal(club(r,1).form,'WWWWWWWWWW');
 assert.equal(club(r,1).observedWins,12);
 assert.equal(r.observedMatches,12);
 assert(r.teams.every(t=>Number.isFinite(t.powerScore)&&t.powerScore>=0&&t.powerScore<=100));
});
test('opponent-adjusted results distinguish wins against strong and weak teams',()=>{
 const games=[...Array.from({length:12},(_,i)=>game(i,0,1)),game(13,2,0),game(14,3,1)];
 const r=calc({games});
 assert(club(r,2).strengthOfSchedule>club(r,3).strengthOfSchedule);
 assert(club(r,2).elo>club(r,3).elo);
});
test('international results are bounded, decay and are not invented for nonparticipants',()=>{
 const e={year:2026,split:'Summer',competitionId:'worlds',prestige:5,placements:[2,0,1]};
 const r=calc({ledger:[e,e]});
 assert(club(r,2).powerScore>50);assert.equal(club(r,3).internationalScore,null);
 assert.equal(club(r,2).powerScore,club(calc({ledger:[e]}),2).powerScore);
 const older=calc({ledger:[{...e,year:2024}]});
 assert(club(r,2).powerScore>club(older,2).powerScore);
 assert.equal(club(calc({ledger:[{...e,year:2023}]}),2).internationalScore,null);
});
test('duplicate and old game records do not inflate results',()=>{
 const g=game(1,0,1);const r=calc({games:[g,g,game(2,0,1,2025),game(3,0,99)]});
 assert.equal(r.observedMatches,1);assert.equal(club(r,0).observedGames,1);
});
test('annual history is idempotent and supports next-year movement',()=>{
 const r=calc({games:[game(1,1,0)]});
 const h=M.snapshot([],2026,r);assert.equal(M.snapshot(h,2026,r).length,1);
 const next=M.calculateV2(teams,players,confs,{year:2027,history:h});
 assert.equal(next.comparisonYear,2026);assert.equal(club(next,1).previousRank,club(r,1).overallRank);
 assert(club(next,1).elo>1500);
 assert.equal(calc({history:h}).comparisonYear,null);
});
test('aggregate fallback never fabricates opponent Elo or recent form',()=>{
 const ts=teams.map(t=>({...t,seasonAttrs:{won:10,lost:2}}));
 const r=M.calculateV2(ts,players,confs,{year:2026});
 assert(r.teams.every(t=>t.evidence==='record'&&t.strengthOfSchedule===null&&t.form===''));
});
