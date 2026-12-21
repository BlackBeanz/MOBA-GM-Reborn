// @flow

import _ from 'underscore';
import Market from '../../common/transferCalibration.cjs';
import Transfer from '../../common/transferEconomy.cjs';
import {validateTradeAssets} from './tradeValuation.mjs';
import {feeBudget,feeWarning,feeAdjusted,settleCash,findOffer,findPurchase,listedPurchase,partnerFit} from './transferMarket.mjs';
import {g, helpers} from '../../common';
import {player, team} from '../core';
import {idb} from '../db';
import {logEvent, random, lock} from '../util';
import type {TradePickValues, TradeSummary, TradeTeams} from '../../common/types';

/**
 * Start a new trade with a team.
 *
 * @memberOf core.trade
 * @param {Array.<Object>} teams Array of objects containing the assets for the two teams in the trade. The first object is for the user's team and the second is for the other team. Values in the objects are tid (team ID), pids (player IDs) and dpids (draft pick IDs). If the other team's tid is null, it will automatically be determined from the pids.
 * @return {Promise}
 */
async function create(teams: TradeTeams) {
    const tr = await idb.cache.trade.get(0);

    // If nothing is in this trade, it's just a team switch, so keep the old stuff from the user's team
    if (teams[0].pids.length === 0 && teams[1].pids.length === 0 && teams[0].dpids.length === 0 && teams[1].dpids.length === 0) {
        teams[0].pids = tr.teams[0].pids;
        teams[0].dpids = tr.teams[0].dpids;
    }

    tr.teams = teams.map(t=>({...t,cash:t.cash??0}));

    await idb.cache.trade.put(tr);
}

/**
 * Gets the team ID for the team that the user is trading with.
 *
 * @memberOf core.trade
 * @return {er} Resolves to the other team's team ID.
 */
async function getOtherTid(): Promise<number> {
    const tr = await idb.cache.trade.get(0);
    return tr.teams[1].tid;
}

/**
 * Filter untradable players.
 *
 * If a player is not tradable, set untradable flag in the root of the object.
 *
 * @memberOf core.trade
 * @param {Array.<Object>} players Array of player objects or partial player objects
 * @return {Array.<Object>} Processed input
 */
function filterUntradable(players: {
    contract: {
        exp: number,
    },
    gamesUntilTradable: number,
}[]): {
    contract: {
        exp: number,
    },
    gamesUntilTradable: number,
    untradable: boolean,
    untradableMsg: string,
}[] {
    return players.map((p) => {
        if (p.contract.exp < g.season || (p.contract.exp <= g.season && g.phase > g.PHASE.PLAYOFFS && g.phase < g.PHASE.FREE_AGENCY)) {
            // If the season is over, can't trade players whose contracts are expired
            return Object.assign({}, p, {
                untradable: true,
                untradableMsg: 'Cannot trade expired contracts',
            });
        }

        if (p.gamesUntilTradable > 0) {
            // Can't trade players who recently were signed or traded
            return Object.assign({}, p, {
                untradable: true,
                untradableMsg: `Cannot trade recently-acquired player for ${p.gamesUntilTradable} more games`,
            });
        }

        return Object.assign({}, p, {
            untradable: false,
            untradableMsg: '',
        });
    });
}

/**
 * Is a player untradable.
 *
 * Just calls filterUntradable and discards everything but the boolean.
 *
 * @memberOf core.trade
 * @param {Object} p Player object or partial player object
 * @return {boolean} Processed input
 */
function isUntradable(p: any): boolean {
    return filterUntradable([p])[0].untradable;
}

/**
 * Validates that players are allowed to be traded and updates the database.
 *
 * If any of the player IDs submitted do not correspond with the two teams that are trading, they will be ignored.
 *
 * @memberOf core.trade
 * @param {Array.<Object>} teams Array of objects containing the assets for the two teams in the trade. The first object is for the user's team and the second is for the other team. Values in the objects are tid (team ID), pids (player IDs) and dpids (draft pick IDs).
 * @return {Promise.<Array.<Object>>} Resolves to an array taht's the same as the input, but with invalid entries removed.
 */
async function updatePlayers(teams: TradeTeams): Promise<TradeTeams> {
    teams=helpers.deepCopy(teams);
    // Make sure each entry in teams has pids and dpids that actually correspond to the correct tid
    for (const t of teams) {
        // Check players
        const players = await idb.getCopies.players({tid: t.tid});
        const pidsGood = [];
        for (const p of players) {
            // Also, make sure player is not untradable
            if (t.pids.includes(p.pid) && !isUntradable(p)) {
                pidsGood.push(p.pid);
            }
        }
        t.pids = pidsGood;

        // Hidden legacy draft assets are not part of esports transactions.
        t.dpids = [];
    }

    let updated = false; // Has the trade actually changed?

    const tr = await idb.cache.trade.get(0);
    for (let i = 0; i < 2; i++) {
        if (teams[i].tid !== tr.teams[i].tid) {
            updated = true;
            break;
        }
        if (teams[i].pids.toString() !== tr.teams[i].pids.toString()) {
            updated = true;
            break;
        }
        if ((teams[i].cash??0)!==(tr.teams[i].cash??0)||teams[i].dpids.toString() !== tr.teams[i].dpids.toString()) {
            updated = true;
            break;
        }
    }

    if (updated) {
        tr.teams = teams;
        await idb.cache.trade.put(tr);
    }

    return teams;
}


// Player-only transaction integrity, separate from valuation and God Mode.
function tradeWindowClosed() {
    return g.gameOver || g.phase === g.PHASE.FANTASY_DRAFT || g.phase === g.PHASE.MSI ||
        (g.phase >= g.PHASE.AFTER_TRADE_DEADLINE && g.phase <= g.PHASE.PLAYOFFS);
}
async function assetWarning(teams) {
    if (!Array.isArray(teams)||teams.length!==2||teams.some(t=>!t||!Number.isInteger(t.tid)||t.tid<0||t.tid>=g.numTeams))return 'Invalid trading organizations.';
    const clubs=await Promise.all(teams.map(t=>idb.cache.teams.get(t.tid)));
    if(clubs.some(t=>t?.parentTid!=null))return 'Academy player moves use parent-controlled assignments. External academy transfers are not enabled yet.';
    const rosters=await Promise.all(teams.map(t=>idb.cache.players.indexGetAll('playersByTid',t.tid)));
    const error=validateTradeAssets(teams,rosters,{numTeams:g.numTeams,untradable:isUntradable});
    if(error&&error!=='Select at least one player.')return error;
    const rows=await Promise.all(teams.map(t=>idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',`${t.tid},${g.season}`)));
    return feeWarning(teams,rows.map(r=>r?.cash))||error;
}
function assessmentMessage(a) {
    if(!a.valid)return a.reason||'This transaction is not eligible.';
    if(a.delta>0)return 'The offer improves our overall position, including any transfer fee.';
    const losses=Object.entries(a.changes||{}).sort((x,y)=>x[1]-y[1]);
    const messages={starters:'The offer weakens our starting lineup.',depth:'The offer reduces useful positional depth.',development:'We would lose too much long-term development value.',contracts:'The contract costs outweigh the roster benefit.',performance:'The available competition performance does not justify the exchange.',cohesion:'The offer reduces lineup compatibility.',coverage:'The offer worsens roster coverage.',tacticalFit:'The incoming players are a weaker fit for our coaching plan.'};
    return losses.length&&losses[0][1]<-.5?messages[losses[0][0]]:'The offer does not improve our roster enough to justify a trade.';
}

/**
 * Create a summary of the trade, for eventual display to the user.
 *
 * @memberOf core.trade
 * @param {Array.<Object>} teams Array of objects containing the assets for the two teams in the trade. The first object is for the user's team and the second is for the other team. Values in the objects are tid (team ID), pids (player IDs) and dpids (draft pick IDs).
 * @return {Promise.Object} Resolves to an object contianing the trade summary.
 */
async function summary(teams: TradeTeams): Promise<TradeSummary> {
    const s: TradeSummary = {
        teams: [{
            name: '',
            payrollAfterTrade: 0,
            picks: [],
            total: 0,
            trade: [],
         //   region: '',
            //country: '',
        }, {
            name: '',
            payrollAfterTrade: 0,
            picks: [],
            total: 0,
            trade: [],
            //region: '',
        //    country: '',
        }],
        warning: null,
    };

    const integrity=await assetWarning(teams);
    if(integrity&&integrity!=='Select at least one player.'){s.warning=integrity;return s;}
    const tids = [teams[0].tid, teams[1].tid];
    const pids = [teams[0].pids, teams[1].pids];
    const dpids = [teams[0].dpids, teams[1].dpids];
    // Calculate properties of the trade
    const promises = [];
    [0, 1].forEach(i => {
        promises.push(idb.cache.players.indexGetAll('playersByTid', tids[i]).then(async (playersTemp) => {
            let players = playersTemp.filter(p => pids[i].includes(p.pid));
            players = await idb.getCopies.playersPlus(players, {
                attrs: ['pid', 'name', 'contract','born'],
				ratings: ['ovr','pot','season'],
                season: g.season,
                tid: tids[i],
                showRookies: true,
                showNoStats: true,
            });
            s.teams[i].trade = players;
            s.teams[i].total = s.teams[i].trade.reduce((memo, p) => memo + p.contract.amount, 0);
        }));


    });

    await Promise.all(promises);

    const assessments=feeAdjusted(await Promise.all([0,1].map(i=>team.tradeAssessment(tids[i],pids[1-i],pids[i],dpids[1-i],dpids[i]))),teams);
    const finance=await Promise.all(tids.map(tid=>idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',`${tid},${g.season}`)));
    for(let i=0;i<2;i++){
        s.teams[i].cash=teams[i].cash??0;
        s.teams[i].feeBudget=feeBudget(finance[i]?.cash);
        s.teams[i].cashAfter=Number.isFinite(finance[i]?.cash)?finance[i].cash+(teams[1-i].cash??0)-(teams[i].cash??0):null;
        s.teams[i].name=g.teamRegionsCache[tids[i]]||g.teamNamesCache[tids[i]];
        s.teams[i].payrollAfterTrade=(assessments[i].after?.payroll||0)/1000;
        // Summary totals are derived from actual contract amounts, not rounded view attributes.
        if(!assessments[i].valid&&!s.warning)s.warning=s.teams[i].name+': '+assessments[i].reason;
    }
    if(!integrity)s.assessmentMessage=assessmentMessage(assessments[1]);
    s.utility=assessments.map(a=>a.valid?a.delta:null);

    return s;
}


/**
 * Remove all players currently added to the trade.
 *
 * @memberOf core.trade
 * @return {Promise}
 */
async function clear() {
    const tr = await idb.cache.trade.get(0);

    for (const t of tr.teams) {
        t.pids = [];
        t.dpids = [];
        t.cash = 0;
    }


    await idb.cache.trade.put(tr);
}

const formatAssetsEventLog = (t) => {
    const strings = [];

	//console.log(t);
    t.trade.forEach(p => strings.push(`<a href="${helpers.leagueUrl(["player", p.pid])}">${p.name} </a> (${p.ratings.season - p.born.year}, ${p.ratings.ovr}/${p.ratings.pot}, ${p.born.loc}, ${p.born.country})`));
    t.picks.forEach(dp => strings.push(`a ${dp.desc}`));

    if(t.cash)strings.push(`a $${t.cash.toLocaleString('en-US')} transfer fee`);
    let text;
    if (strings.length === 0) {
        text = "nothing";
    } else if (strings.length === 1) {
        text = strings[0];
    } else if (strings.length === 2) {
        text = `${strings[0]} and ${strings[1]}`;
    } else {
        text = strings[0];
        for (let i = 1; i < strings.length; i++) {
            if (i === strings.length - 1) {
                text += `, and ${strings[i]}`;
            } else {
                text += `, ${strings[i]}`;
            }
        }
    }

    return text;
};


const processTrade = async (tradeSummary, tids, pids, dpids, fees=[0,0], force=false, listing=null) => {
    if(tradeWindowClosed())throw new Error('Trade window closed.');
    const season=g.season,phase=g.phase,split=g.seasonSplit,userTid=g.userTid;
    const offer=tids.map((tid,i)=>({tid,pids:pids[i],dpids:dpids[i],cash:fees[i]}));
    const integrity=await assetWarning(offer);if(integrity)throw new Error(integrity);
    const transfers=await Promise.all(pids.map(ids=>Promise.all(ids.map(pid=>idb.cache.players.get(pid)))));
    const originals=await Promise.all(tids.map(tid=>idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',`${tid},${g.season}`)));
    const originalCash=originals.map(r=>r?.cash);
    const financial=settleCash(offer,originals);
    if(transfers.some((rows,i)=>rows.some(p=>!p||p.tid!==tids[i]||isUntradable(p))))throw new Error('Player ownership or eligibility changed.');
    const assessments=feeAdjusted(await Promise.all(tids.map((tid,i)=>team.tradeAssessment(tid,pids[1-i],pids[i],[],[]))),offer);
    if(!force&&(assessments.some(a=>!a.valid)||assessments[1].delta<=0||(!g.userTids.includes(tids[0])&&assessments[0].delta<=0)))throw new Error('Offer is no longer acceptable.');
    // Prepare every mutation before writing any ownership or cash changes.
    const staged=[],stats=[];
    for(const j of [0,1])for(const original of transfers[j]){
        const p=helpers.deepCopy(original);p.tid=tids[1-j];p.ptModifier=1;p.gamesUntilTradable=4;
        if(listing?.pid===p.pid)p.studioLastTransfer={season,from:tids[j],to:p.tid,fee:fees[1-j],bids:listing.bids,listing:true};
        if(g.phase<=g.PHASE.PLAYOFFS)stats.push(await player.addStatsRow(p,g.phase===g.PHASE.PLAYOFFS,true));
        staged.push(p);
    }
    if(tradeWindowClosed()||await assetWarning(offer)||(g.userTids.includes(tids[0])&&(lock.get('gameSim')||lock.get('newPhase'))))throw Error('Offer changed during preparation.');
    const userTransaction=g.userTids.includes(tids[0]);
    const guard=()=>g.season===season&&g.phase===phase&&g.seasonSplit===split&&!tradeWindowClosed()&&transfers.every((rows,i)=>rows.every(p=>p.tid===tids[i]&&!isUntradable(p)))&&originals.every((r,i)=>r?.cash===originalCash[i])&&(!userTransaction||(g.userTid===userTid&&!lock.get('gameSim')&&!lock.get('newPhase')));
    await idb.cache.commitTradeBatch(staged,stats,fees.some(Boolean)?financial:[],transfers.flat(),fees.some(Boolean)?originals:[],guard);
    logEvent({type:'trade',text:`<a href="${helpers.leagueUrl(['roster',g.teamAbbrevsCache[tids[0]],g.season])}">${g.teamNamesCache[tids[0]]}</a> transferred ${formatAssetsEventLog(tradeSummary.teams[0])} to <a href="${helpers.leagueUrl(['roster',g.teamAbbrevsCache[tids[1]],g.season])}">${g.teamNamesCache[tids[1]]}</a> for ${formatAssetsEventLog(tradeSummary.teams[1])}.`,showNotification:false,pids:pids.flat(),tids});
};

/**
 * Proposes the current trade in the database.
 *
 * Before proposing the trade, the trade is validated to ensure that all player IDs match up with team IDs.
 *
 * @memberOf core.trade
 * @param {boolean} forceTrade When true (like in God Mode), this trade is accepted regardless of the AI
 * @return {Promise.<boolean, string>} Resolves to an array. The first argument is a boolean for whether the trade was accepted or not. The second argument is a string containing a message to be dispalyed to the user.
 */
async function propose(forceTrade?: boolean = false): Promise<[boolean, ?string]> {
    if (tradeWindowClosed() || g.gameOver || lock.get('gameSim') || lock.get('newPhase')) {
        return [false, "Error! You're not allowed to make trades now."];
    }

    forceTrade=Boolean(forceTrade&&g.godMode);
    const teams = helpers.deepCopy((await idb.cache.trade.get(0)).teams);
    const integrity=await assetWarning(teams);
    if(integrity)return [false,integrity];
    if(teams[0].tid!==g.userTid)return [false,'Invalid managed organization.'];

    const tids = [teams[0].tid, teams[1].tid];
    const pids = [teams[0].pids, teams[1].pids];
    const dpids = [teams[0].dpids, teams[1].dpids];

    // The summary will return a warning if (there is a problem. In that case,
    // that warning will already be pushed to the user so there is no need to
    // return a redundant message here.
    const s = await summary(teams);



    if (s.warning && !forceTrade) {
        return [false, s.warning];
    }

    let outcome = "rejected"; // Default

    const assessment=feeAdjusted([{},await team.tradeAssessment(teams[1].tid,teams[0].pids,teams[1].pids,teams[0].dpids,teams[1].dpids)],teams)[1];

    if ((assessment.valid&&assessment.delta>0) || forceTrade) {
        // Trade players
        outcome = "accepted";

        try{await processTrade(s, tids, pids, dpids,teams.map(t=>t.cash??0),forceTrade);}catch(e){return [false,e.message];}
    }

    if (outcome === "accepted") {
        const current=(await idb.cache.trade.get(0)).teams;
        if(JSON.stringify(current)===JSON.stringify(teams))await clear();

        // Auto-sort CPU team roster
        //if (!g.userTids.includes(tids[1])) {
            //await team.rosterAutoSort(tids[1]);
        //}
        for (const tid of tids) {
            if (!g.userTids.includes(tid)) {
                await team.rosterAutoSort(tid);
			}
		}

        return [true, 'Trade accepted! "Nice doing business with you!"'];
    }

    return [false, `Trade rejected! "${assessmentMessage(assessment)}"`];
}
/**
 * Make a trade work
 *
 * Have the AI add players/picks until they like the deal. Uses forward selection to try to find the first deal the AI likes.
 *
 * @memberOf core.trade
 * @param {Array.<Object>} teams Array of objects containing the assets for the two teams in the trade. The first object is for the user's team and the second is for the other team. Values in the objects are tid (team ID), pids (player IDs) and dpids (draft pick IDs).
 * @param {boolean} holdUserConstant If true, then players/picks will only be added from the other team. This is useful for the trading block feature.
 * @param {?Object} estValuesCached Estimated draft pick values from trade.getPickValues, or null. Only pass if you're going to call this repeatedly, then it'll be faster if you cache the values up front.
 * @return {Promise.<?Object>} If it works, resolves to a teams object (similar to first input) with the "made it work" trade info. Otherwise, resolves to undefined
 */
async function makeItWork(
    teams: TradeTeams,
    holdUserConstant: boolean,
    estValuesCached?: TradePickValues,
): Promise<TradeTeams | void> {
    if(tradeWindowClosed()||g.gameOver||teams.some(t=>t.dpids.length))return;
    const warning=await assetWarning(teams);if(warning&&warning!=='Select at least one player.')return;
    const contexts=await Promise.all(teams.map(t=>team.tradeContext(t.tid)));if(contexts.some(c=>!c))return;
    return findOffer(teams,contexts,{holdUserConstant,untradable:isUntradable}).offer;

}

/**
 * Estimate draft pick values, based on the generated draft prospects in the database.
 *
 * This was made for team.valueChange, so it could be called once and the results cached.
 *
 * @memberOf core.trade
 * @return {Promise.Object} Resolves to estimated draft pick values.
 */
async function getPickValues(): Promise<TradePickValues> {
    // Compatibility with old trading-block callers; no draft assets are valued.
    return {default:[]};
}

/**
 * Make a trade work
 *
 * This should be called for a trade negotiation, as it will update the trade objectStore.
 *
 * @memberOf core.trade
 * @return {Promise.string} Resolves to a string containing a message to be dispalyed to the user, as if it came from the AI GM.
 */
async function makeItWorkTrade() {
    const [estValues, tr] = await Promise.all([
        getPickValues(),
        idb.cache.trade.get(0),
    ]);
    const teams0 = helpers.deepCopy(tr.teams);

    const teams = await makeItWork(helpers.deepCopy(teams0), false, estValues);

    if (teams === undefined) {
        return `${g.teamRegionsCache[teams0[1].tid]} GM: "No mutually beneficial legal offer was found within our search budget."`;
    }

    const s = await summary(teams);

    // Store AI's proposed trade in database, if it's different
    let updated = false;

    for (let i = 0; i < 2; i++) {
        if (teams[i].tid !== teams0[i].tid) {
            updated = true;
            break;
        }
        if (teams[i].pids.toString() !== teams0[i].pids.toString()) {
            updated = true;
            break;
        }
        if ((teams[i].cash??0)!==(teams0[i].cash??0)||teams[i].dpids.toString() !== teams0[i].dpids.toString()) {
            updated = true;
            break;
        }
    }

    if (updated) {
        const tr2 = await idb.cache.trade.get(0);
        if(JSON.stringify(tr2.teams)!==JSON.stringify(teams0))return 'The offer changed during negotiation. Please ask again.';
        tr2.teams = teams;
        await idb.cache.trade.put(tr2);
    }

    if (s.warning) {
        return `${g.teamRegionsCache[teams[1].tid]} GM: "Something like this would work if you can figure out how to get it done without breaking the salary cap rules."`;
    }

    return `${g.teamRegionsCache[teams[1].tid]} GM: "How does this sound?"`;
}

async function marketOffers(pids,dpids,role,options) {
    const recruiting=['TOP','JGL','MID','ADC','SUP'].includes(role);
    const paged=Number.isInteger(options?.start),total=g.numTeams;
    const start=paged?Math.max(0,Math.min(total,options.start)):0,end=paged?Math.min(total,start+8):total;
    const scope=JSON.stringify([g.lid,g.season,g.phase,g.userTid,g.numTeams]);
    const output=offers=>paged?{offers,next:end,total,scope}:offers;
    if(paged&&options.scope!=null&&options.scope!==scope)throw Error('The league or transfer window changed. Search again.');
    if(tradeWindowClosed()||g.gameOver||!Array.isArray(pids)||(!recruiting&&!pids.length)||new Set(pids).size!==pids.length||!Array.isArray(dpids)||dpids.length)return output([]);
    const base=await team.tradeContext(g.userTid);if(!base||pids.some(id=>!base.roster.some(p=>p.pid===id&&!isUntradable(p))))return output([]);
    const offers=[];
    for(let tid=start;tid<end;tid++){
        if(g.userTids.includes(tid)||(await idb.cache.teams.get(tid))?.parentTid!=null)continue;
        if(scope!==JSON.stringify([g.lid,g.season,g.phase,g.userTid,g.numTeams]))throw Error('The league or transfer window changed. Search again.');
        const other=await team.tradeContext(tid);if(!other)continue;
        const initial=[{tid:base.tid,pids,dpids:[]},{tid,pids:[],dpids:[]}];
        const result=recruiting?findPurchase(base,other,role,isUntradable):findOffer(initial,[base,other],{holdUserConstant:true,maxEvaluations:64,maxAdded:3,untradable:isUntradable});
        if(result.offer)offers.push({...result.offer[1],userCash:result.offer[0].cash,score:result.score});
        // Yield between clubs rather than monopolizing the league worker.
        if(paged)await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(scope!==JSON.stringify([g.lid,g.season,g.phase,g.userTid,g.numTeams]))throw Error('The league or transfer window changed. Search again.');
    return output(offers.sort((a,b)=>b.score-a.score||a.tid-b.tid).slice(0,15));
}

// One bounded targeted search per existing simulation trade pass. Never execute a user-club transaction.
const betweenAiTeams = async (excluded=new Set(),transition=false) => {
    if(!g.aiTrades||tradeWindowClosed()||g.gameOver)return;
    const academies=new Set((await idb.cache.teams.getAll()).filter(t=>t.parentTid!=null).map(t=>t.tid));
    const tids=_.range(g.numTeams).filter(t=>!g.userTids.includes(t)&&!excluded.has(t)&&!academies.has(t));if(tids.length<2)return;
    const tid=random.choice(tids),base=await team.tradeContext(tid);if(!base)return;
    const candidates=tids.filter(t=>t!==tid);random.shuffle(candidates);
    const partners=(await Promise.all(candidates.slice(0,8).map(t=>team.tradeContext(t)))).filter(Boolean).sort((a,b)=>partnerFit(base,b)-partnerFit(base,a)||a.tid-b.tid).slice(0,4);
    let best=null;
    for(const other of partners){const initial=[{tid,pids:[],dpids:[]},{tid:other.tid,pids:[],dpids:[]}];const result=findOffer(initial,[base,other],{maxEvaluations:100,maxAdded:3,untradable:isUntradable});if(result.offer&&(!best||result.score>best.score))best=result;}
    if(!best||(!transition&&g.studioProject?.matchEngineVersion===3&&best.score<2))return;
    const teams=best.offer,s=await summary(teams);if(s.warning)return;
    try{await processTrade(s,teams.map(t=>t.tid),teams.map(t=>t.pids),teams.map(t=>t.dpids),teams.map(t=>t.cash??0));}catch(e){return;}
    for(const t of teams)await team.rosterAutoSort(t.tid);
    return teams.map(t=>t.tid);
};
// Offseason scouting pass: explicitly search independent regional clubs for
// senior natural-role upgrades. The existing valuation and atomic settlement
// remain authoritative; no forced sales or exceptions to payroll/fee limits.
async function tierRecruitment(excluded){
 const clubs=await idb.cache.teams.getAll(),tiers=new Map((g.divs||[]).map(d=>[d.did,d.studioTier||1]));
 const available=clubs.filter(t=>t.parentTid==null&&!g.userTids.includes(t.tid)&&!excluded.has(t.tid));
 const seniors=available.filter(t=>(tiers.get(t.did)||1)===1),regional=available.filter(t=>(tiers.get(t.did)||1)>1);
 if(!seniors.length||!regional.length)return null;
 const rows=await idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),byTid=new Map();
 for(const p of rows){const a=byTid.get(p.tid)||[];a.push(p);byTid.set(p.tid,a);}
 const data=t=>({tid:t.tid,tier:tiers.get(t.did)||1,affiliate:t.parentTid!=null,roster:byTid.get(t.tid)||[]});
 const sellers=regional.map(data);
 const reports=new Map(),perBuyer=seniors.map(t=>{
  const targets=Market.tierTargets(data(t),sellers,isUntradable).slice(0,6);
  const old=t.studioTierScouting?.season===g.season?t.studioTierScouting:null;
  reports.set(t.tid,{version:1,season:g.season,daysLeft:g.daysLeft,shortlist:targets.slice(0,5),reviews:(old?.reviews||0)+1,totals:{...old?.totals},last:{}});
  return {tid:t.tid,targets};
 });
 const start=Math.abs((g.season||0)+(g.daysLeft||0))%perBuyer.length;
 const ordered=perBuyer.slice(start).concat(perBuyer.slice(0,start));
 const candidates=Array.from({length:6},(_,i)=>ordered.flatMap(b=>b.targets[i]?[{...b.targets[i],buyer:b.tid}]:[])).flat();
 const note=(tid,key)=>{const r=reports.get(tid);r.last[key]=(r.last[key]||0)+1;r.totals[key]=(r.totals[key]||0)+1;};
 const saveReports=async()=>{for(const [tid,report] of reports){const club=await idb.cache.teams.get(tid);if(club)await idb.cache.teams.put({...club,studioTierScouting:report});}};
 const contexts=new Map();const context=async tid=>{if(!contexts.has(tid))contexts.set(tid,await team.tradeContext(tid));return contexts.get(tid);};
 const seen=new Set();
 let attempts=0;
 for(const target of candidates){
  const key=target.buyer+':'+target.tid+':'+target.role;
  if(seen.has(key))continue;seen.add(key);if(attempts++>=12)break;note(target.buyer,'attempted');
  const buyer=await context(target.buyer),seller=await context(target.tid);if(!buyer||!seller){note(target.buyer,'missing-context');continue;}
  // First try a cash acquisition. Fall back to a mutually beneficial exchange
  // with the scouted player fixed in the offer, protecting the seller's lineup.
  let result=findPurchase(buyer,seller,target.role,isUntradable);
  const acceptable=offer=>offer?.[1]?.pids.includes(target.pid)&&Market.ovr(seller.roster.find(p=>p.pid===target.pid))>=Math.max(0,...buyer.roster.filter(p=>Market.role(p)===target.role).map(Market.ovr))+4;
  if(!acceptable(result.offer))result=findOffer([{tid:buyer.tid,pids:[],dpids:[]},{tid:seller.tid,pids:[target.pid],dpids:[]}],[buyer,seller],{maxEvaluations:48,maxAdded:2,untradable:isUntradable});
  if(!acceptable(result.offer)){note(target.buyer,'no-mutual-offer');continue;}
  const offer=result.offer,s=await summary(offer);if(s.warning){note(target.buyer,'summary-rejected');continue;}
  try{await processTrade(s,offer.map(t=>t.tid),offer.map(t=>t.pids),offer.map(t=>t.dpids),offer.map(t=>t.cash??0));}catch(e){note(target.buyer,'settlement-rejected');continue;}
  note(target.buyer,'accepted');await saveReports();
  for(const t of offer)await team.rosterAutoSort(t.tid);
  logEvent({type:'trade',text:'Tier 2 scouting: '+g.teamNamesCache[target.buyer]+' recruited a regional-league player from '+g.teamNamesCache[target.tid]+'.',showNotification:false,pids:[target.pid],tids:[target.buyer,target.tid]});
  return offer.map(t=>t.tid);
 }
 await saveReports();return null;
}
// Seller-driven, bounded auction pass. Only independent AI clubs; all writes use processTrade.
async function listingMarket(excluded,limit){
 const clubs=await idb.cache.teams.getAll(),tiers=new Map((g.divs||[]).map(d=>[d.did,d.studioTier||1]));
 const eligible=clubs.filter(t=>t.parentTid==null&&!g.userTids.includes(t.tid)&&!excluded.has(t.tid));
 const rows=await idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),byTid=new Map();
 for(const p of rows){const list=byTid.get(p.tid)||[];list.push(p);byTid.set(p.tid,list);}
 const data=await Promise.all(eligible.map(async t=>{const row=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',t.tid+','+g.season);return {tid:t.tid,tier:tiers.get(t.did)||1,roster:byTid.get(t.tid)||[],cash:row?.cash,pop:row?.pop??t.pop,minimum:g.minRosterSize,budget:row?undefined:0};}));
 const sellers=data.filter(c=>c.tier>1||c.tier===1&&c.cash<0),buyers=data.filter(c=>c.tier===1&&feeBudget(c.cash)>=5000);
 if(!buyers.length||!sellers.length)return 0;
 // Rotate through eligible sellers, including indebted premier clubs, to bound market work.
 const offset=Math.abs(g.season+(g.daysLeft||0)*7)%sellers.length,ordered=sellers.slice(offset).concat(sellers.slice(0,offset));
 const contexts=new Map(),context=async c=>{if(!contexts.has(c.tid)){const value=await team.tradeContext(c.tid);contexts.set(c.tid,value?{...c,...value,reputation:undefined}:null);}return contexts.get(c.tid);};
 let sales=0,inspected=0;
 for(const entry of ordered){
  if(sales>=limit||inspected>=24)break;
  if(excluded.has(entry.tid)||!Transfer.listings(entry,g.season,isUntradable).length)continue;
  inspected++;
  const seller=await context(entry);if(!seller)continue;
  const listings=Transfer.listings({...seller,budget:seller.settings.economicBudget,minimum:g.minRosterSize},g.season,isUntradable);
  const report={version:1,season:g.season,daysLeft:g.daysLeft,listings:listings.map(x=>({...x})),sales:[]};
  for(const listing of listings){
   const p=seller.roster.find(p=>p.pid===listing.pid);if(!p)continue;
   const shortlist=buyers.filter(b=>!excluded.has(b.tid)&&b.roster.length<(g.maxRosterSize||10)&&Transfer.buyerGap(p,b.roster)>=4&&feeBudget(b.cash)>=listing.reserve).sort((a,b)=>Transfer.buyerGap(p,b.roster)-Transfer.buyerGap(p,a.roster)||b.cash-a.cash||a.tid-b.tid).slice(0,8);
   const bids=[];for(const b of shortlist){const buyer=await context(b);if(!buyer)continue;const bid=listedPurchase(buyer,seller,listing,g.season,isUntradable);if(bid)bids.push(bid);}
   const ranked=Transfer.rankBids(bids);listing.bids=ranked.map(b=>({tid:b.tid,fee:b.fee}));report.listings.find(x=>x.pid===listing.pid).bids=listing.bids;
   for(const bid of ranked){
    const offer=bid.offer,s=await summary(offer);if(s.warning)continue;
    try{await processTrade(s,offer.map(t=>t.tid),offer.map(t=>t.pids),offer.map(t=>t.dpids),offer.map(t=>t.cash??0),false,{pid:p.pid,bids:ranked.length});}catch(e){continue;}
    excluded.add(entry.tid);excluded.add(bid.tid);sales++;
    report.sales.push({pid:p.pid,buyer:bid.tid,fee:bid.fee,bids:ranked.length});
    for(const t of offer)await team.rosterAutoSort(t.tid);
    break;
   }
   if(excluded.has(entry.tid))break;
  }
  const club=await idb.cache.teams.get(entry.tid);if(club)await idb.cache.teams.put({...club,studioTransferListing:report});
 }
 return sales;
}
async function transitionMarket(){if(!Market.active(g)||!g.aiTrades||tradeWindowClosed())return 0;const excluded=new Set();const limit=Market.tradePasses(g.numTeams);let count=g.phase===g.PHASE.FREE_AGENCY?await listingMarket(excluded,Math.max(1,Math.floor(limit*.75))):0;if(count<limit){const tier=await tierRecruitment(excluded);if(tier){count++;for(const tid of tier)excluded.add(tid);}}for(let i=count;i<limit;i++){const result=await betweenAiTeams(excluded,true);if(result){count++;for(const tid of result)excluded.add(tid);}}return count;}

let transactionActive=false;
async function exclusive(fn,...args){if(transactionActive)return [false,'A transaction is already in progress.'];transactionActive=true;try{return await fn(...args);}finally{transactionActive=false;}}
export default {
    create,
    updatePlayers,
    getOtherTid,
    summary,
    clear,
    propose: (...args)=>exclusive(propose,...args),
    makeItWork,
    makeItWorkTrade,
    marketOffers,
    filterUntradable,
    getPickValues,
    betweenAiTeams: ()=>exclusive(betweenAiTeams),
    transitionMarket: ()=>exclusive(transitionMarket),
};
