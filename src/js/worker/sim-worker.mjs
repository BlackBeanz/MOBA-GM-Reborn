import {runMatch} from './core/simBatch.mjs';
import {BUILD_ID} from '../common/runtimeBuild.mjs';
// No database, league globals, UI or shared mutable state in this worker.
self.onmessage=({data:{id,chunk,pool}})=>{
    try {self.postMessage({id,buildId:BUILD_ID,results:chunk.map(({job,index})=>({index,result:runMatch(job,pool)}))});}
    catch(e){self.postMessage({id,error:String(e?.message||e)});}
};
