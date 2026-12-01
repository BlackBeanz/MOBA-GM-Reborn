'use strict';
// Read-only presentation model; never advances or mutates the tournament.
const T = require('../../../editor/tournament.js');
const labels = {swiss:'Swiss stage',roundRobin:'Round robin',singleElimination:'Knockout',doubleElimination:'Double elimination',stepladder:'Stepladder',playIn:'Worlds play-in',graph:'Custom bracket'};
function roundLabel(slots) {return slots===2?'Final':slots===4?'Semifinals':slots===8?'Quarterfinals':`Round of ${slots}`;}
function stages(state) {
    const out=state.history.map(h=>({...h,complete:true}));
    if(!state.finished) {
        const t=state.stage;
        out.push({index:state.stageIndex,type:state.plan.stages[state.stageIndex].type,rounds:[...t.rounds,{round:t.round,label:t.label,byes:t.byes,matches:t.current}],records:t.records,groups:t.groups,direct:t.direct,groupRecords:t.groupRecords,graphRoutes:t.graph?.results,qualified:[],complete:false});
    }
    return out.map(h=>({...h,label:labels[h.type]||h.type,config:state.plan.stages[h.index]}));
}
function tables(h) {
    if(['singleElimination','doubleElimination','stepladder','graph'].includes(h.type)) return []; 
    const ids=h.records.map(r=>r.tid), t={ids,records:h.groupRecords||h.records};
    const groups=h.groups.length?h.groups:[ids];
    return groups.map((group,i)=>({label:h.groups.length>1?`Group ${i+1}`:'Standings',rows:T.rank(t,group,h.type==='swiss').map((r,i)=>({...r,position:i+1,qualified:h.complete&&h.qualified.includes(r.tid),strength:r.opponents.reduce((sum,id)=>sum+(h.records.find(x=>x.tid===id)?.w||0),0)}))}));
}
function groupQualification(h){if(!h.config?.qualificationOrder)return [];return h.config.qualificationOrder.map((src,i)=>{const [kind,g,r]=src.split(':');return {src,label:kind==='seed'?`Direct seed ${g}`:`Group ${g} · Rank ${r}`,tid:h.complete?h.qualified[i]:kind==='seed'?h.records.find(x=>x.seed===Number(g)-1)?.tid:undefined};});}
function bracket(h) {
    if(h.type==='graph'){
        const g=h.config.graph,ordered=T.graphOrder(g),played=h.rounds.flatMap(r=>r.matches),seed=h.records.slice().sort((a,b)=>a.seed-b.seed),cols=[];
        const resolve=src=>{const [kind,id]=src.split(':');if(kind==='seed')return seed[Number(id)-1]?.tid;const route=h.graphRoutes?.[id];if(route)return route[kind==='win'?'winner':'loser'];const m=played.filter(x=>x.graphId===id).at(-1);return m?.winner==null||id===g.final&&g.reset&&!m.graphReset&&m.winner===m.b?undefined:kind==='win'?m.winner:m.winner===m.a?m.b:m.a;};
        for(const m of ordered.matches){const d=ordered.depth.get(m.id)-1,col=cols[d]??(cols[d]={round:d+1,label:'Stage '+(d+1),cards:[]}),match=played.find(x=>x.graphId===m.id&&!x.graphReset),skipped=h.graphRoutes?.[m.id]?.skipped===true,pool=ordered.reseedPools.some(p=>p.includes(m.id));col.cards.push({graphId:m.id,label:m.name,a:match?match.a:skipped?h.graphRoutes[m.id].winner:pool?undefined:resolve(m.a),b:match?match.b:skipped?h.graphRoutes[m.id].loser:pool?undefined:resolve(m.b),match,winner:match?.winner??null,bye:false,skipped,pool,condition:m.condition});}
        const reset=played.find(x=>x.graphReset);if(reset)cols.push({round:cols.length+1,label:'Conditional reset',cards:[{graphId:'reset',label:'Grand final reset',a:reset.a,b:reset.b,match:reset,winner:reset.winner,bye:false}]});return cols;
    }
    if(h.type==='stepladder'){const seeded=h.records.slice().sort((a,b)=>a.seed-b.seed),out=[];for(let i=0;i<seeded.length-1;i++){const r=h.rounds[i],m=r?.matches[0],a=seeded[seeded.length-2-i].tid,b=i===0?seeded.at(-1).tid:out[i-1].cards[0].winner??undefined;out.push({round:i+1,label:i===seeded.length-2?'Final':`Gauntlet round ${i+1}`,cards:[{a:m?m.a:a,b:m?m.b:b,match:m,winner:m?.winner??null,bye:false}]});}return out;}
    if(h.type==='doubleElimination')return h.rounds.map(r=>({round:r.round,label:r.label||`Round ${r.round}`,cards:r.matches.map(m=>({a:m.a,b:m.b,match:m,winner:m.winner,bye:false}))}));
    if(h.type!=='singleElimination'||h.records.length<2)return [];
    if(h.config?.reseed)return h.rounds.map(r=>({round:r.round,label:roundLabel(r.matches.length===2&&r.matches.some(m=>m.placement===3)?2:r.matches.length*2+(r.byes||[]).length),cards:[...r.matches.map(m=>({a:m.a,b:m.b,match:m,winner:m.winner,bye:false,placement:m.placement})),...(r.byes||[]).map(tid=>({a:tid,b:null,bye:true,winner:tid}))]}));
    let size=2;while(size<h.records.length)size*=2;
    let order=[1,2];while(order.length<size){const k=order.length*2+1;order=order.flatMap(x=>[x,k-x]);}
    const seeded=h.records.slice().sort((a,b)=>a.seed-b.seed);
    // undefined = unknown future team; null = original empty bracket slot.
    let slots=order.map(i=>seeded[i-1]?.tid??null),cols=[];
    for(let r=1;slots.length>1;r++) {
        const round=h.rounds.find(x=>x.round===r),next=[],cards=[];
        for(let i=0;i<slots.length;i+=2){
            const a=slots[i],b=slots[i+1];
            const match=round?.matches.find(m=>m.a===a&&m.b===b||m.a===b&&m.b===a);
            const bye=(a===null&&Number.isInteger(b))||(b===null&&Number.isInteger(a));
            const winner=match?match.winner:bye?(a??b):null;
            cards.push({a:match?match.a:a,b:match?match.b:b,match,bye,winner});
            next.push(Number.isInteger(winner)?winner:undefined);
        }
        if(slots.length===2&&h.config?.thirdPlace){const bronze=round?.matches.find(m=>m.placement===3),semis=h.rounds.find(x=>x.round===r-1)?.matches||[];const losers=semis.map(m=>m.winner==null?undefined:m.winner===m.a?m.b:m.a);cards.push({a:bronze?bronze.a:losers[0],b:bronze?bronze.b:losers[1],match:bronze,bye:false,winner:bronze?.winner??null,placement:3});}cols.push({round:r,label:roundLabel(slots.length),cards});slots=next;
    }
    return cols;
}
function summary(state) {
    const hs=stages(state),matches=hs.flatMap(h=>h.rounds.flatMap(r=>r.matches));
    const final=hs[hs.length-1];
    return {stages:hs,series:matches.filter(m=>m.winner!==null).length,pending:matches.filter(m=>m.winner===null).length,finalMatch:state.finished&&['singleElimination','doubleElimination','stepladder','graph'].includes(final.type)?(final.type==='graph'?final.rounds.flatMap(r=>r.matches).find(m=>m.id===final.graphFinal):final.rounds[final.rounds.length-1].matches[0]):null};
}
// The graph is laid out from its saved definitions, not inferred from results.
// A reset is a separate node; all edges terminate on exact input slots.
function graphLayout(h){
    const g=T.graphOrder(h.config.graph),cols=bracket(h),nodes=[],edges=[],map=new Map();
    const W=320,H=148,DX=392,DY=174;
    for(const [i,col] of cols.entries())for(const [j,card] of col.cards.entries()){
        const node={...card,x:i*DX+12,y:j*DY+30,width:W,height:H};nodes.push(node);map.set(node.graphId,node);
    }
    let bottom=Math.max(170,...nodes.map(n=>n.y+n.height+12));
    const resolveSource=src=>{const [kind,id]=src.split(':');if(kind==='seed')return h.records.find(r=>r.seed===Number(id)-1)?.tid;const r=h.graphRoutes?.[id];if(r)return r[kind==='win'?'winner':'loser'];const n=map.get(id);return n?.match?.winner==null?undefined:kind==='win'?n.match.winner:n.match.winner===n.match.a?n.match.b:n.match.a;};
    for(const m of g.matches){const to=map.get(m.id),pool=g.reseedPools.find(p=>p.includes(m.id));let inputs=[m.a,m.b];if(pool){if(!to.match)continue;const sources=pool.flatMap(id=>{const n=g.matches.find(x=>x.id===id);return [n.a,n.b];});inputs=[to.a,to.b].map(tid=>sources.find(src=>resolveSource(src)===tid));if(inputs.some(src=>!src))throw Error('Missing reseeded input');}for(const [i,src] of inputs.entries()){
        const [kind,id]=src.split(':');if(kind==='seed')continue;const from=map.get(id);if(!from)throw Error('Missing graph source');const y=from.y+(kind==='win'?49:92),targetY=to.y+49+i*43,entry=to.x-24-i*10;let path;
        if(to.x-from.x>DX){const lane=bottom+12;bottom=lane+8;path=`M${from.x+W} ${y} H${from.x+W+18} V${lane} H${entry} V${targetY} H${to.x}`;}else path=`M${from.x+W} ${y} H${entry} V${targetY} H${to.x}`;edges.push({from:id,to:m.id,kind,slot:i,path});
    }}
    const reset=map.get('reset');if(reset){const from=map.get(h.config.graph.final);edges.push({from:from.graphId,to:'reset',kind:'reset',path:`M${from.x+W} ${from.y+H/2} H${reset.x-20} V${reset.y+H/2} H${reset.x}`});}
    const resolve=src=>{const [kind,id]=src.split(':');if(kind==='seed')return h.records.find(r=>r.seed===Number(id)-1)?.tid;const route=h.graphRoutes?.[id];if(route)return route[kind==='win'?'winner':'loser'];const n=map.get(id===h.config.graph.final&&reset?'reset':id);if(n?.match?.winner==null||id===h.config.graph.final&&h.config.graph.reset&&!reset&&n.match.winner===n.match.b)return undefined;return kind==='win'?n.match.winner:n.match.winner===n.match.a?n.match.b:n.match.a;};
    return {nodes,edges,width:Math.max(240,...nodes.map(n=>n.x+n.width+12)),height:bottom,outputs:g.outputs.map(src=>({src,tid:resolve(src)}))};
}
module.exports={stages,tables,bracket,summary,graphLayout,groupQualification};
