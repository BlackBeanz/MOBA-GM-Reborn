import {runMatch} from './core/simBatch.mjs';
// No database, league globals, UI or shared mutable state in this worker.
self.onmessage=({data:{id,chunk,pool}})=>{
    try {self.postMessage({id,results:chunk.map(({job,index})=>({index,result:runMatch(job,pool)}))});}
    catch(e){self.postMessage({id,error:String(e?.message||e)});}
};
