// Cash uses teamSeason.cash units (thousands of dollars), never contract display units.
// A common linear exchange rate ensures a fee cannot create utility for both sides.
import {evaluateRosterTrade, createTradeEvaluator, projectedStarters} from './tradeValuation.mjs';
import {starterScore} from './organizationStrategy.mjs';
export const FEE_LIMIT=100000;
export const FEE_PER_UTILITY=1000;
export const feeBudget=cash=>Number.isFinite(cash)?Math.min(FEE_LIMIT,Math.max(0,Math.floor(cash*.25))):0;
export function feeWarning(teams,cash){
    const fees=teams.map(t=>t.cash??0);
    if(fees.some(f=>!Number.isSafeInteger(f)||f<0||f>FEE_LIMIT))return 'Transfer fees must be whole, nonnegative thousands of dollars (maximum $100m).';
    if(fees.every(f=>f>0))return 'Only one organization may pay a net transfer fee.';
    if(fees.some((f,i)=>f>feeBudget(cash[i])))return 'Transfer fee exceeds the paying club’s available transfer budget.';
    if(fees.some((f,i)=>f>0&&(!Number.isFinite(cash[1-i])||!Number.isSafeInteger(Math.floor(cash[1-i]+f)))))return 'Receiving club has no valid treasury.';
    return null;
}
export function feeAdjusted(assessments,teams){return assessments.map((a,i)=>({...a,delta:a.delta+((teams[1-i].cash??0)-(teams[i].cash??0))/FEE_PER_UTILITY}));}
export function settleCash(teams,rows){
    const warning=feeWarning(teams,rows.map(r=>r?.cash));if(warning)throw Error(warning);
    if(teams.some(t=>t.cash)&&rows.some(r=>[r.studioTransferFeesPaid??0,r.studioTransferFeesReceived??0].some(v=>!Number.isSafeInteger(v)||v<0||v>Number.MAX_SAFE_INTEGER-FEE_LIMIT)))throw Error('Invalid transfer fee history.');
    return rows.map((r,i)=>{const sent=teams[i].cash??0,received=teams[1-i].cash??0;if(!sent&&!received)return r;return {...r,cash:r.cash+received-sent,studioTransferFeesPaid:(r.studioTransferFeesPaid??0)+sent,studioTransferFeesReceived:(r.studioTransferFeesReceived??0)+received};});
}
// Fee interval is determined by both utility deltas. No fee can rescue a negative combined surplus.
export function balanceFee(teams,assessments,cash){
    if(assessments.some(a=>!a.valid||!Number.isFinite(a.delta)))return null;
    const [a,b]=assessments.map(a=>a.delta);if(a+b<=0)return null;
    // Positive signed fee is paid by side zero. Leave each side strictly positive.
    const low=Math.max(-feeBudget(cash[1]),Math.floor(-b*FEE_PER_UTILITY)+1),high=Math.min(feeBudget(cash[0]),Math.ceil(a*FEE_PER_UTILITY)-1);
    if(low>high)return null;
    // Prefer no fee on acceptable exchanges; otherwise split the remaining surplus equally when affordable.
    const net=low<=0&&high>=0?0:Math.max(low,Math.min(high,Math.round((a-b)*FEE_PER_UTILITY/2)));
    const offer=teams.map((t,i)=>({...t,cash:i===0?Math.max(0,net):Math.max(0,-net)}));
    if(feeWarning(offer,cash))return null;
    const scores=feeAdjusted(assessments,offer);return scores.every(a=>a.delta>0)?{teams:offer,assessments:scores}:null;
}
export function assessPair(teams,contexts,evaluators){
    return teams.map((t,i)=>{const incoming=contexts[1-i].roster.filter(p=>teams[1-i].pids.includes(p.pid));return evaluators?evaluators[i](incoming,t.pids):evaluateRosterTrade(contexts[i].roster,incoming,t.pids,contexts[i].settings);});
}
// Evaluate singles and paired additions, then a bounded beam for bundles. Never remove requested assets.
export function findOffer(initial,contexts,{holdUserConstant=false,maxEvaluations=160,beamWidth=10,maxAdded=4,untradable=()=>false}={}){
    const seed=initial.map(t=>({...t,pids:t.pids.slice().sort((a,b)=>a-b),dpids:[],cash:0}));
    const cash=contexts.map(c=>c.cash),seen=new Set(),pool=contexts.map((c,i)=>holdUserConstant&&i===0?[]:c.roster.filter(p=>!seed[i].pids.includes(p.pid)&&!untradable(p)).sort((a,b)=>a.pid-b.pid).map(p=>p.pid));
    let best=null,evaluations=0;
    const evaluators=contexts.map(c=>createTradeEvaluator(c.roster,c.settings));
    const key=t=>t.map(x=>x.pids.join(',')).join('|');
    const tryOne=offer=>{
        if(evaluations>=maxEvaluations||seen.has(key(offer)))return null;seen.add(key(offer));evaluations++;
        const raw=assessPair(offer,contexts,evaluators),added=offer[0].pids.length+offer[1].pids.length-seed[0].pids.length-seed[1].pids.length;
        const balanced=offer.some(t=>t.pids.length)?balanceFee(offer,raw,cash):null;
        if(balanced){const ds=balanced.assessments.map(a=>a.delta),score=Math.min(...ds)+.2*(ds[0]+ds[1])-.15*added;
            if(!best||score>best.score||(score===best.score&&key(offer)<key(best.teams)))best={...balanced,score};}
        const search=raw.reduce((n,a)=>n+(a.valid?a.delta:a.searchScore??-1e6),0);
        return {offer,search,added};
    };
    const add=(t,i,pid)=>t.map((x,j)=>j===i?{...x,pids:x.pids.concat(pid).sort((a,b)=>a-b)}:x);
    let beam=[tryOne(seed)].filter(Boolean);
    // Keep seed and one-sided candidates, then pairs to avoid pruning illegal intermediates.
    for(let i=0;i<2;i++)for(const pid of pool[i]){if(evaluations>=maxEvaluations||maxAdded<1)break;const r=tryOne(add(seed,i,pid));if(r)beam.push(r);}
    pairs: for(const a of pool[0])for(const b of pool[1]){if(evaluations>=maxEvaluations||maxAdded<2)break pairs;const r=tryOne(add(add(seed,0,a),1,b));if(r)beam.push(r);}
    for(let depth=2;depth<=maxAdded&&evaluations<maxEvaluations;depth++){
        const parents=beam.sort((a,b)=>b.search-a.search||key(a.offer).localeCompare(key(b.offer))).slice(0,beamWidth),next=[];
        for(const p of parents)if(p.added<maxAdded)for(let i=0;i<2;i++)for(const pid of pool[i])if(!p.offer[i].pids.includes(pid)){const r=tryOne(add(p.offer,i,pid));if(r)next.push(r);}
        if(!next.length)break;beam=next;
    }
    return {offer:best?.teams,score:best?.score??null,evaluations};
}
// Rank partners by potential natural-role upgrades in either direction, with stable ID tie break.
export function partnerFit(a,b){
    const strength=p=>p?.ratings?.at?.(-1)?.ovr??0,role=p=>p?.ratings?.at?.(-1)?.pos||p?.pos;
    const gap=(buyer,seller)=>{const settings=buyer.settings||{},starters=projectedStarters(buyer.roster,settings);const value=(p,r)=>settings.nativeIdentity?starterScore(p,r,settings):strength(p);return Math.max(0,...seller.roster.map(p=>value(p,role(p))-value(starters.find(q=>role(q)===role(p)),role(p))));};
    return gap(a,b)+gap(b,a);
}

// Search single contracted players by natural role for a cash-only acquisition.
export function findPurchase(buyer,seller,role,untradable=()=>false){
    let best=null,evaluations=0;
    const contexts=[buyer,seller],evaluators=contexts.map(c=>createTradeEvaluator(c.roster,c.settings));
    for(const p of seller.roster){if((p.ratings?.at?.(-1)?.pos||p.pos)!==role||untradable(p))continue;
        const offer=[{tid:buyer.tid,pids:[],dpids:[],cash:0},{tid:seller.tid,pids:[p.pid],dpids:[],cash:0}];evaluations++;
        const raw=assessPair(offer,contexts,evaluators),result=balanceFee(offer,raw,[buyer.cash,seller.cash]);if(!result)continue;
        const a=result.assessments.map(x=>x.delta),score=Math.min(...a)+.2*(a[0]+a[1]);
        if(!best||score>best.score||score===best.score&&p.pid<best.offer[1].pids[0])best={offer:result.teams,score};
    }
    return {offer:best?.offer,score:best?.score??null,evaluations};
}


// Negotiate a cash-only purchase for the exact scouted player. The seller's
// minimum ask and buyer's ceiling come from actual roster utility, not OVR alone.
export function negotiatePurchase(buyer,seller,pid,untradable=()=>false){
 const p=seller.roster.find(q=>q.pid===pid);
 if(!p||untradable(p))return {reason:'unavailable'};
 const offer=[{tid:buyer.tid,pids:[],dpids:[],cash:0},{tid:seller.tid,pids:[pid],dpids:[],cash:0}];
 const raw=assessPair(offer,[buyer,seller]);
 if(!raw[0].valid)return {reason:'buyer-roster',detail:raw[0].reason};
 if(!raw[1].valid)return {reason:'seller-roster',detail:raw[1].reason};
 const ceiling=Math.min(feeBudget(buyer.cash),Math.ceil(raw[0].delta*FEE_PER_UTILITY)-1);
 const floor=Math.max(0,Math.floor(-raw[1].delta*FEE_PER_UTILITY)+1);
 if(ceiling<floor)return {reason:'fee-gap',floor,ceiling};
 // Seller opens toward the top of the feasible interval; buyer counters once,
 // and both retain positive utility. No money is reserved before settlement.
 const ask=Math.round(floor+(ceiling-floor)*.8);
 const opening=Math.round(floor+(ceiling-floor)*.25);
 const fee=Math.round((ask+opening)/2);
 const teams=offer.map((t,i)=>({...t,cash:i===0?fee:0}));
 const scores=feeAdjusted(raw,teams);
 if(feeWarning(teams,[buyer.cash,seller.cash])||scores.some(a=>a.delta<=0))return {reason:'fee-gap',floor,ceiling};
 return {offer:teams,score:Math.min(...scores.map(a=>a.delta)),negotiation:{ask,opening,fee,floor,ceiling}};
}
