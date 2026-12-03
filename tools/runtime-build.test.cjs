const test=require('node:test'),assert=require('node:assert/strict');
const runtime=import('../src/js/common/runtimeBuild.mjs');
test('requested version must be supported and never silently coerced',async()=>{
 const {engineVersion,assertWorkerBuild}=await runtime;
 assert.equal(engineVersion(null),1);assert.equal(engineVersion({matchEngineVersion:3}),3);
 for(const v of [0,4,'3',null])assert.throws(()=>engineVersion({matchEngineVersion:v}),/Unsupported/);
 assert.throws(()=>assertWorkerBuild('old','new'),/build mismatch/);
 assert.doesNotThrow(()=>assertWorkerBuild('same','same'));
});
test('result verification blocks legacy output and incomplete V3 results before persistence',async()=>{
 const {assertMatchBatch}=await runtime;
 const jobs=[{game:{gid:8,matchEngineVersion:3}}];
 assert.throws(()=>assertMatchBatch(jobs,[{gid:8,matchFlow:{minutes:30}}]),/requested engine V3 but ran V1/);
 assert.throws(()=>assertMatchBatch(jobs,[{gid:8,matchFlow:{engineVersion:3}}]),/missing V3 economy/);
 const good={gid:8,matchFlow:{engineVersion:3,goldDiff10:-100,goldDiff15:0,goldDiffEnd:500}};
 assert.deepEqual(assertMatchBatch(jobs,[good]),[good]);
 assert.throws(()=>assertMatchBatch(jobs,[{...good,gid:9}]),/Invalid simulation result/);
});
test('stale parallel result is rejected and recomputed by correct serial engine',async()=>{
 const [{createBatchRunner},{fixture}]=await Promise.all([import('../src/js/worker/core/simBatch.mjs'),import('./benchmark-sim.mjs')]);
 class StaleWorker{
  postMessage({id,chunk}){queueMicrotask(()=>this.onmessage({data:{id,results:chunk.map(({job,index})=>({index,result:{gid:job.game.gid,matchFlow:{minutes:30}}}))}}));}
  terminate(){}
 }
 const {pool,jobs}=fixture(),make=()=>jobs().map(j=>{j.game.matchEngineVersion=3;return j;});
 const runner=createBatchRunner({WorkerClass:StaleWorker,policy:'parallel',limit:2,threshold:8}),serial=createBatchRunner({policy:'serial'});
 try{const a=await runner.run(make(),pool),b=await serial.run(make(),pool);assert.equal(a.mode,'fallback');assert.deepEqual(a.results,b.results);assert.ok(a.results.every(r=>r.matchFlow.engineVersion===3));}finally{runner.close();serial.close();}
});
