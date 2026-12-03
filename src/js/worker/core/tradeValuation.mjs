// Reborn 0.21.0: deterministic roster utility. Scores are utility points, not dollars.
import {roles,lineupOrder} from './gameplay.mjs';
import {contractDemand,teamBudget} from './management.mjs';
import {projectRoster,matchReadiness,tacticalFit,prospectValue} from './organizationStrategy.mjs';
export {regionalStarterOverride} from './management.mjs';
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rating=p=>p.ratings?.at?.(-1)||p.ratings||{};
const role=p=>rating(p).pos||p.pos;
const region=p=>rating(p).region||p.born?.loc;
const money=p=>Math.max(0,finite(p.contract?.amount));
const strength=p=>clamp(finite(rating(p).ovr,finite(p.value,0)),0,100);
const mmr=p=>finite(p.valueMMR,finite(rating(p).MMR,2200+9*strength(p)));
const validRow=r=>r&&Number.isInteger(r.games)&&r.games>0&&['kills','deaths','assists'].every(k=>Number.isFinite(r[k])&&r[k]>=0);
// Compare observed KDA within the same edition and role. No award bonus, no inferred old roles.
// One weakly cached index per immutable ledger and season, amortized across counteroffers.
const indexes=new WeakMap();
export function performanceIndex(ledger,season){
    if(!Array.isArray(ledger))return new Map();
    const cached=indexes.get(ledger);if(cached?.season===season)return cached.index;
    const totals=new Map(),seen=new Set();
    for(const e of ledger){
        if(!e||!Number.isInteger(e.year)||e.year<season-1||e.year>season||!Array.isArray(e.players))continue;
        const key=JSON.stringify([e.competitionId||e.name,e.year,e.split]);if(seen.has(key))continue;seen.add(key);
        const peers=new Map(),players=new Map();
        for(const p of e.players){
            if(!p||!Number.isInteger(p.pid)||!Number.isInteger(p.games)||p.games<=0)continue;
            const rows=Array.isArray(p.breakdown)?p.breakdown:[];
            if(rows.some(r=>!validRow(r))||rows.reduce((n,r)=>n+r.games,0)>p.games)continue;
            for(const r of rows){if(!roles.includes(r.role))continue;
                const k=p.pid+':'+r.role, x=players.get(k)||{pid:p.pid,role:r.role,games:0,kills:0,deaths:0,assists:0};
                for(const field of ['games','kills','deaths','assists'])x[field]+=r[field];players.set(k,x);
            }
        }
        for(const p of players.values()){
            const x=peers.get(p.role)||{games:0,kills:0,deaths:0,assists:0};for(const k of ['games','kills','deaths','assists'])x[k]+=p[k];peers.set(p.role,x);
        }
        const recency=e.year===season?1:.5;
        const logKda=p=>Math.log((p.kills+p.assists+p.games)/(p.deaths+p.games));
        for(const [k,p] of players){const group=peers.get(p.role);const other=Object.fromEntries(['games','kills','deaths','assists'].map(f=>[f,group[f]-p[f]]));if(other.games<5)continue;
            const weight=p.games*recency,x=totals.get(k)||{games:0,weight:0,sum:0};x.games+=p.games;x.weight+=weight;x.sum+=clamp(logKda(p)-logKda(other),-1,1)*weight;totals.set(k,x);
        }
    }
    const index=new Map([...totals].map(([k,x])=>[k,{games:x.games,bonus: x.games<5?0:clamp(3*x.sum/(x.weight+20),-3,3)}]));indexes.set(ledger,{season,index});return index;
}
// Use the same natural-slot order as AI rosterAutoSort; don't treat five mids as a lineup.
export function projectedStarters(roster,s={}){
    if(s.nativeIdentity)return projectRoster(roster,s,false).starters;
    const ordered=roster.slice().sort((a,b)=>mmr(b)-mmr(a)||a.pid-b.pid);
    const quota=s.regionalRestrictions?s.localStarterOverride??0:0;
    return lineupOrder(ordered.map(role),ordered.map(p=>p.born?.loc===s.region),quota).slice(0,5).map(i=>ordered[i]);
}
export function rosterRestrictions(roster,s,projected){
    const minimum=Math.max(5,finite(s.minimum,6)),maximum=Math.max(minimum,finite(s.maximum,10));
    const missing=roles.filter(r=>!roster.some(p=>role(p)===r));
    const starters=projected||projectedStarters(roster,s),local=starters.filter(p=>(s.localStarterOverride!=null?p.born?.loc:region(p))===s.region).length;
    return {short:Math.max(0,minimum-roster.length),excess:Math.max(0,roster.length-maximum),missing,
        imports:s.regionalRestrictions&&s.region?Math.max(0,clamp(finite(s.localStarterOverride??s.importRestriction,3),0,5)-local):0};
}
export function rosterUtility(roster,s){
    const rebuild=s.strategy==='rebuilding',minimum=Math.max(1,finite(s.minContract,15000));
    const components={starters:0,depth:0,development:0,contracts:0,performance:0,cohesion:0,coverage:0,...(s.nativeIdentity?{tacticalFit:0}:{})};
    const projection=s.nativeIdentity?projectRoster(roster,s):null;
    const scores={},starters=projection?.starters||projectedStarters(roster,s),startIds=new Set(starters.map(p=>p.pid)),devIds=new Set((projection?.development||[]).map(p=>p.pid));
    const quality=v=>Math.max(0,v-25)*1.1+Math.max(0,v-50)**2/80;
    const ability=(p,r=role(p))=>s.nativeIdentity?matchReadiness(p,r,s):Math.max(0,strength(p)-Math.min(12,Math.max(0,finite(p.injury?.gamesRemaining))*.35));
    const perf=(p,r=role(p))=>s.performance?.get(p.pid+':'+r)?.bonus||0;
    for(const r of roles){
        const natural=s.nativeIdentity&&starters.length===5?starters[roles.indexOf(r)]:starters.find(p=>role(p)===r);
        // Missing natural role is penalized even when an off-role substitute is available.
        scores[r]=natural?{pid:natural.pid,ovr:s.nativeIdentity?ability(natural,r):strength(natural)}:null;
        if(natural){components.starters+=quality(ability(natural,r));if(s.nativeIdentity)components.tacticalFit+=tacticalFit(natural,r,s.coachPlan);components.performance+=perf(natural,r);if(region(natural)===s.region&&s.region)components.cohesion+=.7;}
        else components.coverage-=25;
        if(s.nativeIdentity&&natural&&!roster.some(p=>role(p)===r))components.coverage-=25;
        const bench=roster.filter(p=>role(p)===r&&!startIds.has(p.pid)).sort((a,b)=>ability(b)-ability(a)||a.pid-b.pid);
        bench.slice(0,2).forEach((p,i)=>{const factor=i===0?.22:.07;components.depth+=factor*quality(ability(p));if(s.nativeIdentity)components.tacticalFit+=factor*tacticalFit(p,r,s.coachPlan);components.performance+=factor*perf(p);});
    }
    for(const p of roster){
        const age=s.season-finite(p.born?.year,s.season-24),ovr=strength(p),potential=clamp(finite(rating(p).pot,ovr),ovr,100);
        const isStarter=startIds.has(p.pid), same=roster.filter(q=>role(q)===role(p)&&q.pid!==p.pid&&(strength(q)>ovr||(strength(q)===ovr&&q.pid<p.pid))).length;
        const depthFactor=isStarter?1:same<=1?.55:same===2?.2:.05;
        if(s.nativeIdentity){const rate=isStarter?1:devIds.has(p.pid)?.65:.35;components.development+=prospectValue(p,s,rate)*(isStarter?1:devIds.has(p.pid)?1:.4)-Math.max(0,age-28)*(rebuild?.9:.3)*depthFactor;}
        else components.development+=depthFactor*((potential-ovr)*clamp((27-age)/9,0,1)*(rebuild?.75:.3)-Math.max(0,age-28)*(rebuild?.9:.3));
        const years=clamp(finite(p.contract?.exp,s.season)-s.season+1,0,4);
        const market=contractDemand(p,{season:s.season,minContract:minimum,maxContract:s.maxContract,customRosterMode:s.customRosterMode}).amount;
        // Raw payroll and contract demand share the same units. Use bounded log ratios, not salary matching as utility.
        const ratio=clamp(Math.log2(Math.max(minimum,money(p))/Math.max(minimum,market)),-3,4);
        components.contracts-=ratio*(1+.4*years)*(rebuild?2.2:1.5);
        components.contracts-=Math.max(0,Math.log2(Math.max(minimum,money(p))/minimum))*(rebuild?.9:.6);
        if(isStarter)components.contracts+=Math.min(2,Math.max(0,years-1))*.8;
    }
    for(let i=0;i<starters.length;i++)for(let j=0;j<i;j++){
        const a=starters[i].languages||[],b=starters[j].languages||[];
        if(Array.isArray(a)&&Array.isArray(b)&&a.some(l=>b.includes(l)))components.cohesion+=.2;
    }
    const payroll=roster.reduce((n,p)=>n+money(p),Math.max(0,finite(s.releasedPayroll)));
    const budget=teamBudget(s.hype,s.cap,minimum,s.minimum);
    components.contracts-=clamp(Math.max(0,payroll-budget)/Math.max(minimum,budget),0,5)*8;
    components.coverage-=Math.max(0,finite(s.minimum,6)-roster.length)*5+Math.max(0,roster.length-finite(s.maximum,10))*5;
    return {score:Object.values(components).reduce((a,b)=>a+b,0),components,roles:scores,payroll,restrictions:rosterRestrictions(roster,s,starters)};
}
export function evaluateRosterTrade(roster,add,remove,s){
    const ids=new Set(roster.map(p=>p.pid)),out=new Set(remove),incoming=new Set(add.map(p=>p.pid));
    if(ids.size!==roster.length||out.size!==remove.length||incoming.size!==add.length||remove.some(pid=>!ids.has(pid))||add.some(p=>ids.has(p.pid)||!Number.isInteger(p.pid)))return {valid:false,reason:'Invalid or duplicate player ownership.',delta:-1e6};
    const before=rosterUtility(roster,s),after=rosterUtility(roster.filter(p=>!out.has(p.pid)).concat(add),s);
    const reasons=[];const b=before.restrictions,a=after.restrictions;
    if(a.short>b.short)reasons.push('Trade would worsen the minimum roster shortage.');
    if(a.excess>b.excess)reasons.push('Trade would exceed the maximum roster size.');
    const missing=a.missing.filter(r=>!b.missing.includes(r));if(missing.length)reasons.push('Trade would leave no natural '+missing.join(', ')+' player.');
    if(a.imports>b.imports)reasons.push('Projected starting lineup would violate regional eligibility.');
    const sent=roster.filter(p=>out.has(p.pid)).reduce((n,p)=>n+money(p),0),received=add.reduce((n,p)=>n+money(p),0);
    if(after.payroll>finite(s.cap,Infinity)&&received>sent*1.25)reasons.push('Over the salary cap: incoming salary exceeds 125% of outgoing salary.');
    const changes=Object.fromEntries(Object.keys(before.components).map(k=>[k,after.components[k]-before.components[k]]));
    // A small switching cost prevents churn on otherwise identical AI offers.
    const delta=after.score-before.score-.35*(add.length+remove.length);
    return {valid:!reasons.length,reasons,reason:reasons[0]||null,delta,searchScore:reasons.length?Math.min(-1,delta)-100*reasons.length:delta,changes,before,after};
}
export function validateTradeAssets(teams,rosters,{numTeams,untradable=()=>false}={}){
    if(!Array.isArray(teams)||teams.length!==2||teams.some(t=>!t||!Number.isInteger(t.tid)||t.tid<0||t.tid>=numTeams||!Array.isArray(t.pids)||!Array.isArray(t.dpids))||teams[0].tid===teams[1].tid)return 'Invalid trading organizations.';
    if(teams.some(t=>t.dpids.length))return 'Draft picks are not supported in esports trades.';
    const ids=teams.flatMap(t=>t.pids);if(!ids.length)return 'Select at least one player.';
    if(ids.some(pid=>!Number.isInteger(pid))||new Set(ids).size!==ids.length)return 'Duplicate or invalid player IDs.';
    for(let i=0;i<2;i++)for(const pid of teams[i].pids){const p=rosters[i].find(p=>p.pid===pid&&p.tid===teams[i].tid);if(!p)return 'Player ownership changed. Refresh the trade.';if(!p.contract||!Number.isFinite(p.contract.amount)||p.contract.amount<0||!Number.isInteger(p.contract.exp))return 'Invalid player contract.';if(untradable(p))return 'A selected player is not currently tradable.';}
    return null;
}
