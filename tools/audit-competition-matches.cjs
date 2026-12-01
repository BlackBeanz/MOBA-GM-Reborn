'use strict';
// Match capture audit. Missing historical evidence is a coverage limitation, not an error.
const fs=require('node:fs'),L=require('../src/editor/live-tournament.js');
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0),keys=['games','wins','kills','deaths','assists'];
const valid=n=>Number.isFinite(n)&&n>=0;
function audit(save){
 const attrs=Array.isArray(save.gameAttributes)?Object.fromEntries(save.gameAttributes.map(a=>[a.key,a.value])):save.gameAttributes||{};
 const editions=new Map((attrs.studioCareerLedger||[]).map(e=>[L.editionKey(e),{entry:e,games:e.games,capture:e.matchCapture,complete:true}]));
 for(const c of [attrs.studioTournament,...(attrs.studioTournamentPeers||[])])if(c?.state&&!editions.has(L.editionKey(c)))editions.set(L.editionKey(c),{entry:c,games:c.state.games,capture:c.matchCapture,complete:false});
 const seenGid=new Set(),seenKey=new Set(),groups=new Map(),issues=[];
 const add=(gid,message)=>issues.push({gid,message});
 let native=0,modular=0;
 for(const r of save.games||[]){
  if(seenGid.has(r.gid))add(r.gid,'Duplicate gid');seenGid.add(r.gid);
  const c=r.competition;if(!c){native++;continue;}modular++;
  if(!Number.isSafeInteger(r.gid)||r.gid<0||c.version!==1||!Number.isInteger(c.stageIndex)||c.stageIndex<0||!Number.isInteger(c.seriesId)||c.seriesId<1||!Number.isInteger(c.gameNumber)||c.gameNumber<1||!Number.isInteger(c.bestOf)||c.bestOf<c.gameNumber||c.editionKey!==L.editionKey({competitionId:c.competitionId,name:c.name,year:r.season,split:r.seasonSplit})||c.key!==JSON.stringify([c.editionKey,c.stageIndex,c.seriesId,c.gameNumber]))add(r.gid,'Invalid match identity');
  if(seenKey.has(c.key))add(r.gid,'Duplicate match key');seenKey.add(c.key);
  const group=groups.get(c.editionKey)||{retained:0,starterKdaGames:0,players:new Map(),teamWins:new Map()};groups.set(c.editionKey,group);group.retained++;
  const sides=r.teams||[],[a,b]=sides;
  if(sides.length!==2||!a||!b||a.tid===b.tid||!Number.isFinite(a.pts)||!Number.isFinite(b.pts)||a.pts===b.pts||r.won?.tid!==(a.pts>b.pts?a.tid:b.tid)||r.lost?.tid!==(a.pts>b.pts?b.tid:a.tid)){add(r.gid,'Invalid matchup or winner');continue;}
  group.teamWins.set(r.won.tid,(group.teamWins.get(r.won.tid)||0)+1);
  const starters=sides.flatMap(t=>(t.players||[]).filter(p=>p.gs===1).map(p=>({...p,tid:t.tid})));
  const validKda=starters.length===10&&sides.every(t=>starters.filter(p=>p.tid===t.tid).length===5)&&new Set(starters.map(p=>p.pid)).size===10&&starters.every(p=>Number.isInteger(p.pid)&&[p.fg,p.fga,p.fgp].every(valid));
  if(!r.coverage?.starterKda)continue; // Source explicitly reported incomplete telemetry.
  if(!validKda){add(r.gid,'Invalid complete-KDA flag');continue;}
  group.starterKdaGames++;
  if(sum(starters,p=>p.fg)!==sum(starters,p=>p.fga))add(r.gid,'Kills/deaths do not reconcile');
  for(const p of starters){const k=p.pid+':'+p.tid,row=group.players.get(k)||{games:0,wins:0,kills:0,deaths:0,assists:0};row.games++;row.wins+=Number(p.tid===r.won.tid);row.kills+=p.fg;row.deaths+=p.fga;row.assists+=p.fgp;group.players.set(k,row);}
 }
 const rows=[];
 for(const [k,e] of editions){const r=groups.get(k),retained=r?.retained||0,recorded=e.capture?.capturedGames??null,starterKdaGames=r?.starterKdaGames||0;
  if(retained>e.games||recorded!==null&&(recorded>e.games||recorded<retained||e.capture.starterKdaGames>recorded))add(null,'Invalid coverage for '+k);
  if(e.complete&&e.entry.detail&&retained===e.games&&retained>0){for(const t of e.entry.teams||[])if((r.teamWins.get(t.tid)||0)!==t.gameWins)add(null,'Team wins mismatch '+k+' tid '+t.tid);if(starterKdaGames===e.games&&e.entry.telemetryGames===e.games){const players=e.entry.players||[];if(players.length!==r.players.size||players.some(p=>!r.players.has(p.pid+':'+p.tid)||keys.some(v=>p[v]!==r.players.get(p.pid+':'+p.tid)[v])))add(null,'Player totals mismatch '+k);}}
  rows.push({editionKey:k,name:e.entry.name,year:e.entry.year,split:e.entry.split,expectedGames:e.games,capturedGames:recorded,retainedGames:retained,completeStarterGames:starterKdaGames,status:retained===e.games&&e.games>0?'complete match records':recorded===null?'legacy / capture history unknown':retained<recorded?'detail absent or pruned':'partial capture'});
 }
 return {phase:save.meta?.phaseText,boxScoresExported:Array.isArray(save.games),nativeRetainedGames:native,modularRetainedGames:modular,unlinkedEditionKeys:[...groups.keys()].filter(k=>!editions.has(k)),editions:rows,issues};
}
if(require.main===module){try{const file=process.argv[2];if(!file)throw Error('Usage: npm run audit:matches -- <league.json>');const report=audit(JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')));console.log(JSON.stringify(report,null,2));if(report.issues.length)process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={audit};
