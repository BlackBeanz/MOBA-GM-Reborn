// @flow

import RepresentativeEvents from '../../common/representativeEvents.cjs';
import {PHASE, g, helpers} from '../../common';
import {local, lock, toUI} from '../util';
import {selectCup,selectSeries,regularAdvance,splitCompetitionAdvance,upcomingMainEvent} from '../core/simulationTarget.mjs';

/**
* Update play menu options based on game state.
*
* @memberOf ui
* @return {Promise}
*/
const updatePlayMenu = async () => {
    // $FlowFixMe
    if (typeof it === 'function') { return; }

    const allOptions: {
        [key: string]: {
            id?: string,
            label: string,
            url?: string,
        }
    } = {
        stop: {label: "Stop"},
        day: {label: "One day"},
        week: {label: "7 days"},
        matchday: {label: "Current matchday"},
        currentSeries: {label: "Current round"},
        currentCompetition: {label: "Current competition"},
        untilSplitPlayoffs: {label: `Finish ${g.seasonSplit} regular season`},
        throughSplitCompetitions: {label: `Finish ${g.seasonSplit} competitions`},
        untilMainEvent: {label: 'Until main event'},
        untilMSI: {label: g.seasonSplit==="Winter"?"Until Winter playoffs":"Until MSI"},
        throughMSI: {label: g.seasonSplit==="Winter"?"Through Winter competitions":"Through MSI"},
        untilMidseason: {label: "Until midseason"},		
        untilPlayoffs: {label: "Until playoffs"},
        throughPlayoffs: {label: "Through playoffs"},
        dayLive: {url: helpers.leagueUrl(["live"]), label: "One day (live)"},
        weekLive: {url: helpers.leagueUrl(["live"]), label: "Matchday (live)"},
        untilDraft: {label: "Until draft"},
        viewPicksBans: {url: helpers.leagueUrl(["picks_bans"]), label: "View draft"},
        viewDraft: {url: helpers.leagueUrl(["draft"]), label: "View draft"},
        viewCoachOptions: {url: helpers.leagueUrl(["god_mode2"]), label: "View coach options"},
        untilResignPlayers: {label: "Re-sign players with expiring contracts"},
        untilFreeAgency: {label: "Until free agency"},
        untilPreseason: {label: "Until preseason"},
        untilRegularSeason: {label: g.studioProject?.modularOnly?`Start ${g.seasonSplit}`:"Until regular season"},
        untilSecondHalf: {label: g.studioProject?.modularOnly?"Start "+g.seasonSplit:"Until second half"},
        contractNegotiation: {url: helpers.leagueUrl(["negotiation"]), label: "Continue contract negotiation"},
        contractNegotiationList: {url: helpers.leagueUrl(["negotiation"]), label: "Continue re-signing players"},
        message: {url: helpers.leagueUrl(["message"]), label: "Read new message"},
        newLeague: {url: "/new_league", label: "Try again in a new league"},
        newTeam: {url: helpers.leagueUrl(["new_team"]), label: "Try again with a new team"},
        jobOffer: {url: helpers.leagueUrl(["new_team"]), label: "Review other teams offering jobs"},
        stopAuto: {label: `Stop auto play (${local.autoPlaySeasons} seasons left)`},
    };

    let keys = [];
    if (g.phase === g.PHASE.PRESEASON) {
        // Preseason
        keys = ["untilRegularSeason"];
    } else if ([g.PHASE.REGULAR_SEASON,g.PHASE.AFTER_TRADE_DEADLINE,g.PHASE.SECOND_HALF].includes(g.phase)) {
        keys = [...(g.GMCoachType == 0 ? [] : ["viewCoachOptions","viewPicksBans"]), "matchday", "weekLive", (g.studioProject?.yearDriven?g.bothSplits:g.gameType>=6) && ['Winter','Spring'].includes(g.seasonSplit) ? "untilMSI" : "untilPlayoffs"];
    } else if (g.phase === g.PHASE.MSI) {
        // Playoffs
 		if (g.GMCoachType == 0) {
			keys = ["day", "dayLive", "currentSeries", "currentCompetition", "throughMSI"];			
		} else {
			keys = ["viewCoachOptions","viewPicksBans", "day", "dayLive", "currentSeries", "currentCompetition", "throughMSI"];
		}
    } else if (g.phase === g.PHASE.MIDSEASON) {
        // Offseason - pre draft
//        keys = ["untilDraft"];
//        keys = ["untilMidseason"];		
        keys = ["untilSecondHalf"];		
    } else if (g.phase === g.PHASE.PLAYOFFS) {
        // Playoffs
		if (g.GMCoachType == 0) {
			keys = ["day", "dayLive", "currentSeries", "currentCompetition", "throughPlayoffs"];
		} else {
			keys = ["viewCoachOptions","viewPicksBans", "day", "dayLive", "currentSeries", "currentCompetition", "throughPlayoffs"];
		}
    } else if (g.phase === g.PHASE.BEFORE_DRAFT) {
        // Offseason - pre draft
//        keys = ["untilDraft"];
		if (g.godMode) {
			keys = ["untilResignPlayers"];
		} else {
			keys = ["jobOffer","untilResignPlayers"];
		}
    } else if (g.phase === g.PHASE.DRAFT || g.phase === g.PHASE.FANTASY_DRAFT) {
        // Draft
        keys = ["viewDraft"];
    } else if (g.phase === g.PHASE.AFTER_DRAFT) {
        // Offseason - post draft
        keys = ["untilResignPlayers"];
    } else if (g.phase === g.PHASE.RESIGN_PLAYERS) {
        // Offseason - re-sign players
        keys = ["contractNegotiationList", "untilFreeAgency"];
    } else if (g.phase === g.PHASE.FREE_AGENCY) {
        // Offseason - free agency
        allOptions.week.label = 'Advance one week';
        keys = ["day", "week", "untilPreseason"];
    }

    if(regularAdvance(g))keys=keys.map(k=>['untilMSI','untilPlayoffs'].includes(k)?'untilSplitPlayoffs':k);
    if(splitCompetitionAdvance(g))keys=keys.map(k=>['throughMSI','throughPlayoffs'].includes(k)?'throughSplitCompetitions':k);
    const unreadMessage = await lock.unreadMessage();
    const negotiationInProgress = await lock.negotiationInProgress();

    if (unreadMessage) {
        keys = ["message"];
    }
    const cup = selectCup(g);
    if (cup && !unreadMessage) {
        allOptions.currentSeries.label = 'Current series';
        allOptions.dayLive.label = 'Watch match (live)';
        const main=upcomingMainEvent(g);
        if(main)allOptions.untilMainEvent.label='Until '+main.name;
        keys = ['day', 'dayLive', ...(selectSeries(g,cup) ? ['currentSeries'] : []), 'currentCompetition', ...(main?['untilMainEvent']:[]), splitCompetitionAdvance(g)?'throughSplitCompetitions':g.phase === g.PHASE.MSI ? 'throughMSI' : 'throughPlayoffs'];
    }
    const representative=RepresentativeEvents.activeModular(g);
    if(representative&&!unreadMessage){allOptions.day.label='Next World Cup matchday';allOptions.currentCompetition.label='Finish Nations World Cup';keys=['day','currentCompetition','throughSplitCompetitions'];}
    if (lock.get('gameSim')) {
        keys = ["stop"];
    }
    if (negotiationInProgress && g.phase !== g.PHASE.RESIGN_PLAYERS) {
        keys = ["contractNegotiation"];
    }
    if (lock.get('newPhase')) {
        keys = [];
    }

    // If there is an unread message, it's from the owner saying the player is fired, so let the user see that first.
    if (g.gameOver && !unreadMessage) {
        keys = ["newTeam", "newLeague"];
    }

    if (local.autoPlaySeasons > 0) {
        keys = ["stopAuto"];
    }

    const someOptions = keys.map(id => {
        allOptions[id].id = id;
        return allOptions[id];
    });

    toUI(['emit', 'updateTopMenu', {options: someOptions}]);
};

export default updatePlayMenu;
