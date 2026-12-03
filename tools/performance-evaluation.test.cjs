'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),P=require('../src/js/common/performanceEvaluation.cjs');
const row=(pid,tid,role,games,kills,deaths,assists)=>({pid,tid,games,breakdown:[{role,games,kills:kills*games,deaths:deaths*games,assists:assists*games}]});
const edition=(players,year=2029,id='a')=>({year,split:'Summer',competitionId:id,players});
const pair=n=>edition([row(1,0,'MID',n,7,1,6),row(2,1,'MID',n,2,4,3),row(3,1,'SUP',n,0,1,20)]);
test('role peers only, missing samples, shrinkage and bounded neutral score',()=>{
 A.equal(P.collect([pair(4)]).size,0);
 const small=P.collect([pair(5)]),large=P.collect([pair(80)]);
 A.ok(large.get('1:MID').score>small.get('1:MID').score&&small.get('1:MID').score>50);
 A.ok(large.get('2:MID').score<50);A.ok(!large.has('3:SUP'));
 for(const v of large.values()){A.ok(v.score>=20&&v.score<=80);A.ok(Math.abs(v.bonus)<=3);}
 const tie=P.collect([edition([row(1,0,'MID',10,0,0,0),row(2,1,'MID',10,0,0,0)])]);A.equal(tie.get('1:MID').score,50);
});
test('edition deduplication, year filters, recent weighting, transfer exclusion',()=>{
 const a=pair(20),old=edition(a.players,2028),stale=edition(a.players,2026);
 A.equal(P.collect([a,a],{season:2029}).get('1:MID').games,20);
 A.equal(P.collect([a,stale],{season:2029}).get('1:MID').games,20);
 A.ok(P.collect([old],{season:2029}).get('1:MID').confidence<P.collect([a],{season:2029}).get('1:MID').confidence);
 A.equal(P.collect([a],{year:'2028'}).size,0);
 const transfers=edition([row(1,0,'MID',10,7,1,6),row(1,1,'MID',10,7,1,6),row(2,2,'MID',20,2,4,3)]);
 A.equal(P.collect([transfers]).get('1:MID').games,20);
 A.ok(P.collect([transfers],{byClub:true}).get('1:0:MID').score>50);
 A.equal(P.collect([edition(transfers.players.slice(0,2))]).size,0);
});
test('invalid/duplicate player rows do not contaminate peers',()=>{
 const a=pair(10);a.players[0].breakdown[0].games=11;A.equal(P.collect([a]).size,0);
 const b=pair(10);b.players.push(b.players[0]);A.equal(P.collect([b]).size,0);
});
