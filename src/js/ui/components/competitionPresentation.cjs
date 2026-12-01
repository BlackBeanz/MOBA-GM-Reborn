'use strict';
const Live=require('../../../editor/live-tournament.js');
const Results=require('./studioCupResults.cjs');
function selectEdition(editions,{season,split,selected,replacement=false}={}){
 const options=split?editions.filter(e=>e.year===season&&e.split===split):editions;
 const matching=options.filter(e=>season===undefined||e.year===season);
 const preferred=matching.find(e=>e.state&&!e.state.finished)|| (replacement?matching.find(e=>e.replacesNative):null) || matching[0] || (!split?options[0]:null);
 return {options,cup:options.find(e=>Live.editionKey(e)===selected)||preferred};
}
function currentCup(g){const valid=c=>c?.state&&c.year===g.season&&c.split===g.seasonSplit;const c=g.studioTournament;if(!valid(c)||c.state.finished||![g.PHASE?.MSI,g.PHASE?.PLAYOFFS].filter(p=>p!==undefined).includes(g.phase))return null;return [c,...(g.studioTournamentPeers||[])].find(x=>valid(x)&&x.state.teams.some(t=>t.tid===g.userTid))||c;}
function teamSeries(cup,tid){if(!cup?.state)return {pending:[],completed:[],entered:false};const matches=Results.stages(cup.state).flatMap(s=>s.rounds.flatMap(r=>r.matches.map(m=>({...m,round:r.label||`Round ${r.round}`,stage:s.label})))).filter(m=>m.a===tid||m.b===tid);return {entered:cup.state.teams.some(t=>t.tid===tid),pending:matches.filter(m=>m.winner==null),completed:matches.filter(m=>m.winner!=null).reverse()};}
function conferenceLabel(team,confs,divs){return Live.conferenceLabel(team,confs,divs);}
module.exports={selectEdition,currentCup,teamSeries,conferenceLabel};
