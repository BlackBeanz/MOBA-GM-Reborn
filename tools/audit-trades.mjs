// Read-only audit of proposed starter-for-starter swaps, no simulation or save writes.
import fs from 'node:fs';
import {performanceIndex,projectedStarters,evaluateRosterTrade,rosterRestrictions} from '../src/js/worker/core/tradeValuation.mjs';
const file=process.argv[2];if(!file){console.error('Usage: npm run audit:trades -- league.json');process.exit(1);}
const d=JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const g=Array.isArray(d.gameAttributes)?Object.fromEntries(d.gameAttributes.map(a=>[a.key,a.value])):d.gameAttributes;
const teams=d.teams.slice().sort((a,b)=>a.tid-b.tid), rosters=new Map(teams.map(t=>[t.tid,[]]));
for(const p of d.players)if(rosters.has(p.tid))rosters.get(p.tid).push(p);
const perf=performanceIndex(g.studioCareerLedger,g.season),settings=new Map(teams.map(t=>[t.tid,{season:g.season,strategy:t.strategy,hype:t.seasons?.find(s=>s.season===g.season)?.hype,minimum:g.minRosterSize,maximum:g.maxRosterSize,region:g.teamCountryCache?.[t.tid],regionalRestrictions:g.regionalRestrictions,importRestriction:g.importRestriction,minContract:g.minContract,maxContract:g.maxContract,cap:g.salaryCap,customRosterMode:g.customRosterMode,releasedPayroll:(d.releasedPlayers||[]).filter(p=>p.tid===t.tid).reduce((n,p)=>n+p.contract.amount,0),performance:perf}]));
const playable=p=>p&&!(p.gamesUntilTradable>0)&&p.contract?.exp>=g.season&&!(p.contract.exp===g.season&&g.phase>g.PHASE.PLAYOFFS&&g.phase<g.PHASE.FREE_AGENCY);
const starters=new Map(teams.map(t=>[t.tid,projectedStarters(rosters.get(t.tid))]));
const role=p=>p.ratings?.at(-1)?.pos||p.pos;
const totals=[];
for(const count of [...new Set([Math.min(10,teams.length),Math.min(57,teams.length),teams.length])]){
    let evaluated=0,valid=0,mutual=0,negative=0,invalid=0,nonFinite=0;
    const start=performance.now();
    for(let i=0;i<count;i++)for(let j=i+1;j<count;j++){
        const a=teams[i].tid,b=teams[j].tid;
        for(const x of starters.get(a)){
            const y=starters.get(b).find(p=>role(p)===role(x));if(!playable(x)||!playable(y))continue;
            const aa=evaluateRosterTrade(rosters.get(a),[y],[x.pid],settings.get(a)),bb=evaluateRosterTrade(rosters.get(b),[x],[y.pid],settings.get(b));evaluated++;
            if(!Number.isFinite(aa.delta)||!Number.isFinite(bb.delta))nonFinite++;
            if(!aa.valid||!bb.valid){invalid++;continue;}valid++;
            if(aa.delta>0&&bb.delta>0)mutual++;else negative++;
        }
    }
    totals.push({clubSubset:count,evaluated,valid,mutual,oneOrBothDecline:negative,invalid,nonFinite,elapsedMs:Math.round(performance.now()-start)});
}
const existing=teams.filter(t=>{const r=rosterRestrictions(rosters.get(t.tid),settings.get(t.tid));return r.short||r.excess||r.missing.length||r.imports;}).length;
console.log(JSON.stringify({season:g.season,teams:teams.length,contracted:[...rosters.values()].reduce((n,r)=>n+r.length,0),performanceProfiles:perf.size,existingProjectedRosterViolations:existing,tests:totals,note:'Same-role starter swaps from fixed save snapshots, not accepted transactions or a simulated season.'},null,2));
if(totals.some(t=>t.nonFinite))process.exitCode=1;
