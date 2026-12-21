// @flow

import {marketQuote,reputationScore} from '../core/management.mjs';

import {PLAYER, g} from '../../common';
import {freeAgents} from '../core';
import {idb} from '../db';
import type {UpdateEvents, PlayerStatType} from '../../common/types';

async function updatePlayers(
    inputs: {
        playoffs: 'playoffs' | 'regularSeasons',
        statType: PlayerStatType,
    },
    updateEvents: UpdateEvents,
    state: any,
): void | {[key: string]: any} {
    if (updateEvents.includes('clearWatchList') || updateEvents.includes('gameSim') || updateEvents.includes('playerMovement') || inputs.statType !== state.statType || inputs.playoffs !== state.playoffs) {
        let players = await idb.getCopies.players();
        players = players.filter(p => p.watch && typeof p.watch !== "function"); // In Firefox, objects have a "watch" function
        players = await idb.getCopies.playersPlus(players, {
			attrs: ["pid", "name", "userID", "age", "injury", "tid", "abbrev", "watch", "contract", "freeAgentMood", "draft","born"],
			ratings: ["MMR","ovr", "pot", "skills","pos"],
			stats: ["gp", "min", "fgp", "tpp", "ftp", "trb", "ast", "tov", "stl", "blk", "pts", "per", "ewa","tp","fg","fga","kda"],			
//            attrs: ["pid", "name", "age", "injury", "tid", "abbrev", "watch", "contract", "freeAgentMood", "draft"],
  //          ratings: ["ovr", "pot", "skills", "pos"],
    //        stats: ["gp", "min", "fgp", "tpp", "ftp", "trb", "ast", "tov", "stl", "blk", "pts", "per", "ewa"],
            season: g.season,
            statType: inputs.statType,
            playoffs: inputs.playoffs === "playoffs",
            regularSeason: inputs.playoffs !== "playoffs",
            fuzz: true,
            showNoStats: true,
            showRookies: true,
            showRetired: true,
            oldStats: true,
        });

        // Add mood to free agent contracts
        for (let i = 0; i < players.length; i++) {
            if (players[i].tid === PLAYER.FREE_AGENT) {
                const negotiation=await idb.cache.negotiations.get(players[i].pid);
                players[i].contract.amount = negotiation?.tid===g.userTid?negotiation.player.amount:marketQuote(players[i].contract.amount*1000,players[i].freeAgentMood?.[g.userTid],players[i].born?.loc,g.teamCountryCache?.[g.userTid],{minContract:g.minContract,maxContract:g.maxContract,reputation:reputationScore(g,g.userTid)})/1000;
            }
        }

        return {
            players,
            playoffs: inputs.playoffs,
            statType: inputs.statType,
        };
    }
}

export default {
    runBefore: [updatePlayers],
};
