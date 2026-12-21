import Mindsets from '../../common/organizationMindsets.cjs';
import Identity from '../../common/playerIdentity.cjs';
import Academy from '../../common/academyAffiliations.cjs';
import {assignmentWindow} from '../core/academy.mjs';
import {clubCoach} from '../core/headCoachCareer.mjs';
// @flow

import {PHASE, g} from '../../common';
import Health from '../../common/playerHealth.cjs';
import {lock} from '../util';
import Development from '../../common/developmentSlots.cjs';
import {season, team, trade} from '../core';
import {idb} from '../db';
import type {UpdateEvents} from '../../common/types';

async function updateRoster(
    inputs: {abbrev: string, season: number, tid: number},
    updateEvents: UpdateEvents,
    state: any,
): void | {[key: string]: any} {
    if (updateEvents.includes('firstRun') || updateEvents.includes('newPhase') || updateEvents.includes('lock.gameSim') || updateEvents.includes('watchList') || updateEvents.includes('teamFinances') || (inputs.season === g.season && (updateEvents.includes('gameSim') || updateEvents.includes('playerMovement'))) || inputs.abbrev !== state.abbrev || inputs.tid !== state.t?.tid || inputs.season !== state.season) {
        const vars: any = {
            abbrev: inputs.abbrev,
            season: inputs.season,
            editable: inputs.season === g.season && inputs.tid === g.userTid,
            salaryCap: g.salaryCap/1000,
            showTradeFor: inputs.season === g.season && inputs.tid !== g.userTid,
            godMode: g.godMode,
            maxRosterSize: g.maxRosterSize == undefined ? 10 : g.maxRosterSize,
        };

        vars.t = await idb.getCopy.teamsPlus({
            season: inputs.season,
            tid: inputs.tid,
            attrs: ["tid", "region", "name", "strategy", "imgURL", "imgURLCountry","country","countrySpecific","studioHomeCountry","studioLanguage"],
            seasonAttrs: ["profit", "wonWinter", "lostWinter", "wonSummer", "lostSummer", "wonSpring", "lostSpring", "won", "lost", "playoffRoundsWonWorlds","playoffRoundsWonWorldsGr", "playoffRoundsWon", "imgURLCountry","countrySpecific", "cidStart","cidMid"],
        });

		if (g.gameType == 6) {
			vars.t.seasonAttrs.playoffRoundsWon = vars.t.seasonAttrs.playoffRoundsWonWorlds
		}

		if (g.gameType == 7) {
			vars.t.seasonAttrs.playoffRoundsWon = vars.t.seasonAttrs.playoffRoundsWonWorlds
			var levelStart = "LCS";
			var levelMid = "LCS";
			vars.t.seasonAttrs.levelStart = vars.t.seasonAttrs.cidStart % 3;
			vars.t.seasonAttrs.levelMid = vars.t.seasonAttrs.cidMid % 3;
			if (vars.t.seasonAttrs.levelStart == 0) {
				levelStart = "LCS";
			//console.log(levelStart);

			} else if (vars.t.seasonAttrs.levelStart == 1) {
				levelStart = "CS";
			///console.log(levelStart);

			} else if (vars.t.seasonAttrs.levelStart == 2) {
				levelStart = "Ladder";
			//console.log(levelStart);

			}
			if (vars.t.seasonAttrs.levelMid == 0) {
				levelMid = "LCS";
			//console.log(levelMid);

			} else if (vars.t.seasonAttrs.levelMid == 1) {
				levelMid = "CS";
			//console.log(levelMid);

			} else if (vars.t.seasonAttrs.levelMid == 2) {
				levelMid = "Ladder";
			//console.log(levelMid);

			}
			vars.t.seasonAttrs.levelStart = levelStart;
			vars.t.seasonAttrs.levelMid = levelMid;

		}
		//console.log(vars.t);
		if (vars.t.imgURLCountry == undefined) {
			vars.t.imgURLCountry = vars.t.seasonAttrs.imgURLCountry
		}
		vars.t.imgURLCountry = vars.t.imgURLCountry.replace(/ +/g, "");
//.split(" ").join();

        const attrs = ["imgURL", "pid", "tid", "draft", "name", "userID", "age", "born", "contract", "cashOwed", "rosterOrder", "injury", "studioHealth", "ptModifier", "watch", "gamesUntilTradable", "ban", "pick","languages","languagesGrouped"];  // tid and draft are used for checking if a player can be released without paying his salary
        const ratings = ["MMR","ovr", "pot", "dovr", "dpot", "skills", "pos","languages","languagesGrouped"];
        const stats = ["gp", "min", "pts", "ast", "per", "yearsWithTeam","fg","fga","fgp", "tp","trb","fgMidRange", "kda"];

        if (inputs.season === g.season) {
            // Show players currently on the roster
            let [schedule, players] = await Promise.all([
                season.getSchedule(),
                idb.cache.players.indexGetAll('playersByTid', inputs.tid),
            ]);
            const payroll = (await team.getPayroll(inputs.tid))[0];
            const club=await idb.cache.teams.get(inputs.tid);
            const clubs=await idb.cache.teams.getAll();
            const family=Academy.family(clubs,inputs.tid);
            vars.academy=null;
            if(family.length>1){
                const managed=Academy.controlled(club,g.userTids||[g.userTid]);
                const rows=await Promise.all(family.map(async t=>({tid:t.tid,abbrev:t.abbrev,name:t.name||t.region,
                    parent:t.parentTid==null,players:(await idb.cache.players.indexGetAll('playersByTid',t.tid)).map(p=>({pid:p.pid,name:Identity.label(p),role:Academy.role(p),amount:p.contract?.amount}))})));
                vars.academy={parentTid:family[0].tid,managed,window:assignmentWindow(g)&&!g.gameOver,clubs:rows};
                vars.showTradeFor=club.parentTid==null&&vars.showTradeFor;
            }
            vars.developmentEnabled=g.studioProject?.matchEngineVersion===3;
            vars.trainingPlan=Health.choosePlan(club,players,(g.userTids||[g.userTid]).includes(inputs.tid));
            vars.gamesInProgress=lock.get('gameSim')||lock.get('newPhase');
            vars.headCoach=clubCoach(g,inputs.tid);
            vars.organizationPlan=vars.developmentEnabled?{mindset:Mindsets.forClub(club,clubs.find(t=>t.tid===club?.parentTid)),mindsetOverride:club?.studioMindset??null,mindsetEditable:club?.parentTid==null&&!g.gameOver&&(g.godMode||(g.userTids||[g.userTid]).includes(inputs.tid)),strategy:club?.strategy,enabled:club?.studioCoachEnabled===true,planId:club?.studioOrganizationStrategy?.planId??null,tactics:club?.studioTeamTactics}:null;
            vars.coachingBudget=club?.budget?.coaching?.amount??0;
            vars.developmentSlots=vars.developmentEnabled?Development.capacity(vars.coachingBudget,vars.maxRosterSize):0;

            // numGamesRemaining doesn't need to be calculated except for g.userTid, but it is.
            let numGamesRemaining = 0;
            for (let i = 0; i < schedule.length; i++) {
                if (inputs.tid === schedule[i].homeTid || inputs.tid === schedule[i].awayTid) {
                    numGamesRemaining += 1;
                }
            }
		//	console.log(players);
		//	console.log(inputs.season);
            players = await idb.getCopies.playersPlus(players, {
                attrs,
                ratings,
                stats,
                season: inputs.season,
                tid: inputs.tid,
                showNoStats: true,
                showRookies: true,
                fuzz: true,
                numGamesRemaining,
            });
		///	console.log(players);
            players=Development.order(players);
		//	console.log(players);
            // Add untradable property
            players = trade.filterUntradable(players);

            for (let i = 0; i < players.length; i++) {
                // Can release from user's team, except in playoffs because then no free agents can be signed to meet the minimum roster requirement
                if (inputs.tid === g.userTid && (g.phase !== g.PHASE.PLAYOFFS || players.length > 10) && !g.gameOver && players.length > 5) {
                    players[i].canRelease = true;
                } else {
                    players[i].canRelease = false;
                }

                // Convert ptModifier to string so it doesn't cause unneeded knockout re-rendering
                players[i].ptModifier = String(players[i].ptModifier);
            }

            vars.players = players;
            vars.payroll = payroll/1000;
        } else {
            // Show all players with stats for the given team and year
            // Needs all seasons because of YWT!
            let players = await idb.getCopies.players({statsTid: inputs.tid});
            players = await idb.getCopies.playersPlus(players, {
                attrs,
                ratings,
                stats,
                season: inputs.season,
                tid: inputs.tid,
                fuzz: true,
            });
            players.sort((a, b) => b.stats.gp * b.stats.min - a.stats.gp * a.stats.min);

            // This is not immediately needed, because players from past seasons don't have the "Trade For" button displayed. However, if an old season is loaded first and then a new season is switched to, Knockout will try to display the Trade For button before all the player objects are updated to include it. I think it might be the komapping.fromJS part from bbgmView not applying everything at exactly the same time.
            players = trade.filterUntradable(players);

            for (let i = 0; i < players.length; i++) {
                players[i].age -= g.season - inputs.season;
                players[i].canRelease = false;
            }

            vars.players = players;
            vars.trainingPlan=null;vars.gamesInProgress=false;vars.headCoach=null;vars.academy=null;vars.organizationPlan=null;vars.developmentEnabled=false;vars.developmentSlots=0;vars.coachingBudget=0;
            vars.payroll = undefined;
        }
console.log(vars);
        return vars;
    }
}

export default {
    runBefore: [updateRoster],
};
