import FamilyAI from '../../common/organizationAcademyAI.cjs';
import Market from '../../common/transferCalibration.cjs';
import Talent from '../../common/playerEcosystem.cjs';
import {starterScore,forecastDevelopment,developmentPriority,trainingTarget} from './organizationStrategy.mjs';
import {effectiveMood} from '../../common/competitiveEconomy.mjs';
import Identity from '../../../editor/identity.js';
export const regionalStarterOverride=Identity.regionalStarterOverride;
export {reputationScore,effectiveMood,retentionDemand} from '../../common/competitiveEconomy.mjs';
// Lightweight management rules. All monetary values in this module are dollars/year.
const roles=['TOP','JGL','MID','ADC','SUP'];
const finite=(x,fallback)=>Number.isFinite(x)?x:fallback;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const roundMoney=x=>Math.round(x/50)*50;
const rating=p=>p.ratings?.at?.(-1)||p.ratings||{};
const role=p=>rating(p).pos||p.pos;
const ageOf=(p,season)=>finite(p.age,season-finite(p.born?.year,season-23));
export function contractDemand(p,{season,minContract,maxContract,customRosterMode=false,noise=1,unlimited=false}) {
    const r=rating(p), age=ageOf(p,season);
    const min=Math.max(1,finite(minContract,15000)),max=Math.max(min,finite(maxContract,999000));
    let value=clamp(finite(p.value,finite(r.ovr,40)),0,100);
    if(customRosterMode)value=clamp((value-40)/.6,0,100);
    // Continuous salary curve rather than jumps at arbitrary rating boundaries.
    const normalized=clamp((value-35)/65,0,1);
    let amount=(min*(1+value/85)+(max-min)*.62*normalized**3.4)*clamp(noise,.7,1.3);
    const years=age<=22&&finite(r.pot,r.ovr)-r.ovr>=10?1:age>=29||value<40?1:value>=65?3:2;
    return {amount:clamp(roundMoney(amount),min,unlimited?Number.MAX_SAFE_INTEGER:max),exp:season+years-1};
}
export function marketQuote(amount,mood,region,teamRegion,{minContract,maxContract,resigning=false,reputation=0}={}) {
    const min=Math.max(1,finite(minContract,15000)), max=Math.max(min,finite(maxContract,999000));
    const imported=Boolean(region&&teamRegion&&region!==teamRegion);
    const premium=imported&&!resigning?1.25:1;
    return clamp(roundMoney(finite(amount,min)*(1+.2*clamp(finite(effectiveMood(mood,reputation),.5),0,2))*premium),min,max);
}
export function contractOptions(amount,preferredExp,start,minContract,maxContract) {
    const min=Math.max(1,finite(minContract,15000)),max=Math.max(min,finite(maxContract,999000));
    const preferred=clamp(Math.round(finite(preferredExp,start)-start+1),1,3);
    const quoted=clamp(finite(amount,min),min,max);
    return [1,2,3].map(years=>({years,exp:start+years-1,amount:years===preferred?Math.round(quoted):Math.max(min,roundMoney(quoted*(1+.12*Math.abs(years-preferred)))),smallestAmount:years===preferred})).filter(o=>o.amount<=max);
}
export function teamBudget(hype,cap,minContract,minRosterSize) {
    const min=Math.max(1,finite(minContract,15000));
    return Math.min(finite(cap,Infinity),Math.max(min*Math.max(5,minRosterSize||5),200000+1500000*clamp(finite(hype,.5),0,1)**3));
}
export function recruitmentScore(p,roster,amount,settings={}) {
    const {season,strategy='contending',minContract=15000,region}=settings;
    const r=rating(p),age=ageOf(p,season),ovr=finite(r.ovr,0),pot=Math.max(ovr,finite(r.pot,ovr));
    const missing=!roster.some(q=>role(q)===role(p));
    const best=Math.max(0,...roster.filter(q=>role(q)===role(p)).map(q=>finite(rating(q).ovr,0)));
    if(settings.nativeIdentity){
        const ready=starterScore(p,role(p),settings),peers=roster.filter(q=>role(q)===role(p));
        const incumbent=settings.incumbentScores?.[role(p)]??Math.max(0,...peers.map(q=>starterScore(q,role(p),settings)));
        const starter=missing||ready>=incumbent,rate=starter?1:roster.length<5+(settings.developmentSlots||0)?.65:.35;
        const f=forecastDevelopment(p,settings,rate);
        const m=settings.mindset;
        const coach=settings.headCoachPolicy,developmentWeight=coach?1+Math.max(0,coach.development-45)/100:1,costWeight=coach?8+Math.max(0,coach.financial-45)/8:8;
        return FamilyAI.recruitAdjustment(p,roster,settings,ready)+ready*(m?.present??1)+Math.max(0,ready-incumbent)*.6*(m?.fit??1)+(missing?75:0)+(Math.max(0,f.gain)*(strategy==='rebuilding'?2.2:.8)+f.upside*(strategy==='rebuilding'?.48:.18)*rate)*developmentWeight*(m?.upside??1)+(region&&p.born?.loc===region?(m?.local??3):0)-Math.max(0,age-27)*1.5*(m?.experience??1)-costWeight*(m?.cost??1)*Math.log2(Math.max(1,amount/Math.max(1,minContract)))+(m?.carry??0)*(['MID','ADC'].includes(role(p))?1:0)+(m?.teamwork??0)*(finite(r.teamwork,50)-50)/50;
    }
    const upside=(pot-ovr)*(strategy==='rebuilding'?.65:.25);
    return ovr+upside+(missing?75:Math.max(0,ovr-best)*.6)+(region&&p.born?.loc===region?3:0)-Math.max(0,age-27)*1.5-8*Math.log2(Math.max(1,amount/Math.max(1,minContract)));
}
export function chooseRecruit(pool,roster,payroll,settings) {
    const {season,tid,region,regionalRestrictions,importRestriction=3,minimum=6,maximum=10,budget,cap,minContract,maxContract,emergency=false,strategy,reputation=0}=settings;
    if(roster.length>=maximum)return null;
    const missing=roles.filter(r=>!roster.some(p=>role(p)===r));
    const short=roster.length<minimum;
    if(settings.vacancyOnly&&!short&&!missing.length)return null;
    const atTarget=!missing.length&&roster.length>=(settings.nativeIdentity?trainingTarget(settings,minimum,maximum):Math.min(maximum,minimum+1));
    if(atTarget&&!settings.upgradeWindow)return null;
    const localRequired=clamp(finite(importRestriction,3),0,5);
    const native=roster.filter(p=>p.born?.loc===region).length;
    const imports=roster.length-native;
    const evaluationSettings=settings.nativeIdentity?{...settings,incumbentScores:Object.fromEntries(roles.map(r=>[r,Math.max(0,...roster.filter(q=>role(q)===r).map(q=>starterScore(q,r,settings)))]))}:settings;
    const optionalDevelopment=settings.nativeIdentity&&!missing.length&&roster.length>=Math.min(maximum,minimum+1);
    let best=null;
    for(const p of pool){
        if(p.tid!==-1)continue;
        const natural=missing.includes(role(p));
        if(missing.length&&!natural&&(!short||settings.nativeIdentity||settings.vacancyOnly))continue;
        if(settings.nativeIdentity&&maximum-roster.length-1<Market.vacancyCount(roster.concat(p),minimum))continue;
        const imported=regionalRestrictions&&region&&p.born?.loc!==region;
        // Reserve enough starting slots for domestic players. No new import when the quota is already filled.
        if(imported&&imports>=5-localRequired)continue;
        let amount=marketQuote(settings.nativeIdentity?Market.currentAsk(p,settings):p.contract?.amount,p.freeAgentMood?.[tid],p.born?.loc,region,{minContract,maxContract,reputation});
        if(settings.clubAppeal)amount=Market.clubAsk(amount,Market.clubAppeal(p,{...settings.clubAppeal,starter:Market.projectedStarter(p,roster)},Talent.ambition(p)).score,minContract,maxContract);
        const readinessGain=settings.nativeIdentity?starterScore(p,role(p),evaluationSettings)-(evaluationSettings.incumbentScores[role(p)]??0):0;
        const transformational=!!settings.titlePush&&Market.ovr(p)>=80&&readinessGain>=6;
        const bridgeStarter=!!settings.bridgeMarket&&Market.bridgeCandidate(p)&&(natural||readinessGain>=3&&Market.projectedStarter(p,roster));
        if(settings.marketRecoveryOnly&&!bridgeStarter)continue;
        const quote=amount;
        const ceiling=emergency&&(short||natural)?(settings.nativeIdentity?(settings.repairCeiling??Market.repairCeiling(roster,payroll,{minimum,minContract,budget,cap:finite(cap,Infinity)})):Math.min(finite(cap,Infinity),Math.max(budget,payroll+minContract*2))):budget;
        const minimumReserve=settings.nativeIdentity?Market.vacancyReserve(p,roster,minimum,minContract):0;
        const spendingLimit=settings.titlePush&&!transformational&&!short&&!natural?Math.min(ceiling,settings.normalBudget??budget):ceiling;
        const room=Math.min(spendingLimit,finite(cap,Infinity))-payroll-minimumReserve;
        if(amount>room){
            const offer=settings.nativeIdentity?Market.affordableOffer(p,amount,room,{...settings,bridgeStarter,protectedOffer:settings.protectedPids?.has(p.pid)}):null;
            if(offer===null)continue;
            amount=offer;
        }
        const developmentSigning=settings.family?.isAcademy&&FamilyAI.prospect(p,season)>=10&&FamilyAI.recruitAdjustment(p,roster,settings,starterScore(p,role(p),settings))>=10&&roster.filter(q=>role(q)===role(p)).length<2;
        if(atTarget&&!bridgeStarter&&!developmentSigning&&!transformational&&starterScore(p,role(p),settings)<(evaluationSettings.incumbentScores?.[role(p)]??0)+7)continue;
        if(optionalDevelopment){const upgrade=starterScore(p,role(p),settings)>(evaluationSettings.incumbentScores[role(p)]??0)+2;if(!upgrade&&!developmentSigning&&developmentPriority(p,settings)<12)continue;}
        const score=recruitmentScore(p,roster,amount,evaluationSettings)+(transformational?20+readinessGain*.5:0)+(bridgeStarter?Math.min(8,Math.max(0,readinessGain)):0);
        if(!best||(natural&&!best.natural)||(natural===best.natural&&(score>best.score||(score===best.score&&p.pid<best.player.pid))))best={player:p,amount,score,natural,transformational,bridge:bridgeStarter&&(amount<quote||settings.marketRecoveryOnly===true)};
    }
    return best;
}
export function scoutingUncertainty(rank,numTeams){return 2+8*clamp((finite(rank,(numTeams+1)/2)-1)/Math.max(1,numTeams-1),0,1);}
export function developmentMultiplier(age,coachingRank,numTeams,played){
    const staff=1-clamp((finite(coachingRank,(numTeams+1)/2)-1)/Math.max(1,numTeams-1),0,1);
    return (0.8+.4*staff)*(age<=24?(played?1.12:.85):1);
}
export function masteryAfterSeason(previous,ovr,change,games,noise=0){
    const baseline=clamp(ovr*.5,0,100);
    const existing=finite(previous,baseline);
    return clamp(Math.round(existing+change*.35+Math.min(5,Math.sqrt(Math.max(0,finite(games,0)))*.8)+(baseline-existing)*.04+clamp(noise,-2,2)),0,100);
}
export function retainScore(p,roster,amount,settings){
    // Evaluate the player against teammates other than himself, so scarce starters are retained first.
    return recruitmentScore(p,roster.filter(q=>q.pid!==p.pid),amount,{...settings,family:undefined})+FamilyAI.retainAdjustment(p,settings)+(settings.mindset?12*(settings.mindset.retention-1)*clamp(finite(rating(p).ovr,50)/65,.5,1.5):0);
}
// Highest-ranked patch choices, indexed once per offseason; support both legacy role spellings.
export function trainingChampionIds(champions,patch){
    const byName=new Map(champions.map(c=>[c.name,c.hid]));
    const map={Top:['TOP'],Jungle:['JGL'],Middle:['MID'],Support:['SUP'],TOP:['TOP'],JGL:['JGL'],MID:['MID'],ADC:['ADC'],SUP:['SUP'],OFF:['TOP'],ROAM:['JGL'],SAFE:['ADC','SUP']};
    const result=Object.fromEntries(roles.map(r=>[r,[]]));
    for(const row of patch.slice().sort((a,b)=>b.rank-a.rank)){
        const hid=byName.get(row.champion);
        if(hid===undefined)continue;
        for(const role of map[row.role]||[])if(result[role].length<5&&!result[role].includes(hid))result[role].push(hid);
    }
    return result;
}
