// @flow

import {marketQuote,scoutingUncertainty,recruitmentScore,reputationScore,effectiveMood} from '../core/management.mjs';
import {displayedMarketQuote} from '../core/transferCalibration.mjs';
import {budgetProjection} from '../core/sustainableFinance.mjs';
import {rosterNeeds} from '../core/fastData.mjs';
import {PLAYER, g} from '../../common';
import {freeAgents, player, team} from '../core';
import {idb} from '../db';
import {lock} from '../util';

async function updateFreeAgents(): void | {[key: string]: any} {
    const payroll = (await team.getPayroll(g.userTid))[0];
    let [userPlayers, players] = await Promise.all([
        idb.cache.players.indexGetAll('playersByTid', g.userTid),
        idb.cache.players.indexGetAll('playersByTid', PLAYER.FREE_AGENT),
    ]);

    const capSpace = g.salaryCap > payroll ? (g.salaryCap - payroll) / 1000 : 0;

    const rawByPid=new Map(players.map(p=>[p.pid,p]));
    players = await idb.getCopies.playersPlus(players, {
		attrs: ["pid", "name", "userID", "age","born", "contract", "freeAgentMood", "injury", "watch","languages","studioProspect","studioAmbition"],
//        attrs: ["pid", "name", "age", "contract", "freeAgentMood", "injury", "watch"],
		//ratings: ["MMR","ovr", "pot", "skills"],
        ratings: ["MMR","ovr", "pot", "skills", "pos","languages","languagesGrouped"],
		stats: ["min", "pts", "trb", "ast", "per","tp","fg","fga","fgp","kda"],
//        stats: ["min", "pts", "trb", "ast", "per"],
        season: g.season,
        showNoStats: true,
        showRookies: true,
        fuzz: true,
        oldStats: true,
    });

    const [userTeam,record]=await Promise.all([idb.cache.teams.get(g.userTid),idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',g.userTid+','+g.season)]);
    const projection=budgetProjection(g,userTeam,record);
    const uncertainty=Math.ceil(scoutingUncertainty(userTeam?.budget?.scouting?.rank,g.numTeams));
    const missing=rosterNeeds(userPlayers,g.minRosterSize||5).missing;
    const visibleRoster=await idb.getCopies.playersPlus(userPlayers,{attrs:['pid','age','born'],ratings:['ovr','pot','pos'],season:g.season,showNoStats:true,showRookies:true,fuzz:true});
    const reputation=reputationScore(g,g.userTid);
    const talks=new Map((await idb.cache.negotiations.getAll()).filter(n=>n.tid===g.userTid).map(n=>[n.pid,n]));
    for (const p of players) {
        const raw=rawByPid.get(p.pid);
        const negotiation=talks.get(p.pid);
        if(negotiation&&Number.isFinite(negotiation.player?.amount))p.contract.amount=negotiation.player.amount;
        else if(raw)p.contract.amount=displayedMarketQuote(g,raw,userTeam,record,userPlayers)/1000;
        p.negotiationMood=effectiveMood(p.freeAgentMood?.[g.userTid],reputation)??0;
        const moods=(p.freeAgentMood||[]).slice();moods[g.userTid]=p.negotiationMood;
        p.mood=player.moodColorText({...p,freeAgentMood:moods});
        p.fitScore=Math.round(recruitmentScore(p,visibleRoster,p.contract.amount*1000,{season:g.season,strategy:userTeam?.strategy,region:g.teamCountryCache?.[g.userTid],minContract:g.minContract}));
        p.fillsNeed=missing.includes(p.ratings.pos);
        p.weekly=negotiation?.weekly?.season===g.season?negotiation.weekly:null;
    }
    players.sort((a,b)=>b.fitScore-a.fitScore);
    let maxRosterSize = 10;
    if (g.maxRosterSize != undefined) {
      maxRosterSize = g.maxRosterSize;
    }
    return {
        capSpace,
        sustainableRoom:projection?Math.max(0,projection.budget-payroll)/1000:null,
        teamRegion:g.teamCountryCache?.[g.userTid],
        missing,
        uncertainty,
        gamesInProgress: lock.get('gameSim'),
        minContract: g.minContract,
        numRosterSpots: maxRosterSize - userPlayers.length,
        phase: g.phase,daysLeft:g.daysLeft,
        players,
    };
}

export default {
    runBefore: [updateFreeAgents],
};
