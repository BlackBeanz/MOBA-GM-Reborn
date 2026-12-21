// @flow

import Talent from '../../common/playerEcosystem.cjs';
import {PHASE, PLAYER, g} from '../../common';
import {idb} from '../db';
import type {GetOutput, UpdateEvents} from '../../common/types';

async function addSeason(season, tid) {
    let playersAll = await idb.cache.players.indexGetAll('playersByTid', tid);

    playersAll = await idb.getCopies.playersPlus(playersAll, {
//	   attrs: ["pid", "name", "pos", "age", "watch", "valueFuzz","userID"],
	//	ratings: ["ovr", "pot", "skills", "fuzz"],		
        attrs: ["pid", "firstName", "lastName", "userID", "age", "watch", "valueFuzz","born","languages","studioProspect","studioAmbition","draft"],
        ratings: ["ovr", "pot", "skills", "fuzz", "pos"],
        showNoStats: true,
        showRookies: true,
        fuzz: true,
    });
    playersAll.sort((a, b) => b.valueFuzz - a.valueFuzz);

    const players = [];
    for (let i = 0; i < playersAll.length; i++) {
        const pa = playersAll[i];
        if(!pa.ratings?.length)continue;

        // Abbreviate first name to prevent overflows
//        pa.name = `${pa.firstName.split(" ").map(s => s[0]).join(".")}. ${pa.lastName}`;
        pa.name = pa.userID||[pa.firstName,pa.lastName].filter(Boolean).join(' ')||'Unknown prospect';

        players.push({
            // Attributes
            pid: pa.pid,
            name: pa.name,
            userID:pa.userID,
            born:pa.born,
            languages:pa.languages,
            age: pa.age,
            watch: pa.watch,
            valueFuzz: pa.valueFuzz,

            studioProspect:Talent.active(g)?Talent.prospect(pa,g.season):null,
            studioAmbition:Talent.active(g)?Talent.ambition(pa):null,
            ovr: pa.ratings.at(-1).ovr,
            pot: pa.ratings.at(-1).pot,
            skills: pa.ratings.at(-1).skills,
            pos: pa.ratings.at(-1).pos,

            rank: i + 1,
        });
    }

    return {
        players,
        season,
    };
}

async function updateDraftScouting(
    inputs: GetOutput,
    updateEvents: UpdateEvents,
): void | {[key: string]: any} {
    if (updateEvents.includes('firstRun') || updateEvents.includes('playerMovement') || updateEvents.includes('newPhase')) {
        // Once a new draft class is generated, if the next season hasn't started, need to bump up year numbers
        const seasonOffset = g.phase < PHASE.FREE_AGENCY ? 0 : 1;

        // In fantasy draft, use temp tid
        const firstUndraftedTid = g.phase === PHASE.FANTASY_DRAFT ? PLAYER.UNDRAFTED_FANTASY_TEMP : PLAYER.UNDRAFTED;

        const seasons = await Promise.all([
            addSeason(g.season + seasonOffset, firstUndraftedTid),
            addSeason(g.season + seasonOffset + 1, PLAYER.UNDRAFTED_2),
            addSeason(g.season + seasonOffset + 2, PLAYER.UNDRAFTED_3),
        ]);

        if(Talent.active(g)){
            const all=seasons.flatMap(s=>s.players).sort((a,b)=>b.valueFuzz-a.valueFuzz||a.pid-b.pid);
            const grouped=new Map();
            for(const p of all){const year=p.studioProspect.availableYear;if(!grouped.has(year))grouped.set(year,[]);const list=grouped.get(year);list.push({...p,rank:list.length+1});}
            return {seasons:[...grouped].sort((a,b)=>a[0]-b[0]).map(([season,players])=>({season,players})),pipeline:true,lastIntake:g.studioTalentPipeline?.last||null};
        }
        return {
            seasons,pipeline:false,lastIntake:null,
        };
    }
}

export default {
    runBefore: [updateDraftScouting],
};
