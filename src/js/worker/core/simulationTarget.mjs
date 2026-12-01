// A transient, result-based play target. Never persisted or retargeted during a run.
import Live from '../../../editor/live-tournament.js';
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
 if(!['series','competition'].includes(mode)||![g.PHASE.MSI,g.PHASE.PLAYOFFS].includes(g.phase))return null;
 const base={lid:g.lid,year:g.season,split:g.seasonSplit,phase:g.phase,mode};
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
 if(target.kind==='studio'){
 const cup=activeCups(g).find(c=>Live.editionKey(c)===target.edition);
 return !cup||(target.mode==='series'&&!cup.state.stage.current.some(m=>m.id===target.seriesId&&m.winner===null));
 }
 if(activeCups(g).length)return true;
 if(target.mode==='competition')return false;
 const bracket=await nativeBracket(g,idb);return bracket?.currentRound!==target.round;
}
