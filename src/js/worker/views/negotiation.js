// @flow

import {budgetProjection} from '../core/sustainableFinance.mjs';
import Weekly from '../../common/weeklyNegotiations.cjs';
import {contractOptions as getContractOptions} from '../core/management.mjs';
import {PHASE, g} from '../../common';
import {contractNegotiation, freeAgents, team} from '../core';
import {idb} from '../db';
import {lock} from '../util';
import type {GetOutput} from '../../common/types';

async function updateNegotiation(
    inputs: GetOutput,
): void | {[key: string]: any} {
    const negotiations: any = await idb.cache.negotiations.getAll();
    const negotiation = negotiations.find(neg=>neg.pid===inputs.pid);

    const recent=Weekly.recentResults(await idb.getCopies.messages({limit:300}),g.userTid);
    const result=recent.find(r=>r.pid===inputs.pid)??null;
    if (!negotiation || negotiation.tid!==undefined&&negotiation.tid!==g.userTid) {
        return {
            player:null,weekly:null,contractOptions:[],result,
            errorMessage: result?'': 'No negotiation with this player in progress.',
        };
    }

    negotiation.player.expiration = negotiation.player.years + g.season;
    // Adjust to account for in-season signings
    if (g.phase <= g.PHASE.AFTER_TRADE_DEADLINE) {
        negotiation.player.expiration -= 1;
    }

    let p = await idb.cache.players.get(negotiation.pid);
    if(!p)return {player:null,weekly:null,contractOptions:[],result,errorMessage:result?'':'This player is no longer available.'};
    p = await idb.getCopy.playersPlus(p, {
        attrs: ["pid", "name", "userID", "age", "contract", "freeAgentMood","born","languages","injury","watch"],
        ratings: ["ovr", "pot","pos"],
        season: g.season,
        showNoStats: true,
        showRookies: true,
        fuzz: true,
    });

    // This can happen if a negotiation is somehow started with a retired player
    if (!p) {
        return {player:null,weekly:null,contractOptions:[],result,errorMessage:result?'':'This player is no longer available.'};
    }

    const start=g.season+(g.phase>g.PHASE.AFTER_TRADE_DEADLINE?1:0);
    const contractOptions=(negotiation.weekly?[1,2,3].flatMap(years=>contractNegotiation.weeklyOptions(negotiation,years)):getContractOptions(negotiation.player.amount*1000,start+negotiation.player.years-1,start,g.minContract,g.maxContract)).map(o=>({...o,amount:o.amount/1000}));

    const payroll = (await team.getPayroll(g.userTid))[0];
    const budget=negotiation.openMarket?budgetProjection(g,await idb.cache.teams.get(g.userTid),await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',g.userTid+','+g.season)):null;
    return {
        contractOptions,
        sustainableBudget:budget?.budget==null?null:budget.budget/1000,
        openMarket:negotiation.openMarket===true,
        marketForecast:negotiation.marketForecast??null,
        previousSalary:negotiation.previousSalary??null,
        annualQuote:Math.round((negotiation.weekly?.quote??negotiation.player.amount*1000)),
        contractStart:start,maxContract:g.maxContract,
        weekly:negotiation.weekly??null,
        result,errorMessage:'',
        preferredYears:negotiation.weekly?.preferredYears??negotiation.player.years,
        ambition:negotiation.ambition??null,
        daysLeft:g.daysLeft,
        minContract:g.minContract/1000,
        gamesInProgress:lock.get('gameSim'),
        negotiationMood: negotiation.marketMood ?? p.freeAgentMood?.[negotiation.tid],
        payroll: payroll / 1000,
        player: p,
        resigning: negotiation.resigning,
        salaryCap: g.salaryCap / 1000,
        userTid: g.userTid,
    };
}

export default {
    runBefore: [updateNegotiation],
};
