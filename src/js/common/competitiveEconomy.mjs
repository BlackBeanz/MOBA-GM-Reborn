// Reputation-derived economy. No new recurring payout or mutable reputation counter.
import Live from '../../editor/live-tournament.js';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const weight=score=>Number.isFinite(score)?clamp(score,0,100)/100:0;
let lastLedger,lastYear,lastScores;
// The career ledger is replaced (not mutated) when an edition completes or a league loads.
export function reputationScore(g,tid){
    const ledger=g.studioCareerLedger,year=g.season;
    if(!Array.isArray(ledger)||!ledger.length||!Number.isInteger(year))return 0;
    if(ledger!==lastLedger||year!==lastYear){
        lastScores=new Map(Live.reputation(ledger,year).map(r=>[r.tid,r.score]));
        lastLedger=ledger;lastYear=year;
    }
    return lastScores.get(tid)||0;
}
export function economyEffects(score){
    const w=weight(score);
    return {moodRelief:.35*w,retentionDiscount:.04*w,sponsorBoost:.10*w,merchBoost:.08*w,attendanceBoost:.05*w};
}
// Apply only at quote time; never subtract from saved mood arrays or contract demands.
export function effectiveMood(mood,score){
    const relief=economyEffects(score).moodRelief;
    return relief&&Number.isFinite(mood)?Math.max(0,mood-relief):mood;
}
export function retentionDemand(amount,score,minContract){
    const discount=economyEffects(score).retentionDiscount;
    return discount&&Number.isFinite(amount)?Math.min(amount,Math.max(minContract||15000,Math.round(amount*(1-discount)/50)*50)):amount;
}
// Input/output use the same monetary units as the native revenue fields.
// Bonus is a breakdown of included revenue, NOT extra cash.
export function commercialRevenue(sponsor,merch,score){
    const {sponsorBoost,merchBoost}=economyEffects(score);
    const s=Math.min(6000000,sponsor*(1+sponsorBoost));
    const m=Math.min(25000000,merch*(1+merchBoost));
    return {sponsor:s,merch:m,bonus:s-sponsor+m-merch};
}
export function attendanceWithReputation(att,score){return att*(1+economyEffects(score).attendanceBoost);}
