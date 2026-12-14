import {sampleFinance} from './sustainableFinance.mjs';
import Health from '../../common/playerHealth.cjs';
import {applyMatchdayHealth} from './playerHealth.mjs';
import {nextRegularPhase} from './modularLifecycle.mjs';
// @flow

import {reputationScore,commercialRevenue,attendanceWithReputation} from '../../common/competitiveEconomy.mjs';
import * as studioCup from './studioCup.mjs';
import RepresentativeEvents from '../../common/representativeEvents.cjs';
import {advanceModularWorldCup} from './representativeMatches.mjs';
import Studio from '../../../editor/engine.js';
import Abilities from '../../common/esportsAttributes.cjs';
import Playstyle from '../../common/playerPlaystyle.cjs';
import Development from '../../common/developmentSlots.cjs';
import Provenance from '../../common/developmentProvenance.cjs';
import {createTarget,targetReached} from './simulationTarget.mjs';
import {createFastPool} from './fastSim.mjs';
import {makeJob, runSimulationBatch} from './simBatch.mjs';
import {BUILD_ID,engineVersion as requestedEngineVersion,assertMatchBatch} from '../../common/runtimeBuild.mjs';
import {matchesPair, validateUniqueRound} from './tournamentDraw.mjs';
import {compactDraft} from './fastData.mjs';
import Coaching from '../../common/coachingPlan.cjs';
import {recordBatch} from './simMetrics.mjs';
import {COMPOSITE_WEIGHTS, PHASE, PLAYER, g, helpers} from '../../common';
import {draft, champion, finances, freeAgents, league, phase, player, season, team, trade} from '../core';
import {idb} from '../db';
import {local, lock, logEvent, random, toUI, updatePhase, updatePlayMenu, updateStatus} from '../util';
import type {Conditions, GameResults} from '../../common/types';

async function writeTeamStats(results: GameResults) {
    let att = 0;
    let reportedAtt = 0;
    let ticketPrice = 0;
	var playoffsOO = 0;

	if (g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI) {
		playoffsOO = 1;
	}

    for (const t1 of [0, 1]) {
        const t2 = t1 === 1 ? 0 : 1;


		//console.log(results);
		//console.log(results.team[t1].id);
		//console.log(results.team[0].id);
		//console.log(results.team[1].id);
        const payroll = (await team.getPayroll(results.team[t1].id))[0];
        const [t, teamSeasons, teamStats] = await Promise.all([
            idb.cache.teams.get(results.team[t1].id),
            idb.cache.teamSeasons.indexGetAll('teamSeasonsByTidSeason', [`${results.team[t1].id},${g.season - 2}`, `${results.team[t1].id},${g.season}`]),
            idb.cache.teamStats.indexGet('teamStatsByPlayoffsTid', `${playoffsOO},${results.team[t1].id}`),

//            idb.cache.teamStats.indexGet('teamStatsByPlayoffsTid', `${g.phase === g.PHASE.PLAYOFFS ? 1 : 0},${results.team[t1].id}`),
        ]);

	//	console.log(payroll);
		//console.log(t);
		//console.log(teamSeasons);
		//console.log(teamStats);
// add playoff stats row if missing?
	// this works, but better to find core issue
      /*  if (teamStats == undefined) {
			// usually playoffs, so keep true
		await idb.cache.teamStats.add(team.genStatsRow(results.team[t1].id, true));
		 [t, teamSeasons, teamStats] = await Promise.all([
            idb.cache.teams.get(results.team[t1].id),
            idb.cache.teamSeasons.indexGetAll('teamSeasonsByTidSeason', [`${results.team[t1].id},${g.season - 2}`, `${results.team[t1].id},${g.season}`]),
            idb.cache.teamStats.indexGet('teamStatsByPlayoffsTid', `${playoffsOO},${results.team[t1].id}`),

//            idb.cache.teamStats.indexGet('teamStatsByPlayoffsTid', `${g.phase === g.PHASE.PLAYOFFS ? 1 : 0},${results.team[t1].id}`),
        ]);
		}*/

        const teamSeason = teamSeasons[teamSeasons.length - 1];
        const won = results.team[t1].stat.pts > results.team[t2].stat.pts;
        const reputation = reputationScore(g,results.team[t1].id);

	//	console.log(results);

        // Attendance - base calculation now, which is used for other revenue estimates
        if (t1 === 0) { // Base on home team
//			att = 12000 + (Math.pow(teamSeason.hype, 10)) * 75000 ;
            att = 12000 +  (teamSeason.hype ** 10) * 75000 ;  // Base attendance - between 2% and 0.2% of the region
//            att = 10000 + (0.1 + 0.9 * (teamSeason.hype ** 2)) * teamSeason.pop * 1000000 * 0.01;  // Base attendance - between 2% and 0.2% of the region
			if (g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI) {
                att *= 1.5;  // Playoff bonus
            }
		//	console.log(t);
		//	console.log(t.budget);
		//	console.log(t.budget.ticketPrice);
            ticketPrice = t.budget.ticketPrice.amount;
        }

		var numGames;

		numGames = 18+1;
	//	console.log(t.cid)
		//console.log(t.cidStart)

		if ((g.gameType == 0) || (g.gameType == 2)){
		   numGames = 18+1;
		} else if (g.gameType == 1){
			if (t.cid == 0) {
				numGames = 18+1;
			} else if (t.cid == 1) {
				numGames = 20+1;
			} else {
				numGames = 26+1;
			}
		} else if (g.gameType == 3) {
		   numGames = 22+1;
		} else if (g.gameType == 4) {
		   numGames = 14+1;
		} else if (g.gameType == 5 || g.gameType == 6 || g.gameType == 7) {
			let multiplier = 1;
			if (g.gameType == 7) {
				multiplier = 3;
			}
			if (t.cid == 0*multiplier) {
				numGames = 18+1;
			} else if (t.cid == 1*multiplier) {
				numGames = 18+1;
			} else if (t.cid == 2*multiplier) {
				numGames = 18+1;
			} else if (t.cid == 3*multiplier) {
				numGames = 22+1;
			} else if (t.cid == 4*multiplier) {
				numGames = 14+1;
			} else if (t.cid == 5*multiplier) {
				numGames = 12+1;
			} else {
				numGames = 22+1;
			}
		} else {
		   numGames = 10;
		}

		// need to double games to account for splits
		if (g.studioProject?.yearDriven ? g.bothSplits : g.gameType >= 6) {
			numGames *= 2;
		}

        // Some things are only paid for regular season games.
        let salaryPaid = 0;
        let scoutingPaid = 0;
        let coachingPaid = 0;
        let healthPaid = 0;
        let facilitiesPaid = 0;
        let merchRevenue = 0;
        let sponsorRevenue = 0;
        let nationalTvRevenue = 0;
        let localTvRevenue = 0;

		let revenueBoost = 1.00;
/*		if (teamSeason.hype > .9) {
		  revenueBoost = (teamSeason.hype-.9)*2
		} else if (teamSeason.hype < .5) {
		  revenueBoost = (teamSeason.hype+.5);
		}*/
	//	console.log(teamSeason.hype);
		if (g.gameType == 1) {
			if (teamSeason.hype>.75) {
				revenueBoost = 3.0;
			} else if (teamSeason.hype>.50) {
				revenueBoost = 2.0;
			} else {
				revenueBoost = 1.50;
			}
		} else if (g.gameType == 4) {
			if (teamSeason.hype>.75) {
				revenueBoost = 3.0;
			} else if (teamSeason.hype>.50) {
				revenueBoost = 2.0;
			} else {
				revenueBoost = 1.5;
			}
		} else if (g.gameType >= 5) {
			if (teamSeason.hype>.75) {
				revenueBoost = 3.0;
			} else if (teamSeason.hype>.50) {
				revenueBoost = 2.0;
			} else {
				revenueBoost = 1.50;
			}
		} else  {
			if (teamSeason.hype>.75) {
				revenueBoost = 3.0;
			} else if (teamSeason.hype>.50) {
				revenueBoost = 2.0;
			} else {
				revenueBoost = 1.50;
			}
		/*} else {
			if (teamSeason.hype>.75) {
				revenueBoost = 3.0;
			} else if (teamSeason.hype>.50) {
				revenueBoost = 2.0;
			} else if (teamSeason.hype>.25) {
				revenueBoost = 1.5;
			} else {
				revenueBoost = 1.0;
			}*/
		}
	//	console.log(revenueBoost);
        if (g.phase !== g.PHASE.PLAYOFFS && g.phase !== g.PHASE.MSI) {
            // All in [thousands of dollars]
			salaryPaid = Number(payroll) / numGames;
			scoutingPaid = t.budget.scouting.amount / numGames;
			coachingPaid = t.budget.coaching.amount / numGames;
//                    healthPaid = t.budget.health.amount / 30;
			healthPaid = 0;
			facilitiesPaid = t.budget.facilities.amount / numGames;
//                    merchRevenue = att*.55*revenueBoost  ;
			merchRevenue = att*.30*revenueBoost*18/numGames  ;
			//console.log(merchRevenue);
			if (merchRevenue > 25000000) {
				merchRevenue = 25000000;
			}
//                  sponsorRevenue =  att*1.7*revenueBoost ;
			sponsorRevenue =  att*1.0*revenueBoost*18/numGames ;
			if (sponsorRevenue > 6000000) {
				sponsorRevenue = 6000000;
			}
			nationalTvRevenue = 0;
			localTvRevenue = 0;
			if (localTvRevenue > 1200) {
				localTvRevenue = 1200;
			}
        }

        // Annual V3 plans are booked once, independent of split/map count. Existing midseason saves keep legacy accounting.
        if(teamSeason.studioFinance?.version===1){salaryPaid=0;scoutingPaid=0;coachingPaid=0;healthPaid=0;facilitiesPaid=0;merchRevenue=0;sponsorRevenue=0;localTvRevenue=0;nationalTvRevenue=0;}
        else if(g.studioProject?.matchEngineVersion===3&&g.phase!==g.PHASE.PLAYOFFS&&g.phase!==g.PHASE.MSI)healthPaid=(t.budget.health?.amount||0)/numGames;
        // Reputation boosts each club's own existing commercial revenue, within existing caps.
        const commercial = commercialRevenue(sponsorRevenue,merchRevenue,reputation);
        sponsorRevenue = commercial.sponsor;
        merchRevenue = commercial.merch;
        if (commercial.bonus > 0) teamSeason.studioCommercialBonus = (teamSeason.studioCommercialBonus || 0) + commercial.bonus;

        // Attendance - final estimate
        if (t1 === 0) { // Base on home team
            att = random.gauss(att, 1000);
        //    att *= 45 / ((g.salaryCap / 90000) * ticketPrice);  // Attendance depends on ticket price. Not sure if this formula is reasonable.
         //   att *= 1 + 0.075 * (g.numTeams - finances.getRankLastThree(teamSeasons, "expenses", "facilities")) / (g.numTeams - 1);  // Attendance depends on facilities. Not sure if this formula is reasonable.
            if (att > 75000) {
                att = 75000;
            } else if (att < 0) {
                att = 0;
            }
            att = Math.round(att);
            // Keep baseline attendance for the away club's legacy revenue formula.
            reportedAtt = Math.min(75000,Math.round(attendanceWithReputation(att,reputation)));
        }




        // This doesn't really make sense
        const ticketRevenue = 0; // [thousands of dollars]
//        const ticketRevenue = ticketPrice * att / 1000;  // [thousands of dollars]

        // Hype - relative to the expectations of prior seasons
        if (teamSeason.gp > 5 && g.phase !== g.PHASE.PLAYOFFS && g.phase !== g.PHASE.MSI) {
			let winpHurdle, winpDivisor;

			winpHurdle = .55;
			winpDivisor = 1.00;
			if (g.gameType == 1 ||  g.gameType == 7) {
			  if (t.cid == 0) {
					winpHurdle = .55
			  } else if (t.cid == 1) {
					winpHurdle = .75
					winpDivisor = 1.5;
			  } else {
					winpHurdle = 1.00
					winpDivisor = 2;
			  }
			}



            let winp = teamSeason.won / (teamSeason.won + teamSeason.lost);
            let winpOld = 0;
            // Avg winning percentage of last 0-2 seasons (as available)
            for (let i = 0; i < teamSeasons.length - 2; i++) {
                winpOld += teamSeasons[i].won / (teamSeasons[i].won + teamSeasons[i].lost);
            }

            if (teamSeasons.length > 1) {
                winpOld /= teamSeasons.length - 1;
            } else {
                winpOld = 0.5; // Default for new games
            }

            // It should never happen, but winp and winpOld sometimes turn up as NaN due to a duplicate season entry or the user skipping seasons
            if (isNaN(winp)) {
                winp = 0;
            }
            if (isNaN(winpOld)) {
                winpOld = 0;
            }

//            teamSeason.hype = teamSeason.hype + 0.01 * (winp - 0.55) + 0.015 * (winp - winpOld);
			//console.log(teamSeason.hype);
			//console.log(1-(1/(numGames-5)));
			teamSeason.hype *= 1-(1/(numGames-5));
			//console.log(teamSeason.hype);
			//console.log(winp/(numGames-5));
			teamSeason.hype += winp/(numGames-5);
			//console.log(teamSeason.hype);
            if (teamSeason.hype > 1) {
                teamSeason.hype = 1;
            } else if (teamSeason.hype < 0) {
                teamSeason.hype = 0;
            }
        }

        const revenue = merchRevenue + sponsorRevenue + nationalTvRevenue + localTvRevenue + ticketRevenue;
//        const expenses = salaryPaid + scoutingPaid + coachingPaid + healthPaid + facilitiesPaid;
        const expenses = salaryPaid + scoutingPaid + coachingPaid + healthPaid + facilitiesPaid;
        teamSeason.cash += revenue - expenses;
        if (t1 === 0) {
            // Only home team gets attendance...
            teamSeason.att += reportedAtt;

            // This is only used for attendance tracking
            if (!teamSeason.hasOwnProperty("gpHome")) { teamSeason.gpHome = Math.round(teamSeason.gp / 2); } // See also team.js and teamFinances.js
            teamSeason.gpHome += 1;
        }
        teamSeason.gp += 1;
        teamSeason.revenues.merch.amount += merchRevenue;
        teamSeason.revenues.sponsor.amount += sponsorRevenue;
        teamSeason.revenues.nationalTv.amount += nationalTvRevenue;
        teamSeason.revenues.localTv.amount += localTvRevenue;
        teamSeason.revenues.ticket.amount += ticketRevenue;
        teamSeason.expenses.salary.amount += salaryPaid;
        teamSeason.expenses.scouting.amount += scoutingPaid;
        teamSeason.expenses.coaching.amount += coachingPaid;
        teamSeason.expenses.health.amount += healthPaid;
        teamSeason.expenses.facilities.amount += facilitiesPaid;

        //const keys = ['min', 'fg', 'fga', 'fgAtRim', 'fgaAtRim', 'fgLowPost', 'fgaLowPost', 'fgMidRange', 'fgaMidRange', 'tp', 'tpa', 'ft', 'fta', 'orb', 'drb', 'ast', 'tov', 'stl', 'blk', 'pf', 'pts'];
		const keys = [ 'trb','fg', 'fga','fgp', 'fgAtRim', 'fgaAtRim', 'fgpAtRim', 'fgLowPost', 'fgaLowPost', 'fgMidRange', 'fgaMidRange', 'tp', 'tpa', 'ft', 'fta', 'orb', 'drb', 'ast', 'tov', 'stl', 'blk', 'pf', 'pts','oppJM','oppInh','oppTw','scTwr','scKills',
				'grExpTwr',
				'grExpKills',
				'grGldTwr',
				'grGldKills',
				'tmBuffTwr',
				'tmBuffKills',
				'tmBAdjTwr',
				'tmBAdjKills',
				'TPTwr',
				'TPKills',
				'TwTwr',
				'TwKills',
				'CKTwr',
				'CKKills',
				'CSTwr',
				'CSKills',
				'AgTwr',
				'AgKills',
				'ChmpnTwr',
				'ChmpnKills',
				'riftKills',
				'riftAssists',
				'firstBlood',
				];
				//console.log("teamStats");
				//console.log(teamStats);
	//			console.log("results.team[t1].stat[keys[i]]");
	//console.log(results.team[0].id+" "+results.team[1].id);
	//console.log(results.team[t1]);
	//console.log(teamStats);
	//console.log(t1);
	//console.log(keys);
//console.log(results);
//console.log(t1);
//console.log(results.team[t1]);
//console.log(teamStats);
        for (let i = 0; i < keys.length; i++) {
	//console.log(results.team[t1].id+" "+i+" "+keys[i]);
	//console.log(results.team[t1].stat[keys[i]]);
	//console.log(teamStats);
	//console.log(teamStats[keys[i]]);
		//	console.log(i);
			//console.log(keys[i]);
				//console.log(results.team[t1].stat[keys[i]]);
				//console.log(teamStats[keys[i]]);
			if (keys[i] == 'trb') {
			//	console.log(t1);
			//	console.log(keys[i]);
				//console.log(results.team[t1].id); // 121 turks
				//console.log(results.team[t1].stat[keys[i]]);
//console.log(teamStats);
				if (teamStats == undefined) {
					throw new Error('teamStats undefined');
				}
				//console.log(teamStats.tid);
				//console.log(teamStats.trb);
				//console.log(teamStats[keys[i]]);
			}
// if trb is not found, stat row doesn't exist for that team? can happen for teams that don't play games the first week of playoffs

            teamStats[keys[i]] = (Number(teamStats[keys[i]]) || 0) + (Number(results.team[t1].stat[keys[i]]) || 0);
			if (keys[i] == 'trb') {
		//		console.log(t1);
			//	console.log(keys[i]);
				//console.log(results.team[t1].stat[keys[i]]);
				//console.log(teamStats[keys[i]]);
				//console.log("DONE");

			}
			if (keys[i] == 'fgp') {
			//	console.log(results.team[t1].stat[keys[i]]);
			//	console.log(teamStats[keys[i]]);
			}
        }
        //teamStats.gp += 1;
        //teamStats.trb += results.team[t1].stat.orb + results.team[t1].stat.drb;
        //teamStats.oppPts += results.team[t2].stat.pts;
        //teamStats.ba += results.team[t2].stat.blk;

		teamStats.gp += 1;
		teamStats.min += results.team[t1].stat.min/5;
	  //  teamStats.trb += results.team[t1].stat.orb + results.team[t1].stat.drb;
		teamStats.oppPts += results.team[t2].stat.pts;

        if (teamSeason.lastTen.length === 5 && g.phase !== g.PHASE.PLAYOFFS  && g.phase !== g.PHASE.MSI) {
            teamSeason.lastTen.pop();
        }

        if (won && g.phase !== g.PHASE.PLAYOFFS  && g.phase !== g.PHASE.MSI) {
            teamSeason.won += 1;
			if(g.seasonSplit==="Winter"){teamSeason.wonWinter=(teamSeason.wonWinter||0)+1;} else if (g.seasonSplit == "Spring") {
				teamSeason.wonSpring += 1;
			} else {
				teamSeason.wonSummer += 1;
			}

            if (results.team[0].did === results.team[1].did) {
                teamSeason.wonDiv += 1;
            }
            if (results.team[0].cid === results.team[1].cid) {
                teamSeason.wonConf += 1;
            }

            if (t1 === 0) {
                teamSeason.wonHome += 1;
            } else {
                teamSeason.wonAway += 1;
            }

            teamSeason.lastTen.unshift(1);

            if (teamSeason.streak >= 0) {
                teamSeason.streak += 1;
            } else {
                teamSeason.streak = 1;
            }
        } else if (g.phase !== g.PHASE.PLAYOFFS  && g.phase !== g.PHASE.MSI) {
            teamSeason.lost += 1;
			if(g.seasonSplit==="Winter"){teamSeason.lostWinter=(teamSeason.lostWinter||0)+1;} else if (g.seasonSplit == "Spring") {
				teamSeason.lostSpring += 1;
			} else {
				teamSeason.lostSummer += 1;
			}
            if (results.team[0].did === results.team[1].did) {
                teamSeason.lostDiv += 1;
            }
            if (results.team[0].cid === results.team[1].cid) {
                teamSeason.lostConf += 1;
            }

            if (t1 === 0) {
                teamSeason.lostHome += 1;
            } else {
                teamSeason.lostAway += 1;
            }

            teamSeason.lastTen.unshift(0);

            if (teamSeason.streak <= 0) {
                teamSeason.streak -= 1;
            } else {
                teamSeason.streak = -1;
            }
        }

        await idb.cache.teams.put(t);
        await idb.cache.teamSeasons.putStats(teamSeason);
        await idb.cache.teamStats.putStats(teamStats);
    }

    return reportedAtt;
}

async function writePlayerStats(results: GameResults, conditions: Conditions) {
    await Promise.all(results.team.map(t => Promise.all(t.player.map(async (p) => {
        // Only need to write stats if player got minutes
        if (p.stat.min === 0) {
            return;
        }

        const promises = [];

	//	console.log(p);
        promises.push(player.checkStatisticalFeat(p.id, t.id, p, results, conditions));

        var  ps = await idb.cache.playerStats.indexGet('playerStatsByPid', p.id);

	//	console.log(p);
	//	console.log(ps);
	//let undrafted = await idb.cache.champions.getAll();
	//console.log(undrafted);
	//throw new Error("Something went badly wrong!");
//		const championPatch = await idb.cache.championPatch.getAll();
	//	console.log(p.stat.cpid);
		const championPatch = await idb.cache.championPatch.get(p.stat.cpid);		//cpid, from player champion played
	//	console.log(championPatch);
				// use this format, need to know champion id, then just add to that along with player
                //const t = await idb.cache.teams.get(tid2);
                //await idb.cache.teams.put(t);

        // Since index is not on playoffs, manually check
		//console.log(ps);
		//console.log(ps.playoffs+" "+g.phase+" "+g.PHASE.PLAYOFFS+" "+g.PHASE.MSI);
			//console.log(g.phase);
			//console.log(p);
		//	console.log(ps);		// split, playoffs, tid, pid, season
        if (!ps) throw Error(`Missing stats row for player ${p.id}`);
        if (!Array.isArray(ps.championStats)) ps.championStats = [];

	//	if (ps.playoffs == undefined) {
	//		console.log(ps);
	//	}
      /*  if (ps.playoffs !== (g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI)) {
		//console.log(ps.playoffs+" "+g.phase+" "+g.PHASE.PLAYOFFS+" "+g.PHASE.MSI);
			console.log(t.id);

			console.log(p);
//			console.log(p.tid);
	//		console.log(ps.playoffs);
		//	console.log(g.phase);
			//console.log(g.PHASE.PLAYOFFS);
			//console.log(g.PHASE.MSI);
			p.tid = t.id;
			await player.addStatsRow(p, true);
			ps = await idb.cache.playerStats.indexGet('playerStatsByPid', p.id);


        }*/
       if (ps.playoffs !== (g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI)) {
		//console.log(ps.playoffs+" "+g.phase+" "+g.PHASE.PLAYOFFS+" "+g.PHASE.MSI);
	//		console.log(t.id);

	//		console.log(p);

			// if row not created above then throw the error message'
            throw new Error(`Missing playoff stats for player ${p.id}`);
        }
        // Update stats
     //   const keys = ['gs', 'min', 'fg', 'fga', 'fgAtRim', 'fgaAtRim', 'fgLowPost', 'fgaLowPost', 'fgMidRange', 'fgaMidRange', 'tp', 'tpa', 'ft', 'fta', 'pm', 'orb', 'drb', 'ast', 'tov', 'stl', 'blk', 'ba', 'pf', 'pts'];

		const keys = ['gs', 'min','trb', 'fg', 'fga','fgp', 'fgAtRim', 'fgaAtRim', 'fgpAtRim', 'fgLowPost', 'fgaLowPost', 'fgMidRange', 'fgaMidRange', 'tp', 'tpa', 'ft', 'fta', 'orb', 'drb', 'ast', 'tov', 'stl', 'blk', 'pf', 'pts','oppJM','oppInh','oppTw','champPicked', 'cpid','scTwr','scKills',
		'grExpTwr',
		'grExpKills',
		'grGldTwr',
		'grGldKills',
		'tmBuffTwr',
		'tmBuffKills',
		'tmBAdjTwr',
		'tmBAdjKills',
		'TPTwr',
		'TPKills',
		'TwTwr',
		'TwKills',
		'CKTwr',
		'CKKills',
		'CSTwr',
		'CSKills',
		'AgTwr',
		'AgKills',
		'ChmpnTwr',
		'ChmpnKills',
		'riftKills',
		'riftAssists',
		'firstBlood',
		];


        for (let i = 0; i < keys.length; i++) {
			if (keys[i] ==  "champPicked" || keys[i] ==  "cpid" ) {
				ps[keys[i]] = p.stat[keys[i]];
			} else {
				ps[keys[i]] = (Number(ps[keys[i]]) || 0) + (Number(p.stat[keys[i]]) || 0);
			}
        }
        ps.gp += 1; // Already checked for non-zero minutes played above
   //     ps.trb += p.stat.orb + p.stat.drb;
		let psChamp = {};

		psChamp.gp = 1;
		psChamp.fg = p.stat.fg;
		psChamp.min = p.stat.min;
		psChamp.fga = p.stat.fga;
		psChamp.fgp = p.stat.fgp;
		psChamp.tp = p.stat.tp;
		psChamp.role = p.posPlayed || p.pos;
		psChamp.cpid = ps.cpid;
		psChamp.champPicked = ps.champPicked;

	//	if (psChamp.champPicked == "Kai'Sa" || psChamp.champPicked == "Pyke") {
	//		console.log(psChamp.champPicked+" "+psChamp.role);
	//		console.log(championPatch);
	//	}
	//	console.log(p);
	//	console.log(ps);
	//	console.log(psChamp);
	//	console.log(championPatch);
		//console.log(ps.championStats);
		const [tw, tl] = results.team[0].stat.pts > results.team[1].stat.pts ? [0, 1] : [1, 0];
		if (t.id == results.team[tw].id) {
			psChamp.won = 1;
		} else {
			psChamp.won = 0;
		}


		//console.log(ps.championStats.length);

		if (ps.championStats.length == 0) {
			ps.championStats.push(psChamp);
		} else {
			let i;
			for (i = 0; i < ps.championStats.length; i++) {
//				if (ps.championStats[i].champPicked ==  psChamp.champPicked && psChamp.role == ps.championStats[i].role) {
				if (ps.championStats[i].champPicked == psChamp.champPicked && ps.championStats[i].role == psChamp.role && ps.championStats[i].cpid == psChamp.cpid ) {
					ps.championStats[i].gp += 1;
					ps.championStats[i].fg += p.stat.fg;
					ps.championStats[i].min += p.stat.min;
					ps.championStats[i].fga += p.stat.fga;
					ps.championStats[i].fgp += p.stat.fgp;
					ps.championStats[i].tp += p.stat.tp;
					ps.championStats[i].won += psChamp.won;
					i = ps.championStats.length+1;
				}
			}
			if (i < ps.championStats.length+1 ) {
				ps.championStats.push(psChamp);
			}
		}

		// use 0 as cpid for all champion for that game
	//	console.log(championPatch);
		//console.log(championPatch.gp);
		championPatch.gp = (Number(championPatch.gp) || 0) + 1;
		championPatch.fg = (Number(championPatch.fg) || 0) + p.stat.fg;
		championPatch.min = (Number(championPatch.min) || 0) + p.stat.min;
		championPatch.fga = (Number(championPatch.fga) || 0) + p.stat.fga;
		championPatch.fgp = (Number(championPatch.fgp) || 0) + p.stat.fgp;
	//	console.log(championPatch.tp+" "+p.stat.tp);
		championPatch.tp = (Number(championPatch.tp) || 0) + p.stat.tp;
	//	console.log(championPatch.tp);
		championPatch.won = (Number(championPatch.won) || 0) + psChamp.won;

		//console.log(psChamp);
	//	console.log(championPatch);

//        await idb.cache.championPatch.put(psChamp);
        await idb.cache.championPatch.put(championPatch);
        await idb.cache.playerStats.putStats(ps);

        const injuredThisGame = p.injured && p.injury.type === "Healthy";

        // Only update player object (values and injuries) every 10 regular season games or on injury
        if ((ps.gp % 10 === 0 && g.phase !== g.PHASE.PLAYOFFS  && g.phase !== g.PHASE.MSI) || injuredThisGame) {
            const p2 = await idb.cache.players.get(p.id);

            // Injury crap - assign injury type if player does not already have an injury in the database
            let biggestRatingsLoss;
            if (injuredThisGame) {
                p2.injury = player.injury(t.healthRank);
                p.injury = helpers.deepCopy(p2.injury); // So it gets written to box score
                logEvent({
                    type: "injured",
                    text: `<a href="${helpers.leagueUrl(["player", p2.pid])}">${p2.firstName} ${p2.userID} ${p2.lastName}</a> was injured! (${p2.injury.type}, out for ${p2.injury.gamesRemaining} games)`,
                    showNotification: p2.tid === g.userTid,
                    pids: [p2.pid],
                    tids: [p2.tid],
                }, conditions);

                // Some chance of a loss of athleticism from serious injuries
                // 100 game injury: 67% chance of losing between 0 and 10 of spd, jmp, endu
                // 50 game injury: 33% chance of losing between 0 and 5 of spd, jmp, endu
                if (g.studioProject?.matchEngineVersion!==3&&p2.injury.gamesRemaining > 25 && Math.random() < p2.injury.gamesRemaining / 150) {
                    biggestRatingsLoss = Math.round(p2.injury.gamesRemaining / 10);
                    if (biggestRatingsLoss > 10) {
                        biggestRatingsLoss = 10;
                    }

                    // Small chance of horrible things
                    if (biggestRatingsLoss === 10 && Math.random() < 0.01) {
                        biggestRatingsLoss = 30;
                    }

                    const r = p2.ratings.length - 1;
                    //p2.ratings[r].spd = helpers.bound(p2.ratings[r].spd - random.randInt(0, biggestRatingsLoss), 0, 100);
                    //p2.ratings[r].jmp = helpers.bound(p2.ratings[r].jmp - random.randInt(0, biggestRatingsLoss), 0, 100);
                    //p2.ratings[r].endu = helpers.bound(p2.ratings[r].endu - random.randInt(0, biggestRatingsLoss), 0, 100);
                    p2.ratings[r].jmp = helpers.bound(p2.ratings[r].stl - random.randInt(0, biggestRatingsLoss), 0, 100);
                    p2.ratings[r].endu = helpers.bound(p2.ratings[r].tp - random.randInt(0, biggestRatingsLoss), 0, 100);
                }
            }

            // Player value depends on ratings and regular season stats, neither of which can change in the playoffs (except for severe injuries)
            if (g.phase !== g.PHASE.PLAYOFFS && g.phase !== g.PHASE.MSI) {
                await player.updateValues(p2);
            }
            if (biggestRatingsLoss) {
                await player.updateValues(p2);
            }

            await idb.cache.players.put(p2);
        }

        return Promise.all(promises);
    }))));
}

async function writeGameStats(results: GameResults, att: number, conditions: Conditions) {
    const gameStats = {
        gid: results.gid,
        att,
        season: g.season,
        seasonSplit: g.seasonSplit,
        playoffs: (g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI) ,
        overtimes: results.overtimes,
        won: {},
        lost: {},
        teams: [
            {},
            {},
        ],
    };
	//console.log(results);
    gameStats.teams[0].tid = results.team[0].id;
    gameStats.teams[0].players = [];
    gameStats.teams[1].tid = results.team[1].id;
    gameStats.teams[1].players = [];

//	console.log(results);
    for (let t = 0; t < 2; t++) {
        //const keys = ['min', 'fg', 'fga', 'fgAtRim', 'fgaAtRim', 'fgLowPost', 'fgaLowPost', 'fgMidRange', 'fgaMidRange', 'tp', 'tpa', 'ft', 'fta', 'orb', 'drb', 'ast', 'tov', 'stl', 'blk', 'ba', 'pf', 'pts', 'ptsQtrs'];

        const  keys = ['min','trb', 'fg', 'fga','fgp', 'fgAtRim', 'fgaAtRim', 'fgpAtRim', 'fgLowPost', 'fgaLowPost', 'fgMidRange', 'fgaMidRange', 'tp', 'tpa', 'ft', 'fta', 'orb', 'drb', 'ast', 'tov', 'stl', 'blk', 'pf', 'pts', 'ptsQtrs','champPicked','oppJM','oppInh','oppTw','scTwr','scKills',
			'grExpTwr',
			'grExpKills',
			'grGldTwr',
			'grGldKills',
			'tmBuffTwr',
			'tmBuffKills',
			'tmBAdjTwr',
			'tmBAdjKills',
			'TPTwr',
			'TPKills',
			'TwTwr',
			'TwKills',
			'CKTwr',
			'CKKills',
			'CSTwr',
			'CSKills',
			'AgTwr',
			'AgKills',
			'ChmpnTwr',
			'ChmpnKills',
			'riftKills',
			'riftAssists',
			'firstBlood',
			];

        for (let i = 0; i < keys.length; i++) {
            gameStats.teams[t][keys[i]] = results.team[t].stat[keys[i]];
        }
   //     gameStats.teams[t].trb = results.team[t].stat.orb + results.team[t].stat.drb;

        keys.unshift("gs"); // Also record starters, in addition to other stats
     //   keys.push("pm");
        for (let p = 0; p < results.team[t].player.length; p++) {
            gameStats.teams[t].players[p] = {};
            for (let i = 0; i < keys.length; i++) {
                gameStats.teams[t].players[p][keys[i]] = results.team[t].player[p].stat[keys[i]];
            }
            gameStats.teams[t].players[p].name = results.team[t].player[p].name;
            gameStats.teams[t].players[p].userID = results.team[t].player[p].userID;
            gameStats.teams[t].players[p].pos = results.team[t].player[p].stat.gs ? (results.team[t].player[p].posPlayed || results.team[t].player[p].pos) : results.team[t].player[p].pos;
            //gameStats.teams[t].players[p].trb = results.team[t].player[p].stat.orb + results.team[t].player[p].stat.drb;
            gameStats.teams[t].players[p].pid = results.team[t].player[p].id;
            gameStats.teams[t].players[p].skills = helpers.deepCopy(results.team[t].player[p].skills);
            gameStats.teams[t].players[p].injury = helpers.deepCopy(results.team[t].player[p].injury);
			//,champUsed: results.team[t].player[p].champUsed, userID: results.team[t].player[p].userID
			//, posPlayed: results.team[t].player[p].posPlayed
        }
		gameStats.teams[t].ban = [{ban:""},{ban:""},{ban:""},{ban:""},{ban:""}];
        for (let p = 0; p < 5; p++) {
			gameStats.teams[t].ban[p].ban = results.team[t].ban[p].ban;
		}
		//console.log(gameStats);
    }

    // Store some extra junk to make box scores easy
    const [tw, tl] = results.team[0].stat.pts > results.team[1].stat.pts ? [0, 1] : [1, 0];

    gameStats.won.tid = results.team[tw].id;
    gameStats.lost.tid = results.team[tl].id;
    gameStats.won.pts = results.team[tw].stat.pts;
    gameStats.lost.pts = results.team[tl].stat.pts;
    gameStats.won.pf = results.team[tw].stat.pf;
    gameStats.lost.pf = results.team[tl].stat.pf;

	gameStats.playoffType = g.playoffType;
//	console.log(results);
	//console.log(gameStats);

	gameStats.draft = compactDraft(results.team[0].draft.champions.drafted);
    if (results.matchFlow) gameStats.matchFlow = results.matchFlow;

    // Event log
    if (results.team[0].id === g.userTid || results.team[1].id === g.userTid) {
        let text;
        if (results.team[tw].id === g.userTid) {
            text = `<span style="color: green; font-weight: bold; padding-right: 3px">W</span> <a href="${helpers.leagueUrl(["game_log", g.teamAbbrevsCache[g.userTid], g.season, results.gid])}">${results.team[tw].stat.pf}-${results.team[tl].stat.pf}</a> Your team <a href="${helpers.leagueUrl(["game_log", g.teamAbbrevsCache[g.userTid], g.season, results.gid])}">defeated</a> <a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[results.team[tl].id], g.season])}">${g.teamRegionsCache[results.team[tl].id]}`;
        } else {
            text = `<span style="color: red; font-weight: bold; padding-right: 8px">L</span> <a href="${helpers.leagueUrl(["game_log", g.teamAbbrevsCache[g.userTid], g.season, results.gid])}">${results.team[tw].stat.pf}-${results.team[tl].stat.pf}</a> Your team <a href="${helpers.leagueUrl(["game_log", g.teamAbbrevsCache[g.userTid], g.season, results.gid])}">lost</a> to <a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[results.team[tw].id], g.season])}">${g.teamRegionsCache[results.team[tw].id]}`;
        }
//        text += `</a> <a href="${helpers.leagueUrl(["game_log", g.teamAbbrevsCache[g.userTid], g.season, results.gid])}">${results.team[tw].stat.pts}-${results.team[tl].stat.pts}</a>.`;
//        text += `</a> <a href="${helpers.leagueUrl(["game_log", g.teamAbbrevsCache[g.userTid], g.season, results.gid])}">${results.team[tw].stat.pf}-${results.team[tl].stat.pf}</a>.`;
        text += `</a>.`;
/*        text += `</a> <a href="${helpers.leagueUrl([
            "game_log",
            g.teamAbbrevsCache[g.userTid],
            g.season,
            results.gid,
        ])}">${results.team[tw].stat.pf}-${results.team[tl].stat.pf}</a>.`;		*/

        logEvent({
            type: results.team[tw].id === g.userTid ? "gameWon" : "gameLost",
            text,
            saveToDb: false,
            tids: [results.team[0].id, results.team[1].id],
        }, conditions);
    }

	// make for MOBA
    if (results.clutchPlays.length > 0) {
        for (let i = 0; i < results.clutchPlays.length; i++) {
            if (results.clutchPlays[i].hasOwnProperty("tempText")) {
                results.clutchPlays[i].text = results.clutchPlays[i].tempText;
                if (results.clutchPlays[i].tids[0] === results.team[tw].id) {
                    results.clutchPlays[i].text += ` in ${results.team[tw].stat.pts.toString().charAt(0) === '8' ? 'an' : 'a'} <a href="${helpers.leagueUrl(["game_log", g.teamAbbrevsCache[results.team[tw].id], g.season, results.gid])}">${results.team[tw].stat.pts}-${results.team[tl].stat.pts}</a> win over the ${g.teamNamesCache[results.team[tl].id]}.`;
                } else {
                    results.clutchPlays[i].text += ` in ${results.team[tl].stat.pts.toString().charAt(0) === '8' ? 'an' : 'a'} <a href="${helpers.leagueUrl(["game_log", g.teamAbbrevsCache[results.team[tl].id], g.season, results.gid])}">${results.team[tl].stat.pts}-${results.team[tw].stat.pts}</a> loss to the ${g.teamNamesCache[results.team[tw].id]}.`;
                }
                delete results.clutchPlays[i].tempText;
            }
            logEvent(results.clutchPlays[i], conditions);
        }
    }
//console.log(gameStats);
    await idb.cache.games.add(gameStats);
}

async function updatePlayoffSeries(results: GameResults, conditions: Conditions) {

//console.log(g.confs);
	var playoffSeries;
	var playoffRound;
	if (g.gameType >=6 && g.seasonSplit == "Spring") {

		playoffSeries = await idb.cache.msiSeries.get(g.season);
		playoffRound = playoffSeries.seriesMSI[playoffSeries.currentRound];
		//console.log(playoffSeries);
		//console.log(playoffSeries.seriesMSI);
		//console.log(playoffSeries.currentRound);
		//console.log(playoffSeries.seriesMSI[playoffSeries.currentRound]);
		//console.log(playoffRound);
	} else {
		playoffSeries = await idb.cache.playoffSeries.get(g.season);
		playoffRound = playoffSeries.series[playoffSeries.currentRound];

	}


	let seriesStart;
	let seriesEnd;
	var i;
	var series;

		//console.log(results);
		//console.log(playoffRound);
		//console.log(playoffSeries);

    for (const result of results) {
		//console.log(result);
        // Did the home (true) or away (false) team win this game? Here, "home" refers to this game, not the team which has homecourt advnatage in the playoffs, which is what series.home refers to below.
        const won0 = result.team[0].stat.pts > result.team[1].stat.pts;
        const won1 = result.team[0].stat.pts <= result.team[1].stat.pts;

		var startEnd = season.seriesStartEnd(playoffSeries.currentRound);

		seriesStart = startEnd.seriesStart;
		seriesEnd = startEnd.seriesEnd;

				// wasn't being used because was &&, not needed?
		/*if ((g.gameType == 5 || g.gameType == 6 ) && (playoffSeries.currentRound  < 3)) {
			for (i = 0; i < 2; i++) {
				series = playoffRound[i];

				if (series.home.tid === result.team[0].id) {
					if (won0) {
						series.home.won += 1;
					} else {
						series.away.won += 1;
					}
					break;
				} else if (series.away.tid === result.team[0].id) {
					if (won0) {
						series.away.won += 1;
					} else {
						series.home.won += 1;
					}
					break;
				}
			}
		}	*/



		for (i = seriesStart; i < seriesEnd; i++) {

		// make this a function, where I keep all the skipped ones
			i =  season.seriesStartEndSkip(seriesStart,seriesEnd,playoffSeries.currentRound, i);

			series = playoffRound[i];

			if ( ( ((g.gameType == 5) || (g.gameType >= 6 && g.seasonSplit == "Summer")) && (playoffSeries.currentRound  == 8 || playoffSeries.currentRound  == 12)) || ((g.gameType >= 6) && (playoffSeries.currentRound  == 7)) ) {

// 3 team groups needs if else because home/away same team
				if (series.home.tid === result.team[0].id) {
					if (won0) {
						series.home.won += 1;
					}
				}
				if (series.away.tid === result.team[0].id  && (series.away.tid != series.home.tid)) {
					if (won0) {
						series.away.won += 1;
					}
				}
				if (series.home.tid === result.team[1].id) {
					if (won1) {
						series.home.won += 1;
					}
				}
				if (series.away.tid === result.team[1].id && (series.away.tid != series.home.tid)) {
					if (won1) {
						series.away.won += 1;
					}
				}
			} else if ( (g.gameType >= 6 && g.seasonSplit == "Spring") && (playoffSeries.currentRound  == 8) ) {
				if (series.home.tid === result.team[0].id) {
					if (won0) {
						series.home.won += 1;
					}
				}
				if (series.away.tid === result.team[0].id) {
					if (won0) {
						series.away.won += 1;
					}
				}
				if (series.home.tid === result.team[1].id) {
					if (won1) {
						series.home.won += 1;
					}
				}
				if (series.away.tid === result.team[1].id) {
					if (won1) {
						series.away.won += 1;
					}
				}
			} else {
                if (!matchesPair(series,result.team[0].id,result.team[1].id)) continue;
				if (series.home.tid === result.team[0].id) {
					if (won0) {
						series.home.won += 1;
					} else {
						series.away.won += 1;
					}
					break;
				} else if (series.away.tid === result.team[0].id) {
					if (won0) {
						series.away.won += 1;
					} else {
						series.home.won += 1;
					}
					break;
				}
			}
		}

		var titleRound;
		if (g.gameType == 0) {
			titleRound = 11;
		} else if (g.gameType == 1) {
			titleRound = 3;
		} else if (g.gameType == 2) {
			titleRound = 3;
		} else if (g.gameType == 3) {
			titleRound = 3;
		} else if (g.gameType == 4) {
			titleRound = 3;
		} else if (g.gameType == 5) {
			if (g.yearType == 2019) {
				titleRound = 15;
			} else {
				titleRound = 11;
			}
		} else if (g.gameType == 6) {
			titleRound = 11;
		} else if (g.gameType == 7) {
			titleRound = 11;
		} else {
			titleRound = 3;
		}

        // For flow, not really necessary
        if (series === undefined) {
            continue;
        }

        // Log result of playoff series
   /*     if (series.away.won >= 4 || series.home.won >= 4) {
            let winnerTid;
            let loserTid;
            let loserWon;
            if (series.away.won >= 4) {
                winnerTid = series.away.tid;
                loserTid = series.home.tid;
                loserWon = series.home.won;
            } else {
                winnerTid = series.home.tid;
                loserTid = series.away.tid;
                loserWon = series.away.won;
            }

            let currentRoundText = '';
            if (playoffSeries.currentRound === 0) {
                currentRoundText = "first round of the playoffs";
            } else if (playoffSeries.currentRound === 1) {
                currentRoundText = "second round of the playoffs";
            } else if (playoffSeries.currentRound === 2) {
                currentRoundText = "conference finals";
            } else if (playoffSeries.currentRound === 3) {
                currentRoundText = "league championship";
            }

            const showNotification = series.away.tid === g.userTid || series.home.tid === g.userTid || playoffSeries.currentRound === 3;
            logEvent({
                type: "playoffs",
                text: `The <a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[winnerTid], g.season])}">${g.teamNamesCache[winnerTid]}</a> defeated the <a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[loserTid], g.season])}">${g.teamNamesCache[loserTid]}</a> in the ${currentRoundText}, 4-${loserWon}.`,
                showNotification,
                tids: [winnerTid, loserTid],
            }, conditions);
        }*/
    }

	if (g.gameType >=6 && g.seasonSplit == "Spring") {

	//	playoffSeries.seriesMSI = playoffSeries.series
//	console.log(playoffSeries);
		await idb.cache.msiSeries.put(playoffSeries);
	} else {
		await idb.cache.playoffSeries.put(playoffSeries);
	}
//  console.log(g.confs);
}

/**
 * Build a composite rating.
 *
 * Composite ratings are combinations of player ratings meant to represent one facet of the game, like the ability to make a jump shot. All composite ratings are scaled from 0 to 1.
 *
 * @memberOf core.game
 * @param {Object.<string, number>} ratings Player's ratings object.
 * @param {Array.<string>} components List of player ratings to include in the composite ratings. In addition to the normal ones, "constant" is a constant value of 50 for every player, which can be used to add a baseline value for a stat.
 * @param {Array.<number>=} weights Optional array of weights used in the linear combination of components. If undefined, then all weights are assumed to be 1. If defined, this must be the same size as components.
 * @return {number} Composite rating, a number between 0 and 1.
 */
function makeComposite(rating, components, weights,YWTadj,langAdj) {
    if (weights === undefined) {
        // Default: array of ones with same size as components
        weights = [];
        for (let i = 0; i < components.length; i++) {
            weights.push(1);
        }
    }

	//console.log(rating);
	//console.log(rating+" "+components+" "+weights+" "+YWTadj+" "+langAdj);
    let r = 0;
    let divideBy = 0;
    for (let i = 0; i < components.length; i++) {
        const factor: number = typeof components[i] === 'string' ? rating[components[i]] : components[i];

        // Sigmoidal transformation
        //y = (rating[component] - 70) / 10;
        //rcomp = y / Math.sqrt(1 + y ** 2);
        //rcomp = (rcomp + 1) * 50;
        const rcomp = weights[i] * factor;

        r += rcomp;

        divideBy += 100 * weights[i];
    }


    r /= divideBy;  // Scale from 0 to 1

	// add YWTadj
	// add langAdj
	r += YWTadj;
	r += langAdj;

//	console.log(r);

    if (r > 1) {
        r = 1;
    } else if (r < 0) {
        r = 0;
    }

	if (g.customRosterMode) {
		r = Math.pow(r,g.customRosterModeStrength);
	}

	//console.log(r);

    return r;
}

/**
 * Load only scheduled teams, keyed by team ID.
 *
 * The team objects contain all the information needed to simulate games.
 *
 * @memberOf core.game
 * @param {IDBTransaction} ot An IndexedDB transaction on players and teams.
 * @returns {Promise} Teams keyed by tid.
 */
async function loadTeams(schedule) {
    const [champions, patch] = await Promise.all([idb.cache.champions.getAll(), idb.cache.championPatch.getAll()]);
    const pool = createFastPool(champions, patch);
    const tids = [...new Set(schedule.flatMap(game => [game.homeTid, game.awayTid]))];
    const loaded = await Promise.all(tids.map(async tid => {
        const [players, teamInfo, teamSeason] = await Promise.all([
            idb.cache.players.indexGetAll('playersByTid', tid),
            idb.cache.teams.get(tid),
            idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason', `${tid},${g.season}`),
        ]);
        if (!teamInfo || !teamSeason) throw Error(`Missing team or season record: ${tid}`);
        const t = {id: tid, cid: teamInfo.cid, did: teamInfo.did, tier: g.divs?.find(d=>d.did===teamInfo.did)?.studioTier??1, won: teamSeason.won, lost: teamSeason.lost,
            ...(teamInfo.studioCoachEnabled===true?{coachPlan:Coaching.readPlan(teamInfo)}:{}),
            healthRank: teamSeason.expenses.health.rank, player: [], stat: {min: 0, fg: 0, fga: 0,fgp:0, fgAtRim: 0, fgaAtRim: 0, fgpAtRim: 0, fgLowPost: 0, fgaLowPost: 0, fgMidRange: 0, fgaMidRange: 0, tp: 0, tpa: 0, ft: 0, fta: 0, orb: 0, drb: 0, trb: 0,ast: 0, tov: 0, stl: 0, blk: 0, pf: 0, pts: 0, ptsQtrs: [0],oppJM:0,oppInh:0,oppTw:0,scTwr:0,scKills:0,
			grExpTwr:0,
			grExpKills:0,
			grGldTwr:0,
			grGldKills:0,
			tmBuffTwr:0,
			tmBuffKills:0,
			tmBAdjTwr:0,
			tmBAdjKills:0,
			TPTwr:0,
			TPKills:0,
			TwTwr:0,
			TwKills:0,
			CKTwr:0,
			CKKills:0,
			/*CKTwr:0,
			CKKills:0,	*/
			CSTwr:0,
			CSKills:0,
			AgTwr:0,
			AgKills:0,
			ChmpnTwr:0,
			ChmpnKills:0,
			riftKills:0,
			riftAssists:0,
			firstBlood:0,
		}};
        for (const source of [...players].sort((a,b) => a.rosterOrder-b.rosterOrder)) {
            const rating = (g.studioProject?.matchEngineVersion===3?source.ratings.slice().reverse().find(r=>r.season===g.season):source.ratings.find(r=>r.season===g.season)) || source.ratings[source.ratings.length-1];
            if (!rating) throw Error(`Missing ratings for player ${source.pid}`);
            t.player.push({id: source.pid, name: `${source.firstName} '${source.userID}' ${source.lastName}`, userID: source.userID,
                pos: rating.pos || source.pos, posPlayed: source.posPlayed, ovr: rating.ovr,
                ...(g.studioProject?.matchEngineVersion===3?{gameplayAttributes:Abilities.read(rating,rating.pos||source.pos),...Playstyle.initialize(rating,rating.pos||source.pos)}:rating.gameplayAttributes?{gameplayAttributes:rating.gameplayAttributes}:{}),
                champions: source.championAverage != null && source.championAverage !== '' && Number.isFinite(Number(source.championAverage)) && source.championAverage >= 0 ? [] : (source.champions || []).filter(Boolean).map(({name,skill})=>({name,skill})), championAverage: source.championAverage, skills: rating.skills || [],
                studioHealth:g.studioProject?.matchEngineVersion===3?source.studioHealth:undefined,
                injury: source.injury || {type: 'Healthy', gamesRemaining: 0}, injured: !!source.injury && source.injury.type !== 'Healthy',
                stat: {gs: 0, min: 0, fg: 0, fga: 0,fgp:0, fgAtRim: 0, fgaAtRim: 0, fgpAtRim: 0, fgLowPost: 0, fgaLowPost: 0, fgMidRange: 0, fgaMidRange: 0, tp: 0, tpa: 0, ft: 0, fta: 0, orb: 0, drb: 0,trb: 0, ast: 0, tov: 0, stl: 0, blk: 0, pf: 0, pts: 0, courtTime: 0, benchTime: 0, energy: 1,oppJM:0,oppInh:0,oppTw:0,champPicked:"",cpid:"",scTwr:0,scKills:0,
				grExpTwr:0,
				grExpKills:0,
				grGldTwr:0,
				grGldKills:0,
				tmBuffTwr:0,
				tmBuffKills:0,
				tmBAdjTwr:0,
				tmBAdjKills:0,
				TPTwr:0,
				TPKills:0,
				TwTwr:0,
				TwKills:0,
				CKTwr:0,
				CKKills:0,
			/*	CKTwr:0,
				CKKills:0,	*/
				CSTwr:0,
				CSKills:0,
				AgTwr:0,
				AgKills:0,
				ChmpnTwr:0,
				ChmpnKills:0,
				riftKills:0,
				riftAssists:0,
				firstBlood:0,
			}});
        }
        return t;
    }));
    return {teams: Object.fromEntries(loaded.map(t => [t.id, t])), pool};
}

/**
 * Play one or more days of games.
 *
 * This also handles the case where there are no more games to be played by switching the phase to either the playoffs or before the draft, as appropriate.
 *
 * @memberOf core.game
 * @param {number} numDays An integer representing the number of days to be simulated. If numDays is larger than the number of days remaining, then all games will be simulated up until either the end of the regular season or the end of the playoffs, whichever happens first.
 * @param {boolean} start Is this a new request from the user to play games (true) or a recursive callback to simulate another day (false)? If true, then there is a check to make sure simulating games is allowed. Default true.
 * @param {number?} gidPlayByPlay If this number matches a game ID number, then an array of strings representing the play-by-play game simulation are included in the api.realtimeUpdate raw call.
 */
async function play(numDays: number, conditions: Conditions, start?: boolean = true, gidPlayByPlay?: number, target?: any) {

	//console.log("play");
    const phaseAtStart = g.phase;
    const lidAtStart = g.lid;
    const reportFailure = async error => {
        console.error(`[Reborn simulation] Batch failed: ${g.season} ${g.seasonSplit} phase ${g.phase}`, error);
        local.autoPlaySeasons = 0;
        lock.set('stopGameSim', true);
        lock.set('gameSim', false);
        await updateStatus('Simulation failed — see console');
        await updatePlayMenu();
        logEvent({type: 'error', text: 'Simulation failed. Open F12 Console for details. If the error occurred while saving, restore a backup before retrying.', saveToDb: false}, conditions);
    };
    // This is called when there are no more games to play, either due to the user's request (e.g. 1 week) elapsing or at the end of the regular season
    const cbNoGames = async () => {
        // Check to see if the season is over
//        if (g.phase < g.PHASE.PLAYOFFS) {
				//	console.log("SCHEDULE");
				//	console.log(g.phase+" "+g.seasonSplit);
			//	console.log(g.phase);
		const twoSplits=g.studioProject?.yearDriven?g.bothSplits:g.gameType>=6;
        const modularNext=nextRegularPhase(g);
        if(modularNext!==null){if(!(await season.getSchedule()).length)await phase.newPhase(modularNext,conditions,gidPlayByPlay!==undefined);}
        else if (!g.studioProject?.modularOnly&&((g.phase < g.PHASE.PLAYOFFS && !twoSplits) ||
		(g.phase < g.PHASE.MSI && twoSplits && g.seasonSplit == "Spring") ||
		(g.phase > g.PHASE.MIDSEASON && g.phase < g.PHASE.PLAYOFFS && twoSplits && g.seasonSplit == "Summer"))) {
            const schedule = await season.getSchedule();
			//console.log(schedule.length);
			//console.log(schedule);
            if (schedule.length === 0) {
				if (!twoSplits) {
			//		console.log("PLAYOFFS");
					await phase.newPhase(g.PHASE.PLAYOFFS, conditions, gidPlayByPlay !== undefined);
				} else if (g.seasonSplit == "Spring") {
				//	console.log("MSI");
					await phase.newPhase(g.PHASE.MSI, conditions, gidPlayByPlay !== undefined);
				} else {
					//console.log("PLAYOFFS");
					await phase.newPhase(g.PHASE.PLAYOFFS, conditions, gidPlayByPlay !== undefined);
				}
            }
        }
					//console.log(g.phase+" "+g.seasonSplit);
					//console.log("SCHEDULE");
        await updateStatus('Saving...');
        await idb.cache.flush();
					//console.log(g.phase+" "+g.seasonSplit);
        await updateStatus('Idle');
        lock.set('gameSim', false);
        await updatePlayMenu();
        // A batch limit is not a phase boundary. Continue automatic playoffs if
        // the phase did not change, but never restart a stopped/manual run.
        if (local.autoPlaySeasons > 0 && g.phase === phaseAtStart && !lock.get('stopGameSim')) {
            if (numDays === 0) throw Error('Autoplay made no progress in phase ' + g.phase);
            setTimeout(() => {
                if (g.lid === lidAtStart && g.phase === phaseAtStart && local.autoPlaySeasons > 0 && !lock.get('gameSim') && !lock.get('newPhase') && !lock.get('stopGameSim')) {
                    league.autoPlay(conditions).catch(reportFailure);
                }
            }, 100);
        }
    };
//console.log("got here");
    // Saves a vector of results objects for a day, as is output from cbSimGames
    const cbSaveResults = async results => {
        const updateHealth=()=>applyMatchdayHealth(g,idb.cache,results,{sort:tid=>team.rosterAutoSort(tid),notice:c=>logEvent({type:c.event,text:'<a href="'+helpers.leagueUrl(['player',c.pid])+'">'+String(c.name).replace(/[&<>]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[x]))+'</a> '+(c.event==='injured'?'is managing '+c.injury.type+' ('+c.injury.gamesRemaining+' club games).':'has recovered.'),showNotification:g.userTids.includes(c.tid),pids:[c.pid],tids:[c.tid]},conditions)});
        const savedSeason=g.season;
        const verifySaved=async()=>{
            if(!results.length)return;
            const engineVersion=results[0].matchFlow?.engineVersion??1;
            const old=g.studioEngineStatus;
            if(old?.buildId!==BUILD_ID||old?.engineVersion!==engineVersion||old?.season!==savedSeason){
                await league.setGameAttributes({studioEngineStatus:{buildId:BUILD_ID,engineVersion,season:savedSeason,verifiedGid:results[0].gid}});
            }
        };
        const startingPhase = g.phase;
        const playoffs = g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI;
        if (playoffs && g.studioTournament && studioCup.active(g)) {
            const notices = studioCup.managedResultNotices(g,results,parts=>helpers.leagueUrl(parts));
            if(g.studioProject?.matchEngineVersion===3)await sampleFinance(g,idb,team,results);
            const over = await studioCup.saveDay(g,idb,season,league,results,true,updateHealth);
            await verifySaved();
            for (const notice of notices) logEvent(notice, conditions);
            if (over) await phase.newPhase(g.phase === g.PHASE.MSI ? g.PHASE.MIDSEASON : g.PHASE.BEFORE_DRAFT, conditions, gidPlayByPlay !== undefined);
            else { await updatePhase(); await toUI(['realtimeUpdate', ['gameSim']]); }
            if (numDays - 1 <= 0 || g.phase !== startingPhase || (target && await targetReached(g,idb,target))) await cbNoGames();
            else play(numDays - 1, conditions, false, undefined, target);
            return;
        }
        if (playoffs && g.gameType == 5 && g.yearType != 2019) {
            const bracket = await idb.cache.playoffSeries.get(g.season);
            const round = bracket.currentRound;
            if(round >= 8 && round <= 11){
                const matches=bracket.series[round];
                validateUniqueRound(matches,'Worlds round '+(round+1));
                if(round >= 9) for(const result of results){
                    const match=matches.find(m=>matchesPair(m,result.team[0].id,result.team[1].id));
                    if(!match || match.home.won >= g.playoffWins || match.away.won >= g.playoffWins)throw Error('Invalid or completed Worlds matchup: '+result.team.map(t=>t.id).join(' vs '));
                }
            }
        }
        // Legacy imports may lack stats rows. Create them before result mutations begin.
        for (const result of results) {
            for (const t of result.team) {
                const teamStats = await idb.cache.teamStats.indexGet('teamStatsByPlayoffsTid', `${playoffs ? 1 : 0},${t.id}`);
                if (!teamStats) await idb.cache.teamStats.add(team.genStatsRow(t.id, playoffs));
                for (const p of t.player) {
                    if (p.stat.min === 0) continue;
                    const ps = await idb.cache.playerStats.indexGet('playerStatsByPid', p.id);
                    if (!ps || ps.playoffs !== playoffs || ps.tid !== t.id || ps.seasonSplit !== g.seasonSplit || (ps.season !== undefined && ps.season !== g.season)) {
                        const source = await idb.cache.players.get(p.id);
                        if (!source) throw Error(`Missing player ${p.id}`);
                        if (!Array.isArray(source.statsTids)) source.statsTids = [];
                        await player.addStatsRow(source, playoffs);
                        await idb.cache.players.put(source);
                    }
                }
            }
        }
        const gidsFinished = await Promise.all(results.map(async (result) => {
            const att = await writeTeamStats(result);
            await writePlayerStats(result, conditions); // Before writeGameStats, so injury is set correctly
            await writeGameStats(result, att, conditions);
            return result.gid;
        }));

        if(g.studioProject?.matchEngineVersion===3)await sampleFinance(g,idb,team,results);
        // Count training only after regular games have been written. No fabricated player stats.
        if(!playoffs&&g.studioProject?.matchEngineVersion===3){
            const sides=new Map();
            for(const result of results)for(const side of result.team){
                if(!sides.has(side.id))sides.set(side.id,[]);
                sides.get(side.id).push(new Set(side.player.filter(p=>p.stat.gs===1).map(p=>p.id)));
            }
            for(const [tid,appearances] of sides){
                const club=await idb.cache.teams.get(tid);
                const roster=Development.order(await idb.cache.players.indexGetAll('playersByTid',tid));
                const slots=Development.capacity(club?.budget?.coaching?.amount,g.maxRosterSize);
                const trainingPlan=Health.choosePlan(club,roster,(g.userTids||[g.userTid]).includes(tid));
                for(const [index,p] of roster.entries()){
                    for(const starters of appearances){
                        const assigned=Development.slot(index,slots);
                        const kind=starters.has(p.pid)?'starter':assigned==='development'?'development':'reserve';
                        const credit=Health.plans[trainingPlan].credit;
                        Development.record(p,g.season,kind,credit);
                        const tier=(g.divs||[]).find(d=>d.did===club?.did)?.studioTier||1;
                        Provenance.record(p,g.season,kind,credit,club,tier);
                    }
                    await idb.cache.players.put(p);
                }
            }
        }
        const promises = [];

	//	console.log(g.phase+" "+g.PHASE.PLAYOFFS+" "+g.PHASE.MSI);
        // Update playoff series W/L
        if (g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI) {
			//		console.log("SCHEDULE");
            promises.push(updatePlayoffSeries(results, conditions));
		//	console.log("got here?");
        }


        // Delete finished games from schedule
        for (let j = 0; j < gidsFinished.length; j++) {
            promises.push(idb.cache.schedule.delete(gidsFinished[j]));
        }

        // Update ranks
        promises.push(finances.updateRanks(["expenses", "revenues"]));

        // Injury countdown - This must be after games are saved, of there is a race condition involving new injury assignment in writeStats
        await updateHealth();
        const players = await idb.cache.players.indexGetAll('playersByTid', [PLAYER.FREE_AGENT, Infinity]);
        for (const p of players) {
            let changed = false;
            if (!p.injury) continue;
            const legacyHealth=g.studioProject?.matchEngineVersion!==3||p.tid===PLAYER.FREE_AGENT;
            if (legacyHealth&&p.injury.gamesRemaining > 0) {
                p.injury.gamesRemaining -= 1;
                changed = true;
            }
            // Is it already over?
            if (legacyHealth&&p.injury.type !== "Healthy" && p.injury.gamesRemaining <= 0) {
                p.injury = {type: "Healthy", gamesRemaining: 0};
                changed = true;

                logEvent({
                    type: "healed",
                    text: `<a href="${helpers.leagueUrl(["player", p.pid])}">${p.firstName} ${p.userID} ${p.lastName}</a> has recovered from his injury.`,
                    showNotification: p.tid === g.userTid,
                    pids: [p.pid],
                    tids: [p.tid],
                }, conditions);
            }

            // Also check for gamesUntilTradable
            if (!p.hasOwnProperty("gamesUntilTradable")) {
                p.gamesUntilTradable = 0; // Initialize for old leagues
                changed = true;
            } else if (p.gamesUntilTradable > 0) {
                p.gamesUntilTradable -= 1;
                changed = true;
            }

            if (changed) {
                await idb.cache.players.put(p);
            }
        }

        await Promise.all(promises);
        await verifySaved();

        // Legacy basketball PER/EWA calculator has its calculation disabled and
        // never writes any stats in MOBA. Avoid scanning every player and team.

        await toUI(['realtimeUpdate', ['gameSim']]);

        //if (g.phase === g.PHASE.PLAYOFFS) {
        if (g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI) {

		//    console.log("got here");
            const playoffsOver = await (g.studioProject || g.studioTournament ? studioCup.scheduleDay(g,idb,season,league) : season.newSchedulePlayoffsDay());
            if (g.studioTournament && studioCup.active(g) && !playoffsOver) await updatePhase();
            if (playoffsOver) {
				//console.log("playoffs over");
				//console.log(g.gameType+" "+g.seasonSplit+" "+g.phase);
//				if (g.gameType < 6 || g.seasonSplit == "Summer") {
				if (g.phase == g.PHASE.PLAYOFFS) {
				//console.log("before draft");
					await phase.newPhase(g.PHASE.BEFORE_DRAFT, conditions, gidPlayByPlay !== undefined);
				} else {
				//console.log("midseason");
					await phase.newPhase(g.PHASE.MIDSEASON, conditions, gidPlayByPlay !== undefined);
				}
            }
        } else if (Math.random() < 1 / (100 * 50 * g.numTeams/30 * 10 / 15)) {  // adjust for number of teams and smaller roster sizes
            // Should a rare tragic event occur? ONLY IN REGULAR SEASON, playoffs would be tricky with roster limits and no free agents
            // 100 days in a season (roughly), and we want a death every 50 years on average
            await player.killOne(conditions);
            toUI(['realtimeUpdate', ['playerMovement']]);
        }

        if (numDays - 1 <= 0 || g.phase !== startingPhase || (target && await targetReached(g,idb,target))) {
            await cbNoGames();
        } else {
            play(numDays - 1, conditions, false, undefined, target);
        }
    };

	//console.log("got here");
    // Simulates a day of games (whatever is in schedule) and passes the results to cbSaveResults
    const cbSimGames = async (schedule, teams, pool, setupMs, preflightMs) => {
        const started = performance.now();
        const jobs = [];
        const engineVersion=requestedEngineVersion(g.studioProject);
        const competitionByPair=new Map();
        if(engineVersion===3&&(g.phase===g.PHASE.PLAYOFFS||g.phase===g.PHASE.MSI)&&studioCup.active(g)){
            for(const c of [studioCup.active(g),...(g.studioTournamentPeers||[])])if(!c.state.finished)for(const [a,b] of studioCup.Live.fixtures(c))competitionByPair.set(`${a}:${b}`,studioCup.Live.identity(c));
        }
        for (const game of schedule) {
            const picksBans = !Array.isArray(game.champions?.drafted) || game.champions.drafted.length !== 20 ? {
                gid:game.gid, homeTid:game.homeTid, awayTid:game.awayTid,
                champions: {drafted: await draft.setDraftOrder([], game)},
            } : {gid:game.gid, homeTid:game.homeTid, awayTid:game.awayTid, champions:{drafted:compactDraft(game.champions.drafted)}};
            picksBans.matchEngineVersion=engineVersion;
            if(engineVersion===3)picksBans.matchTuning=Studio.resolveMatchTuning(g.studioProject.matchTuning,teams[game.homeTid],teams[game.awayTid],competitionByPair.get(`${game.homeTid}:${game.awayTid}`));
            const job=makeJob(picksBans, teams[game.homeTid], teams[game.awayTid]);
            if(game.gid===gidPlayByPlay)job.captureReplay=true;
            jobs.push(job);
        }
        const batch = await runSimulationBatch(jobs,pool);
        const results = assertMatchBatch(jobs,batch.results);
        for(const result of results)result.matchFlow={...result.matchFlow,engineVersion,buildId:BUILD_ID};
        const simMs = performance.now() - started;
        const saveStart = performance.now();
        await updateStatus(`Saving ${results.length} matches...`);
        await cbSaveResults(results);
        // Both native and Studio matches are persisted before opening the broadcast.
        if(gidPlayByPlay!==undefined&&g.lid===lidAtStart){
            const watched=results.find(r=>r.gid===gidPlayByPlay);
            const saved=watched&&await idb.cache.games.get(watched.gid);
            if(saved&&watched.playByPlay?.length){
                await toUI(['realtimeUpdate',['gameSim'],helpers.leagueUrl(['live_game']),{fromAction:true,gidPlayByPlay:watched.gid,playByPlay:watched.playByPlay,replayMode:'aggregate'}],conditions);
            }else if(saved){
                await toUI(['realtimeUpdate',['gameSim'],helpers.leagueUrl(['game_log',g.teamAbbrevsCache[saved.teams[0].tid],saved.season,saved.gid])],conditions);
            }
        }
        recordBatch({matches:results.length,mode:batch.mode,preflight:preflightMs,setup:setupMs,engine:simMs,save:performance.now()-saveStart});
        console.info(`[Reborn performance] ${results.length} matches | roster/AI ${Math.round(preflightMs)} ms | setup ${Math.round(setupMs)} ms | matches ${Math.round(simMs)} ms (${batch.mode}, ${batch.workers} workers) | results/UI ${Math.round(performance.now() - saveStart)} ms`);
    };
    const playWorldCupDay=async()=>{
        if(gidPlayByPlay!==undefined){logEvent({type:'error',text:'Representative match results are available in the competition workspace; live club match view is unavailable.',saveToDb:false},conditions);return cbNoGames();}
        if((await season.getSchedule()).length)throw Error('Club fixtures overlap the representative competition');
        await updateStatus('Playing Nations World Cup...');
        const next=await advanceModularWorldCup(g,idb,league,draft);
        if(next.state.finished)await phase.newPhase(g.PHASE.MIDSEASON,conditions,false);
        else {await updatePhase();await toUI(['realtimeUpdate',['gameSim']]);}
        if(numDays-1<=0||g.phase!==phaseAtStart||(target&&await targetReached(g,idb,target)))return cbNoGames();
        return play(numDays-1,conditions,false,undefined,target);
    };
    const cbPlayGames = async (preflightMs) => {
        if (target && await targetReached(g,idb,target)) return cbNoGames();
        if (target) {
            await updateStatus(`Playing ${target.label}...`);
        } else if (numDays === 1) {
		//	console.log("got here");
          //  await updateStatus('Playing (1 day left)');
			if (g.phase == g.PHASE.MSI || g.phase == g.PHASE.PLAYOFFS) {
				await updateStatus('Playing (1 day left)');
			} else {
				await updateStatus('Playing (1 week left)');
			}
        } else {
					//	console.log("got here");
			if (g.phase == g.PHASE.MSI || g.phase == g.PHASE.PLAYOFFS) {

				await updateStatus(`Playing (${numDays} days left)`);
			} else {
				await updateStatus(`Playing (${numDays} weeks left)`);
			}
        }
		//	console.log("got here");
        if(RepresentativeEvents.activeModular(g))return playWorldCupDay();
        let schedule = await season.getSchedule(true);
        if ((g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI) && g.studioTournament && studioCup.active(g)) {
            const cup = studioCup.active(g);
            if (cup.state.finished) {
                if (schedule.length) throw Error('Completed Studio cup has unexpected scheduled games');
                const over = await studioCup.scheduleDay(g,idb,season,league);
                if (over) { await phase.newPhase(g.phase === g.PHASE.MSI ? g.PHASE.MIDSEASON : g.PHASE.BEFORE_DRAFT, conditions, false); return cbNoGames(); }
                if(RepresentativeEvents.activeModular(g))return playWorldCupDay();
                schedule = await season.getSchedule(true);
            }
            if (schedule.length && studioCup.active(g)) studioCup.Live.verifySchedule(studioCup.active(g),schedule,g.studioTournamentPeers);
        }
		//	console.log("got here");
        // Stop if no games
        // This should also call cbNoGames after the playoffs end, because g.phase will have been incremented by season.newSchedulePlayoffsDay after the previous day's games


/*        if (schedule.length === 0 && g.phase == g.PHASE.MIDSEASON) {

            return ;
        }*/

        if (schedule.length === 0 && g.phase !== g.PHASE.PLAYOFFS && g.phase !== g.PHASE.MSI) {
			//console.log("got here");
            return cbNoGames();
        }
		//	console.log("got here");
        // Generate any missing playoff schedule before loading participating teams.
        const setupStarted = performance.now();

      //  console.log(schedule);
        // Play games
        // Will loop through schedule and simulate all games
        if (schedule.length === 0 && (g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI) ) {
            // Sometimes the playoff schedule isn't made the day before, so make it now
            // This works because there should always be games in the playoffs g.PHASE. The next phase will start before reaching this point when the playoffs are over.
		//console.log("got here");
            const over = await (g.studioProject || g.studioTournament ? studioCup.scheduleDay(g,idb,season,league) : season.newSchedulePlayoffsDay());
            if (over) {
                await phase.newPhase(g.phase === g.PHASE.MSI ? g.PHASE.MIDSEASON : g.PHASE.BEFORE_DRAFT, conditions, gidPlayByPlay !== undefined);
                return cbNoGames();
            }
            if(RepresentativeEvents.activeModular(g))return playWorldCupDay();
            schedule = await season.getSchedule(true);
            if (g.studioTournament && studioCup.active(g)) await updatePhase();
            if (schedule.length === 0) throw Error('Playoff scheduler returned no games without completing the tournament');

        }
		//	console.log(schedule);
		//	console.log(teams);

		//console.log("got here");
        if (schedule.length === 0 || (target && await targetReached(g,idb,target))) return cbNoGames();
        if ((g.phase === g.PHASE.PLAYOFFS || g.phase === g.PHASE.MSI) && g.studioTournament && studioCup.active(g)) studioCup.Live.verifySchedule(studioCup.active(g),schedule,g.studioTournamentPeers);
        if(gidPlayByPlay!==undefined&&!schedule.some(m=>m.gid===gidPlayByPlay)){
            logEvent({type:'error',text:'The selected match is no longer on the next matchday.',saveToDb:false},conditions);
            return cbNoGames();
        }
        await updateStatus(`Preparing ${schedule.length} matches...`);
        const {teams, pool} = await loadTeams(schedule);
        await cbSimGames(schedule, teams, pool, performance.now() - setupStarted, preflightMs);
    };
	//console.log("got here");
    // This simulates a day, including game simulation and any other bookkeeping that needs to be done
    const cbRunDay = () => {
        // Yield to the worker event loop, but do not impose a 1–3 second pause.
        const timeOut = 25;
        setTimeout(() => {
            (async () => {
                const preflightStarted = performance.now();
                await updateStatus('Preparing rosters...');
//console.log("Got here");
//console.log(numDays);
            if (numDays > 0) {
//console.log("Got here");
                // If we didn't just stop games, let's play
                // Or, if we are starting games (and already passed the lock), continue even if stopGameSim was just seen
                const stopGameSim = lock.get('stopGameSim');
//console.log(stopGameSim);
//console.log(start);
                if (start || !stopGameSim) {
                    // If start is set, then reset stopGames
                    if (stopGameSim) {
                        lock.set('stopGameSim', false);
                    }

                    if (g.phase !== g.PHASE.PLAYOFFS && g.phase !== g.PHASE.MSI) {
							//	console.log("got here");
                        await freeAgents.decreaseDemands();
								//console.log("got here");
                        await freeAgents.autoSign();
							//	console.log("got here");
                        // V3 preserves lineup continuity during active competition; older engines retain their cadence.
                        if (g.aiTrades && Math.random() < (g.studioProject?.matchEngineVersion===3?.015:.25)) {
                            await trade.betweenAiTeams();
                            await team.checkRosterSizes();
                        }

                    }
//console.log("Got here");
                    await cbPlayGames(performance.now() - preflightStarted);
                } else {
//console.log("Got here");
                    // Update UI if stopped
                    await cbNoGames();
                }
            } else if (numDays === 0) {
				// If this is the last day, update play menu
                await cbNoGames();
            }
            })().catch(reportFailure);
        }, timeOut);
    };
	//console.log("got here");
    // If this is a request to start a new simulation... are we allowed to do
    // that? If so, set the lock and update the play menu
	//	console.log(start);
    if (start) {
        try {
        const canStartGames = await lock.canStartGames();
//console.log(canStartGames);
        if (canStartGames) {
            const userTeamSizeError = await team.checkRosterSizes(conditions);
			//console.log(userTeamSizeError);

            if (userTeamSizeError === undefined) {
                if (typeof target === "string") {
                    target = await createTarget(g,idb,target);
                    if (!target) return cbNoGames();
                }
			//	console.log("got here");
                await updatePlayMenu();
                cbRunDay();
            } else {
			//	console.log("got here");
                local.autoPlaySeasons = 0;
                lock.set('gameSim', false); // Counteract auto-start in lock.canStartGames
                await updateStatus('Idle');
                logEvent({
                    type: 'error',
                    text: userTeamSizeError,
                    saveToDb: false,
                }, conditions);
            }
        } else if (!lock.get('gameSim')) {
            if (local.autoPlaySeasons > 0) throw Error('Autoplay could not start games: negotiation or phase lock is active');
            await updateStatus('Idle');
        }
        } catch (error) {
            await reportFailure(error);
        }
    } else {
	//console.log("got here");
        cbRunDay();
    }
}

export default {
    // eslint-disable-next-line import/prefer-default-export
    play,
    // Shared roster/pool loader for the gated Winter worker adapter.
    loadTeams,
};
