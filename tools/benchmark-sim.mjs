import {Worker} from 'node:worker_threads';
import {createFastPool} from '../src/js/worker/core/fastSim.mjs';
import {createBatchRunner,makeJob} from '../src/js/worker/core/simBatch.mjs';
export class NodeWorker {
 constructor(){this.w=new Worker(new URL('./node-sim-worker.mjs',import.meta.url));this.w.on('message',data=>this.onmessage?.({data}));this.w.on('error',e=>this.onerror?.(e));this.w.on('messageerror',e=>this.onmessageerror?.(e));}
 postMessage(data){this.w.postMessage(data);} terminate(){return this.w.terminate();}
}
const roles=['TOP','JGL','MID','ADC','SUP'];
const stat=()=>Object.fromEntries('gs min fg fga fgp tp trb pf pts oppTw drb tov riftKills firstBlood stl ft fta courtTime'.split(' ').map(k=>[k,0]));
export function fixture(){
 const champions=Array.from({length:150},(_,i)=>({name:`C${i}`,hid:i,ratings:{synergy:Array(150).fill(.2),counter:Array(150).fill(.1)}}));
 const pool=createFastPool(champions,champions.map((c,i)=>({champion:c.name,cpid:i,rank:.45+i%10*.01,role:roles[i%5]})));
 const team=id=>({id,stat:stat(),player:roles.map((pos,i)=>({id:id*10+i,pos,ovr:55+id%20,championAverage:55,stat:stat(),injury:{type:'Healthy'}}))});
 const jobs=()=>Array.from({length:27},(_,i)=>{const h=i*2,a=h+1;const drafted=[];for(const pick of ['BAN','PICK'])for(let round=1;round<=5;round++)for(const tid of [h,a])drafted.push({pid:-1,draft:{tid,round,pick}});return makeJob({gid:i,homeTid:h,awayTid:a,champions:{drafted}},team(h),team(a),1234+i);});
 return {pool,jobs};
}
if(process.argv[1] && new URL(import.meta.url).pathname.endsWith('/'+process.argv[1].split(/[\\/]/).at(-1))){
 const {pool,jobs}=fixture();const rounds=60;
 for(const policy of ['serial','parallel','auto']){
  const runner=createBatchRunner({WorkerClass:NodeWorker,limit:4,policy});const times=[];const modes={};
  try{for(let i=0;i<rounds;i++){const r=await runner.run(jobs(),pool);if(i>=5){times.push(r.ms);modes[r.mode]=(modes[r.mode]||0)+1;}}console.log(JSON.stringify({policy,matchesPerBatch:27,measuredBatches:times.length,medianMs:+times.sort((a,b)=>a-b)[Math.floor(times.length/2)].toFixed(2),modes}));}finally{runner.close();}
 }
}
