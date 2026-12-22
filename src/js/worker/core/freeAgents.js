import Identity from '../../common/playerIdentity.cjs';
import Academy from '../../common/academyAffiliations.cjs';
import FamilyAI from '../../common/organizationAcademyAI.cjs';
import {reviewAcademies} from './academy.mjs';
import {clubBudget,budgetProjection} from './sustainableFinance.mjs';
// @flow

import Market from '../../common/transferCalibration.cjs';
import Race from '../../common/championshipRace.cjs';
import {marketContexts,affordableAsk} from './transferCalibration.mjs';
import Talent from '../../common/playerEcosystem.cjs';
import {refreshTalent} from './playerEcosystem.mjs';
import Weekly from '../../common/weeklyNegotiations.cjs';
import Elite from '../../common/eliteMarket.cjs';
import Pricing from '../../common/marketPricing.cjs';
import Risk from '../../common/investmentRisk.cjs';
import {organizationSettings,trainingTarget,matchReadiness} from './organizationStrategy.mjs';
import {chooseRecruit, marketQuote, teamBudget, reputationScore, regionalStarterOverride} from './management.mjs';
import {PHASE, PLAYER, g, helpers} from '../../common';
import {contractNegotiation, league, phase, player, team, trade} from '../core';
import {idb} from '../db';
import {local, lock, logEvent, random, updatePlayMenu, updateStatus, toUI} from '../util';
import type {Conditions} from '../../common/types';

/**
 * AI teams sign free agents.
 *
 * Each team (in random order) will sign free agents up to their salary cap or roster size limit. This should eventually be made smarter
 *
 * @memberOf core.freeAgents
 * @return {Promise}
 */
async function autoSign({rosterRepair=false,vacancyOnly=false,marketRecovery=false}={}) {
    const [teams, players] = await Promise.all([
        idb.getCopies.teamsPlus({attrs: ['tid','strategy'],seasonAttrs:['hype'],season:g.season}),
        idb.cache.players.indexGetAll('playersByTid', PLAYER.FREE_AGENT),
    ]);
    const held=g.phase===g.PHASE.FREE_AGENCY?await contractNegotiation.protectedPids():new Set();
    const rivals=held.size?await contractNegotiation.rivalMarket():new Map();
    // Keep autonomous offers on the player record (league-save persistent).
    // If a user opens protected talks, existing bids become actual rival offers.
    const pending=new Map(),settled=new Set();
    if(Market.active(g)&&g.phase===g.PHASE.FREE_AGENCY){
        for(const p of players){
            const w=Elite.read(p,g.season);
            if(!w)continue;
            if(held.has(p.pid)){
                const n=rivals.get(p.pid);
                if(n)for(const bid of Elite.ranked(w))if(await eligibleRival(p.pid,bid))await contractNegotiation.addRival(n,bid);
            }else if(Elite.due(w,g.daysLeft)){
                for(const bid of Elite.ranked(w))if(await signRivalOffer(p.pid,bid,w.bids.length)){settled.add(p.pid);break;}
            }else{
                pending.set(p.pid,w);continue;
            }
            // Fetch after settlement to avoid overwriting the successful signing.
            const fresh=await idb.cache.players.get(p.pid);
            if(fresh?.studioEliteMarket){delete fresh.studioEliteMarket;await idb.cache.players.put(fresh);}
        }
    }
    const reserved=new Map(),byPid=new Map(players.filter(p=>!settled.has(p.pid)).map(p=>[p.pid,p]));
    for(const [pid,w] of pending)for(const bid of w.bids){
        const p=byPid.get(pid);if(p){const rows=reserved.get(bid.tid)||[];rows.push({...p,contract:{amount:bid.amount,exp:bid.exp}});reserved.set(bid.tid,rows);}
    }
    for(const [pid,n] of rivals){for(const bid of n.weekly.rivals||[]){const p=byPid.get(pid);if(p){const rows=reserved.get(bid.tid)||[];rows.push({...p,contract:{amount:bid.amount,exp:bid.exp}});reserved.set(bid.tid,rows);}}}
    const available=players.filter(p=>!settled.has(p.pid)&&(!held.has(p.pid)||rivals.has(p.pid)));
    if (!available.length) return;
    const byTid=new Map(teams.map(t=>[t.tid,t]));
    const clubs=await idb.cache.teams.getAll(),clubByTid=new Map(clubs.map(t=>[t.tid,t]));
    const order=[...byTid.keys()];random.shuffle(order);
    // During the early offseason, allow premier clubs to scout first, rather than
    // consuming the best talent in an arbitrary lower-tier signing order.
    const premierPriority=g.studioProject?.matchEngineVersion===3&&g.phase===g.PHASE.FREE_AGENCY&&g.daysLeft>7&&(g.divs||[]).some(d=>d.studioTier>1);
    const hasAffiliates=clubs.some(t=>t.parentTid!=null);
    const tids=hasAffiliates?FamilyAI.groups(clubs,order).flat():order;
    if(premierPriority){const tier=tid=>(g.divs||[]).find(d=>d.did===clubByTid.get(tid)?.did)?.studioTier||1;tids.sort((a,b)=>tier(a)-tier(b));}
    const familyRosters=new Map();
    const raceActive=Market.active(g)&&g.phase===g.PHASE.FREE_AGENCY&&!rosterRepair&&!vacancyOnly;
    let raceRows=[];
    if(hasAffiliates||raceActive){
        const rows=await idb.cache.players.indexGetAll('playersByTid',[0,Infinity]);
        if(raceActive)raceRows=Race.snapshot(clubs,rows,g.divs,g.season);
        for(const p of rows){const list=familyRosters.get(p.tid)||[];list.push(p);familyRosters.set(p.tid,list);}
        for(const [tid,rows] of reserved)familyRosters.set(tid,(familyRosters.get(tid)||[]).concat(rows));
    }
    const minimum=Math.max(5,g.minRosterSize||5),maximum=g.maxRosterSize||10;
    const minContract=g.minContract||15000,maxContract=g.maxContract||999000;
    const cap=Number.isFinite(g.salaryCap)?g.salaryCap:Infinity;
    const offseason=g.phase===g.PHASE.FREE_AGENCY;
    const emergency=rosterRepair||offseason&&g.daysLeft<=4;
    // Only a small elite shortlist gets extra in-season review, at seven-day market intervals.
    const inSeasonRecovery=Market.active(g)&&!offseason&&!rosterRepair&&!vacancyOnly&&g.phase<g.PHASE.AFTER_TRADE_DEADLINE&&available.some(p=>Market.bridgeCandidate(p)&&(marketRecovery||(p.studioMarketWait||0)%7===0));
    if(marketRecovery&&!inSeasonRecovery)return;
    const lateMarket=Market.active(g)&&offseason&&g.daysLeft<=9&&!rosterRepair;
    // Three-day auction: offers survive calendar advancement and league reloads.
    const auction=Market.active(g)&&offseason&&!rosterRepair&&!vacancyOnly&&g.daysLeft>4;
    const eliteBids=new Map();
    for (const tid of tids) {
        if(g.userTids.includes(tid)&&local.autoPlaySeasons===0)continue;
        const actualRoster=(await idb.cache.players.indexGetAll('playersByTid',tid)).slice();
        const reservations=reserved.get(tid)||[];
        const roster=actualRoster.concat(reservations);
        // A split-opening repair is not a new general recruitment window.
        if(rosterRepair&&(!(clubByTid.get(tid)?.parentTid!=null||clubs.some(t=>t.parentTid===tid))||Academy.coverage(roster,minimum)))continue;
        if(roster.length>=maximum||vacancyOnly&&!Market.vacancyCount(roster,minimum))continue;
        const identity=g.studioProject?.matchEngineVersion===3?organizationSettings(await idb.cache.teams.get(tid),g,clubByTid.get(clubByTid.get(tid)?.parentTid)):{};
        const clubRecord=identity.nativeIdentity?await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season):null;
        const projection=identity.nativeIdentity?budgetProjection(g,clubByTid.get(tid),clubRecord):null;
        const recovery=projection?.investmentRisk?.mode==='recovery';
        const target=identity.nativeIdentity?(recovery?minimum:trainingTarget(identity,minimum,maximum)):Math.min(maximum,minimum+1);
        const atTarget=roster.length>=minimum&&new Set(roster.map(p=>p.ratings?.at(-1)?.pos||p.pos)).size>=5&&roster.length>=target;
        const rivalPressure=raceActive?Race.response(raceRows,tid):null;
        const titlePush=!!((projection?.championshipWindow||rivalPressure||['allIn','dynasty'].includes(projection?.investmentRisk?.mode))&&projection?.investmentAllowance>0);
        const upgradeWindow=identity.nativeIdentity&&!recovery&&(offseason&&(titlePush||lateMarket||[21,14,7,1,0].includes(g.daysLeft))||inSeasonRecovery);
        if(atTarget&&!upgradeWindow)continue;
        if(offseason&&!emergency&&!upgradeWindow&&!vacancyOnly&&roster.length>=minimum&&(!Market.active(g)||!Market.vacancyCount(roster,minimum))&&Math.random()<.8*g.daysLeft/30)continue;
        const t=byTid.get(tid),club=clubByTid.get(tid);
        const parent=club?.parentTid!=null?clubByTid.get(club.parentTid):null;
        // For user affiliates, automatic signing is a safety net for incomplete squads,
        // not an independent upgrade strategy.
        if(parent&&Academy.controlled(parent,g.userTids)&&local.autoPlaySeasons===0&&roster.length>=minimum&&Academy.coverage(roster,minimum))continue;
        const budget=projection?.budget??teamBudget(t.seasonAttrs?.hype,cap,minContract,minimum);
        const [actualPayroll,contracts=[]]=await team.getPayroll(tid);
        const released=contracts.filter(c=>c.released);
        let payroll=actualPayroll+reservations.reduce((n,p)=>n+p.contract.amount,0);
        const risk=offseason?projection?.investmentRisk:null;
        const termFor=(p,amount,years,start)=>risk?Risk.affordableTerm({start,roster,released,candidate:p,amount,years,risk}):years;
        const settings={...identity,clubAppeal:identity.nativeIdentity?{tid,tier:(g.divs||[]).find(d=>d.did===club?.did)?.studioTier||1,hype:clubRecord?.hype,pop:clubRecord?.pop}:null,upgradeWindow,season:g.season,tid,region:g.teamCountryCache?.[tid],regionalRestrictions:g.regionalRestrictions,importRestriction:regionalStarterOverride(g.studioRegionalPolicyEras,g.teamCountryCache?.[tid],g.season)??g.importRestriction,minimum,maximum,budget,cap,minContract,maxContract,emergency,strategy:parent?.strategy??t.strategy,reputation:reputationScore(g,tid)};
        settings.vacancyOnly=vacancyOnly;
        settings.flexibleOffers=identity.nativeIdentity&&offseason&&!rosterRepair;
        settings.bridgeMarket=identity.nativeIdentity&&!recovery&&!vacancyOnly&&(lateMarket||inSeasonRecovery);
        settings.marketRecoveryOnly=identity.nativeIdentity&&inSeasonRecovery&&atTarget;
        settings.protectedPids=held;
        settings.titlePush=titlePush&&!rosterRepair&&!vacancyOnly;
        settings.normalBudget=projection?budget-projection.investmentAllowance:budget;
        if(identity.nativeIdentity&&emergency)settings.repairCeiling=Market.repairCeiling(roster,payroll,settings);
        let changed=false,hasBid=reservations.length>0,eliteBid=hasBid;
        // Fill several holes during the offseason, but at most one signing per regular-season batch.
        const limit=(offseason||rosterRepair)&&!atTarget?maximum:1;
        for(let n=0;n<limit;n++){
            if((rosterRepair||vacancyOnly||recovery)&&Academy.coverage(roster,minimum))break;
            const eligible=held.size?available.filter(p=>!held.has(p.pid)||!hasBid&&!Academy.controlled(club||t,g.userTids)&&(rivals.get(p.pid)?.weekly.rivals||[]).length<3&&['pending','undecided'].includes(rivals.get(p.pid)?.weekly.status)):available;
            const canBid=auction&&!g.userTids.includes(tid)&&!Academy.controlled(club||t,g.userTids);
            const pool=eligible.filter(p=>{
                const w=pending.get(p.pid);
                if(w&&(!canBid||eliteBid||w.bids.length>=Elite.MAX_BIDS||w.bids.some(b=>b.tid===tid)))return false;
                if(settings.marketRecoveryOnly&&(!Market.bridgeCandidate(p)||!marketRecovery&&(p.studioMarketWait||0)%7!==0))return false;
                if(vacancyOnly)return !held.has(p.pid);
                return !eliteBid||held.has(p.pid)||Market.ovr(p)<75;
            });
            // Refresh the organization snapshot after each signing or reserved bid.
            if(hasAffiliates){familyRosters.set(tid,roster);settings.family=FamilyAI.snapshot(clubs,familyRosters,tid,g.season,matchReadiness);}
            const choice=chooseRecruit(pool,roster,payroll,settings);
            if(!choice)break;
            const p=choice.player;
            if(held.has(p.pid)){
                const n=rivals.get(p.pid),start=g.season+1,years=n.weekly.preferredYears??n.player.years;
                const reserve=Market.vacancyReserve(p,roster,minimum,minContract);
                const bidBudget=settings.titlePush&&!choice.transformational&&!choice.natural&&roster.length>=minimum?Math.min(budget,settings.normalBudget):budget;
                const competingSalary=Math.max(0,...(n.weekly.rivals||[]).map(b=>b.amount));
                const rawBid=Weekly.rivalBid(choice,{...settings,budget:bidBudget-reserve,cap:cap-reserve,competingSalary},payroll,years,start);
                const term=rawBid&&Market.active(g)?termFor(p,rawBid.amount,Market.marketTerm(p,rawBid.amount,rawBid.years,g),start):rawBid?.years??years;
                const bid=rawBid?{...rawBid,years:term,exp:start+term-1,...(Market.active(g)&&Market.ovr(p)>=75?{reference:Market.referenceFor(p,g)}:{})}:null;
                hasBid=true;
                if(bid&&await contractNegotiation.addRival(n,bid)){eliteBid=true;roster.push({...p,contract:{amount:bid.amount,exp:bid.exp}});payroll+=bid.amount;}
                continue;
            }
            if(auction&&Market.ovr(p)>=75&&!g.userTids.includes(tid)&&!Academy.controlled(club||t,g.userTids)){
                const start=g.season+1,preferred=Talent.preferredEliteTerm(p,start);
                const reserve=Market.vacancyReserve(p,roster,minimum,minContract);
                const bidBudget=settings.titlePush&&!choice.transformational&&!choice.natural&&roster.length>=minimum?Math.min(budget,settings.normalBudget):budget;
                const competingSalary=Math.max(0,...(pending.get(p.pid)?.bids||[]).map(b=>b.amount));
                const raw=Weekly.rivalBid(choice,{...settings,budget:bidBudget-reserve,cap:cap-reserve,competingSalary},payroll,preferred,start);
                const baseAmount=raw?.amount??choice.amount;
                const amount=settings.titlePush&&choice.transformational?Math.max(baseAmount,Math.min(maxContract,Math.floor((Math.min(budget,cap)-payroll-reserve)/50)*50,Math.round(choice.amount*1.20/50)*50)):baseAmount,years=choice.bridge?1:termFor(p,amount,Market.marketTerm(p,amount,raw?.years??preferred,g),start);
                const bid={tid,amount,years,exp:start+years-1,reference:Market.referenceFor(p,g)};
                const ambition=Talent.ambition(p),reference=Market.referenceFor(p,g);
                const context={preferredYears:preferred,market:reference,mood:p.freeAgentMood?.[tid],reputation:settings.reputation,clubAppeal:Market.clubAppeal(p,{...settings.clubAppeal,starter:Market.projectedStarter(p,roster)},ambition).score,preference:Talent.preference(p,{reputation:settings.reputation,region:settings.region,age:Talent.age(p,g.season)}),salaryWeight:ambition==='earnings'?1.3:1};
                const current=eliteBids.get(p.pid)||pending.get(p.pid);
                const next=Elite.add({...p,studioEliteMarket:current},{...bid,score:Weekly.attraction(bid,context)},g.season,g.daysLeft);
                if(!next)break;
                eliteBids.set(p.pid,next);pending.set(p.pid,next);
                eliteBid=true;hasBid=true;roster.push({...p,contract:{amount,exp:bid.exp}});payroll+=amount;continue;
            }
            p.tid=tid;delete p.studioEliteMarket;if(identity.nativeIdentity){p.studioMarketWait=0;p.yearsFreeAgent=0;}
            if(g.phase<=g.PHASE.PLAYOFFS)await player.addStatsRow(p,g.phase===g.PHASE.PLAYOFFS||g.phase===g.PHASE.MSI);
            const start=g.season+(g.phase>g.PHASE.AFTER_TRADE_DEADLINE?1:0);
            const years=Market.active(g)&&Market.ovr(p)>=75?Talent.preferredEliteTerm(p,start):Math.max(1,Math.min(3,(p.contract.exp||start)-start+1));
            const desired=identity.mindset&&offseason&&!rosterRepair?Math.max(1,Math.min(3,Math.round((identity.mindset.years*2+years)/3))):years;
            const preferredExp=choice.bridge?start:Market.active(g)&&Market.ovr(p)>=75?start+Market.marketTerm(p,choice.amount,desired,g)-1:identity.mindset&&offseason&&!rosterRepair?start+desired-1:Math.max(start,p.contract.exp);
            const exp=risk?start+termFor(p,choice.amount,Math.max(1,preferredExp-start+1),start)-1:preferredExp;
            player.setContract(p,{amount:choice.amount,exp},true);
            p.gamesUntilTradable=5;
            await idb.cache.players.put(p);
            roster.push(p);payroll+=choice.amount;changed=true;
            logEvent({type:'freeAgent',text:`<a href="${helpers.leagueUrl(['roster',g.teamAbbrevsCache[tid],g.season])}">${g.teamNamesCache[tid]}</a> signed <a href="${helpers.leagueUrl(['player',p.pid])}">${Identity.html(p)}</a> (${p.pos}) for ${helpers.formatCurrency(choice.amount/1000,'K')}/year through ${p.contract.exp}.${Market.active(g)&&Market.ovr(p)>=75?' Reference: '+helpers.formatCurrency(Market.referenceFor(p,g)/1000,'K')+'/year.':''}`,showNotification:false,pids:[p.pid],tids:[tid]});
        }
        if(changed){idb.cache.markDirtyIndexes('players');await team.rosterAutoSort(tid);}
    }
    for(const [pid,w] of eliteBids){
        const p=await idb.cache.players.get(pid);
        if(p?.tid===PLAYER.FREE_AGENT){p.studioEliteMarket=w;await idb.cache.players.put(p);}
    }
}

// Revalidate the rival's actual roster, budget and regional eligibility at settlement.
async function eligibleRival(pid,bid){
 if(g.phase!==g.PHASE.FREE_AGENCY||!bid||g.userTids.includes(bid.tid)||!Number.isInteger(bid.years)||bid.years<1||bid.years>3||bid.exp!==g.season+bid.years||!Number.isFinite(bid.amount)||bid.amount<g.minContract||bid.amount>g.maxContract)return false;
 const p=await idb.cache.players.get(pid),t=await idb.cache.teams.get(bid.tid);
 if(!p||p.tid!==PLAYER.FREE_AGENT||!t)return false;
 if(Academy.controlled(t,g.userTids))return false;
 const roster=await idb.cache.players.indexGetAll('playersByTid',bid.tid);
 const minimum=Math.max(5,g.minRosterSize||5),maximum=g.maxRosterSize||10;
 if(roster.length>=maximum||Market.active(g)&&maximum-roster.length-1<Market.vacancyCount(roster.concat(p),minimum))return false;
 const region=g.teamCountryCache?.[bid.tid],quota=regionalStarterOverride(g.studioRegionalPolicyEras,region,g.season)??g.importRestriction??3;
 if(g.regionalRestrictions&&region&&p.born?.loc!==region&&roster.filter(q=>q.born?.loc!==region).length>=5-Math.max(0,Math.min(5,quota)))return false;
 const record=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',bid.tid+','+g.season);
 const [payroll,contracts=[]]=await team.getPayroll(bid.tid),projection=Market.active(g)?budgetProjection(g,t,record):null;
 const budget=projection?.budget??(g.studioProject?.matchEngineVersion===3?clubBudget(g,t,record):teamBudget(record?.hype,g.salaryCap,g.minContract,minimum));
 const reserve=Market.active(g)?Market.vacancyReserve(p,roster,minimum,g.minContract):0;
 if(payroll+bid.amount+reserve>budget||Number.isFinite(g.salaryCap)&&payroll+bid.amount+reserve>g.salaryCap)return false;
 if(Market.active(g)&&Market.finalizeContract(p,{amount:bid.amount,exp:bid.exp},g.season+1,g).exp!==bid.exp)return false;
 if(!Market.termAllowed(bid.amount,bid.years,bid.reference))return false;
 if(projection?.investmentRisk&&Risk.affordableTerm({start:g.season+1,roster,released:contracts.filter(c=>c.released),candidate:p,amount:bid.amount,years:bid.years,risk:projection.investmentRisk})!==bid.years)return false;
 return p;
}
async function signRivalOffer(pid,bid,bidCount=1){
 const p=await eligibleRival(pid,bid);if(!p)return false;
 p.tid=bid.tid;delete p.studioEliteMarket;if(g.studioProject?.matchEngineVersion===3){p.studioMarketWait=0;p.yearsFreeAgent=0;}p.gamesUntilTradable=5;player.setContract(p,{amount:bid.amount,exp:bid.exp},true);
 await idb.cache.players.put(p);idb.cache.markDirtyIndexes('players');await team.rosterAutoSort(bid.tid);
 logEvent({type:'freeAgent',text:'<a href="'+helpers.leagueUrl(['player',p.pid])+'">'+Identity.html(p)+'</a> signed with '+g.teamNamesCache[bid.tid]+' at '+helpers.formatCurrency(bid.amount/1000,'K')+'/year through '+bid.exp+' ('+bidCount+' competing bid(s); reference '+helpers.formatCurrency(Market.referenceFor(p,g)/1000,'K')+'/year).',showNotification:false,pids:[p.pid],tids:[bid.tid]});
 return true;
}

/**
 * Decrease contract demands for all free agents.
 *
 * This is called after each day in the regular season, as free agents become more willing to take smaller contracts.
 *
 * @memberOf core.freeAgents
 * @return {Promise}
 */
async function decreaseDemands() {
    const players = await idb.cache.players.indexGetAll('playersByTid', PLAYER.FREE_AGENT);
    const v3=Market.active(g),offseason=g.phase===g.PHASE.FREE_AGENCY;
    const reprice=v3&&players.some(p=>((p.studioMarketWait||0)+1)%7===0);
    const live=new Map(),reservations=[];
    const held=v3&&offseason?await contractNegotiation.protectedPids():new Set();
    if(v3&&offseason){
        const windows=players.map(p=>({p,w:Elite.read(p,g.season)})).filter(({p,w})=>w&&!held.has(p.pid)&&!Elite.due(w,g.daysLeft));
        if(windows.length){
            const clubs=new Map((await idb.cache.teams.getAll()).map(t=>[t.tid,t]));
            for(const {p,w} of windows){
                const bids=[];
                for(const bid of w.bids)if(await eligibleRival(p.pid,bid)){
                    bids.push({...bid,organizationTid:Academy.root(clubs.get(bid.tid))??bid.tid});
                    reservations.push({p,bid});
                }
                live.set(p.pid,bids);
            }
        }
        // Existing user negotiations retain their fixed quotes; their AI rival bids still occupy club funds.
        if(reprice&&held.size){
            const byPid=new Map(players.map(p=>[p.pid,p]));
            for(const [pid,n] of await contractNegotiation.rivalMarket()){
                const p=byPid.get(pid);if(p)for(const bid of n.weekly.rivals||[])reservations.push({p,bid});
            }
        }
    }
    const contexts=reprice?await marketContexts(g,idb,{reservations}):null;
    for (const p of players) {
        if(v3){
            p.studioMarketWait=(p.studioMarketWait||0)+1;
            if(!held.has(p.pid))p.contract.amount=Pricing.nextAsk(p,g,{affordable:contexts&&p.studioMarketWait%7===0?affordableAsk(p,contexts,g):null,bids:live.get(p.pid)||[]});
        }
        else p.contract.amount=Math.max(g.minContract||15000,Math.round(p.contract.amount*.985));

        if (g.phase !== g.PHASE.FREE_AGENCY) {
            // Since this is after the season has already started, ask for a short contract
			//console.log(p.contract.amount);
            if (p.contract.amount < 25000) {
                p.contract.exp = g.season;
            } else {
                p.contract.exp = g.season + 1;
            }
        }

        // Free agents' resistance to signing decays after every regular season game
        for (let i = 0; i < p.freeAgentMood.length; i++) {
            p.freeAgentMood[i] -= 0.015;
            if (p.freeAgentMood[i] < 0) {
                p.freeAgentMood[i] = 0;
            }
        }

        // Also, heal.
        if (p.injury.gamesRemaining > 0) {
            p.injury.gamesRemaining -= 1;
        } else {
            p.injury = {type: "Healthy", gamesRemaining: 0};
        }

        await idb.cache.players.put(p);
    }
}

/**
 * Get contract amount adjusted for mood.
 *
 * @memberOf core.freeAgents
 * @param {number} amount Contract amount, in thousands of dollars or millions of dollars (fun auto-detect!).
 * @param {number} mood Player mood towards a team, from 0 (happy) to 1 (angry).
 * @return {number} Contract amoung adjusted for mood.
 */
function amountWithMood(amount: number, mood: number = 0.5): number {
    // Legacy callers use display units (thousands of dollars).
    return marketQuote(amount*1000,mood,undefined,undefined,g)/1000;
}

/**
 * Simulates one or more days of free agency.
 *
 * @memberOf core.freeAgents
 * @param {number} numDays An integer representing the number of days to be simulated. If numDays is larger than the number of days remaining, then all of free agency will be simulated up until the preseason starts.
 * @param {boolean} start Is this a new request from the user to simulate days (true) or a recursive callback to simulate another day (false)? If true, then there is a check to make sure simulating games is allowed. Default true.
 */
async function play(numDays: number, conditions: Conditions, start?: boolean = true) {
    // This is called when there are no more days to play, either due to the user's request (e.g. 1 week) elapsing or at the end of free agency.
    const cbNoDays = async () => {
        await idb.cache.flush();
        lock.set('gameSim', false);
        await updatePlayMenu();

        // Check to see if free agency is over
        if (g.daysLeft === 0) {
            await updateStatus('Idle');
            await phase.newPhase(g.PHASE.PRESEASON, conditions);
        }
    };

    // This simulates a day, including game simulation and any other bookkeeping that needs to be done
    const cbRunDay = async () => {
        // This is called if there are remaining days to simulate
        const cbYetAnother = async () => {
            await decreaseDemands();
            await league.setGameAttributes({daysLeft: g.daysLeft - 1});
            if(Talent.active(g)&&[21,14,7].includes(g.daysLeft))await refreshTalent(g,idb,player,league,PLAYER,'week'+g.daysLeft);
            if(Talent.active(g)&&[28,21,14,7,1].includes(g.daysLeft))await reviewAcademies({g,idb,team,player,helpers,lock,logEvent},{autoplay:local.autoPlaySeasons>0});
            if(Talent.active(g)&&g.aiTrades&&[28,21,14,7,1].includes(g.daysLeft))await trade.transitionMarket();
            // Resolve essential roster shortages league-wide before optional late-window recruitment.
            if(Market.active(g)&&[7,1,0].includes(g.daysLeft))await autoSign({vacancyOnly:true});
            // Recruit first so eligible AI bids exist before the player's decision.
            await autoSign();
            await contractNegotiation.resolveWeekly(g.daysLeft);
            if(g.daysLeft===0){if(Market.active(g))await autoSign({vacancyOnly:true});await autoSign();}
            await toUI(['realtimeUpdate', ['playerMovement','messages']]);
            if (g.daysLeft > 0 && numDays > 0) {
                await updateStatus(`${g.daysLeft} days left`);
                await play(numDays - 1, conditions, false);
            } else {
                await cbNoDays();
            }
        };

        // If we didn't just stop games, let's play
        // Or, if we are starting games (and already passed the lock), continue even if stopGameSim was just seen
        const stopGameSim = lock.get('stopGameSim');
        if (numDays > 0 && (start || !stopGameSim)) {
            if (stopGameSim) {
                lock.set('stopGameSim', false);
            }
            await cbYetAnother();
        } else {
            // If this is the last day, update play menu
            await cbNoDays();
        }
    };

    // If this is a request to start a new simulation... are we allowed to do
    // that? If so, set the lock and update the play menu
    try {
    if (start) {
        const canStartGames = await lock.canStartGames();
        if (canStartGames) {
            await updatePlayMenu();
            await cbRunDay();
        } else if (local.autoPlaySeasons > 0 && !lock.get('gameSim')) {
            throw Error('Autoplay could not start free agency: negotiation or phase lock is active');
        }
    } else {
        await cbRunDay();
    }
    } catch (error) {
        local.autoPlaySeasons=0;
        lock.set('gameSim',false);
        lock.set('stopGameSim',true);
        console.error(`[Reborn free agency] FAILED ${g.season}`,error);
        await updateStatus('Free agency failed — see console');
        await updatePlayMenu();
    }
}

export default {
    autoSign,
    signRivalOffer,
    eligibleRival,
    decreaseDemands,
    amountWithMood,
    play,
};
