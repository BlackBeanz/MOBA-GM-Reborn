'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const C=require('../src/js/common/championTraining.cjs');
const p=(adaptability=60)=>({pid:12,tid:1,born:{year:2004},ratings:[{ovr:70,gameplayAttributes:{macro:70,mechanics:70}}],champions:['A','B','C','D','E','F'].map(name=>({name,skill:70})),championAverage:-1,studioChampionTraining:{adaptability}});
const options={year:2026,games:new Map([['A',16]]),training:{rate:1,reference:30},focusIds:[1,2,3,4,5]};
test('actual champion usage and bounded practice improve different champions without adding fictional games',()=>{
 const player=p();A.ok(C.advance(player,options));
 A.ok(player.champions[0].skill>70);A.ok(player.champions[1].skill>70);
 A.equal(player.champions[5].skill,70);A.equal(player.studioChampionTraining.games.A,16);
 A.equal(player.studioChampionTraining.games.B,undefined);A.equal(player.studioChampionTraining.focus.length,3);
 const snapshot=JSON.stringify(player);A.equal(C.advance(player,options),false);A.equal(JSON.stringify(player),snapshot);
});
test('split checkpoints consume only new cumulative evidence, annual finalization is idempotent',()=>{
 const player=p(),annual=p();
 C.advance(player,options);const next={...options,games:new Map([['A',36]]),training:{rate:1,reference:60},finish:true};
 C.advance(player,next);C.advance(annual,next);
 A.ok(Math.abs(player.champions[0].skill-annual.champions[0].skill)<=1);
 A.equal(player.studioChampionTraining.credit,60);A.equal(player.studioChampionTraining.games.A,36);
 const snapshot=JSON.stringify(player);A.equal(C.advance(player,next),false);A.equal(JSON.stringify(player),snapshot);
 C.advance(player,{...options,year:2027});A.equal(player.studioChampionTraining.games.A,16);
});
test('adaptability increases learning speed, inactivity fades mastery gently, explicit overrides remain intact',()=>{
 const low=p(20),high=p(90);C.advance(low,options);C.advance(high,options);A.ok(high.champions[0].skill>low.champions[0].skill);
 const idle=p();idle.champions[0].skill=95;C.advance(idle,{year:2026,finish:true});
 A.ok(idle.champions[0].skill>=93&&idle.champions[0].skill<95);
 const override=p();override.championAverage=80;const before=JSON.stringify(override);A.equal(C.advance(override,options),false);A.equal(JSON.stringify(override),before);A.equal(C.profile(override).override,80);
 const capped=p(90);capped.champions[0].skill=99;C.advance(capped,{...options,games:new Map([['A',1000]])});A.equal(capped.champions[0].skill,100);
});
test('phase paths use the same seasonal cumulative evidence and player development only finalizes explicit annual checkpoints',()=>{
 const phase=fs.readFileSync('src/js/worker/core/phase.js','utf8'),player=fs.readFileSync('src/js/worker/core/player.js','utf8');
 A.match(phase,/async function newPhaseMidseason[^\n]+\n\s*await updateChampionTraining\(\)/);
 A.match(phase,/experience\.championTrainingYear=g\.season-1/);
 A.match(phase,/Playstyle\.competitionExperience\(g\.studioCareerLedger,g\.season\)/);
 A.match(player,/Number\.isInteger\(experience\?\.championTrainingYear\)/);
 A.match(player,/ChampionTraining\.advance\(p,\{year:experience\.championTrainingYear,[^\n]+finish:true/);
});
