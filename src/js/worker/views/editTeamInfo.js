// @flow

import {g} from '../../common';
import {idb} from '../db';

async function updateTeamInfo(): void | {[key: string]: any} {
    const teams = await idb.getCopies.teamsPlus({
        attrs: ["tid", "cid", "did", "abbrev", "region", "name","country", "imgURL", "studioLanguage", "studioHomeCountry"],
        seasonAttrs: ["pop"],
        season: g.season,
    });

    for (let i = 0; i < teams.length; i++) {
        teams[i].pop = Number.isFinite(teams[i].seasonAttrs?.pop)?parseFloat(teams[i].seasonAttrs.pop.toFixed(6)):0;
    }

    return {
        godMode: g.godMode,
        teams,
    };
}

export default {
    runBefore: [updateTeamInfo],
};
