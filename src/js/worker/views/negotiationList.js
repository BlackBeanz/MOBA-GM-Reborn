// @flow

import Weekly from '../../common/weeklyNegotiations.cjs';
import {PLAYER, g} from '../../common';
import {player} from '../core';
import {idb} from '../db';
import {lock} from '../util';

async function updateNegotiationList(): void | {[key: string]: any} {
    let negotiations = await idb.cache.negotiations.getAll();

    // For Multi Team Mode, might have other team's negotiations going on
    negotiations = negotiations.filter(negotiation => negotiation.tid === g.userTid);
    const negotiationPids = negotiations.map(negotiation => negotiation.pid);

    let players = await idb.cache.players.indexGetAll('playersByTid', PLAYER.FREE_AGENT);
    players = players.filter(p => negotiationPids.includes(p.pid));
    players = await idb.getCopies.playersPlus(players, {
		attrs: ["pid", "name", "age","born", "contract", "freeAgentMood", "injury", "watch","languages"],
//        attrs: ["pid", "name", "age", "contract", "freeAgentMood", "injury", "watch"],
		//ratings: ["MMR","ovr", "pot", "skills"],
        ratings: ["MMR","ovr", "pot", "skills", "pos","languages","languagesGrouped"],
		stats: ["min", "pts", "trb", "ast", "per","tp","fg","fga","fgp","kda"],	
        season: g.season,
        tid: g.userTid,
        showNoStats: true,
        fuzz: true,
    });

    for (let i = 0; i < players.length; i++) {
        for (let j = 0; j < negotiations.length; j++) {
            if (players[i].pid === negotiations[j].pid) {
                players[i].weekly=negotiations[j].weekly??null;
                players[i].negotiationMood=negotiations[j].marketMood??players[i].freeAgentMood?.[g.userTid];
                players[i].contract = {};
                players[i].contract.amount = negotiations[j].weekly?.status==='counter'?negotiations[j].weekly.quote/1000:negotiations[j].weekly?.offer?.amount!=null?negotiations[j].weekly.offer.amount/1000:negotiations[j].player.amount;
                players[i].contract.exp = g.season + negotiations[j].player.years - (g.phase<=g.PHASE.AFTER_TRADE_DEADLINE?1:0);
				
                break;
            }
        }

        const moods=(players[i].freeAgentMood||[]).slice();moods[g.userTid]=players[i].negotiationMood;
        players[i].mood = player.moodColorText({...players[i],freeAgentMood:moods});
    }

    return {
        players,daysLeft:g.daysLeft,phase:g.phase,gamesInProgress:lock.get('gameSim'),
        results:Weekly.recentResults(await idb.getCopies.messages({limit:300}),g.userTid).slice(0,20),
    };
}

export default {
    runBefore: [updateNegotiationList],
};
