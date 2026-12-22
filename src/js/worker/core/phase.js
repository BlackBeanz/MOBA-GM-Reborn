import Replacement from '../../common/starterReplacement.cjs';
import Race from '../../common/championshipRace.cjs';
import FamilyAI from '../../common/organizationAcademyAI.cjs';
// @flow

import _ from 'underscore';
import Abilities from '../../common/esportsAttributes.cjs';
import Development from '../../common/developmentSlots.cjs';
import Playstyle from '../../common/playerPlaystyle.cjs';
import {organizationSettings,developmentPriority,trainingTarget,matchReadiness} from './organizationStrategy.mjs';
import Live from '../../../editor/live-tournament.js';
import Identity from '../../../editor/identity.js';
import * as studioCup from './studioCup.mjs';
import {runRepresentativeWindow} from './representativeMatches.mjs';
import {nextStructure} from './studioStructure.mjs';
import studio from '../../../editor/engine.js';
import {isModularOnly,assertModularCalendar,regularSchedule} from './modularLifecycle.mjs';
import {retirementProbability} from './fastData.mjs';
import {retainScore,teamBudget,trainingChampionIds,reputationScore,retentionDemand,chooseRecruit,regionalStarterOverride} from './management.mjs';
import {finishYear} from './simMetrics.mjs';
import {recordRankings} from './powerRankings.mjs';
import Market from '../../common/transferCalibration.cjs';
import {marketContexts,wantsMarket,projectedMarket} from './transferCalibration.mjs';
import Pricing from '../../common/marketPricing.cjs';
import {openFinance,closeFinance,clubBudget,budgetProjection} from './sustainableFinance.mjs';
import Risk from '../../common/investmentRisk.cjs';
import SeasonPages from '../../common/seasonPages.cjs';
import Talent from '../../common/playerEcosystem.cjs';
import {refreshTalent} from './playerEcosystem.mjs';
import {beginBoard,reviewBoard} from './boardGovernance.mjs';
import {startCoachSeason,reviewCoachSeason} from './headCoachCareer.mjs';
import {reviewAcademies} from './academy.mjs';
import {sendStaffReport} from '../util/staffReports';
import {PHASE, PLAYER, g, helpers} from '../../common';
import {contractNegotiation, draft, finances, freeAgents, league, player, season, team, trade} from '../core';
import {idb} from '../db';
import {account, env, genMessage, local, lock, logEvent, random, toUI, updatePhase, updatePlayMenu, updateStatus} from '../util';
import type {Conditions, Phase, UpdateEvents} from '../../common/types';

/**
 * Common tasks run after a new phrase is set.
 *
 * This updates the phase, executes a callback, and (if necessary) updates the UI. It should only be called from one of the NewPhase* functions defined below.
 *
 * @memberOf core.phase
 * @param {number} phase Integer representing the new phase of the game (see other functions in this module).
 * @param {string=} url Optional URL to pass to api.realtimeUpdate for redirecting on new phase. If undefined, then the current page will just be refreshed.
 * @param {Array.<string>=} updateEvents Array of strings.
 * @return {Promise}
 */
async function finalize(phase: Phase, url: string, updateEvents: UpdateEvents = [], conditions: Conditions) {
    await updateStatus('Saving...');
    console.info(`[Reborn phase] Saving ${g.season} ${g.seasonSplit}: ${g.phase} -> ${phase}`);
    // Set phase before saving to database
    await league.setGameAttributes({
        phase,
    });

    if(g.studioProject?.matchEngineVersion===3&&g.aiTrades&&[g.PHASE.PRESEASON,g.PHASE.SECOND_HALF].includes(phase))await trade.transitionMarket();
    // Informational reports must not obstruct phase progression if an old save lacks data.
    try {await sendStaffReport(phase);} catch(err) {console.warn('[Reborn] Staff report skipped:',err.message);}
    // Fill only in preseason, because not much changes before then
    await idb.cache.flush();
    if (phase === g.PHASE.PRESEASON) {
        await idb.cache.fill();
        finishYear(g.season,local.autoPlaySeasons);
    }

    lock.set('newPhase', false);
    await updatePhase();
    await updatePlayMenu();
    await updateStatus('Idle');

    updateEvents.push('newPhase');
    toUI(['realtimeUpdate', updateEvents, url], conditions);

    // If auto-simulating, initiate next action

    if (local.autoPlaySeasons > 0) {
        const lid = g.lid;
        const started = performance.now();
        const next = () => {
            if (g.lid !== lid || g.phase !== phase || local.autoPlaySeasons <= 0) return;
            if (lock.get('gameSim') || lock.get('newPhase')) {
                if (performance.now()-started < 120000) {setTimeout(next,100);return;}
                local.autoPlaySeasons=0;
                console.error('[Reborn] Auto play stopped: previous simulation did not unlock', {season:g.season,split:g.seasonSplit,phase:g.phase,gameSim:lock.get('gameSim'),newPhase:lock.get('newPhase')});
                updatePlayMenu();
                updateStatus('Auto play stopped — see console');
                return;
            }
            league.autoPlay(conditions).catch(error=>{
                local.autoPlaySeasons=0;console.error('[Reborn] Auto play failed:',error);
                updateStatus('Auto play failed — see console');
                updatePlayMenu();
            });
        };
        setTimeout(next,100);
    }
}

async function newPhasePreseason(conditions: Conditions) {
    const nextYear=g.season+1;
    if(isModularOnly(g.studioProject))assertModularCalendar(g.studioProject,nextYear,g.gameType);
    const nextProfile=g.studioProject?studio.select(g.studioProject,nextYear,g.gameType):null;
    const plan=studio.seasonPlan(g.studioProject,nextYear,g.gameType);
    if(g.studioProject?.yearDriven)studio.validateEraRoster(g.studioProject,nextYear,g.gameType,await idb.cache.teams.getAll());
    // Resolve promotion before any roster mutations; a missing edition must stop here.
    await nextStructure(g,idb,{preview:true});
    await reviewAcademies({g,idb,team,player,helpers,lock,logEvent},{autoplay:local.autoPlaySeasons>0});
    await freeAgents.autoSign();
    const structureUpdate=await nextStructure(g,idb);
    await league.setGameAttributes({season:nextYear,seasonSplit:plan.firstSplit,bothSplits:plan.bothSplits,...structureUpdate});
    await toUI(['emit','updateTopMenu',{bothSplits:plan.bothSplits}]);
    const [c,cp]=await Promise.all([idb.cache.champions.getAll(),idb.cache.championPatch.getAll()]);
    const {ADC:topADC,MID:topMID,JGL:topJGL,TOP:topTOP,SUP:topSUP}=trainingChampionIds(c,cp);

    const tids: number[] = _.range(g.numTeams);

    let scoutingRankTemp;
    await Promise.all(tids.map(async (tid) => {
        // Only actually need 3 seasons for userTid, but get it for all just in case there is a
        // skipped season (alternatively could use cursor to just find most recent season, but this
        // is not performance critical code)
        const teamSeasons = await idb.getCopies.teamSeasons({tid, seasons: [g.season - 3, g.season - 1]});
        const prevSeason = teamSeasons[teamSeasons.length - 1];

        // Only need scoutingRank for the user's team to calculate fuzz when ratings are updated below.
        // This is done BEFORE a new season row is added.
        if (tid === g.userTid) {
            scoutingRankTemp = finances.getRankLastThree(teamSeasons, "expenses", "scouting");
        }

        const row=team.genSeasonRow(tid, "" , "", "", prevSeason);
        if(nextProfile?.leagueDesign){const club=await idb.cache.teams.get(tid);row.studioDivision=club.did;}
        await idb.cache.teamSeasons.add(row);
        await idb.cache.teamStats.add(team.genStatsRow(tid));
    }));
    const scoutingRank = scoutingRankTemp;
    if (scoutingRank === undefined) {
        throw new Error('scoutingRank should be defined');
    }

    const teamSeasons = await idb.cache.teamSeasons.indexGetAll('teamSeasonsBySeasonTid', [`${g.season - 1}`, `${g.season}`]);
    const previousSeasons=teamSeasons.filter(ts=>ts.season===g.season-1);
    const coachingRanks = new Map(previousSeasons.map(ts=>[ts.tid,ts.expenses?.coaching?.rank]));
    const trainingReferences=new Map(previousSeasons.map(ts=>[ts.tid,Development.regularGames(ts)]));
    const references=[...trainingReferences.values()].filter(n=>n>0).sort((a,b)=>a-b);
    const typicalTrainingYear=references[Math.floor(references.length/2)]||0;

    // Loop through all non-retired players
    const players = await idb.cache.players.indexGetAll('playersByTid', [PLAYER.FREE_AGENT, Infinity]);
    const modularExperience=g.studioProject?.matchEngineVersion===3&&isModularOnly(g.studioProject)?Playstyle.competitionExperience(g.studioCareerLedger,g.season-1):new Map();
    for (const p of players) {
        // Offseason recovery resets transient workload; retain recorded career exposure.
        if(g.studioProject?.matchEngineVersion===3&&p.studioHealth)p.studioHealth={...p.studioHealth,season:g.season,fatigue:0};
        // Update ratings
        const history=await idb.cache.playerStats.indexGetAll('playerStatsAllByPid',p.pid);
        const experience={games:0,champions:new Map(),roles:{}};
        for(const row of history){
            if(row.season!==g.season-1)continue;
            experience.games+=row.gp||0;
            for(const c of row.championStats||[]){experience.champions.set(c.champPicked,(experience.champions.get(c.champPicked)||0)+(c.gp||0));Playstyle.addRoleGames(experience.roles,c.role,c.gp||0);}
        }
        if(g.studioProject?.matchEngineVersion===3){
            experience.training=Development.summary(p.developmentTraining,g.season-1,trainingReferences.get(p.tid)||typicalTrainingYear);
        }
        const extra=modularExperience.get(p.pid);
        if(extra){experience.games+=extra.games;for(const [role,games] of Object.entries(extra.roles))Playstyle.addRoleGames(experience.roles,role,games);for(const [champion,games] of extra.champions)experience.champions.set(champion,(experience.champions.get(champion)||0)+games);}
        player.addRatingsRow(p, scoutingRank);
        player.develop(p, 1, false, coachingRanks.get(p.tid), topADC,topMID,topJGL,topTOP,topSUP,experience);
        if(g.studioProject?.matchEngineVersion===3){const row=p.ratings[p.ratings.length-1];if(row.gameplayAttributeVersion!==Abilities.version||!Abilities.validate(row.gameplayAttributes))throw Error('V3 player development did not produce canonical attributes for player '+p.pid);}

        if(experience.training)p.ratings[p.ratings.length-1].developmentExposure=experience.training;
        // Reuse the history fetched for training instead of reading the cache twice.
        await player.updateValues(p,history.filter(ps=>!ps.playoffs));

        // Add row to player stats if they are on a team
        if (p.tid >= 0) {
            await player.addStatsRow(p, false);
        }

        await idb.cache.players.put(p);
    }


 // prep for saving stats by year or deleting stats
  const championPatch = await idb.cache.championPatch.getAll();
  //console.log(championPatch);
  for (const cp of championPatch) {
  //  console.log(cp);
    let statRow = {};
    statRow.year = g.season-1;
    statRow.fg = cp.fg;
    statRow.fga = cp.fga;
    statRow.gp = cp.gp;
    statRow.fgp = cp.fgp;
    statRow.won = cp.won;
    statRow.min = cp.min;
    statRow.tp = cp.tp;
//console.log(statRow);
    if (cp.stats == undefined) {
      cp.stats = [];
  //    console.log(cp);
      cp.stats.push(statRow);
    } else {
      cp.stats.push(statRow);
    }

    cp.fg = 0;
    cp.fga = 0;
    cp.fgp = 0;
    cp.gp = 0;
    cp.min = 0;
    cp.won = 0;
    cp.tp = 0;
//console.log(cp);
    await idb.cache.championPatch.put(cp);
  }

    const preview=SeasonPages.preview(players,await idb.cache.teams.getAll(),g.season,g.studioSeasonClosingRoster);
    await league.setGameAttributes({studioSeasonPreviews:SeasonPages.upsert(g.studioSeasonPreviews,preview)});
    if (local.autoPlaySeasons > 0) {
        local.autoPlaySeasons -= 1;
    }

    if (env.enableLogging && !env.inCordova) {
        toUI(['emit', 'showAd', 'modal', local.autoPlaySeasons], conditions);
    }

    return [local.autoPlaySeasons>0?undefined:helpers.leagueUrl(["season_preview",g.season]), ["playerMovement"]];
}

async function newPhaseRegularSeason() {
    if(Market.active(g))await freeAgents.autoSign({marketRecovery:true});
    await reviewAcademies({g,idb,team,player,helpers,lock,logEvent},{autoplay:local.autoPlaySeasons>0});
    if((await idb.cache.teams.getAll()).some(t=>t.parentTid!=null))await freeAgents.autoSign({rosterRepair:true});
    if(g.studioCoachCareerEnabled===true&&g.studioProject?.matchEngineVersion===3)await startCoachSeason(g,idb,league,PLAYER.RETIRED);
    if(g.studioProject?.matchEngineVersion===3)await team.updateStrategies(true);
    const plan=studio.seasonPlan(g.studioProject,g.season,g.gameType);
    const split=plan.firstSplit;
    const teams = await idb.cache.teams.getAll();
    const customSchedule = regularSchedule(g.studioProject, g.season, g.gameType, split, teams);
    await league.setGameAttributes({playoffType: ''});

  if (g.season > g.startingSeason && (g.autoDeleteUnnotableRetiredPlayers || g.studioCareerLedger?.length)) {
    const ledger=g.studioCareerLedger;
    Live.honorIndex(ledger);
    const representativeNotables=new Set((g.studioRepresentativeEvents||[]).flatMap(e=>(e.matches||[]).flatMap(m=>(m.sides||[]).flatMap(s=>(s.players||[]).map(p=>p.pid)))));
    await idb.cache.flush();
    await idb.league.tx(["players"], "readwrite", tx => {
      tx.players.index("tid").iterate(PLAYER.RETIRED, p => {
        if (g.studioProject?.matchEngineVersion!==3 && Live.inductCompetitionPlayer(p,ledger,g.season)) tx.players.put(p);
        if (g.autoDeleteUnnotableRetiredPlayers && !p.studioLegacy?.eligible && !representativeNotables.has(p.pid) && !Live.preservePlayer(p,ledger,g.userTid,g.userTids||[])) tx.players.delete(p.pid);
      });
    });
    await idb.cache.fill();
  }

if (g.autoDeleteOldBoxScores != undefined) {
  if (g.autoDeleteOldBoxScores)  {
    await idb.league.tx("games","readwrite", tx => {
      return tx.games.clear();
      })
  }
}

	await league.setGameAttributes({seasonSplit: split,bothSplits:plan.bothSplits});

    if (customSchedule) {
        await season.setSchedule(customSchedule.fixtures);
        console.info(`[Studio] ${g.season} ${g.seasonSplit}: ${customSchedule.fixtures.length} matches`);
    } else {
        await season.setSchedule(season.newSchedule(teams));
    }

    if(Talent.active(g)){await refreshTalent(g,idb,player,league,PLAYER,'opening');await openFinance(g,idb,team);}
    // V3 uses a frozen season mandate rather than the inherited owner letter.
    if(g.studioProject?.matchEngineVersion===3){await beginBoard(g,idb,league,{silent:local.autoPlaySeasons>0||g.userTids.length!==1,url:helpers.leagueUrl});}
    else if (g.showFirstOwnerMessage) {
        await genMessage({wins: 0, playoffs: 0, money: 0});
    } else {
        const nagged = await idb.meta.attributes.get('nagged');
    }

    const preview=SeasonPages.preview(await idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),teams,g.season,g.studioSeasonClosingRoster);
    await league.setGameAttributes({studioSeasonPreviews:SeasonPages.upsert(g.studioSeasonPreviews,preview)});
    return [undefined, ["playerMovement"]];
}

async function newPhaseMSI(conditions: Conditions, liveGameSim?: boolean = false) {
    if (g.studioProject) {
        await studioCup.preflight(g,idb);
        if (studioCup.replacesNative(g)) {
            if(g.seasonSplit!=='Winter')await finances.assessPayrollMinLuxury();
            await studioCup.startPre(g,idb,season,league);
            return [liveGameSim ? undefined : helpers.leagueUrl(['studio_competitions']), ['teamFinances']];
        }
    }
  console.log(g.confs);

    // Set playoff matchups
    const teams = helpers.orderBySplitWinp(await idb.getCopies.teamsPlus({
        attrs: ["tid", "cid"],
		seasonAttrs: ["winp","won","cidNext","cidStart", "cidMid","pointsYear","pointsSpring","pointsSummer","wonSummer", "lostSpring","lostSummer", "wonSpring", "winp", "winpSpring", "winpSummer"],
		stats: ["kda","fg","fga","fgp","oppTw","pf"],
        season: g.season,
    }));
//console.log(g.confs);
    // Add entry for wins for each team, delete seasonAttrs just used for sorting
    for (let i = 0; i < teams.length; i++) {
        teams[i].won = 0;
        teams[i].winp = teams[i].seasonAttrs.winp;
        teams[i].pointsSpring = teams[i].seasonAttrs.pointsSpring;
        teams[i].pointsSummer = teams[i].seasonAttrs.pointsSummer;
        teams[i].pointsYear = teams[i].seasonAttrs.pointsYear;
        delete teams[i].seasonAttrs;
    }

      const {series,
		tidPlayoffs,
		tidPromotion,
		tidDemotion,
		tidRegionals,
		tidLCSChamp,
		tidLCS,
		tidLCSPromotion,
		tidCSstay,
		tidCS,
		tidCSPromotion,
		tidLadder,
		tidCSPromotionTop,
		tidLCS2R,
		tidLCS2REU,
		tidLCSEU,
		tidLCSStay,
		tidLCSStayEU,
		tidLCK,
		tidLPL,
		tidLMS,
		tidWC,
	  } = season.genPlayoffSeries(teams);
console.log(g.confs);
    for (const tid of tidPlayoffs) {

			logEvent({
				type: "playoffs",
				text: '<a href="' + helpers.leagueUrl(["roster", g.teamAbbrevsCache[tid], g.season]) + '">' + g.teamRegionsCache[tid] + '</a> made the <a href="' + helpers.leagueUrl(["playoffs", g.season]) + '">playoffs</a>.',
//				text: `The <a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[tid], g.season])}">${g.teamNamesCache[tid]}</a> made the <a href="${helpers.leagueUrl(["playoffs", g.season])}">playoffs</a>.`,
				showNotification: tid === g.userTid,
				tids: [tid],
			}, conditions);

    }
//console.log(g.confs);
	if (g.seasonSplit == "Spring") {
		await idb.cache.msiSeries.put({
			season: g.season,
			currentRound: 0,
			seriesMSI: series,
		});
	} else {
		await idb.cache.playoffSeries.put({
			season: g.season,
			currentRound: 0,
			series,
		});
	}

    // Add row to team stats and team season attributes

    const teamSeasons = await idb.cache.teamSeasons.indexGetAll('teamSeasonsBySeasonTid', [`${g.season}`, `${g.season},Z`]);
//console.log(g.confs);
    for (const teamSeason of teamSeasons) {
						if (tidLCS2R.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = 24;
								teamSeason.playoffRoundsWonNALCS = 0;
								if (g.seasonSplit == "Spring") {
									teamSeason.pointsSpring = 10;
								} else {
									teamSeason.pointsSummer = 20;
								}
								teamSeason.playoffRoundsWonNALCSStay = true;
							// More hype for making the playoffs
							teamSeason.hype *= 0.80;
							teamSeason.hype += 0.20;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLCSStay.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = 18;
							teamSeason.playoffRoundsWonNALCSStay = true;
							teamSeason.playoffRoundsWonMaybePlayoffs = true;

						} else if (tidLCSStayEU.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWonNALCSStayEU = true;
							teamSeason.playoffRoundsWonMaybePlayoffs = true;
						} else if (tidLCS2REU.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = 24;
								teamSeason.playoffRoundsWonEULCS = 0;
								if (g.seasonSplit == "Spring") {
									teamSeason.pointsSpring = 10;
								} else {
									teamSeason.pointsSummer = 20;
								}
							// More hype for making the playoffs
							teamSeason.hype *= 0.80;
							teamSeason.hype += 0.20;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLCSChamp.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));

							teamSeason.playoffRoundsWon = 24;
							teamSeason.playoffRoundsWonNALCS = 0;
							if (g.seasonSplit == "Spring") {
								teamSeason.pointsSpring = 10;
							} else {
								teamSeason.pointsSummer = 20;
							}
							// More hype for making the playoffs
							teamSeason.hype *= 0.80;
							teamSeason.hype += 0.20;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLCSPromotion.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							if (teamSeason.cid == 0) {
								teamSeason.playoffRoundsWon = 17;
								teamSeason.playoffRoundsWonNALCSPr = 0;
							} else {
								teamSeason.playoffRoundsWon = 16;
								teamSeason.playoffRoundsWonNALCSPr = 0;
							}
							// More hype for making the playoffs
							teamSeason.hype *= .80;
							teamSeason.hype += .13;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLCS.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = 20;
								teamSeason.playoffRoundsWonNALCS = 0;
								if (g.seasonSplit == "Spring") {
									teamSeason.pointsSpring = 10;
								} else {
									teamSeason.pointsSummer = 20;
								}
								teamSeason.playoffRoundsWonNALCSStay = true;
							// More hype for making the playoffs
							teamSeason.hype *= .80;
							teamSeason.hype += .15;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLCSEU.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = 20;
								teamSeason.playoffRoundsWonEULCS = 0;
								if (g.seasonSplit == "Spring") {
									teamSeason.pointsSpring = 10;
								} else {
									teamSeason.pointsSummer = 20;
								}
							// More hype for making the playoffs
							teamSeason.hype *= .80;
							teamSeason.hype += .15;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidCS.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = 14;
							teamSeason.ladderCSLCS = 1;
							// More hype for making the playoffs
							teamSeason.hype *= .80;
							teamSeason.hype += .10;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidCSstay.indexOf(teamSeason.tid) >= 0) {
								await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							// reall want to change to 13 (stay at CS, not demoted)
							teamSeason.playoffRoundsWon = 13;
							teamSeason.playoffRoundsWonNACSStay = true;
							// More hype for making the playoffs
							teamSeason.hype *= .80;
							teamSeason.hype += .10;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidCSPromotionTop.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = 6;
							// More hype for making the playoffs
							teamSeason.hype *= .80;
							teamSeason.hype += .03;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidCSPromotion.indexOf(teamSeason.tid) >= 0) {
								await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							if (teamSeason.cid == 1) {
								teamSeason.playoffRoundsWon = 5;
								teamSeason.playoffRoundsWonNACSPrA = 0;
							} else {
								teamSeason.playoffRoundsWon = 4;
								teamSeason.playoffRoundsWonNACSPrA = 0;
							}
							// More hype for making the playoffs
							teamSeason.hype *= .80;
							teamSeason.hype += .03;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLadder.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = -1;
							teamSeason.playoffRoundsWonNALadderStay = true;
							// More hype for making the playoffs
							teamSeason.hype *= .80;
							teamSeason.hype += .0;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLCK.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));

							teamSeason.playoffRoundsWon = 24;

								teamSeason.playoffRoundsWonLCK = 0;
								if (g.seasonSplit == "Spring") {
									teamSeason.pointsSpring = 10;
								} else {
									teamSeason.pointsSummer = 20;
								}
							// More hype for making the playoffs
							teamSeason.hype *= 0.80;
							teamSeason.hype += 0.20;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLPL.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));

							teamSeason.playoffRoundsWon = 24;
								teamSeason.playoffRoundsWonLPL = 0;
								// current LPL uses different playoff structure
								if (g.seasonSplit == "Spring") {
									teamSeason.pointsSpring = 10;
								} else {
									teamSeason.pointsSummer = 20;
								}
							// More hype for making the playoffs
							teamSeason.hype *= 0.80;
							teamSeason.hype += 0.20;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidLMS.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
							teamSeason.playoffRoundsWon = 24;
								teamSeason.playoffRoundsWonLMS = 0;
								if (g.seasonSplit == "Spring") {
									teamSeason.pointsSpring = 10;
								} else {
									teamSeason.pointsSummer = 20;
								}
							// More hype for making the playoffs
							teamSeason.hype *= 0.80;
							teamSeason.hype += 0.20;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidWC.indexOf(teamSeason.tid) >= 0) {
							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));
								teamSeason.playoffRoundsWonWorldsReg = 0;
							// More hype for making the playoffs
							teamSeason.hype *= 0.80;
							teamSeason.hype += 0.20;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else if (tidRegionals.indexOf(teamSeason.tid) >= 0) {

							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));

							teamSeason.playoffRoundsWon = 0;
							teamSeason.playoffRoundsWonRegionals = true;

							// More hype for making the playoffs
							teamSeason.hype += 0.05;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}

						} else if (tidPlayoffs.includes(teamSeason.tid)) {

							await idb.cache.teamStats.add(team.genStatsRow(teamSeason.tid, true));

							if (g.gameType == 6 && g.seasonSplit == "Spring") {
								teamSeason.playoffRoundsWonMSI = 0;
							} else {
								teamSeason.playoffRoundsWon = 0;
							}

							// More hype for making the playoffs
							teamSeason.hype += 0.05;
							if (teamSeason.hype > 1) {
								teamSeason.hype = 1;
							}
						} else {
							// Less hype for missing the playoffs
							teamSeason.playoffRoundsWon = -1;

							teamSeason.hype -= 0.05;
							if (teamSeason.hype < 0) {
								teamSeason.hype = 0;
							}
						}
        await idb.cache.teamSeasons.put(teamSeason);
    }
//console.log(g.confs);
    // Add row to player stats
    await Promise.all(tidPlayoffs.map(async (tid) => {
        const players = await idb.cache.players.indexGetAll('playersByTid', tid);
        for (const p of players) {
            await player.addStatsRow(p, true);
            await idb.cache.players.put(p);
        }
    }));

	//console.log("finished?");
    await Promise.all([
        finances.assessPayrollMinLuxury(),
        g.studioProject ? studioCup.startPre(g,idb,season,league) : season.newSchedulePlayoffsDay(),
    ]);
    // Don't redirect if we're viewing a live game now
    let url;
    if (!liveGameSim) {

		if (g.seasonSplit == "Spring") {
			url = helpers.leagueUrl(["playoffs2"]);
		} else {
			url = helpers.leagueUrl(["playoffs"]);
		}
    }
console.log(g.confs);
    return [url, ["teamFinances"]];
}

// add newSeason (create schedule, but no new stats)

async function newPhaseMidseason(conditions: Conditions, liveGameSim?: boolean = false) {
    if(g.seasonSplit==='Winter'&&isModularOnly(g.studioProject)){
        const nations=studio.select(g.studioProject,g.season,g.gameType)?.winterDraft?.nationsCup;
        if(nations&&!g.studioRepresentativeEvents?.some(e=>e.id==='world-cup-'+g.season&&e.state.finished))throw Error('Finish the scheduled modular Nations World Cup before advancing to Spring.');
        await freeAgents.autoSign();
        await league.setGameAttributes({seasonSplit:'Spring'});
        const players=await idb.cache.players.indexGetAll('playersByTid',[PLAYER.FREE_AGENT,Infinity]);
        for(const p of players){if(p.tid>=0)await player.addStatsRow(p,false);await idb.cache.players.put(p);}
        return [liveGameSim||local.autoPlaySeasons>0?undefined:helpers.leagueUrl(['event_history',g.season,'Winter']),['playerMovement']];
    }

    if(isModularOnly(g.studioProject))await runRepresentativeWindow(g,idb,league,draft);
    await season.doAwardsMSI(conditions);

    const teams = await idb.getCopies.teamsPlus({
        attrs: ["tid","cid"],
        seasonAttrs: ["playoffRoundsWon","ladderCSLCS"],
        season: g.season,
    });

	var champRound, tid;

	// update conferences in Ladder
	// only used for type 7
		if (g.gameType == 1 || g.gameType == 7) {
			    var newLCS, newCS, newLadder;
			    var newLCSCidLCS, newCSCidLCS, newLadderCidLCS;
				var teamSeason;
				var teamCurrent;
				newLCS = [];
				newCS = [];
				newLadder = [];
				newLCSCidLCS = [];
				newCSCidLCS = [];
				newLadderCidLCS = [];

//console.log(teams);
				for (let i = 0; i < teams.length; i++) {
				//push for each
					if (g.gameType < 7) {
						if (teams[i].seasonAttrs.playoffRoundsWon > 16) {
							newLCS.push(teams[i].tid);
						} else if (teams[i].seasonAttrs.playoffRoundsWon > 6) {
							newCS.push(teams[i].tid);
						} else  {
							newLadder.push(teams[i].tid);
						}
					} else if (g.gameType == 7) {
						if (teams[i].seasonAttrs.ladderCSLCS == 0) {
								newLCS.push(teams[i].tid);
								newLCSCidLCS.push(Math.floor(teams[i].cid/3));
						} else if (teams[i].seasonAttrs.ladderCSLCS == 1) {
								newCS.push(teams[i].tid);
								newCSCidLCS.push(Math.floor(teams[i].cid/3));
						} else  {
								newLadder.push(teams[i].tid);
								newLadderCidLCS.push(Math.floor(teams[i].cid/3));
						}
        //    console.log(newLCS);
        //    console.log(newLCSCidLCS);
        //    console.log(newCS);
        //    console.log(newCSCidLCS);
        ////// /   console.log(newLadder);
        ///    console.log(newLadderCidLCS);

					}
				}

				for (let i = 0; i < newLCS.length; i++) {

					teamSeason = await idb.cache.teamSeasons.indexGet('teamSeasonsBySeasonTid', `${g.season},${newLCS[i]}`);

					if (newLCSCidLCS.length>0) {
						teamSeason.cidMid = 0+newLCSCidLCS[i]*3;
					} else {
						teamSeason.cidMid = 0;
					}
					await idb.cache.teamSeasons.put(teamSeason);

					teamCurrent = await idb.cache.teams.get(newLCS[i]);

					if (newLCSCidLCS.length>0) {
						teamCurrent.cid = 0+newLCSCidLCS[i]*3;
					} else {
						teamCurrent.cid = 0;
					}
					await idb.cache.teams.put(teamCurrent);

				}

				for (let i = 0; i < newCS.length; i++) {
					teamSeason = await idb.cache.teamSeasons.indexGet('teamSeasonsBySeasonTid', `${g.season},${newCS[i]}`);

					if (newCSCidLCS.length>0) {
						teamSeason.cidMid = 1+newCSCidLCS[i]*3;
					} else {
						teamSeason.cidMid = 1;
					}

					await idb.cache.teamSeasons.put(teamSeason);

					teamCurrent = await idb.cache.teams.get(newCS[i]);

					if (newCSCidLCS.length>0) {
						teamCurrent.cid = 1+newCSCidLCS[i]*3;
					} else {
						teamCurrent.cid = 1+ newLCS[i] - newLCS[i]%3;
					}

					await idb.cache.teams.put(teamCurrent);

				}

				for (let i = 0; i < newLadder.length; i++) {

					teamSeason = await idb.cache.teamSeasons.indexGet('teamSeasonsBySeasonTid', `${g.season},${newLadder[i]}`);
					if (newLadderCidLCS.length>0) {
						teamSeason.cidMid = 2+newLadderCidLCS[i]*3;
					} else {
						teamSeason.cidMid = 2;
					}
					await idb.cache.teamSeasons.put(teamSeason);

					teamCurrent = await idb.cache.teams.get(newLadder[i]);

					if (newLadderCidLCS.length>0) {
						teamCurrent.cid = 2+newLadderCidLCS[i]*3;
					} else {
						teamCurrent.cid = 2;
					}

					await idb.cache.teams.put(teamCurrent);
				}
			}

    await freeAgents.autoSign();
	await league.setGameAttributes({seasonSplit: 'Summer'});

    // Loop through all non-retired players
    const players = await idb.cache.players.indexGetAll('playersByTid', [PLAYER.FREE_AGENT, Infinity]);
    for (const p of players) {

        // Add row to player stats if they are on a team
        if (p.tid >= 0) {
            await player.addStatsRow(p, false);
        }
        await idb.cache.players.put(p);
    }

    const url = liveGameSim || local.autoPlaySeasons > 0 ? undefined : helpers.leagueUrl(["event_history",g.season,"Spring"]);

    return [url, ["playerMovement"]];
}

async function newPhaseSecondHalf() {
    await reviewAcademies({g,idb,team,player,helpers,lock,logEvent},{autoplay:local.autoPlaySeasons>0});
    if((await idb.cache.teams.getAll()).some(t=>t.parentTid!=null))await freeAgents.autoSign({rosterRepair:true});
    if(g.studioCoachCareerEnabled===true&&g.studioProject?.matchEngineVersion===3)await team.updateStrategies(true);
    if(Talent.active(g))await refreshTalent(g,idb,player,league,PLAYER,'midseason');
    const teams = await idb.cache.teams.getAll();
    const split=studio.seasonPlan(g.studioProject,g.season,g.gameType).count===3&&g.seasonSplit==='Spring'?'Spring':'Summer';
    const customSchedule = regularSchedule(g.studioProject, g.season, g.gameType, split, teams);

		await league.setGameAttributes({seasonSplit: split});
		await league.setGameAttributes({playoffType: ''});

    if (customSchedule) {
        await season.setSchedule(customSchedule.fixtures);
        console.info(`[Studio] ${g.season} ${g.seasonSplit}: ${customSchedule.fixtures.length} matches`);
    } else {
        await season.setSchedule(season.newSchedule(teams));
    }


    return [undefined, ["playerMovement"]];
}

// update standings to show spring and summer splits seperate

async function newPhasePlayoffs(conditions: Conditions, liveGameSim?: boolean = false) {

console.log(g.confs);
	await league.setGameAttributes({seasonSplit: 'Summer'});
    account.checkAchievement.eating(conditions);
console.log(g.confs);

	return newPhaseMSI(conditions,liveGameSim );

}

async function newPhaseBeforeDraft(conditions: Conditions, liveGameSim?: boolean = false) {
    if(isModularOnly(g.studioProject))await runRepresentativeWindow(g,idb,league,draft);
    // Capture final competitive strength before retirements, transfers or roster changes.
    try { await recordRankings(g,idb,league); } catch (error) { console.warn('[Power rankings] Annual snapshot unavailable',error); }


	await league.setGameAttributes({seasonSplit: 'Summer'});


        account.checkAchievement.fed(conditions);
        account.checkAchievement.first_blood(conditions);
        account.checkAchievement.killing_spree(conditions);
        account.checkAchievement.rampage(conditions);
        account.checkAchievement.unstoppable(conditions);
        account.checkAchievement.dominating(conditions);
        account.checkAchievement.godlike(conditions);
        account.checkAchievement.legendary(conditions);
        account.checkAchievement.ace(conditions);
        account.checkAchievement.penta_kill(conditions);

        account.checkAchievement.wood(conditions);
        account.checkAchievement.bronze(conditions);
        account.checkAchievement.silver(conditions);
        account.checkAchievement.gold(conditions);
        account.checkAchievement.platinum(conditions);
        account.checkAchievement.diamond(conditions);
        account.checkAchievement.master(conditions);
        account.checkAchievement.challenger(conditions);
        account.checkAchievement.pro(conditions);
        account.checkAchievement.ladder_climber(conditions);
        account.checkAchievement.ladder_climber2(conditions);
        account.checkAchievement.world_beater(conditions);

    await season.doAwards(conditions);


    const teams = await idb.getCopies.teamsPlus({
        attrs: ["tid","cid"],
        seasonAttrs: ["playoffRoundsWon","playoffRoundsWonWorlds","ladderCSLCS","pointsSummer"],
        season: g.season,
    });

	var champRound, tid;
    // Give award to all players on the championship team
	for (let i = 0; i < teams.length; i++) {
		if ((teams[i].seasonAttrs.playoffRoundsWon == 3) && (g.gameType == 0)) {
			tid = teams[i].tid;
			champRound = 3;
			break;
		} else if ((teams[i].seasonAttrs.playoffRoundsWon == 27) && (g.gameType == 1)) {
			tid = teams[i].tid;
			champRound = 27;
			break;
		} else if ((teams[i].seasonAttrs.playoffRoundsWon == 4) && (g.gameType == 2)) {
			tid = teams[i].tid;
			champRound = 4;
			break;
		} else if ((teams[i].seasonAttrs.playoffRoundsWon == 6) && (g.gameType == 3)) {
			tid = teams[i].tid;
			champRound = 6;
			break;
		} else if ((teams[i].seasonAttrs.playoffRoundsWon == 3) && (g.gameType == 4)) {
			tid = teams[i].tid;
			champRound = 3;
			break;
		} else if ((teams[i].seasonAttrs.playoffRoundsWon == 10) && (g.gameType == 5) && g.yearType == 2019) {
			champRound = 10;
			tid = teams[i].tid;
			break;
		} else if ((teams[i].seasonAttrs.playoffRoundsWon == 6) && (g.gameType == 5) && g.yearType != 2019) {
			champRound = 6;
			tid = teams[i].tid;
			break;
		} else if ((teams[i].seasonAttrs.playoffRoundsWonWorlds == 3) &&  (g.gameType == 6)) {
			champRound = 3;
			tid = teams[i].tid;
			break;
		} else if ((teams[i].seasonAttrs.playoffRoundsWonWorlds == 3) && (g.gameType == 7)) {
			champRound = 3;
			tid = teams[i].tid;
			break;
		}
	}

  let  t;
	if  (g.gameType >= 6) {
		t 	= teams.find(t2 => t2.seasonAttrs.playoffRoundsWonWorlds === champRound);
	} else {
		t 	= teams.find(t2 => t2.seasonAttrs.playoffRoundsWon === champRound);
	}
    if (!studioCup.replacesNative(g) && t !== undefined) {
        const players = await idb.cache.players.indexGetAll('playersByTid', t.tid);
        for (const p of players) {
            p.awards.push({season: g.season, type: "Won Championship"});
            await idb.cache.players.put(p);
        }
    }

	if  (g.gameType >= 5 && !studioCup.replacesNative(g)) {
		for (let i = 0; i < teams.length; i++) {
			if (teams[i].seasonAttrs.pointsSummer == 1000) {
					t = teams[i];
					let playersWon = await idb.cache.players.indexGetAll('playersByTid', t.tid);
					for (let pWon of playersWon) {
						pWon.awards.push({season: g.season, type: "Regional - Won Championship"});
						await idb.cache.players.put(pWon);
					}
			}
		}
	}

		if (g.gameType == 1 || g.gameType == 7) {
			var newLCS, newCS, newLadder;
			var newLCSCidLCS, newCSCidLCS, newLadderCidLCS;
			var teamSeason;
			var teamCurrent;
			newLCS = [];
			newCS = [];
			newLadder = [];
			newLCSCidLCS = [];
			newCSCidLCS = [];
			newLadderCidLCS = [];


			for (let i = 0; i < teams.length; i++) {
			//push for each
				if (g.gameType < 7) {
					if (teams[i].seasonAttrs.playoffRoundsWon > 16) {
						newLCS.push(teams[i].tid);
					} else if (teams[i].seasonAttrs.playoffRoundsWon > 6) {
						newCS.push(teams[i].tid);
					} else  {
						newLadder.push(teams[i].tid);
					}
				} else if (g.gameType == 7) {
					if (teams[i].seasonAttrs.ladderCSLCS == 0) {
							newLCS.push(teams[i].tid);
							newLCSCidLCS.push(Math.floor(teams[i].cid/3));
					} else if (teams[i].seasonAttrs.ladderCSLCS == 1) {
							newCS.push(teams[i].tid);
							newCSCidLCS.push(Math.floor(teams[i].cid/3));
					} else  {
							newLadder.push(teams[i].tid);
							newLadderCidLCS.push(Math.floor(teams[i].cid/3));
					}
				}
			}


			for (let i = 0; i < newLCS.length; i++) {

				teamSeason = await idb.cache.teamSeasons.indexGet('teamSeasonsBySeasonTid', `${g.season},${newLCS[i]}`);

				if (newLCSCidLCS.length>0) {
					teamSeason.cidNext = 0+newLCSCidLCS[i]*3;
				} else {
					teamSeason.cidNext = 0;
				}

				await idb.cache.teamSeasons.put(teamSeason);

				teamCurrent = await idb.cache.teams.get(newLCS[i]);

				if (newLCSCidLCS.length>0) {
					teamCurrent.cid = 0+newLCSCidLCS[i]*3;
				} else {
					teamCurrent.cid = 0;
				}
				//console.log(teamCurrent);
				await idb.cache.teams.put(teamCurrent);

			}

			for (let i = 0; i < newCS.length; i++) {
				teamSeason = await idb.cache.teamSeasons.indexGet('teamSeasonsBySeasonTid', `${g.season},${newCS[i]}`);
				if (newCSCidLCS.length>0) {
					teamSeason.cidNext = 1+newCSCidLCS[i]*3;
				} else {
					teamSeason.cidNext = 1;
				}

				await idb.cache.teamSeasons.put(teamSeason);

				teamCurrent = await idb.cache.teams.get(newCS[i]);

				if (newCSCidLCS.length>0) {
					teamCurrent.cid = 1+newCSCidLCS[i]*3;
				} else {
						teamCurrent.cid = 1;
				}
				await idb.cache.teams.put(teamCurrent);
			}

			for (let i = 0; i < newLadder.length; i++) {

				teamSeason = await idb.cache.teamSeasons.indexGet('teamSeasonsBySeasonTid', `${g.season},${newLadder[i]}`);
				if (newLadderCidLCS.length>0) {
					teamSeason.cidNext = 2+newLadderCidLCS[i]*3;
				} else {
					teamSeason.cidNext = 2;
				}
				await idb.cache.teamSeasons.put(teamSeason);

				teamCurrent = await idb.cache.teams.get(newLadder[i]);

				if (newLadderCidLCS.length>0) {
					teamCurrent.cid = 2+newLadderCidLCS[i]*3;
				} else {
					teamCurrent.cid = 2;
				}

				await idb.cache.teams.put(teamCurrent);
			}
		}



	////////////////////// Champion Patch Update

	if (g.patchType != 1) {
	    const championPatch = await idb.cache.championPatch.getAll();
		for (const cp of championPatch) {
			 cp.rank = parseInt(cp.rank)
			cp.rank += Math.random()*.01;

			if (g.patchType == 0) {
				if (cp.rank > .56) {
					cp.rank = Math.random()*.05+.45;
				} else if (cp.rank < .44) {
					cp.rank =  Math.random()*.05+.50;
				}
			} else {
				if (cp.rank > .56) {
					cp.rank =  Math.random()*.05+.5;
				} else if (cp.rank < .44 ) {
					cp.rank =  Math.random()*.05+.45;
				}
			}

			await idb.cache.championPatch.put(cp);
		}
	}


    if(Talent.active(g)){await closeFinance(g,idb,team);await finances.assessPayrollMinLuxury(true);}
    if(g.studioCoachCareerEnabled===true&&g.studioProject?.matchEngineVersion===3)await reviewCoachSeason(g,idb,league,{notice:r=>logEvent({type:'info',text:String(r.name).replace(/[&<>]/g,'')+' was dismissed as head coach after failing board expectations.',showNotification:false,tids:[r.tid]},conditions)});
    // Complete V3 board assessment before random retirements change the final competitive roster.
    if(g.studioProject?.matchEngineVersion===3){await reviewBoard(g,idb,league,{silent:local.autoPlaySeasons>0||g.userTids.length!==1,url:helpers.leagueUrl});}

    // Do annual tasks for each player, like checking for retirement

    // Players meeting one of these cutoffs might retire

    const residencyTeams = new Map((await idb.cache.teams.getAll()).map(t=>[t.tid,t]));
    const residencyRegions = Object.fromEntries([...residencyTeams].map(([tid,t])=>[tid,t.country]));
    const modularParticipation = Identity.participation(g.studioCareerLedger,g.season);
    let policyEras=[];
    try {policyEras=Identity.validateRegionalPolicyEras(g.studioRegionalPolicyEras??[]);} catch (err) {console.warn('Ignoring invalid regional policy eras:',err.message);}
    const players = await idb.cache.players.indexGetAll('playersByTid', [PLAYER.FREE_AGENT, Infinity]);
    const closing=SeasonPages.closingRoster(players,g.season);
    const former=new Map(closing.rows.map(r=>[r[0],r[1]]));
    for (const p of players) {
        let update = false;

        // Get player stats, used for HOF calculation
        const playerStats = await idb.getCopies.playerStats({pid: p.pid});

        const age = g.season - p.born.year;
        const pot = p.ratings[p.ratings.length - 1].pot;
        const v3=Talent.active(g);
        const injRes = v3?null:p.ratings[p.ratings.length - 1].reb;
        if(v3){const nativeGames=playerStats.filter(r=>r.season===g.season).reduce((n,r)=>n+(r.gp||0),0),modularGames=modularParticipation.get(p.pid)?.size?1:0;p.studioCareer=Talent.career(p,g.season,{games:Math.max(nativeGames,modularGames)});p.studioAmbition=Talent.ambition(p);update=true;}
        // Count one completed playing season, not roster tenure or duplicate split rows.
        if (Identity.advance(p,residencyTeams.get(p.tid),playerStats,modularParticipation.get(p.pid),residencyRegions,g.season,g.residencyRequirement,g.languageLearningRequirement??2,policyEras)) update=true;

        const retirementAssessment=v3?Talent.retirementAssessment(p,g.season,p.studioCareer):null;
         if (g.retirementPlayers && Math.random() < (v3?retirementAssessment.probability:retirementProbability(age,pot,injRes))) {
             if(retirementAssessment)p.studioRetirement={version:1,year:g.season,...retirementAssessment};
             player.retire(p,playerStats,conditions);
            update=true;
        }

        // Update "free agent years" counter and retire players who have been free agents for more than one years
        if (p.tid === PLAYER.FREE_AGENT) {
            if (!v3 && g.retirementPlayers && p.yearsFreeAgent >= 2) {
				//if (g.retirementPlayers) {
					player.retire(p, playerStats, conditions);
					update = true;
				//}
            } else {
                p.yearsFreeAgent += 1;
            }
            p.contract.exp += 1;
            update = true;
        } else if (p.tid >= 0 && p.yearsFreeAgent > 0) {
            p.yearsFreeAgent = 0;
            update = true;
        }

        // Heal injures
        if (p.injury.type !== "Healthy") {
            // This doesn't use g.numGames because that would unfairly make injuries last longer if it was lower - if anything injury duration should be modulated based on that, but oh well
            if (p.injury.gamesRemaining <= 15) {
                p.injury = {type: "Healthy", gamesRemaining: 0};
            } else {
                p.injury.gamesRemaining -= 15;
            }
            update = true;
        }

        if (update) {
            await idb.cache.players.put(p);
        }
    }

    const oldRecap=(g.studioSeasonRecaps||[]).find(r=>r.year===g.season);
    const retired=new Map((oldRecap?.retired||[]).map(p=>[p.pid,p]));
    for(const p of players)if(p.retiredYear===g.season)retired.set(p.pid,SeasonPages.retiredPlayer(p,g.season,former.get(p.pid)??p.statsTids?.at(-1)));
    await league.setGameAttributes({studioSeasonClosingRoster:closing,studioSeasonRecaps:SeasonPages.upsert(g.studioSeasonRecaps,{year:g.season,retired:[...retired.values()]})});
    const releasedPlayers = await idb.cache.releasedPlayers.getAll();
    for (const rp of releasedPlayers) {
        if (rp.contract.exp <= g.season && typeof rp.rid === 'number') {
            await idb.cache.releasedPlayers.delete(rp.rid);
        }
    }

    if(g.studioCoachCareerEnabled===true&&g.studioProject?.matchEngineVersion===3)await startCoachSeason(g,idb,league,PLAYER.RETIRED,{offseason:true,notice:r=>logEvent({type:'info',text:String(r.name).replace(/[&<>]/g,'')+' was appointed head coach for the upcoming season.',showNotification:false,tids:[r.tid]},conditions)});
    await team.updateStrategies();

    // Achievements after awards
    account.checkAchievement.hardware_store(conditions);
 //   account.checkAchievement.sleeper_pick(conditions);

    if(g.studioProject?.matchEngineVersion!==3){const deltas=await season.updateOwnerMood();await genMessage(deltas);}

    // Don't redirect if we're viewing a live game now
    let url;
    if (!liveGameSim) {
        url = local.autoPlaySeasons > 0 ? undefined : helpers.leagueUrl(["history",g.season]);

////////        url = helpers.leagueUrl(["history_All_MSI"]);
//        url = helpers.leagueUrl(["history_MSI"]);
    }

    toUI(['bbgmPing', 'season'], conditions);

    return [url, ["playerMovement"]];
}

async function newPhaseDraft(conditions: Conditions) {


	console.log("newPhaseBeforeDraft: "+g.season+" "+g.seasonSplit);

    // Kill off old retired players (done here since not much else happens in this phase change, so making it a little
    // slower is fine). This assumes all killable players have no changes in the cache, which is almost certainly true,
    // but under certain rare cases could cause a minor problem.
    const promises = [];
    await idb.league.players.index('tid').iterate(PLAYER.RETIRED, (p) => {
        if (p.hasOwnProperty('diedYear') && p.diedYear) {
            return;
        }

        // Formula badly fit to http://www.ssa.gov/oact/STATS/table4c6.html
        const probDeath = 0.0001165111 * Math.exp(0.0761889274 * (g.season - p.born.year));

        if (Math.random() < probDeath) {
            p.diedYear = g.season;
            promises.push(idb.cache.players.put(p)); // Can't await here because of Firefox IndexedDB issues
        }
    });
    await Promise.all(promises);

    await draft.genOrder(conditions);

    // This is a hack to handle weird cases where already-drafted players have draft.year set to the current season, which fucks up the draft UI
    const players = await idb.cache.players.getAll();
    for (const p of players) {
        if (p.draft.year === g.season && p.tid >= 0) {
            p.draft.year -= 1;
            await idb.cache.players.put(p);
        }
    }

    return [helpers.leagueUrl(["draft"]), []];
}

async function newPhaseAfterDraft() {

	//console.log("newPhaseAfterDraft: "+g.season+" "+g.seasonSplit);

    await draft.genPicks(g.season + 4);

    return [undefined, ["playerMovement"]];
}

async function newPhaseResignPlayers(conditions: Conditions) {

	//console.log("newPhaseResignPlayers: "+g.season+" "+g.seasonSplit);

    const baseMoods = await player.genBaseMoods();

    // Re-sign players on user's team, and some AI players
    const players = await idb.cache.players.indexGetAll('playersByTid', [PLAYER.FREE_AGENT, Infinity]);
    const renewalMarket=Talent.active(g)&&!g.alwaysKeep&&local.autoPlaySeasons===0&&players.some(p=>g.userTids.includes(p.tid)&&p.contract.exp<=g.season&&Market.ovr(p)>=75)?await marketContexts(g,idb,{renewal:true}):[];
    for (const p of players) {
        if (p.contract.exp <= g.season && g.userTids.includes(p.tid) && local.autoPlaySeasons === 0) {
            const tid = p.tid;

            // Add to free agents first, to generate a contract demand, then open negotiations with player
            await player.addToFreeAgents(p, g.PHASE.RESIGN_PLAYERS, baseMoods);
            const own=renewalMarket.find(c=>c.tid===tid);
            if(own&&Market.ovr(p)>=75){p.contract.amount=Pricing.renewalAsk(p,p.contract.amount,projectedMarket(p,renewalMarket,g,own),g);await idb.cache.players.put(p);}
            const error = await contractNegotiation.create(p.pid, true, tid);
            if (error !== undefined && error) {
                logEvent({
                    type: "refuseToSign",
                    text: error,
                    pids: [p.pid],
                    tids: [tid],
                }, conditions);
            }
        }
    }

    // Set daysLeft here because this is "basically" free agency, so some functions based on daysLeft need to treat it that way (such as the trade AI being more reluctant)
    await league.setGameAttributes({daysLeft: studio.freeAgencyDays(g.studioProject, g.season, g.gameType)});

    return [helpers.leagueUrl(["negotiation"]), ["playerMovement"]];
}

async function newPhaseFreeAgency(conditions: Conditions) {

	//console.log("newPhaseFreeAgency: "+g.season+" "+g.seasonSplit);

    const teams = await idb.getCopies.teamsPlus({
        attrs: ["strategy"],
		seasonAttrs: ["hype"],
        season: g.season,
    });
    const strategies = teams.map(t => t.strategy);
	const hype = teams.map(t => t.seasonAttrs.hype);
	//console.log(strategies);
	//console.log(hype);
    // Delete all current negotiations to resign players
    await contractNegotiation.cancelAll();

    const baseMoods = await player.genBaseMoods();

    // Reset contract demands of current free agents and undrafted players
    // KeyRange only works because PLAYER.UNDRAFTED is -2 and PLAYER.FREE_AGENT is -1

    const players = await idb.cache.players.indexGetAll('playersByTid', Talent.active(g)?PLAYER.FREE_AGENT:[PLAYER.UNDRAFTED, PLAYER.FREE_AGENT]);

   // const players = await idb.cache.players.indexGetAll('playersByTid', [PLAYER.UNDRAFTED, PLAYER.FREE_AGENT]);

    for (const p of players) {
        await player.addToFreeAgents(p, g.PHASE.FREE_AGENCY, baseMoods);
    }

    // AI teams re-sign players or they become free agents
    // Run this after upding contracts for current free agents, or addToFreeAgents will be called twice for these guys
    const players2 = await idb.cache.players.indexGetAll('playersByTid', [0, Infinity]);
    const market=Talent.active(g)&&!g.alwaysKeep?await marketContexts(g,idb,{renewal:true}):[];
    const byTeam=new Map();
    for(const p of players2){if(!byTeam.has(p.tid))byTeam.set(p.tid,[]);byTeam.get(p.tid).push(p);}
    const clubs=await idb.cache.teams.getAll(),clubByTid=new Map(clubs.map(t=>[t.tid,t]));
    const hasAffiliates=clubs.some(t=>t.parentTid!=null);
    const plannedUpgradePids=new Set();
    const renewalOrder=hasAffiliates?FamilyAI.groups(clubs,[...byTeam.keys()]).flat():[...byTeam.keys()];
    for(const tid of renewalOrder){
        const roster=byTeam.get(tid)||[];
        if(g.userTids.includes(tid)&&local.autoPlaySeasons===0)continue;
        const expiring=roster.filter(p=>p.contract.exp<=g.season);
        if(!expiring.length)continue;
        const retained=roster.filter(p=>p.contract.exp>g.season);
        const [actualPayroll,contracts=[]]=await team.getPayroll(tid);
        let payroll=actualPayroll-expiring.reduce((sum,p)=>sum+p.contract.amount,0);
        const record=Talent.active(g)?await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',tid+','+g.season):null;
        const projection=Talent.active(g)?budgetProjection(g,clubByTid.get(tid),record):null;
        const budget=projection?.budget??(Talent.active(g)?clubBudget(g,clubByTid.get(tid),record):teamBudget(hype[tid],g.salaryCap,g.minContract,g.minRosterSize));
        const released=contracts.filter(c=>c.released);
        const identity=g.studioProject?.matchEngineVersion===3?organizationSettings(await idb.cache.teams.get(tid),g,clubByTid.get(clubByTid.get(tid)?.parentTid)):{};
        const club=clubByTid.get(tid),parent=club?.parentTid!=null?clubByTid.get(club.parentTid):club;
        const settings={...identity,season:g.season,strategy:parent?.strategy??strategies[tid],region:g.teamCountryCache?.[tid],minContract:g.minContract,
            family:hasAffiliates?FamilyAI.snapshot(clubs,byTeam,tid,g.season,matchReadiness):null};
        const recovery=projection?.investmentRisk?.mode==='recovery';
        const target=identity.nativeIdentity?(recovery?Math.max(5,g.minRosterSize||5):trainingTarget(settings,g.minRosterSize||6,g.maxRosterSize||10)):g.minRosterSize||5;
        const reputation=reputationScore(g,tid);
        const lifecycle=identity.nativeIdentity&&club&&club.parentTid==null&&((g.divs||[]).find(d=>d.did===club.did)?.studioTier||1)===1?Race.lifecycle(roster,g.studioCareerLedger,tid,g.season):null;
        const ownMarket=market.find(c=>c.tid===tid);
        const candidates=expiring.map(p=>{const contract=player.genContract(p);contract.amount=retentionDemand(contract.amount,reputation,g.minContract);
            if(identity.nativeIdentity&&!g.alwaysKeep&&ownMarket&&Market.ovr(p)>=75)contract.amount=Pricing.renewalAsk(p,contract.amount,projectedMarket(p,market,g,ownMarket),g);
            return {p,contract,score:retainScore(p,roster,contract.amount,settings)+Race.retentionPriority(p,lifecycle)};});
        candidates.sort((a,b)=>b.score-a.score||a.p.pid-b.p.pid);
        for(const {p,contract:ask} of candidates){
            const contract=identity.nativeIdentity&&!g.alwaysKeep?Market.retentionOffer(p,retained,ask,payroll,budget,g.minContract||15000,Math.max(5,g.minRosterSize||5)):ask;
            if(contract&&identity.mindset&&Market.ovr(p)>=75&&!g.alwaysKeep&&!recovery){const room=budget-payroll-Market.vacancyReserve(p,retained,Math.max(5,g.minRosterSize||5),g.minContract||15000);const premium=1+Math.max(0,identity.mindset.retention-1)*.12;contract.amount=Math.max(contract.amount,Math.min(g.maxContract||999000,Math.floor(room/50)*50,Math.round(contract.amount*premium/50)*50));}
            const pos=p.ratings.at(-1).pos;
            const needsRole=!retained.some(q=>q.ratings.at(-1).pos===pos);
            const prospect=identity.nativeIdentity&&retained.length<target&&(FamilyAI.priorityProspect(p,settings)||identity.developmentSlots>0&&developmentPriority(p,settings)>=12);
            const worthKeeping=needsRole||retained.length<(g.minRosterSize||5)||!recovery&&(p.value>=45||prospect);
            if(contract&&identity.nativeIdentity&&!g.alwaysKeep){const years=Market.ovr(p)>=75?Talent.preferredEliteTerm(p,g.season+1):Math.max(1,Math.min(3,contract.exp-g.season+1));const desired=identity.mindset?Math.max(1,Math.min(3,Math.round((identity.mindset.years*2+years)/3))):years;const preferred=Market.marketTerm(p,contract.amount,desired,g);const term=projection?.investmentRisk?Risk.affordableTerm({start:g.season+1,roster:retained,released,candidate:p,amount:contract.amount,years:preferred,risk:projection.investmentRisk}):preferred;contract.exp=g.season+term-1;}
            // Reserve optional renewal vacancies only after minimum role coverage and target size.
            // Each candidate can be reserved once across clubs; no guaranteed contracts are terminated.
            const independent=club&&club.parentTid==null&&!clubs.some(c=>c.parentTid===tid)&&!g.userTids.includes(tid)&&!recovery;
            const upgradeSettings={...settings,tid,minimum:Math.max(5,g.minRosterSize||5),maximum:g.maxRosterSize||10,budget,cap:Number.isFinite(g.salaryCap)?g.salaryCap:budget,maxContract:g.maxContract||999000,minContract:g.minContract||15000,upgradeWindow:true,regionalRestrictions:g.regionalRestrictions,importRestriction:regionalStarterOverride(g.studioRegionalPolicyEras,settings.region,g.season)??g.importRestriction};
            const upgrade=identity.nativeIdentity&&!g.alwaysKeep&&independent&&retained.length>=target&&contract?Replacement.renewalUpgrade({incumbent:p,retained,pool:players.filter(q=>!plannedUpgradePids.has(q.pid)),payroll,budget,cap:upgradeSettings.cap,minimum:upgradeSettings.minimum,maximum:upgradeSettings.maximum,season:g.season,quote:q=>chooseRecruit([q],retained,payroll,upgradeSettings)?.amount}):null;
            const exploring=identity.nativeIdentity&&!g.alwaysKeep&&worthKeeping&&contract&&wantsMarket(p,contract,market.find(c=>c.tid===tid),market,g);
            if(upgrade&&worthKeeping&&!exploring&&payroll+contract.amount<=budget)plannedUpgradePids.add(upgrade.pid);
            if(g.alwaysKeep||(worthKeeping&&contract&&!exploring&&!upgrade&&payroll+contract.amount<=budget&&retained.length<(g.maxRosterSize||10))){
                contract.exp+=1;
                player.setContract(p,contract,true);p.gamesUntilTradable=4;
                retained.push(p);payroll+=contract.amount;
                logEvent({type:'reSigned',text:`The <a href="${helpers.leagueUrl(['roster',g.teamAbbrevsCache[tid],g.season])}">${g.teamNamesCache[tid]}</a> re-signed <a href="${helpers.leagueUrl(['player',p.pid])}">${p.firstName} ${p.lastName}</a> for ${helpers.formatCurrency(contract.amount/1000,'K')}/year through ${contract.exp}.`,showNotification:false,pids:[p.pid],tids:[tid]},conditions);
                await idb.cache.players.put(p);
             }else {await player.addToFreeAgents(p,g.PHASE.RESIGN_PLAYERS,baseMoods);if(identity.nativeIdentity&&!g.alwaysKeep&&ownMarket&&Market.ovr(p)>=75){p.contract.amount=Pricing.renewalAsk(p,p.contract.amount,projectedMarket(p,market,g,ownMarket),g);await idb.cache.players.put(p);}if(exploring)logEvent({type:'freeAgent',text:'<a href="'+helpers.leagueUrl(['player',p.pid])+'">'+(p.firstName||'Player')+' '+(p.lastName||'')+'</a> is exploring the market after contract expiry.',showNotification:false,pids:[p.pid],tids:[tid]},conditions);}
        }
        byTeam.set(tid,retained);
    }

    if(Talent.active(g)){
        await refreshTalent(g,idb,player,league,PLAYER,'offseason');
        return [helpers.leagueUrl(['free_agents']),['playerMovement']];
    }
    // Bump up future draft classes (not simultaneous so tid updates don't cause race conditions)
    const players3 = await idb.cache.players.indexGetAll('playersByTid', PLAYER.UNDRAFTED_2);
    for (const p of players3) {
        p.tid = PLAYER.UNDRAFTED;
        p.ratings[0].fuzz /= 2;
        await idb.cache.players.put(p);
    }
    const players4 = await idb.cache.players.indexGetAll('playersByTid', PLAYER.UNDRAFTED_3);
    for (const p of players4) {
        p.tid = PLAYER.UNDRAFTED_2;
        p.ratings[0].fuzz /= 2;
        await idb.cache.players.put(p);
    }
    idb.cache.markDirtyIndexes('players');


         //  }).then(function () {
 //           return tx.complete().then(function () {
                // Create new draft class for 3 years in the future
                //return draft.genPlayers(null, g.PLAYER.UNDRAFTED_3);
//				return dao.champions.getAll({ot: ot}),
	//	console.log("GOT HERE");
			//	return dao.champions.getAll({
				//			ot: tx
					//	}).then(function (c) {
							//	console.log("GOT HERE");
						//	return dao.championPatch.getAll({
								//		ot: tx
								//	}).then(function (cp) {
									//		console.log("GOT HERE");

									//console.log(c.length);
									//console.log(cp.length);
								//	console.log(_.size(c));
								//	console.log(_.size(cpSorted));
								//const leagues = await idb.meta.leagues.getAll();
									//await idb.cache.awards.getAll()
	const  c = await idb.cache.champions.getAll();
	const cp = await idb.cache.championPatch.getAll();
//console.log("Champion free agency");
//console.log(c);

	var i,j;
	var cpSorted;
	var topADC,topMID,topJGL,topTOP,topSUP;

	cpSorted = [];

	for (i = 0; i < _.size(cp); i++) {
		cpSorted.push({"champion": cp[i].champion,"cpid": cp[i].cpid,"rank": cp[i].rank,"role": cp[i].role});
	}

	cpSorted.sort(function (a, b) { return a.rank - b.rank; });


	topADC = [];
	topMID = [];
	topJGL = [];
	topTOP = [];
	topSUP = [];
//	console.log(cpSorted);
	for (i = 0; i < _.size(cpSorted); i++) {
		if ((cpSorted[i].role == "ADC") && (topADC.length < 5) ) {
	//	   console.log(_.size(c));
			for (j = 0; j < _.size(c); j++) {
				if (c[j].name == cpSorted[i].champion) {
					topADC.push(c[j].hid);
					j = _.size(c);
				}
			}
		}
		if ((cpSorted[i].role == "MID") && (topMID.length < 5) ) {
//				  topMID.push(cpSorted[i].cpid);
			for (j = 0; j < _.size(c); j++) {
				if (c[j].name == cpSorted[i].champion) {
					topMID.push(c[j].hid);
					j = _.size(c);
				}
			}
		}
		if ((cpSorted[i].role == "JGL") && (topJGL.length < 5) ) {
//				  topJGL.push(cpSorted[i].cpid);
			for (j = 0; j < _.size(c); j++) {
				if (c[j].name == cpSorted[i].champion) {
					topJGL.push(c[j].hid);
					j = _.size(c);
				}
			}
		}
		if ((cpSorted[i].role == "TOP") && (topTOP.length < 5) ) {
//				  topTOP.push(cpSorted[i].cpid);
			for (j = 0; j < _.size(c); j++) {
				if (c[j].name == cpSorted[i].champion) {
					topTOP.push(c[j].hid);
					j = _.size(c);
				}
			}
		}
		if ((cpSorted[i].role == "SUP") && (topSUP.length < 5) ) {
//				  topSUP.push(cpSorted[i].cpid);
			for (j = 0; j < _.size(c); j++) {
				if (c[j].name == cpSorted[i].champion) {
					topSUP.push(c[j].hid);
					j = _.size(c);
				}
			}

		}

	}

    await draft.genPlayers(PLAYER.UNDRAFTED_3,null,null,false,c,topADC,topMID,topJGL,topTOP,topSUP);

    return [helpers.leagueUrl(["free_agents"]), ["playerMovement"]];
}

async function newPhaseFantasyDraft(conditions: Conditions, position: number) {

	console.log("newPhaseFantasyDraft: "+g.season+" "+g.seasonSplit);

    await contractNegotiation.cancelAll();
    await draft.genOrderFantasy(position);
    await league.setGameAttributes({nextPhase: g.phase});
    await idb.cache.releasedPlayers.clear();

    // Protect draft prospects from being included in this
    const playersUndrafted = await idb.cache.players.indexGetAll('playersByTid', PLAYER.UNDRAFTED);
    for (const p of playersUndrafted) {
        p.tid = PLAYER.UNDRAFTED_FANTASY_TEMP;
        await idb.cache.players.put(p);
    }

    // Make all players draftable
    const players = await idb.cache.players.indexGetAll('playersByTid', [PLAYER.FREE_AGENT, Infinity]);
    for (const p of players) {
        p.tid = PLAYER.UNDRAFTED;
        await idb.cache.players.put(p);
    }

    idb.cache.markDirtyIndexes('players');

    return [helpers.leagueUrl(["draft"]), ["playerMovement"]];
}

/**
 * Set a new phase of the game.
 *
 * @memberOf core.phase
 * @param {number} phase Numeric phase ID. This should always be one of the PHASE.* variables defined in globals.js.
 * @param {} extra Parameter containing extra info to be passed to phase changing function. Currently only used for newPhaseFantasyDraft.
 * @return {Promise}
 */
async function newPhase(phase: Phase, conditions: Conditions, extra?: any) {
    // Prevent at least some cases of code running twice

	//console.log("newPhase: "+phase+" "+g.phase);

    if (phase === g.phase) {
        return;
    }

	//console.log("newPhase: "+phase+" "+g.phase);
console.log(g.confs);
    const phaseChangeInfo = {
        [g.PHASE.PRESEASON]: {
            func: newPhasePreseason,
        },
        [g.PHASE.REGULAR_SEASON]: {
            func: newPhaseRegularSeason,
        },
        [g.PHASE.MSI]: {
            func: newPhaseMSI,
        },
        [g.PHASE.MIDSEASON]: {
            func: newPhaseMidseason,
        },
        [g.PHASE.SECOND_HALF]: {
            func: newPhaseSecondHalf,
        },
        [g.PHASE.PLAYOFFS]: {
            func: newPhasePlayoffs,
        },
        [g.PHASE.BEFORE_DRAFT]: {
            func: newPhaseBeforeDraft,
    /*    },
        [g.PHASE.DRAFT]: {
            func: newPhaseDraft,
        },
        [g.PHASE.AFTER_DRAFT]: {
            func: newPhaseAfterDraft,*/
        },
        [g.PHASE.RESIGN_PLAYERS]: {
            func: newPhaseResignPlayers,
        },
        [g.PHASE.FREE_AGENCY]: {
            func: newPhaseFreeAgency,
        },
        [g.PHASE.FANTASY_DRAFT]: {
            func: newPhaseFantasyDraft,
        },
    };

	//console.log(phaseChangeInfo);

    if (lock.get('newPhase')) {
        logEvent({
            type: 'error',
            text: 'Phase change already in progress.',
            saveToDb: false,
        }, conditions);
    } else {
			//	console.log("phase change");
        try {
            console.info(`[Reborn phase] START ${g.season} ${g.seasonSplit}: ${g.phase} -> ${phase}`);
            lock.set('newPhase', true);
            await updateStatus('Processing...');
            await updatePlayMenu();

            if (phaseChangeInfo.hasOwnProperty(phase)) {

			//console.log(phase);
			//	console.log(phaseChangeInfo[phase]);
			//	console.log(phaseChangeInfo[phase].name);

                const result = await phaseChangeInfo[phase].func(conditions, extra);

			//	console.log("phase change");
			//	console.log(result);
                if (result && result.length === 2) {
                    const [url, updateEvents] = result;
                    await finalize(phase, url, updateEvents, conditions);
                    console.info(`[Reborn phase] COMPLETE ${g.season} ${g.seasonSplit} phase ${phase}`);
                } else {
                    throw new Error(`Invalid result from phase change: ${JSON.stringify(result)}`);
                }
            } else {
                throw new Error(`Unknown phase number ${phase}`);
            }
        } catch (err) {
            local.autoPlaySeasons = 0;
            lock.set('newPhase', false);
            await updateStatus('Phase change failed — see console');
            await updatePlayMenu();

            const detail=String(err?.message||err).slice(0,400).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
            logEvent({
                type: 'error',
                text: `Phase change failed (${g.season} ${g.seasonSplit}, ${g.phase} → ${phase}): ${detail}. <a href="/debugging">Troubleshooting guide</a>`,
                saveToDb: false,
                persistent: true,
            }, conditions);

            console.error(`[Reborn phase] FAILED ${g.season} ${g.seasonSplit} -> ${phase}`,err);
        }
    }
}

export default {
    // eslint-disable-next-line import/prefer-default-export
    newPhase,
};
