'use strict';
const fs=require('node:fs');
function audit(save){
 const players=save.players||[], teams=save.teams||[], games=save.games||[];
 const attrs=Object.fromEntries((save.gameAttributes||[]).map(a=>[a.key,a.value]));
 const years={}; for(const t of teams)for(const s of t.seasons||[]){const y=years[s.season]??={wins:0,losses:0,teams:0};y.wins+=s.won||0;y.losses+=s.lost||0;y.teams++;}
 const roleGaps=[], shortRosters=[];const roles=['TOP','JGL','MID','ADC','SUP'];
 for(const t of teams){const roster=players.filter(p=>p.tid===t.tid);const missing=roles.filter(r=>!roster.some(p=>(p.ratings?.at(-1)?.pos||p.pos)===r));if(missing.length)roleGaps.push({tid:t.tid,missing});if(roster.length<(attrs.minRosterSize||5))shortRosters.push({tid:t.tid,size:roster.length});}
 let playedRows=0,championCountMismatch=0,championCountInflated=0;
 for(const p of players)for(const s of p.stats||[]){if(s.gp>0){playedRows++;const count=(s.championStats||[]).reduce((sum,c)=>sum+(c.gp||0),0);if(count!==s.gp)championCountMismatch++;if(count>s.gp)championCountInflated++;}}
 const issues=[]; const gids=new Set();
 for(const m of games){const [a,b]=m.teams||[];const errors=[];if(gids.has(m.gid))errors.push('duplicate gid');gids.add(m.gid);if(!a||!b){issues.push({gid:m.gid,errors:['missing teams']});continue;}
  for(const t of [a,b]){if(t.players?.filter(p=>p.min>0).length!==5)errors.push('starter count');for(const key of ['fg','fga','fgp','tp'])if(t[key]!==t.players?.reduce((n,p)=>n+(p[key]||0),0))errors.push(`${key} sum`);}
  if(a.fg!==b.fga||b.fg!==a.fga)errors.push('kills/deaths');if(a.pts+b.pts!==1)errors.push('winner');const names=(m.draft||[]).map(d=>d.draft?.name);if(names.length!==20||new Set(names).size!==20)errors.push('draft count/duplicates');if(errors.length)issues.push({gid:m.gid,errors});
 }
 const bytes=o=>Buffer.byteLength(JSON.stringify(o));const compactGames=games.map(m=>({...m,draft:(m.draft||[]).map(({pid,draft})=>({pid,draft:Object.fromEntries(['tid','originalTid','round','pick','hid','cpid','name','nameReal','posPlayer','rosterOrder','role','lane','draftValue'].filter(k=>draft[k]!==undefined).map(k=>[k,draft[k]]))}))}));
 return {phase:save.meta?.phaseText,teams:teams.length,players:players.length,retainedGames:games.length,awards:save.awards?.length,playoffRecords:save.playoffSeries?.length,msiRecords:save.msiSeries?.length,regularSeasonByYear:years,unbalancedYears:Object.entries(years).filter(([,y])=>y.wins!==y.losses).map(([year])=>year),playedRows,championCountMismatch,championCountInflated,roleGaps,shortRosters,boxScoreIssues:issues.length,examples:issues.slice(0,10),duplicatePlayerIds:players.length-new Set(players.map(p=>p.pid)).size,compactGameBytes:bytes(games),estimatedCompactDraftGameBytes:bytes(compactGames)};
}
if(require.main===module){try{const f=process.argv[2];if(!f)throw Error('Usage: npm run audit -- "path-to-league.json"');const save=JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));console.log(JSON.stringify(audit(save),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={audit};
