'use strict';
// Presentation-only, edition-local IDs. Never consult the native team cache.
function squad(edition,tid){
 if(!edition||!Number.isSafeInteger(tid)||tid<0)return null;
 return (edition.squads||[]).find(s=>s.tid===tid)||null;
}
function teamRecord(edition,tid){
 const team=squad(edition,tid);if(!team)return null;
 const rows=(edition.matches||[]).filter(m=>m.homeTid===tid||m.awayTid===tid);
 const players=[...team.players,...(team.reserves||[])].map(p=>{let games=0,kills=0,deaths=0,assists=0,wins=0;for(const m of rows){const q=m.sides?.find(s=>s.tid===tid)?.players?.find(q=>q.pid===p.pid);if(q){games++;wins+=Number(m.winner===tid);kills+=q.kills;deaths+=q.deaths;assists+=q.assists;}}return {...p,games,wins,kills,deaths,assists};});
 const wins=rows.filter(m=>m.winner===tid).length;
 const upcoming=(edition.pending||[]).filter(m=>m.homeTid===tid||m.awayTid===tid);
 const champion=edition.finished&&!edition.skippedReason&&(edition.mode==='relay'?edition.variant==='rift-rivals-2017'?edition.champion===tid:edition.regions?.[team.regionIndex]?.name===edition.winningRegion:edition.champion===tid);
 return {team,players,games:rows.length,wins,losses:rows.length-wins,champion,upcoming,matches:rows};
}
function currentTeam(preview,mode,key){
 if(!['national','regional'].includes(mode)||typeof key!=='string')return null;
 return (preview?.[mode]||[]).find(t=>t.key===key)||null;
}
module.exports={squad,teamRecord,currentTeam};
