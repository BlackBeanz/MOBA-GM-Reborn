import Health from '../../common/playerHealth.cjs';
// Reborn 0.5: bounded, rating-driven gameplay. All helpers are pure and worker-safe.
export const roles=['TOP','JGL','MID','ADC','SUP'];
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const num=(v,f=0)=>Number.isFinite(Number(v))&&v!==''&&v!=null?Number(v):f;
export const roleFit=(r,p)=>r===p||(r==='SAFE'&&['ADC','SUP'].includes(p))||(r==='OFF'&&p==='TOP')||(r==='ROAM'&&p==='JGL');
// Reserve every natural starter before filling missing slots with the best remaining player.
// Input is already sorted by ability. Never duplicate a player or move a natural starter out of position.
export function lineupOrder(positions,local=[],minimum=0){
    const slots=roles.map(role=>positions.indexOf(role)), used=new Set(slots.filter(i=>i>=0));
    const bench=positions.map((_,i)=>i).filter(i=>!used.has(i));
    const hasNatural=slots.map(i=>i>=0);
    let count=slots.filter(i=>i>=0&&local[i]).length;
    for(let s=0;s<slots.length;s++)if(slots[s]<0&&bench.length){
        const localIndex=count<minimum?bench.findIndex(i=>local[i]):-1;
        slots[s]=bench.splice(localIndex>=0?localIndex:0,1)[0];if(local[slots[s]])count++;
    }
    // Input is strength-ranked. Use the smallest rank sacrifice among legal local substitutes.
    while(count<minimum){
        let best=null;
        for(let s=0;s<slots.length;s++)if(slots[s]>=0&&!local[slots[s]]){
            const i=bench.findIndex(p=>local[p]&&(!hasNatural[s]||positions[p]===roles[s]));
            if(i<0)continue;
            const loss=bench[i]-slots[s];
            if(!best||loss<best.loss)best={s,i,loss};
        }
        if(!best)break;
        const prior=slots[best.s];slots[best.s]=bench[best.i];bench[best.i]=prior;bench.sort((a,b)=>a-b);count++;
    }
    return slots.filter(i=>i>=0).concat(bench);
}
const edge=(value)=>clamp(num(value),-.15,.15);
export function draftEdge(c,allies,enemies){
    const own=c?.ratings||{};
    let synergy=0,counter=0,na=0,ne=0;
    for(const a of allies)if(a&&a.hid!==c?.hid){synergy+=edge(own.synergy?.[a.hid]);na++;}
    for(const e of enemies)if(e){counter+=edge(own.counter?.[e.hid]);ne++;}
    return clamp(synergy/Math.max(1,na)*.65+counter/Math.max(1,ne),-.15,.15);
}
export function mastery(player,entry){return clamp(num(player.championAverage,-1)>=0?num(player.championAverage,50):num(entry?.skill,50),0,100);}
export function playerPower(player,champion,row,slot,skill,allies,enemies,roleEligible,rolePenalty){
    const offrole=Number.isFinite(rolePenalty)?clamp(rolePenalty,0,16):player.pos===roles[slot]?0:8;
    const injured=Health.readinessPenalty(player);
    return clamp(num(player.ovr,50),0,100)*.76+skill*.24-offrole-injured+
        clamp(num(row?.rank,.5)-.5,-.2,.2)*48+draftEdge(champion,allies,enemies)*40-(roleEligible?0:7);
}
// Three aggregate stages, with persistent but reversible leads. No per-tick or per-event simulation.
export function resolveStages(power,picks,rng,tactics=null){
    const average=a=>a.reduce((s,v)=>s+v,0)/5;
    const base=average(power[0])-average(power[1])+.6;
    const stage=(key)=> (average(picks[0].map(c=>edge(c?.ratings?.[key])))-average(picks[1].map(c=>edge(c?.ratings?.[key]))))*65;
    const noise=()=> (rng()-.5)*22*(tactics?.noise??1);
    const early=base+stage('early')+noise()+(tactics?.early??0);
    const mid=base+stage('mid')+early*.38*(tactics?.persistence??1)+noise()+(tactics?.mid??0);
    const late=base+stage('late')+mid*.45*(tactics?.persistence??1)+noise()+(tactics?.late??0);
    const prob=1/(1+Math.exp(-(base*.65+early*.12+mid*.19+late*.22)/9));
    const winner=rng()<prob?0:1;
    return {winner,early,mid,late,base,minutes:Math.round(clamp(32+(rng()-.5)*10-Math.abs(base)*.17-Math.abs(mid)*.08+(tactics?.duration??0),18,43)*10)/10};
}
const killBase=[1.0,1.0,1.35,1.55,.28];
const deathBase=[1.08,1.03,.92,.92,1.2];
const assistBase=[.48,.68,.55,.43,.77];
export function combatWeights(power,opposing){
    return {kill:power.map((v,i)=>killBase[i]*clamp(1+(v-opposing[i])*.018,.35,2)),
        death:power.map((v,i)=>deathBase[i]*clamp(1+(opposing[i]-v)*.014,.45,2)),
        assist:power.map((v,i)=>clamp(assistBase[i]+(v-50)*.002,.25,.88))};
}
export function weightedIndex(weights,rng){let roll=rng()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<weights.length;i++){roll-=weights[i];if(roll<0)return i;}return weights.length-1;}
