import {simulateFast} from './fastSim.mjs';
import {BUILD_ID,assertWorkerBuild,assertMatchBatch,engineVersion} from '../../common/runtimeBuild.mjs';

// Independent per-game seeds make fallback and parallel execution identical.
export function seededRandom(seed) {
    let state = seed >>> 0;
    return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}
export function runMatch(job, pool) {
    engineVersion(job.game);
    const result=simulateFast(job.game, job.home, job.away, pool, seededRandom(job.seed), job.captureReplay===true);
    assertMatchBatch([job],[result]);
    return result;
}
export function makeJob(game, home, away, seed = Math.floor(Math.random() * 4294967296)) {
    return {game, home, away, seed};
}
export function workerLimit(nav = globalThis.navigator) {
    const cores = Number(nav?.hardwareConcurrency) || 1;
    if (cores < 4) return 0;
    const mobile = /Android|iPhone|iPad|Mobile/i.test(nav?.userAgent || '') || (nav?.deviceMemory && nav.deviceMemory <= 4);
    return Math.min(mobile ? 2 : 4, cores - 2);
}
export function createBatchRunner({WorkerClass=globalThis.Worker, limit=workerLimit(), threshold=12, timeout=3000, now=()=>performance.now(), policy='auto'}={}) {
    let workers=[], disabled=false, serialRate=0, trials=0, slow=0, cooldown=0, idleTimer, sequence=0;
    function close() {
        clearTimeout(idleTimer);
        for (const worker of workers) worker.terminate();
        workers=[];
    }
    function serial(jobs,pool) {
        const start=now();
        const results=jobs.map(job=>runMatch(job,pool));
        const ms=now()-start;
        if(jobs.length>=threshold) serialRate=serialRate ? serialRate*.7+ms/jobs.length*.3 : Math.max(ms/jobs.length,.001);
        return {results,mode:'serial',workers:0,ms};
    }
    function request(worker, message) {
        return new Promise((resolve,reject)=>{
            const id=++sequence;
            const finish=(error,result)=>{clearTimeout(timer);worker.onmessage=null;worker.onerror=null;worker.onmessageerror=null;error?reject(error):resolve(result);};
            const timer=setTimeout(()=>finish(Error('Simulation worker timeout')),timeout);
            worker.onmessage=e=>{if(e.data?.id!==id)return;try{if(BUILD_ID!=='source')assertWorkerBuild(e.data.buildId);}catch(err){finish(err);return;}e.data.error?finish(Error(e.data.error)):finish(null,e.data.results);};
            worker.onerror=e=>finish(Error(e.message||'Simulation worker failed'));
            worker.onmessageerror=()=>finish(Error('Simulation worker message failed'));
            try {worker.postMessage({...message,id});} catch(e){finish(e);}
        });
    }
    async function run(jobs,pool) {
        const tids=jobs.flatMap(j=>[j.home.id,j.away.id]);
        if(new Set(tids).size!==tids.length) throw Error('A simulation batch contains a repeated team');
        if(policy==='serial'||disabled||!WorkerClass||limit<2||jobs.length<threshold) return serial(jobs,pool);
        if(policy==='auto'&&(!serialRate||cooldown>0)){if(cooldown>0)cooldown--;return serial(jobs,pool);}
        clearTimeout(idleTimer);
        const start=now();
        try {
            const count=Math.min(limit,Math.floor(jobs.length/4));
            while(workers.length<count)workers.push(new WorkerClass('/gen/sim-worker.js?v='+encodeURIComponent(BUILD_ID)));
            const chunks=Array.from({length:count},()=>[]);
            jobs.forEach((job,i)=>chunks[i%count].push({job,index:i}));
            const chunksOut=await Promise.all(chunks.map((chunk,i)=>request(workers[i],{chunk,pool})));
            const entries=chunksOut.flat();
            if(entries.length!==jobs.length||new Set(entries.map(x=>x.index)).size!==jobs.length||entries.some(x=>!jobs[x.index]||x.result.gid!==jobs[x.index].game.gid))throw Error('Incomplete simulation worker results');
            const results=entries.sort((a,b)=>a.index-b.index).map(x=>x.result);
            assertMatchBatch(jobs,results);
            const ms=now()-start;
            if(policy==='auto'){
                // Ignore startup overhead for the first trial. Compare actual end-to-end time, not worker CPU alone.
                if(trials++>0){slow=ms>serialRate*jobs.length*.9?slow+1:0;if(slow>=2){cooldown=24;slow=0;trials=0;close();}}
            }
            if(workers.length)idleTimer=setTimeout(close,30000);
            return {results,mode:'parallel',workers:count,ms};
        }catch(e){
            disabled=true;close();console.warn('[Reborn] Parallel simulation unavailable; using serial:',e.message);
            return {...serial(jobs,pool),mode:'fallback'};
        }
    }
    return {run,close};
}
const defaultRunner=createBatchRunner();
export const runSimulationBatch=(jobs,pool)=>defaultRunner.run(jobs,pool);
