// @flow

import RepresentativeEvents from '../../common/representativeEvents.cjs';
import {g, PHASE_TEXT} from '../../common';
import {idb} from '../db';
import {local, toUI} from '../util';
import type {Conditions} from '../../common/types';

/*Save phase text to database and push to client.

If no phase text is given, load the last phase text from the database and
push that to the client.

Pass conditions only if you want to force update a single tab (like beforeView).

Args:
    phaseText: A string containing the current phase text to be pushed to
        the client.
*/
async function updatePhase(conditions?: Conditions) {
    const c = g.studioTournament;
    const cup = c && c.year === g.season && c.split === g.seasonSplit && !c.state.finished && (g.phase === g.PHASE.MSI || g.phase === g.PHASE.PLAYOFFS);
    const count = cup ? 1+(g.studioTournamentPeers||[]).filter(p=>!p.state.finished).length : 0;
    const representative=RepresentativeEvents.activeModular(g);
    const phaseText = representative?`${g.season} ${representative.name}`:cup ? `${g.season} ${count>1?`${count} concurrent competitions`:c.name}` : `${g.season} ${g.studioProject?.winterRuntime&&[g.PHASE.REGULAR_SEASON,g.PHASE.SECOND_HALF].includes(g.phase)?g.seasonSplit+' regular season':g.PHASE_TEXT[g.phase]}`;
    if (phaseText !== local.phaseText) {
        local.phaseText = phaseText;
        toUI(['emit', 'updateTopMenu', {phaseText}]);

        // Update phase in meta database. No need to have this block updating the UI or anything.
        (async () => {
            if (idb.meta) {
                const l = await idb.meta.leagues.get(g.lid);
                l.phaseText = phaseText;
                await idb.meta.leagues.put(l);
            }
        })();
    } else if (conditions !== undefined) {
        toUI(['emit', 'updateTopMenu', {phaseText}], conditions);
    }
}

export default updatePhase;
