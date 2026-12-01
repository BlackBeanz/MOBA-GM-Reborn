// Four pools, one team per pool per group. Search a finite space (24^3),
// prefer a zero-conflict draw, otherwise minimize regional conflicts.
export function regionOf(team) {
    return String(team?.placement ?? '').trim().replace(/\d+$/, '');
}
export function drawGroups(pools, rng = Math.random) {
    if (pools.length !== 4 || pools.some(p => p.length !== 4 || p.some(t => !t || !Number.isInteger(t.tid)))) throw Error('Worlds draw requires four complete four-team seed pools');
    if (new Set(pools.flat().map(t=>t.tid)).size !== 16) throw Error('Worlds draw contains duplicate qualified teams');
    const shuffle = a => {a=a.slice(); for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
    function permutations(a){if(a.length===0)return [[]];return a.flatMap((v,i)=>permutations(a.filter((_,j)=>j!==i)).map(p=>[v,...p]));}
    const groups=shuffle(pools[0]).map(t=>[t]);
    const options=pools.slice(1).map(p=>permutations(shuffle(p)));
    let best=null,bestCost=Infinity;
    function visit(depth,cost){
        if(cost>=bestCost)return;
        if(depth===3){bestCost=cost;best=groups.map(g=>g.slice());return;}
        for(const assignment of options[depth]){
            let added=0;
            for(let i=0;i<4;i++){const r=regionOf(assignment[i]);if(r)added+=groups[i].filter(t=>regionOf(t)===r).length;groups[i].push(assignment[i]);}
            visit(depth+1,cost+added);
            for(const g of groups)g.pop();
            if(bestCost===0)return;
        }
    }
    visit(0,0);
    return {groups:best, conflicts:bestCost};
}
// Compatibility helper: never spin when all remaining candidates conflict.
export function pickEligible(group,pool,rng=Math.random){
    if(!pool.length)throw Error('Worlds draw seed pool is empty');
    const used=new Set(group.map(regionOf));
    const eligible=pool.map((t,i)=>({t,i})).filter(({t})=>!used.has(regionOf(t)));
    return eligible.length?eligible[Math.floor(rng()*eligible.length)].i:Math.floor(rng()*pool.length);
}

// Single-split legacy Worlds: preserve regional champions and distinct qualifier
// winners, then select the best remaining regular-season seed from that region.
export function uniqueRegionalSeeds(rounds, champion, qualifier, count) {
    const candidates = new Map();
    for (const round of rounds) for (const match of round) if (match) {
        for (const side of [match.home, match.away]) if (side && side.cid === champion.cid) {
            if (!candidates.has(side.tid)) candidates.set(side.tid, side);
        }
    }
    const ranked = [...candidates.values()].sort((a,b) => a.seed-b.seed || b.winp-a.winp || a.tid-b.tid);
    const used = new Set([champion.tid]);
    const take = () => {const t=ranked.find(t=>!used.has(t.tid));if(!t)throw Error('Not enough distinct Worlds qualifiers in region '+champion.cid);used.add(t.tid);return t;};
    let third;
    if(count===3 && qualifier && qualifier.cid===champion.cid && !used.has(qualifier.tid)){third=qualifier;used.add(third.tid);}
    const second=take();
    if(count===3 && !third)third=take();
    return [second,third];
}
export function validateUniqueRound(round, label) {
    const used=new Set();
    for(const match of round) if(match) for(const side of [match.home,match.away]){
        if(!side || !Number.isInteger(side.tid))throw Error(label+': invalid team');
        if(used.has(side.tid))throw Error(label+': duplicate team '+side.tid+'; start a fresh league if this is an old corrupted bracket');
        used.add(side.tid);
    }
}
// Use both team IDs, not only the first team, when finding a knockout series.
export function matchesPair(series,a,b){return !!series && ((series.home.tid===a && series.away.tid===b)||(series.home.tid===b && series.away.tid===a));}
