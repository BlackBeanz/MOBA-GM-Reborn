import Identity from '../../common/playerIdentity.cjs';
import Academy from '../../common/academyAffiliations.cjs';
import Market from '../../common/transferCalibration.cjs';
import {negotiationAppeal} from './transferCalibration.mjs';
// @flow

import Talent from '../../common/playerEcosystem.cjs';
import Weekly from '../../common/weeklyNegotiations.cjs';
import {marketQuote,contractOptions,reputationScore,effectiveMood} from './management.mjs';
import {PHASE, PLAYER, g, helpers} from '../../common';
import {freeAgents, player, team} from '../core';
import {idb} from '../db';
import {local, lock, logEvent, updatePlayMenu, updateStatus} from '../util';

/**
 * Start a new contract negotiation with a player.
 *
 * @memberOf core.contractNegotiation
 * @param {number} pid An integer that must correspond with the player ID of a free agent.
 * @param {boolean} resigning Set to true if this is a negotiation for a contract extension, which will allow multiple simultaneous negotiations. Set to false otherwise.
 * @param {number=} tid Team ID the contract negotiation is with. This only matters for Multi Team Mode. If undefined, defaults to g.userTid.
 * @return {Promise.<string=>)} If an error occurs, resolve to a string error message.
 */
async function create(pid: number, resigning: boolean, tid: number = g.userTid): Promise<string | void> {
    if ((g.phase >= g.PHASE.AFTER_TRADE_DEADLINE && g.phase <= g.PHASE.RESIGN_PLAYERS) && !resigning) {
        return "You're not allowed to sign free agents now.";
    }

    const canStartNegotiation = await lock.canStartNegotiation();
    if (!canStartNegotiation) {
        return "You cannot initiate a new negotiaion while game simulation is in progress or a previous contract negotiation is in process.";
    }

    const playersOnRoster = await idb.cache.players.indexGetAll('playersByTid', tid);
    if (playersOnRoster.length >= (g.maxRosterSize||10) && !resigning) return 'Your roster is full. Release or trade a player before signing another.';

    const p = await idb.cache.players.get(pid);
    if (!p) return 'Player not found.';
    if (p.tid !== PLAYER.FREE_AGENT) {
        return `${Identity.label(p)} is not a free agent.`;
    }

    const weekly = !resigning && g.phase === g.PHASE.FREE_AGENCY && local.autoPlaySeasons===0;
    const reputation = reputationScore(g,tid);
    const marketMood = effectiveMood(p.freeAgentMood?.[tid],reputation);
    const reference=Market.active(g)&&Market.ovr(p)>=75?Market.referenceFor(p,g):null;
    let playerAmount = marketQuote(Market.active(g)?Market.currentAsk(p,g):p.contract.amount,p.freeAgentMood?.[tid],p.born?.loc,g.teamCountryCache?.[tid],{minContract:g.minContract,maxContract:g.maxContract,resigning,reputation})/1000;
    // Attractive clubs can command a modest discount, unattractive clubs a premium.
    if(Talent.active(g))playerAmount=Market.clubAsk(playerAmount*1000,await negotiationAppeal(g,idb,p,tid),g.minContract,g.maxContract)/1000;
    const start=g.season+(g.phase>g.PHASE.AFTER_TRADE_DEADLINE?1:0);
    const baseYears=Math.max(1,Math.min(3,(p.contract.exp||start)-start+1));
    const ambition=Talent.active(g)?Talent.ambition(p):null;
    const preferredYears=reference?Talent.preferredEliteTerm(p,start):ambition?Talent.preferredTerm(p,baseYears):baseYears;
    const playerYears=reference?Market.marketTerm(p,playerAmount*1000,preferredYears,g):preferredYears;
    if(!weekly&&helpers.refuseToNegotiate(playerAmount,marketMood||0)&&(resigning?g.refuseToLeave:g.refuseToSign))return `${Identity.label(p)} refuses to sign with this team.`;

    const negotiation = {
        pid,
        tid,
        team: {amount: playerAmount, years: playerYears},
        player: {amount: playerAmount, years: playerYears},
        orig: {amount: playerAmount, years: playerYears},
        resigning,
        marketMood: marketMood ?? null,
        ...(reference?{reference}:{}),
        ...(ambition?{ambition:Talent.aspirations[ambition]}:{}),
        ...(weekly?{weekly:{version:1,status:'draft',quote:Math.round(playerAmount*1000),attempt:0,season:g.season,preferredYears:playerYears,quoteYears:playerYears,rivals:[],...(reference?{reference}: {})}}:{}),
    };

    await idb.cache.negotiations.add(negotiation);
    if(!weekly)await updateStatus('Contract negotiation');
    await updatePlayMenu();
}

/**
 * Cancel contract negotiations with a player.
 */
async function cancel(pid: number, internal: boolean = false) {
    const n=await idb.cache.negotiations.get(pid);
    if(!internal&&n?.weekly){
        if(lock.get('gameSim')||lock.get('newPhase'))return 'Stop simulation before ending talks.';
        if(n.tid!==g.userTid)return 'This negotiation belongs to another organization.';
        if(n.weekly.status==='rejected'||n.weekly.status==='withdrawn')return 'These talks are already closed.';
        if(n.weekly.status!=='draft'){n.weekly={...n.weekly,status:'withdrawn'};await idb.cache.negotiations.put(n);await idb.cache.flush();await updatePlayMenu();return;}
    }
    await idb.cache.negotiations.delete(pid);
    const negotiationInProgress = await lock.negotiationInProgress();
    if (!negotiationInProgress) {
        if (g.phase === g.PHASE.FREE_AGENCY) {
            await updateStatus(`${g.daysLeft} days left`);
        } else {
            await updateStatus('Idle');
        }
        updatePlayMenu();
    }
}

/**
 * Cancel all ongoing contract negotiations.
 *
 * Currently, the only time there should be multiple ongoing negotiations in the first place is when a user is re-signing players at the end of the season, although that should probably change eventually.
 *
 * @memberOf core.contractNegotiation
 * @return {Promise}
 */
async function cancelAll() {
    await idb.cache.negotiations.clear();
    await updateStatus('Idle');
    return updatePlayMenu();
}

/**
 * Accept the player's offer.
 *
 * If successful, then the team's current roster will be displayed.
 *
 * @memberOf core.contractNegotiation
 * @param {number} pid An integer that must correspond with the player ID of a player in an ongoing negotiation.
 * @return {Promise.<string=>} If an error occurs, resolves to a string error message.
 */
async function accept(pid: number, amount: number, exp: number, resolved: any = null, custom: boolean = false): Promise<?string> {
    const negotiation = await idb.cache.negotiations.get(pid);
    if(!negotiation)return 'No active negotiation.';
    if(negotiation.weekly&&!resolved)return 'Submit an offer and advance free agency to receive a response.';
    if((lock.get('gameSim')||lock.get('newPhase'))&&!resolved)return 'Stop simulation before signing a contract.';
    const tid=resolved?negotiation.tid:g.userTid;
    if(resolved&&(!negotiation.weekly||!g.userTids.includes(tid)||g.phase!==g.PHASE.FREE_AGENCY||negotiation.weekly.offer?.amount!==amount||negotiation.weekly.offer?.exp!==exp))return 'Invalid resolved offer.';
    if(!Number.isFinite(amount)||!Number.isInteger(exp))return 'Invalid contract.';
    if(resolved&&(amount<g.minContract||amount>g.maxContract||exp<g.season+1||exp>g.season+3))return 'Contract terms are no longer valid.';
    const payroll = (await team.getPayroll(tid))[0];

    // This error is for sanity checking in multi team mode. Need to check for existence of negotiation.tid because it wasn't there originally and I didn't write upgrade code. Can safely get rid of it later.
    if (negotiation.tid !== undefined && negotiation.tid !== tid) {
        return `This negotiation was started by the ${g.teamRegionsCache[negotiation.tid]} ${g.teamNamesCache[negotiation.tid]} but you are the ${g.teamRegionsCache[tid]} ${g.teamNamesCache[tid]}. Either switch teams or cancel this negotiation.`;
    }

    const p = await idb.cache.players.get(pid);
    if(!p||p.tid!==PLAYER.FREE_AGENT)return 'This player is no longer a free agent.';
    const roster=await idb.cache.players.indexGetAll('playersByTid',tid);
    if(roster.length>=(g.maxRosterSize||10))return 'Your roster is full.';
    const start=g.season+(g.phase>g.PHASE.AFTER_TRADE_DEADLINE?1:0);
    if(Market.active(g)&&Market.finalizeContract(p,{amount,exp},start,g).exp!==exp)return 'The player now requires a shorter contract at this salary. Reopen the negotiation.';
    const options=contractOptions(negotiation.player.amount*1000,start+negotiation.player.years-1,start,g.minContract,g.maxContract);
    if(custom&&!resolved){
        const years=exp-start+1,offer=Weekly.customOffer(amount,years,start,g.minContract,g.maxContract),ask=options.find(o=>o.years===years&&o.exp===exp);
        if(!offer||!Market.termAllowed(amount,years,negotiation.reference)||!ask)return 'Enter a valid annual salary and eligible term.';
        if(amount<ask.amount)return 'The player wants at least '+helpers.formatCurrency(ask.amount/1000,'K')+' per year for this term.';
    }else if(!resolved&&!options.some(o=>o.exp===exp&&o.amount===amount&&Market.termAllowed(o.amount,o.years,negotiation.reference)))return 'That contract is not a current offer. Reopen the negotiation.';
    if(!negotiation.resigning&&Number.isFinite(g.salaryCap)&&payroll+amount>g.salaryCap&&amount>g.minContract)return 'This contract would exceed the salary cap.';
    p.tid = tid;
    if(g.studioProject?.matchEngineVersion===3){p.studioMarketWait=0;p.yearsFreeAgent=0;}
    p.gamesUntilTradable = 4;

    // Handle stats if the season is in progress
    if (g.phase <= g.PHASE.PLAYOFFS) { // Otherwise, not needed until next season
        await player.addStatsRow(p, g.phase === g.PHASE.PLAYOFFS);
    }

    player.setContract(p, {
        amount,
        exp,
    }, true);

    // No conditions needed here because showNotification is false
    if (negotiation.resigning) {
        logEvent({
            type: "reSigned",
            text: `<a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[tid], g.season])}">${g.teamNamesCache[tid]}</a> re-signed <a href="${helpers.leagueUrl(["player", p.pid])}">${Identity.html(p)}</a> for ${helpers.formatCurrency(p.contract.amount / 1000, "K")}/year through ${p.contract.exp}.`,
            showNotification: false,
            pids: [p.pid],
            tids: [tid],
        });
    } else {
        logEvent({
            type: "freeAgent",
            text: `<a href="${helpers.leagueUrl(["roster", g.teamAbbrevsCache[tid], g.season])}">${g.teamNamesCache[tid]}</a> signed <a href="${helpers.leagueUrl(["player", p.pid])}">${Identity.html(p)}</a> for ${helpers.formatCurrency(p.contract.amount / 1000, "K")}/year through ${p.contract.exp}.`,
            showNotification: false,
            pids: [p.pid],
            tids: [tid],
        });
    }

    await idb.cache.players.put(p);
    idb.cache.markDirtyIndexes('players');

    await cancel(pid,true);
}

function weeklyOptions(n,years=n.weekly?.quoteYears??n.player.years){
 const start=g.season+1;
 return Weekly.options(n.weekly?.quote,years,start,g.minContract,g.maxContract,n.weekly?.quoteYears??n.player.years).filter(o=>Market.termAllowed(o.amount,o.years,n.weekly?.reference));
}
async function submitOffer(pid,approach,years,amount){
 if(approach==='custom'&&!lock.get('gameSim')&&!lock.get('newPhase')){
  const immediate=await idb.cache.negotiations.get(pid);
  if(immediate&&!immediate.weekly){const start=g.season+(g.phase>g.PHASE.AFTER_TRADE_DEADLINE?1:0),offer=Weekly.customOffer(amount,years,start,g.minContract,g.maxContract);if(!offer)return 'Enter a valid annual salary within the contract limits and choose an eligible term.';return accept(pid,offer.amount,offer.exp,null,true);}
 }
 if(g.phase!==g.PHASE.FREE_AGENCY||lock.get('gameSim')||lock.get('newPhase'))return 'Offers can only be sent while free agency is paused.';
 // Use the existing simulation lock as a short mutex while validating and saving.
 lock.set('gameSim',true);
 try{
  const n=await idb.cache.negotiations.get(pid),p=await idb.cache.players.get(pid);
  if(!n?.weekly||n.tid!==g.userTid||n.weekly.season!==g.season||!p||p.tid!==PLAYER.FREE_AGENT)return 'This player is no longer available for these talks.';
  const offer=approach==='custom'?Weekly.customOffer(amount,years,g.season+1,g.minContract,g.maxContract):weeklyOptions(n,years).find(o=>o.approach===approach);
  if(approach==='custom'&&(!offer||!Market.termAllowed(offer.amount,offer.years,n.weekly?.reference)))return 'Enter a valid annual salary within the contract limits and choose an eligible term.';
  const next=Weekly.submit({...n.weekly,preferredYears:n.weekly.preferredYears??n.player.years,quoteYears:n.weekly.quoteYears??n.player.years},offer,g.daysLeft,[g.season,n.tid,pid].join(':'));
  if(!next)return 'An offer is already pending or these talks are closed.';
  const roster=await idb.cache.players.indexGetAll('playersByTid',n.tid);
  const payroll=(await team.getPayroll(n.tid))[0];
  const reserved=Weekly.commitments(await idb.cache.negotiations.getAll(),n.tid,pid,g.season,g.daysLeft);
  if(roster.length+reserved.slots>=(g.maxRosterSize||10))return 'Your roster spaces are already filled or committed to other offers.';
  if(Number.isFinite(g.salaryCap)&&payroll+reserved.payroll+offer.amount>g.salaryCap&&offer.amount>g.minContract)return 'This offer would exceed the salary cap including outstanding offers.';
  n.weekly=next;await idb.cache.negotiations.put(n);await idb.cache.flush();
 }finally{lock.set('gameSim',false);await updatePlayMenu();}
}
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function reply(n,p,outcome,detail=''){
 const name=escapeHtml(Identity.label({...p,pid:n.pid}));
 const labels={rival:'Competing offer',accepted:'Accepted',counter:'Counteroffer',undecided:'Considering offer',rejected:'Rejected',expired:'Offer expired',unavailable:'Player unavailable'};
 const teamName=escapeHtml(g.teamNamesCache?.[n.tid]||'Your club');
 const negotiationResult={pid:n.pid,tid:n.tid,outcome,detail,name:Identity.label({...p,pid:n.pid}),daysLeft:g.daysLeft,initialQuote:Number.isFinite(n.orig?.amount)?Math.round(n.orig.amount*1000):null,quote:n.weekly?.quote??null,reference:n.weekly?.reference??null,offer:n.weekly?.offer??null,rivals:(n.weekly?.rivals||[]).map(b=>({tid:b.tid,amount:b.amount,years:b.years})),attempt:n.weekly?.attempt??0};
 await idb.cache.messages.add({read:false,requiresRead:false,year:g.season,category:'recruitment',negotiationResult,from:'Recruitment department',subject:labels[outcome]+' — '+(p?.userID||'Player #'+n.pid),text:'<p><strong>'+name+'</strong> · '+teamName+'</p><p>'+escapeHtml(detail)+'</p><p><a href="'+helpers.leagueUrl(['negotiation',n.pid])+'">Review negotiation</a></p>'});
 if(local.autoPlaySeasons===0&&n.tid===g.userTid)logEvent({type:'freeAgent',saveToDb:false,showNotification:true,persistent:false,extraClass:['rejected','expired','unavailable'].includes(outcome)?'notification-danger':undefined,text:'<strong>'+escapeHtml(labels[outcome])+': '+name+'</strong><br>'+escapeHtml(detail)+'<br><a href="'+helpers.leagueUrl(['negotiation',n.pid])+'">Review negotiation</a>'});
}
// Keep a counteroffer out of direct AI signing until its expiry-day settlement.
const marketHold=w=>Weekly.protectedOffer(w,g.daysLeft)||w?.status==='counter'&&g.daysLeft===w.expires;
async function rivalMarket(){
 const rows=await idb.cache.negotiations.getAll();
 return new Map(rows.filter(n=>n.weekly?.season===g.season&&marketHold(n.weekly)).map(n=>[n.pid,n]));
}
async function addRival(n,bid){
 const fresh=await idb.cache.negotiations.get(n.pid);
 if(!fresh?.weekly||!Weekly.protectedOffer(fresh.weekly,g.daysLeft)||g.userTids.includes(bid.tid))return false;
 const clubs=await idb.cache.teams.getAll(),byTid=new Map(clubs.map(t=>[t.tid,t]));
 const root=tid=>Academy.root(byTid.get(tid))??tid,owner=root(bid.tid);
 if(g.userTids.includes(owner)||owner===root(fresh.tid))return false;
 const rivals=fresh.weekly.rivals||[];
 if(rivals.length>=3||rivals.some(b=>root(b.tid)===owner))return false;
 const active=await rivalMarket();if([...active.values()].some(row=>(row.weekly.rivals||[]).some(b=>root(b.tid)===owner)))return false;
 fresh.weekly={...fresh.weekly,rivals:[...rivals,bid]};await idb.cache.negotiations.put(fresh);
 n.weekly=fresh.weekly;
 const p=await idb.cache.players.get(n.pid);
 await reply(n,p,'rival',(g.teamNamesCache[bid.tid]||'A rival club')+' has offered '+helpers.formatCurrency(bid.amount/1000,'K')+' per year for '+bid.years+' season(s).');
 return true;
}
async function resolveWeekly(daysLeft){
 const negotiations=(await idb.cache.negotiations.getAll()).filter(n=>n.weekly).sort((a,b)=>a.pid-b.pid);
 for(const n of negotiations){
  const w=n.weekly,p=await idb.cache.players.get(n.pid);
  if(w.season!==g.season||!g.userTids.includes(n.tid)){await idb.cache.negotiations.delete(n.pid);continue;}
  if(['rejected','withdrawn','draft'].includes(w.status)){if(daysLeft===0)await idb.cache.negotiations.delete(n.pid);continue;}
  if(!p||p.tid!==PLAYER.FREE_AGENT){await reply(n,p,'unavailable','The player is no longer a free agent.');await idb.cache.negotiations.delete(n.pid);continue;}
  // Avoid repeated budget/roster checks on days without a decision.
  if(w.status==='counter'?daysLeft>w.expires:daysLeft>w.due)continue;
  const preferredYears=w.preferredYears??n.player.years;
  const appeals=new Map();
  if(Talent.active(g))for(const tid of new Set([n.tid,...(w.rivals||[]).map(b=>b.tid)]))appeals.set(tid,await negotiationAppeal(g,idb,p,tid));
  const context=b=>{const reputation=reputationScore(g,b.tid),ambition=Talent.active(g)?Talent.ambition(p):null;return {clubAppeal:appeals.get(b.tid)||0,preferredYears,market:Math.max(1,w.reference??p.contract.amount),mood:effectiveMood(p.freeAgentMood?.[b.tid],reputation),reputation,preference:ambition?Talent.preference(p,{reputation,region:g.teamCountryCache?.[b.tid],age:Talent.age(p,g.season)}):0,salaryWeight:ambition==='earnings'?1.3:1};};
  const validBids=[];for(const bid of w.rivals||[]){if(await freeAgents.eligibleRival(p.pid,bid))validBids.push(bid);}
  if(validBids.length!==(w.rivals||[]).length){w.rivals=validBids;await idb.cache.negotiations.put(n);}
  const bids=Weekly.rankBids(validBids,context);
  const userScore=Weekly.attraction({...w.offer,tid:n.tid},context({tid:n.tid}));
  const settle=async candidates=>{for(const bid of candidates){if(await freeAgents.signRivalOffer(p.pid,bid)){await reply(n,p,'rejected','The player chose '+(g.teamNamesCache[bid.tid]||'a rival club')+' at '+helpers.formatCurrency(bid.amount/1000,'K')+' per year for '+bid.years+' season(s).');await idb.cache.negotiations.delete(n.pid);return true;}}return false;};
  if(w.status==='counter'){
   if(daysLeft<=w.expires){if(await settle(bids))continue;n.weekly={...w,status:'rejected'};await idb.cache.negotiations.put(n);await reply(n,p,'expired','The counteroffer expired without an agreement.');if(daysLeft===0)await idb.cache.negotiations.delete(n.pid);}
   continue;
  }
  if(daysLeft<=w.due&&bids.length&&Weekly.rivalWins(bids[0].score-userScore,w.seed+':'+(w.waits||0))&&await settle(bids.filter(b=>b.score-userScore>.06)))continue;
  const result=Weekly.resolve(w,{rivalGap:bids.length?Math.max(0,bids[0].score-userScore):0,...context({tid:n.tid}),daysLeft,min:g.minContract,max:g.maxContract});
  if(!result)continue;
  if(result.outcome==='rejected'&&await settle(bids))continue;
  if(result.outcome==='accepted'){
   const error=await accept(n.pid,w.offer.amount,w.offer.exp,true);
   if(error){n.weekly={...w,status:'rejected'};await idb.cache.negotiations.put(n);await reply(n,p,'rejected','The player accepted, but the club could not complete the signing: '+error);}
   else await reply(n,p,'accepted','Contract signed at '+helpers.formatCurrency(w.offer.amount/1000,'K')+' per year through '+w.offer.exp+'.');
  }else{
   n.weekly=result.next;await idb.cache.negotiations.put(n);
   const detail=result.outcome==='counter'?'The player requests '+helpers.formatCurrency(result.next.quote/1000,'K')+' per year for '+(result.next.quoteYears??n.player.years)+' season(s). Respond before the next deadline.':result.outcome==='undecided'?'The player needs more time. A further reply is expected within a week.':'The player declined the offer. Talks are closed for this window.';
   await reply(n,p,result.outcome,detail);
  }
  if(daysLeft===0)await idb.cache.negotiations.delete(n.pid);
 }
}
async function protectedPids(){
 const rows=await idb.cache.negotiations.getAll();
 return new Set(rows.filter(n=>n.weekly?.season===g.season&&marketHold(n.weekly)).map(n=>n.pid));
}

export default {
    accept,
    cancel,
    cancelAll,
    create,
    weeklyOptions, submitOffer, resolveWeekly, protectedPids, rivalMarket, addRival,
};
