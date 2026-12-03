// @flow

import {g, helpers} from '../../common';
import {season} from '../core';
import {lock} from '../util';
import {activeCups} from '../core/simulationTarget.mjs';
import Live from '../../../editor/live-tournament.js';
import type {GetOutput, UpdateEvents} from '../../common/types';

async function updateGamesList(): void | {[key: string]: any} {
    const games = helpers.deepCopy(await season.getSchedule(true));

    const names = new Map(activeCups(g).flatMap(c=>Live.fixtures(c).map(([a,b])=>[a+':'+b,c.name])));
    for (const game of games) {
        game.competitionName = names.get(game.homeTid+':'+game.awayTid);
        if (game.awayTid === g.userTid || game.homeTid === g.userTid) {
            game.highlight = true;
        } else {
            game.highlight = false;
        }
        game.awayRegion = g.teamRegionsCache[game.awayTid];
        game.awayName = g.teamNamesCache[game.awayTid];
        game.homeRegion = g.teamRegionsCache[game.homeTid];
        game.homeName = g.teamNamesCache[game.homeTid];
    }

    return {
        games,
    };
}

async function updateGamesInProgress(
    inputs: GetOutput,
    updateEvents: UpdateEvents,
): void | {[key: string]: any} {
    if (updateEvents.includes('firstRun')||updateEvents.includes('lock.gameSim')||updateEvents.includes('newPhase')||updateEvents.includes('gameSim')) {
        return {
            gamesInProgress: lock.get('gameSim')||lock.get('newPhase'),
        };
    }
}

export default {
    runBefore: [updateGamesList, updateGamesInProgress],
};
