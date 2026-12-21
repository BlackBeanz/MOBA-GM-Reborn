const test=require('node:test');
const assert=require('node:assert/strict');
const Model=require('../src/js/common/powerRankingModel.cjs');
test('display score preserves weighted ranking order and scale',()=>{const rows=Model.calculate([{tid:0,cid:0,stats:{gp:4,pf:8,oppTw:2}},{tid:1,cid:1,stats:{gp:4,pf:2,oppTw:8}},{tid:2,cid:1,stats:{gp:0}}],[],[]).teams;const scores=rows.map(t=>Model.powerScore(t,rows.length));assert(scores.every(s=>Number.isFinite(s)&&s>=0&&s<=100));assert(scores.every((s,i)=>i===0||scores[i-1]>=s));assert.equal(Model.powerScore({talentRank:1,performanceRank:null,gp:0},1),100);});
