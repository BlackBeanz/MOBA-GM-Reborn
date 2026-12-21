// @flow

import {g, helpers} from '../../common';
import {trade} from '../core';
import TransferReports from '../../common/transferReportPresentation.cjs';
import {idb} from '../db';
import type {GetOutput, UpdateEvents} from '../../common/types';

async function updateUserRoster(
    inputs: GetOutput,
    updateEvents: UpdateEvents,
): void | {[key: string]: any} {
    if (updateEvents.includes('firstRun') || updateEvents.includes('playerMovement') || updateEvents.includes('gameSim') || updateEvents.includes('newPhase')) {
        let [userRoster, userPicks] = await Promise.all([
            idb.cache.players.indexGetAll('playersByTid', g.userTid),
            idb.cache.draftPicks.indexGetAll('draftPicksByTid', g.userTid),
        ]);

        userRoster = await idb.getCopies.playersPlus(userRoster, {
			attrs:  ["pid", "name", "userID", "age", "contract", "injury", "watch", "gamesUntilTradable","born"],
			ratings:  ["MMR","ovr", "pot", "skills", "pos", "languages", "languagesGrouped"],
			stats:  ["min", "pts", "trb", "ast", "per","tp","fg","fga","fgp","kda"],
            //attrs: ["pid", "name", "age", "contract", "injury", "watch", "gamesUntilTradable"],
            //ratings: ["ovr", "pot", "skills", "pos"],
            //stats: ["min", "pts", "trb", "ast", "per"],
            season: g.season,
            tid: g.userTid,
            showNoStats: true,
            showRookies: true,
            fuzz: true,
        });
	
        userRoster = trade.filterUntradable(userRoster).map(p=>({...p,name:p.userID||p.name}));
	
		
        const userPicksWithDescs = userPicks.map((pick) => {
            const pickWithDesc: any = helpers.deepCopy(pick);
            pickWithDesc.desc = helpers.pickDesc(pickWithDesc);
            return pickWithDesc;
        });

        const enabled=g.studioProject?.matchEngineVersion===3;
        const clubs=enabled?await idb.cache.teams.getAll():[];
        const reportPlayers=await Promise.all(TransferReports.reportPlayerIds(clubs,g.season).map(pid=>idb.cache.players.get(pid)));
        return {
            transferReportsEnabled:enabled,
            transferReports:TransferReports.rows(clubs,reportPlayers,g.season),
            gameOver: g.gameOver,
            phase: g.phase,
            userPicks: userPicksWithDescs,
            userRoster,
        };
    }
}

export default {
    runBefore: [updateUserRoster],
};
