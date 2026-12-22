'use strict';
// Read-only cohort comparison. Counts regular-season appearances, not inferred unemployment.
const fs=require('node:fs'),zlib=require('node:zlib');
function attributes(d){return Array.isArray(d.gameAttributes)?Object.fromEntries(d.gameAttributes.map(x=>[x.key,x.value])):d.gameAttributes||{};}
const rating=(p,y)=>p.ratings?.find(r=>r.season===y)?.ovr;
const games=(p,y)=>(p.stats||[]).filter(s=>s.season===y&&!s.playoffs).reduce((n,s)=>n+(Number.isFinite(s.gp)?s.gp:0),0);
const tag=p=>p.userID||p.gamerTag||p.name||[p.firstName,p.lastName].filter(Boolean).join(' ')||String(p.pid);
function audit(d,{threshold=75,year=attributes(d).season-1}={}){
 const current=attributes(d).season;
 if(!Number.isInteger(year)||!Number.isFinite(threshold)||!Number.isInteger(current)||year>=current)throw Error('Specify a completed season and numeric threshold.');
 const players=d.players||[];
 const cohort=players.filter(p=>rating(p,year)>=threshold&&games(p,year-1)>0);
 const inactive=cohort.filter(p=>games(p,year)===0);
 const free=players.filter(p=>p.tid===-1&&rating(p,current)>=threshold);
 return {saveSeason:current,cohortSeason:year,threshold,establishedElite:cohort.length,zeroRegularSeasonGames:inactive.length,zeroGameRate:cohort.length?inactive.length/cohort.length:null,currentEliteFreeAgents:free.length,totalCurrentFreeAgents:players.filter(p=>p.tid===-1).length,inactivePlayers:inactive.map(p=>({pid:p.pid,tag:tag(p),ovr:rating(p,year),previousGames:games(p,year-1),currentTid:p.tid})).sort((a,b)=>b.ovr-a.ovr||a.pid-b.pid),currentElite:free.map(p=>({pid:p.pid,tag:tag(p),ovr:rating(p,current),ask:p.contract?.amount,wait:p.studioMarketWait})).sort((a,b)=>b.ovr-a.ovr||a.pid-b.pid)};
}
function read(file){let b=fs.readFileSync(file);if(b[0]===0x1f&&b[1]===0x8b)b=zlib.gunzipSync(b);return JSON.parse(b.toString('utf8').replace(/^\uFEFF/,''));}
if(require.main===module){const [file,y,threshold]=process.argv.slice(2);if(!file){console.error('Usage: npm run audit:employment -- league.json[.gz] [completedSeason] [threshold]');process.exit(1);}try{console.log(JSON.stringify(audit(read(file),{...(y?{year:Number(y)}:{}),...(threshold?{threshold:Number(threshold)}:{})}),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={audit,read};
