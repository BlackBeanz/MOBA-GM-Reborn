// @flow

import {marketQuote,contractOptions,reputationScore,effectiveMood} from './management.mjs';
import {PHASE, PLAYER, g, helpers} from '../../common';
import {freeAgents, player, team} from '../core';
import {idb} from '../db';
import {lock, logEvent, updatePlayMenu, updateStatus} from '../util';

/**
 * Start a new contract negotiation with a player.
 *
 * @memberOf core.contractNegotiation
 * @param {number} pid An integer that must correspond with the player ID of a free agent.
 * @param {boolean} resigning Set to true if this is a negotiation for a contract extension, which will allow multiple simultaneous negotiations. Set to false otherwise.
 * @param {number=} tid Team ID the contract negotiation is with. This only matters for Multi Team Mode. If undefined, defaults to g.userTid.
 * @return {Promise.<string=>)} If an error occurs, resolve to a string error message.
 */
async function create(pid: number, resigning: boolean, tid: number = g.userTid): Promise<string | void> {
    if ((g.phase >= g.PHASE.AFTER_TRADE_DEADLINE && g.phase <= g.PHASE.RESIGN_PLAYERS) && !resigning) {
        return "You're not allowed to sign free agents now.";
    }

    const canStartNegotiation = await lock.canStartNegotiation();
    if (!canStartNegotiation) {
        return "You cannot initiate a new negotiaion while game simulation is in progress or a previous contract negotiation is in process.";
    }

    const playersOnRoster = await idb.cache.players.indexGetAll('playersByTid', tid);
    if (playersOnRoster.length >= (g.maxRosterSize||10) && !resigning) return 'Your roster is full. Release or trade a player before signing another.';

    const p = await idb.cache.players.get(pid);
    if (!p) return 'Player not found.';
    if (p.tid !== PLAYER.FREE_AGENT) {
        return `${p.firstName} ${p.lastName} is not a free agent.`;
    }

    const reputation = reputationScore(g,tid);
    const marketMood = effectiveMood(p.freeAgentMood?.[tid],reputation);
    const playerAmount = marketQuote(p.contract.amount,p.freeAgentMood?.[tid],p.born?.loc,g.teamCountryCache?.[tid],{minContract:g.minContract,maxContract:g.maxContract,resigning,reputation})/1000;
    const start=g.season+(g.phase>g.PHASE.AFTER_TRADE_DEADLINE?1:0);
    const playerYears=Math.max(1,Math.min(3,(p.contract.exp||start)-start+1));
    if(helpers.refuseToNegotiate(playerAmount,marketMood||0)&&(resigning?g.refuseToLeave:g.refuseToSign))return `${p.firstName} ${p.lastName} refuses to sign with this team.`;

    const negotiation = {
        pid,
        tid,
        team: {amount: playerAmount, years: playerYears},
        player: {amount: playerAmount, years: playerYears},
        orig: {amount: playerAmount, years: playerYears},
        resigning,
        marketMood: marketMood ?? null,
    };

    await idb.cache.negotiations.add(negotiation);
    await updateStatus('Contract negotiation');
    await updatePlayMenu();
}

/**
 * Cancel contract negotiations with a player.
 */
async function cancel(pid: number) {
    await idb.cache.negotiations.delete(pid);
    const negotiationInProgress = await lock.negotiationInProgress();
    if (!negotiationInProgress) {
        if (g.phase === g.PHASE.FREE_AGENCY) {
            await updateStatus(`${g.daysLeft} days left`);
        } else {
            await updateStatus('Idle');
        }
        updatePlayMenu();
    }
}

/**
 * Cancel all ongoing contract negotiations.
 *
 * Currently, the only time there should be multiple ongoing negotiations in the first place is when a user is re-signing players at the end of the season, although that should probably change eventually.
 *
 * @memberOf core.contractNegotiation
 * @return {Promise}
 */
async function cancelAll() {
    await idb.cache.negotiations.clear();
    await updateStatus('Idle');
    return updatePlayMenu();
}

/**
 * Accept the player's offer.
 *
 * If successful, then the team's current roster will be displayed.
 *
 * @memberOf core.contractNegotiation
 * @param {number} pid An integer that must correspond with the player ID of a player in an ongoing negotiation.
 * @return {Promise.<string=>} If an error occurs, resolves to a string error message.
 */
async function accept(pid: number, amount: number, exp: number): Promise<?string> {
    const negotiation = await idb.cache.negotiations.get(pid);
    if(!negotiation)return 'No active negotiation.';
    if(lock.get('gameSim'))return 'Stop simulation before signing a contract.';
    if(!Number.isFinite(amount)||!Number.isInteger(exp))return 'Invalid contract.';
    const payroll = (await team.getPayroll(g.userTid))[0];

    // This error is for sanity checking in multi team mode. Need to check for existence of negotiation.tid because it wasn't there originally and I didn't write upgrade code. Can safely get rid of it later.
    if (negotiation.tid !== undefined && negotiation.tid !== g.userTid) {
        return `This negotiation was started by the ${g.teamRegionsCache[negotiation.tid]} ${g.teamNamesCache[negotiation.tid]} but you are the ${g.teamRegionsCache[g.userTid]} ${g.teamNamesCache[g.userTid]}. Either switch teams or cancel this negotiation.`;
    }

    const p = await idb.cache.players.get(pid);
    if(!p||p.tid!==PLAYER.FREE_AGENT)return 'This player is no longer a free agent.';
    const roster=await idb.cache.players.indexGetAll('playersByTid',g.userTid);
    if(roster.length>=(g.maxRosterSize||10))return 'Your roster is full.';
    const start=g.season+(g.phase>g.PHASE.AFTER_TRADE_DEADLINE?1:0);
    const options=contractOptions(negotiation.player.amount*1000,start+negotiation.player.years-1,start,g.minContract,g.maxContract);
    if(!options.some(o=>o.exp===exp&&o.amount===amount))return 'That contract is not a current offer. Reopen the negotiation.';
    if(!negotiation.resigning&&Number.isFinite(g.salaryCap)&&payroll+amount>g.salaryCap&&amount>g.minContract)return 'This contract would exceed the salary cap.';
    p.tid = g.userTid;
    p.gamesUntilTradable = 4;

    // Handle stats if the season is in progress
    if (g.phase <= g.PHASE.PLAYOFFS) { // Otherwise, not needed until next season
        await player.addStatsRow(p, g.phase === g.PHASE.PLAYOFFS);
    }

    player.setContract(p, {
        amount,
        exp,
    }, true);

    // No conditions needed here because showNotification is false
    if (negotiation.resigning) {
        logEvent({
            type: "reSigned",
            text: `<a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[g.userTid], g.season])}">${g.teamNamesCache[g.userTid]}</a> re-signed <a href="${helpers.leagueUrl(["player", p.pid])}">${p.firstName} ${p.lastName}</a> for ${helpers.formatCurrency(p.contract.amount / 1000, "K")}/year through ${p.contract.exp}.`,
            showNotification: false,
            pids: [p.pid],
            tids: [g.userTid],
        });
    } else {
        logEvent({
            type: "freeAgent",
            text: `<a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[g.userTid], g.season])}">${g.teamNamesCache[g.userTid]}</a> signed <a href="${helpers.leagueUrl(["player", p.pid])}">${p.firstName} ${p.lastName}</a> for ${helpers.formatCurrency(p.contract.amount / 1000, "K")}/year through ${p.contract.exp}.`,
            showNotification: false,
            pids: [p.pid],
            tids: [g.userTid],
        });
    }

    await idb.cache.players.put(p);
    idb.cache.markDirtyIndexes('players');

    await cancel(pid);
}

export default {
    accept,
    cancel,
    cancelAll,
    create,
};
