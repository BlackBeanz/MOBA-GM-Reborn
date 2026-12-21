// View selection and read-only representative scouting; no game state writes.
import {g} from '../../common';
import {idb} from '../db';
import Identity from '../../common/representativeIdentity.cjs';
import Honors from '../../common/representativeHonors.cjs';
import Relay from '../../common/regionalRelay.cjs';
import RepresentativeEvents from '../../common/representativeEvents.cjs';
import Representatives from '../../common/representativeSelection.cjs';
async function representativePreview(inputs,updateEvents,state){
 if(inputs.split==='Winter'||g.studioProject?.matchEngineVersion!==3)return {representativePreview:null};
 if(!state?.representativePreview||updateEvents.some(e=>['firstRun','playerMovement','newPhase','gameSim'].includes(e))){
  const [clubs,players]=await Promise.all([idb.cache.teams.getAll(),idb.cache.players.indexGetAll('playersByTid',[0,Infinity])]);
  const labels=new Map((g.confs||[]).map(c=>[String(c.cid),c.name]));
  const names=new Map(clubs.map(c=>[c.tid,c.region||c.name||c.abbrev]));
  const publicRows=(mode)=>Representatives.select(players,clubs,{mode,reserveCount:2,...(mode==='regional'?{allStarYear:g.season}:{})}).map(({strength,...entry})=>({...entry,label:mode==='regional'?labels.get(entry.key)||'Region '+entry.key:entry.key,identity:Identity.identity(mode,mode==='regional'?labels.get(entry.key)||'Region '+entry.key:entry.key,mode==='regional'?(g.confs||[]).find(c=>String(c.cid)===entry.key)?.abbrev||entry.key:entry.key),starters:(entry.starters||[]).map(p=>({...p,club:names.get(p.clubTid)||'Club #'+p.clubTid})),reserves:(entry.reserves||[]).map(p=>({...p,club:names.get(p.clubTid)||'Club #'+p.clubTid}))}));
  return {representativePreview:{regional:publicRows('regional'),national:publicRows('national'),relay:Relay.options(players,clubs,g.divs,g.confs)}};
 }
}
function representativeEditions(){const events=Array.isArray(g.studioRepresentativeEvents)?g.studioRepresentativeEvents:[];return {representativeEvents:events.map(e=>({...RepresentativeEvents.publicView(e),podium:Honors.summarize(e)?.podium||[],individualAwards:Honors.individualAwards(e)})),representativeHonors:Honors.medalTable(events)};}
export default {runBefore:[inputs=>({requestedEdition:typeof inputs.edition==='string'?inputs.edition:null,requestedSplit:inputs.split==='Winter'?'Winter':null,representativeOnly:inputs.representative===true,teamDirectory:inputs.teamDirectory===true,teamMode:typeof inputs.teamMode==='string'?inputs.teamMode:null,teamKey:typeof inputs.teamKey==='string'?inputs.teamKey:null,representativeTid:typeof inputs.representativeTid==='string'&&/^\d+$/.test(inputs.representativeTid)?Number(inputs.representativeTid):null,requestedRepresentative:typeof inputs.representativeEdition==='string'?inputs.representativeEdition:null}),representativePreview,representativeEditions]};
