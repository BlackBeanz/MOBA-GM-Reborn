import ContractMarket from '../../common/contractMarket.cjs';
import Academy from '../../common/academyAffiliations.cjs';
import Recruitment from '../../common/recruitmentMarket.cjs';
import FamilyAI from '../../common/organizationAcademyAI.cjs';
import {reviewAcademies} from './academy.mjs';
import {clubBudget} from './sustainableFinance.mjs';
// @flow

import Market from '../../common/transferCalibration.cjs';
import {marketContexts,affordableAsk,contractProjection} from './transferCalibration.mjs';
import Talent from '../../common/playerEcosystem.cjs';
import {refreshTalent} from './playerEcosystem.mjs';
import Weekly from '../../common/weeklyNegotiations.cjs';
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
async function autoSign({rosterRepair=false}={}) {
    const [teams, players] = await Promise.all([
        idb.getCopies.teamsPlus({attrs: ['tid','strategy'],seasonAttrs:['hype'],season:g.season}),
        idb.cache.players.indexGetAll('playersByTid', PLAYER.FREE_AGENT),
    ]);
    const held=g.phase===g.PHASE.FREE_AGENCY?await contractNegotiation.protectedPids():new Set();
    const rivals=held.size?await contractNegotiation.rivalMarket():new Map();
    const reserved=new Map(),byPid=new Map(players.map(p=>[p.pid,p]));
    for(const [pid,n] of rivals){for(const bid of n.weekly.rivals||[]){const p=byPid.get(pid);if(p){const rows=reserved.get(bid.tid)||[];rows.push({...p,contract:{amount:bid.amount,exp:bid.exp}});reserved.set(bid.tid,rows);}}}
    const available=players.filter(p=>!held.has(p.pid)||rivals.has(p.pid));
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
    if(hasAffiliates){
        const rows=await idb.cache.players.indexGetAll('playersByTid',[0,Infinity]);
        for(const p of rows){const list=familyRosters.get(p.tid)||[];list.push(p);familyRosters.set(p.tid,list);}
        for(const [tid,rows] of reserved)familyRosters.set(tid,(familyRosters.get(tid)||[]).concat(rows));
    }
    const minimum=Math.max(5,g.minRosterSize||5),maximum=g.maxRosterSize||10;
    const minContract=g.minContract||15000,maxContract=g.maxContract||999000;
    const cap=Number.isFinite(g.salaryCap)?g.salaryCap:Infinity;
    const offseason=g.phase===g.PHASE.FREE_AGENCY;
    const emergency=rosterRepair||offseason&&g.daysLeft<=4;
    const auction=offseason&&g.daysLeft>0&&!rosterRepair&&g.studioProject?.matchEngineVersion===3;
    const bidsByPid=new Map(),parentRecords=new Map();
    for (const tid of tids) {
        if(g.userTids.includes(tid)&&local.autoPlaySeasons===0)continue;
        const actualRoster=(await idb.cache.players.indexGetAll('playersByTid',tid)).slice();
        const reservations=reserved.get(tid)||[];
        const roster=actualRoster.concat(reservations);
        // A split-opening repair is not a new general recruitment window.
        if(rosterRepair&&((g.studioProject?.matchEngineVersion!==3&&!(clubByTid.get(tid)?.parentTid!=null||clubs.some(t=>t.parentTid===tid)))||Academy.coverage(roster,minimum)))continue;
        if(roster.length>=maximum)continue;
        const identity=g.studioProject?.matchEngineVersion===3?organizationSettings(await idb.cache.teams.get(tid),g):{};
        const target=identity.nativeIdentity?trainingTarget(identity,minimum,maximum):Math.min(maximum,minimum+1);
        const atTarget=roster.length>=minimum&&new Set(roster.map(p=>p.ratings?.at(-1)?.pos||p.pos)).size>=5&&roster.length>=target;
        const upgradeWindow=identity.nativeIdentity&&offseason&&[28,21,14,7,3,1].includes(g.daysLeft);
        if(atTarget&&!upgradeWindow)continue;
        if(offseason&&!emergency&&!upgradeWindow&&roster.length>=minimum&&Math.random()<.45*g.daysLeft/30)continue;
        const t=byTid.get(tid),club=clubByTid.get(tid);
        const parent=club?.parentTid!=null?clubByTid.get(club.parentTid):null;
        // For user affiliates, automatic signing is a safety net for incomplete squads,
        // not an independent upgrade strategy.
        if(parent&&Academy.controlled(parent,g.userTids)&&local.autoPlaySeasons===0&&roster.length>=minimum&&Academy.coverage(roster,minimum))continue;
        const budget=g.studioProject?.matchEngineVersion===3?clubBudget(g,await idb.cache.teams.get(tid),await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season)):teamBudget(t.seasonAttrs?.hype,cap,minContract,minimum);
        let payroll=(await team.getPayroll(tid))[0]+reservations.reduce((n,p)=>n+p.contract.amount,0);
        const clubRecord=identity.nativeIdentity?await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season):null;
        let parentAppeal=null;
        if(identity.nativeIdentity&&parent){
            if(!parentRecords.has(parent.tid))parentRecords.set(parent.tid,await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',parent.tid+','+g.season));
            const r=parentRecords.get(parent.tid);parentAppeal={tier:(g.divs||[]).find(d=>d.did===parent.did)?.studioTier||1,hype:r?.hype,pop:r?.pop??parent.pop,reputation:reputationScore(g,parent.tid)};
        }
        const useAuction=auction&&(!emergency||Academy.coverage(roster,minimum))&&identity.nativeIdentity&&(!Academy.controlled(club||t,g.userTids)||local.autoPlaySeasons>0);
        const settings={...identity,clubAppeal:identity.nativeIdentity?{tid,season:g.season,parent:parentAppeal,tier:(g.divs||[]).find(d=>d.did===club?.did)?.studioTier||1,hype:clubRecord?.hype,pop:clubRecord?.pop}:null,upgradeWindow,season:g.season,tid,region:g.teamCountryCache?.[tid],regionalRestrictions:g.regionalRestrictions,importRestriction:regionalStarterOverride(g.studioRegionalPolicyEras,g.teamCountryCache?.[tid],g.season)??g.importRestriction,minimum,maximum,budget,cap,minContract,maxContract,emergency,strategy:parent?.strategy??t.strategy,reputation:reputationScore(g,tid)};
        settings.recruitmentReserve=identity.nativeIdentity&&offseason&&g.daysLeft>7?ContractMarket.recruitmentReserve(roster,available,{tid,season:g.season,region:settings.region,restricted:settings.regionalRestrictions,quota:settings.importRestriction??3,budget,min:minContract,maximum}):0;
        let changed=false,hasBid=reservations.length>0;
        // Fill several holes during the offseason, but at most one signing per regular-season batch.
        const limit=(offseason||rosterRepair)&&!atTarget?maximum:1;
        for(let n=0;n<limit;n++){
            if(rosterRepair&&Academy.coverage(roster,minimum))break;
            const pool=held.size?available.filter(p=>!held.has(p.pid)||!hasBid&&!Academy.controlled(club||t,g.userTids)&&(rivals.get(p.pid)?.weekly.rivals||[]).length<3&&['pending','undecided'].includes(rivals.get(p.pid)?.weekly.status)):available;
            // Refresh the organization snapshot after each signing or reserved bid.
            if(hasAffiliates){familyRosters.set(tid,roster);settings.family=FamilyAI.snapshot(clubs,familyRosters,tid,g.season,matchReadiness);}
            const eligiblePool=auction?pool.filter(p=>!roster.some(q=>q.pid===p.pid)&&(useAuction||!bidsByPid.has(p.pid))):pool;
            const choice=chooseRecruit(eligiblePool,roster,payroll,settings);
            if(!choice)break;
            const p=choice.player;
            if(held.has(p.pid)){
                const n=rivals.get(p.pid),start=g.season+1,years=n.weekly.preferredYears??n.player.years;
                const gain=Market.ovr(p)-Math.max(0,...roster.filter(q=>Market.role(q)===Market.role(p)).map(Market.ovr));
                const bid=Weekly.rivalBid(choice,{...settings,rosterSize:roster.length,roleUpgrade:gain,eliteUpgrade:Market.ovr(p)>=70&&gain>=7},payroll,years,start);
                hasBid=true;
                if(bid&&await contractNegotiation.addRival(n,bid)){roster.push({...p,contract:{amount:bid.amount,exp:bid.exp}});payroll+=bid.amount;}
                continue;
            }
            if(useAuction){
                const bid=Recruitment.bid(p,choice,{...settings,rosterSize:roster.length,rosterRoles:roster.map(Market.role),roleUpgrade:Market.ovr(p)-Math.max(0,...roster.filter(q=>Market.role(q)===Market.role(p)).map(Market.ovr))},payroll,g.season);
                if(!bid)break;
                const context=Recruitment.context(p,{...settings.clubAppeal,starter:Market.projectedStarter(p,roster)},g.season,bid.years,settings.reputation,settings.region);
                const bids=bidsByPid.get(p.pid)||[];bids.push({...bid,organizationTid:Academy.root(club||t),context});bidsByPid.set(p.pid,bids);
                roster.push({...p,tid,contract:{amount:bid.amount,exp:bid.exp}});payroll+=bid.amount;
                continue;
            }
            p.tid=tid;if(identity.nativeIdentity){p.studioMarketWait=0;p.yearsFreeAgent=0;}
            if(g.phase<=g.PHASE.PLAYOFFS)await player.addStatsRow(p,g.phase===g.PHASE.PLAYOFFS||g.phase===g.PHASE.MSI);
            const start=g.season+(g.phase>g.PHASE.AFTER_TRADE_DEADLINE?1:0);
            player.setContract(p,{amount:choice.amount,exp:Math.max(start,p.contract.exp)},true);
            p.gamesUntilTradable=5;
            await idb.cache.players.put(p);
            roster.push(p);payroll+=choice.amount;changed=true;
            logEvent({type:'freeAgent',text:`<a href="${helpers.leagueUrl(['roster',g.teamAbbrevsCache[tid],g.season])}">${g.teamNamesCache[tid]}</a> signed <a href="${helpers.leagueUrl(['player',p.pid])}">${p.firstName} ${p.lastName}</a> (${p.pos}) for ${helpers.formatCurrency(choice.amount/1000,'K')}/year through ${p.contract.exp}.`,showNotification:false,pids:[p.pid],tids:[tid]});
        }
        if(changed){idb.cache.markDirtyIndexes('players');await team.rosterAutoSort(tid);}
    }
    if(auction)await Recruitment.clear(bidsByPid,(pid,bid,bidders)=>signRivalOffer(pid,bid,{automated:true,bidders}));
}

// Revalidate the rival's actual roster, budget and regional eligibility at settlement.
async function eligibleRival(pid,bid,{automated=false}={}){
 if(g.phase!==g.PHASE.FREE_AGENCY||!bid||(g.userTids.includes(bid.tid)&&!(automated&&local.autoPlaySeasons>0))||!Number.isInteger(bid.years)||bid.years<1||bid.years>3||bid.exp!==g.season+bid.years||!Number.isFinite(bid.amount)||bid.amount<g.minContract||bid.amount>g.maxContract)return false;
 const p=await idb.cache.players.get(pid),t=await idb.cache.teams.get(bid.tid);
 if(!p||p.tid!==PLAYER.FREE_AGENT||!t)return false;
 if(Academy.controlled(t,g.userTids)&&!(automated&&local.autoPlaySeasons>0))return false;
 const roster=await idb.cache.players.indexGetAll('playersByTid',bid.tid);
 const minimum=Math.max(5,g.minRosterSize||5),maximum=g.maxRosterSize||10;
 if(roster.length>=maximum)return false;
 const region=g.teamCountryCache?.[bid.tid],quota=regionalStarterOverride(g.studioRegionalPolicyEras,region,g.season)??g.importRestriction??3;
 if(g.regionalRestrictions&&region&&p.born?.loc!==region&&roster.filter(q=>q.born?.loc!==region).length>=5-Math.max(0,Math.min(5,quota)))return false;
 const record=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',bid.tid+','+g.season);
 const payroll=(await team.getPayroll(bid.tid))[0],budget=g.studioProject?.matchEngineVersion===3?clubBudget(g,t,record):teamBudget(record?.hype,g.salaryCap,g.minContract,minimum);
 if(payroll+bid.amount>budget||Number.isFinite(g.salaryCap)&&payroll+bid.amount>g.salaryCap)return false;
 return p;
}
async function signRivalOffer(pid,bid,options={}){
 const p=await eligibleRival(pid,bid,options);if(!p)return false;
 p.tid=bid.tid;if(g.studioProject?.matchEngineVersion===3){p.studioMarketWait=0;p.yearsFreeAgent=0;}p.gamesUntilTradable=5;player.setContract(p,{amount:bid.amount,exp:bid.exp},true);
 await idb.cache.players.put(p);idb.cache.markDirtyIndexes('players');await team.rosterAutoSort(bid.tid);
 logEvent({type:'freeAgent',text:'<a href="'+helpers.leagueUrl(['player',p.pid])+'">'+(p.firstName||'Player')+' '+(p.lastName||'')+'</a> signed with '+g.teamNamesCache[bid.tid]+(options.bidders>1?' after receiving '+options.bidders+' organization offers.':'.'),showNotification:false,pids:[p.pid],tids:[bid.tid]});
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
    const reprice=v3&&(offseason?g.daysLeft<=4||g.daysLeft%3===0:players.some(p=>((p.studioMarketWait||0)+1)%7===0));
    const contexts=reprice?await marketContexts(g,idb):null;
    for (const p of players) {
        if(v3){
            p.studioMarketWait=(p.studioMarketWait||0)+1;
            const min=g.minContract||15000,review=contexts&&(offseason||p.studioMarketWait%7===0)&&p.contract.amount>min;
            const affordable=review?affordableAsk(p,contexts,g):null;
            p.contract.amount=Market.demand(p.contract.amount,min,{wait:p.studioMarketWait,idle:p.yearsFreeAgent,offseason,affordable});
            if(review&&offseason&&Number.isFinite(affordable)){
                const forecast=contractProjection(p,contexts,g);
                if(Number.isFinite(forecast.expected))p.contract.amount=ContractMarket.repricedAsk(p.contract.amount,min,{expected:Math.min(forecast.expected,affordable*.95)},{wait:p.studioMarketWait,daysLeft:g.daysLeft,offseason});
            }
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
            // Recruit first so eligible AI bids exist before the player's decision.
            await autoSign();
            await contractNegotiation.resolveWeekly(g.daysLeft);
            if(g.daysLeft===0)await autoSign();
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
