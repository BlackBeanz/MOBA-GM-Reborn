// @flow

import {g, helpers} from '../../common';
import {idb} from '../db';
import {getProcessedGames} from '../util';
import type {GetOutput, UpdateEvents} from '../../common/types';

/**
 * Generate a box score.
 *
 * @memberOf views.gameLog
 * @param {number} gid Integer game ID for the box score (a negative number means no box score).
 * @return {Promise.Object} Resolves to an object containing the box score data (or a blank object).
 */
async function boxScore(gid: number) {
    if (gid < 0) {
        return {};
    }

    let game: any = helpers.deepCopy(await idb.cache.games.get(gid));

//	console.log(game);
    // Only this season is in cache
    if (!game) {
        game = await idb.league.games.get(gid);
    }

    // If game doesn't exist (bad gid or deleted box scores), show nothing
    if (!game) {
        return {};
    }

    // Match records are MOBA evidence, not basketball box scores. Retain recorded minutes,
    // all players (including substitutes), historical names and nullable fields.
    if (!Array.isArray(game.teams) || game.teams.length!==2) return {};
    for(const t of [...game.teams,game.won,game.lost].filter(Boolean)){
        t.abbrev=t.abbrev||g.teamAbbrevsCache?.[t.tid];
        t.region=t.region||g.teamRegionsCache?.[t.tid];
        t.name=t.name||g.teamNamesCache?.[t.tid];
    }
    return game;
}

async function updateTeamSeason(
    inputs: GetOutput,
): void | {[key: string]: any} {
    return {
        // Needed for dropdown and organization accent
        tid: inputs.tid ?? g.teamAbbrevsCache.indexOf(inputs.abbrev),
        abbrev: inputs.abbrev,
        season: inputs.season,
    };
}

/**
 * Update the displayed box score, as necessary.
 *
 * If the box score is already loaded, nothing is done.
 *
 * @memberOf views.gameLog
 * @param {number} inputs.gid Integer game ID for the box score (a negative number means no box score).
 */
async function updateBoxScore(
    inputs: GetOutput,
    updateEvents: UpdateEvents,
    state: any,
): void | {[key: string]: any} {
    const {gid} = inputs;
    if (typeof gid !== 'number') {
        return;
    }

    if (updateEvents.includes('firstRun') || gid !== state.boxScore?.gid) {
        const game = await boxScore(gid);
		//console.log(game);
        const vars = {
            boxScore: game,
        };

        // Either update the box score if we found one, or show placeholder
        if (!game.hasOwnProperty("teams")) {
            vars.boxScore.gid = -1;
        } else {
            vars.boxScore.gid = gid;
        }
	//console.log(game);
        return vars;
    }
}

/**
 * Update the game log list, as necessary.
 *
 * If the game log list is already loaded, nothing is done. If the game log list is loaded and a new game has been played, update. If the game log list is not loaded, load it.
 *
 * @memberOf views.gameLog
 * @param {string} inputs.abbrev Abbrev of the team for the list of games.
 * @param {number} inputs.season Season for the list of games.
 * @param {number} inputs.gid Integer game ID for the box score (a negative number means no box score), which is used only for highlighting the relevant entry in the list.
 */
async function updateGamesList(
    inputs: GetOutput,
    updateEvents: UpdateEvents,
    state: any,
): void | {[key: string]: any} {
    const {abbrev, season} = inputs;
    if (typeof abbrev !== 'string' || typeof season !== 'number') {
        return;
    }

    if (updateEvents.includes('firstRun') || abbrev !== state.gamesList?.abbrev || season !== state.gamesList?.season || (updateEvents.includes('gameSim') && season === g.season)) {
        let games;
        if (state.gamesList && (abbrev !== state.gamesList?.abbrev || season !== state.gamesList?.season)) {
            // Switching to a new list
            games = [];
        } else {
            games = state.gamesList ? state.gamesList.games : [];
        }
//console.log(games);

        const newGames = await getProcessedGames(abbrev, season, games, true);
		//console.log(newGames); // has it
        if (games.length === 0) {
            games = newGames;
        } else {
            for (let i = newGames.length - 1; i >= 0; i--) {
                games.unshift(newGames[i]);
            }
        }

        return {
            gamesList: {
                games,
                abbrev,
                season,
            },
        };
    }
}

export default {
    runBefore: [updateBoxScore, updateGamesList, updateTeamSeason],
};
