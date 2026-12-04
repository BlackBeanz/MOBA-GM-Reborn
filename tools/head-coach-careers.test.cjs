'use strict';const test=require('node:test'),A=require('node:assert/strict'),C=require('../src/js/common/headCoachCareer.cjs'),B=require('../src/js/common/boardGovernance.cjs');
const obj=year=>B.objective({tid:1,year,division:'NA',strength:45,peerStrength:60,payroll:200000,peerPayroll:300000,strategy:'rebuilding',youth:1});
test('retired professional identity persists, non-professionals excluded',()=>{const p={pid:7,firstName:'Test',lastName:'Coach',born:{year:1998,loc:'NA'},studioCareer:{activeYears:5}};const c=C.fromPlayer(p,2030);A.equal(c.id,'p:7');A.equal(c.origin,'Former player');A.equal(C.fromPlayer({...p,studioCareer:{activeYears:0}},2030),null);});
test('catastrophic board reviews can dismiss immediately; rehire requires a subsequent season',()=>{let c=C.appoint(C.candidate({id:'g:1',name:'Coach',year:2026}),1,2026);c=C.begin(c,obj(2026));const a=B.evaluate(c.board.objective,{record:{winRate:0},competition:{value:0},margin:-1,youth:0});const r=C.review(c,a);A.ok(a.score<25);A.equal(r.dismissed,true);A.equal(C.review(r.coach,a).changed,false);c=C.leave(r.coach,2026,'dismissed');A.equal(c.tid,null);A.throws(()=>C.appoint(c,2,2026));A.equal(C.appoint(c,2,2027).appointments.length,2);});
test('two consecutive poor but non-catastrophic reviews dismiss a coach',()=>{let c=C.appoint(C.candidate({id:'g:2',name:'Coach 2',year:2026}),1,2026);for(const y of [2026,2027]){c=C.begin(c,obj(y));const a={score:35,competitiveEvidence:true,scores:{competition:35,finance:35,development:35},actual:{},year:y};const r=C.review(c,a);A.equal(r.dismissed,y===2027);A.equal(C.review(r.coach,a).changed,false);c=r.coach;}A.equal(c.board.poorReviews,2);});
test('rebuilding mandate rewards development and finance rather than only wins',()=>{const o=obj(2026),a=B.evaluate(o,{record:{winRate:o.winTarget-.05},margin:.2,youth:o.youthTarget+1}),b=B.evaluate(o,{record:{winRate:o.winTarget+.05},margin:-.6,youth:0});A.ok(a.score>b.score);A.equal(C.policy(C.candidate({id:'x',name:'X',year:2026}),o).strategy,'rebuilding');});

test('actual worker freezes individual boards, persists one coach per AI club, reviews and rehires',async()=>{const W=await import('../src/js/worker/core/headCoachCareer.mjs');const clubs=[0,1,2].map(tid=>({tid,cid:0,did:0,country:'NA',strategy:'rebuilding',budget:{coaching:{amount:10000}}})),roles=['TOP','JGL','MID','ADC','SUP'],players=clubs.flatMap(t=>roles.map((pos,i)=>({pid:t.tid*10+i,tid:t.tid,firstName:'Player',lastName:String(i),born:{year:1998,loc:'NA'},ratings:[{pos,ovr:45,pot:60}],contract:{amount:15000}}))),retired=[{pid:99,firstName:'Former',lastName:'Pro',born:{year:1995,loc:'NA'},studioCareer:{activeYears:6},retiredYear:2025}],g={studioCoachCareerEnabled:true,studioProject:{matchEngineVersion:3},season:2026,userTid:0,userTids:[0],numTeams:3,maxRosterSize:10,studioCareerLedger:[],divs:[{did:0,name:'NA'}]};let bad=false;const idb={getCopies:{players:async()=>retired},cache:{teams:{getAll:async()=>structuredClone(clubs),put:async c=>Object.assign(clubs[c.tid],c)},players:{indexGetAll:async()=>players},releasedPlayers:{getAll:async()=>[]},teamSeasons:{indexGet:async()=>({won:bad?0:9,lost:bad?18:9,revenues:{sponsor:{amount:100000}},expenses:{salary:{amount:bad?300000:90000}}})}}},league={setGameAttributes:async a=>Object.assign(g,structuredClone(a))};await W.startCoachSeason(g,idb,league,-3);A.equal(g.studioCoachCareer.coaches.filter(c=>c.tid!=null).length,2);A.ok(g.studioCoachCareer.coaches.some(c=>c.pid===99));A.equal(W.clubCoach(g,0).user,true);const old=JSON.stringify(g.studioCoachCareer);await W.startCoachSeason(g,idb,league,-3);A.equal(JSON.stringify(g.studioCoachCareer),old);bad=true;await W.reviewCoachSeason(g,idb,league);g.season++;await W.startCoachSeason(g,idb,league,-3);await W.reviewCoachSeason(g,idb,league);A.ok(g.studioCoachCareer.coaches.some(c=>c.dismissals>0));await W.startCoachSeason(g,idb,league,-3,{offseason:true});A.equal(g.studioCoachCareer.coaches.filter(c=>c.tid!=null).length,2);A.ok(g.studioCoachCareer.coaches.some(c=>c.interimObjective?.year===g.season+1));g.season++;await W.startCoachSeason(g,idb,league,-3);A.ok(g.studioCoachCareer.coaches.filter(c=>c.tid!=null).every(c=>c.board.objective.year===g.season&&!c.interimObjective));A.equal(new Set(g.studioCoachCareer.coaches.map(c=>c.id)).size,g.studioCoachCareer.coaches.length);});

test('youth development requires recorded exposure, not roster headcount',()=>{
 const youth={born:{year:2006}},adult={born:{year:1990},developmentTraining:{season:2026,starter:18}};
 A.equal(C.developmentOutcome([youth],2026,2,18).score,null);
 A.equal(C.developmentOutcome([youth,youth,adult],2026,2,18).score,0);
 const trainee={...youth,developmentTraining:{season:2026,development:18,credit:11.7}};
 A.equal(C.developmentOutcome([trainee,trainee,adult],2026,2,18).score,65);
 const starter={...youth,developmentTraining:{season:2026,starter:18}};
 A.equal(C.developmentOutcome([starter,starter],2026,2,18).score,100);
 A.equal(C.developmentOutcome([starter],2026,2,18).score,50);
});
test('worsening debt reduces financial assessment without penalizing inherited debt recovery',()=>{
 const o={...obj(2026),cashStart:-100,payrollStart:200};
 const input={record:{winRate:.5},margin:.1,development:{score:65,prospects:2,exposure:1.3}};
 const recovering=C.assess(o,{...input,cash:-50}),worsening=C.assess(o,{...input,cash:-200});
 A.equal(recovering.actual.debtPenalty,0);
 A.equal(worsening.actual.debtPenalty,15);
 A.equal(worsening.scores.finance,recovering.scores.finance-15);
 A.equal(worsening.scores.development,65);
 A.ok(worsening.score<recovering.score);
 A.equal(C.assess(o,{...input,development:{score:null}}).scores.development,null);
});
