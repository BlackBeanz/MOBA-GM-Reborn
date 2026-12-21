// A transient, result-based play target. Never persisted or retargeted during a run.
import RepresentativeEvents from '../../common/representativeEvents.cjs';
import Live from '../../../editor/live-tournament.js';
import Studio from '../../../editor/engine.js';
import {nextRegularPhase} from './modularLifecycle.mjs';
// Keep the menu and RPC admission on the same split-aware predicates.
export function regularAdvance(g){return nextRegularPhase(g)!==null;}
export function splitCompetitionAdvance(g){return g.studioProject?.modularOnly===true&&[g.PHASE.MSI,g.PHASE.PLAYOFFS].includes(g.phase);}
export function upcomingMainEvent(g){if(!splitCompetitionAdvance(g))return null;const cups=activeCups(g);if(!cups.length)return null;if(g.seasonSplit==='Winter'&&Studio.select(g.studioProject,g.season,g.gameType)?.winterDraft?.nationsCup&&!g.studioRepresentativeEvents?.some(e=>e.id==='world-cup-'+g.season))return {competitionId:'nations-world-cup',name:'Nations World Cup'};if(cups.some(c=>c.position!=='pre'))return null;const rules=Studio.competitionSchedule(g.studioProject,g.season,g.gameType,g.seasonSplit);return rules.replaceNative?rules.post[0]||null:null;}
export function activeCups(g){
 if (![g.PHASE.MSI,g.PHASE.PLAYOFFS].includes(g.phase)) return [];
 return [g.studioTournament,...(g.studioTournamentPeers||[])].filter(c=>c?.state&&!c.state.finished&&!c.nativeStarted&&c.year===g.season&&c.split===g.seasonSplit);
}
export function selectCup(g){const cups=activeCups(g);return cups.find(c=>c.state.teams.some(t=>t.tid===g.userTid))||cups[0];}
export function selectSeries(g,cup=selectCup(g)){
 const matches=cup?.state.stage.current.filter(m=>m.winner===null)||[];
 return matches.find(m=>m.a===g.userTid||m.b===g.userTid)||matches[0];
}
async function nativeBracket(g,idb){return (g.phase===g.PHASE.MSI?idb.cache.msiSeries:idb.cache.playoffSeries).get(g.season);}
export async function createTarget(g,idb,mode){
 if(!['series','competition','mainEvent'].includes(mode)||![g.PHASE.MSI,g.PHASE.PLAYOFFS].includes(g.phase))return null;
 const base={lid:g.lid,year:g.season,split:g.seasonSplit,phase:g.phase,mode};
 if(mode==='mainEvent'){const event=upcomingMainEvent(g);return event?{...base,kind:'studio-main',competitionId:Live.identity(event),label:'Until '+event.name}:null;}
 const representative=RepresentativeEvents.activeModular(g);
 if(representative)return mode==='competition'?{...base,kind:'representative',edition:representative.id,label:representative.name}:null;
 const cup=selectCup(g);
 if(cup){const match=selectSeries(g,cup);if(mode==='series'&&!match)return null;
 return {...base,kind:'studio',edition:Live.editionKey(cup),...(mode==='series'?{seriesId:match.id}:{}),label:mode==='series'?`Current series — ${cup.name}`:`${cup.name}`};}
 // A finished modular checkpoint may be waiting for the next scheduler pass.
 // Do not accidentally select a stale native bracket in that case.
 const c=g.studioTournament;if(c?.year===g.season&&c.split===g.seasonSplit&&!c.nativeStarted)return null;
 const bracket=await nativeBracket(g,idb);if(!Number.isInteger(bracket?.currentRound))return null;
 return {...base,kind:'native',round:bracket.currentRound,label:mode==='series'?'Current round':'Current competition'};
}
export async function targetReached(g,idb,target){
 if(!target)return false;
 if(g.lid!==target.lid||g.season!==target.year||g.seasonSplit!==target.split||g.phase!==target.phase)return true;
 if(target.kind==='representative')return !RepresentativeEvents.activeModular(g)||RepresentativeEvents.activeModular(g).id!==target.edition;
 if(target.kind==='studio-main')return target.competitionId==='nations-world-cup'?!!g.studioRepresentativeEvents?.some(e=>e.id==='world-cup-'+g.season):activeCups(g).some(c=>Live.identity(c)===target.competitionId);
 if(target.kind==='studio'){
 const cup=activeCups(g).find(c=>Live.editionKey(c)===target.edition);
 return !cup||(target.mode==='series'&&!cup.state.stage.current.some(m=>m.id===target.seriesId&&m.winner===null));
 }
 if(activeCups(g).length)return true;
 if(target.mode==='competition')return false;
 const bracket=await nativeBracket(g,idb);return bracket?.currentRound!==target.round;
}
