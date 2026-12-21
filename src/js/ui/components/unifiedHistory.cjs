'use strict';
// Read-only presentation of native per-game rows and independent modular totals.
const Live=require('../../../editor/live-tournament.js');
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const splitOrder=s=>s==='Winter'?0:s==='Spring'?1:s==='Summer'?2:3;
const compare=(a,b)=>b.year-a.year||splitOrder(b.split)-splitOrder(a.split)||(b.order??0)-(a.order??0)||String(a.key).localeCompare(String(b.key));
const fields=[['gp','GP'],['wins','W'],['min','Min'],['fg','K'],['fga','D'],['fgp','A'],['kda','KDA'],['scKills','Tower K'],['pf','Tower Dst'],['orb','Tower A'],['gs','Starts'],['fgaLowPost','Inhib D'],['fgLowPost','Inhib A'],['tp','CS'],['tpa','Opp CS'],['ft','CS20'],['fta','Opp CS20'],['fgMidRange','Jungle'],['oppJM','River'],['riftKills','Herald K'],['riftAssists','Herald A'],['drb','Dragon K'],['blk','Dragon A'],['tov','Baron K'],['ast','Baron A'],['firstBlood','FB'],['trb','Gold (k)']];
const kda=(k,d,a)=>[k,d,a].every(finite)?d>0?(k+a)/d:k+a>0?Infinity:0:undefined;
const rate=(v,n)=>finite(v)&&n>0?v/n:undefined;
function playerRows(player,entries){
 const native=(player.stats||[]).filter(p=>finite(p.gp)&&p.gp>0).map((p,i)=>({...p,key:'native:'+i,year:p.season,split:p.seasonSplit||'Unknown',order:p.playoffs?-1:-2,kind:p.playoffs?'native':'regular',event:p.playoffs?'Native playoff aggregate':'Regular season',kda:kda(p.fg,p.fga,p.fgp)}));
 const modular=Live.careerFor(entries,'player',player.pid).flatMap(({edition:e,records,honors})=>(records.length?records:[{tid:honors[0]?.tid}]).map(p=>{const line=Live.playerStatLine(p);return ({key:Live.editionKey(e)+':'+p.tid,year:e.year,split:e.split,order:e.order??0,kind:'modular',event:e.name,edition:e,tid:p.tid,abbrev:e.teams.find(t=>t.tid===p.tid)?.abbrev,age:finite(player.born?.year)?e.year-player.born.year:undefined,gp:p.games,wins:p.wins,fg:rate(p.kills,p.games),fga:rate(p.deaths,p.games),fgp:rate(p.assists,p.games),kda:kda(p.kills,p.deaths,p.assists),honors:honors.filter(h=>h.tid===p.tid),partial:e.telemetryGames!==e.games||!finite(p.games),...Object.fromEntries(Object.entries(line).map(([k,v])=>[k,v.value])),fieldCoverage:Object.fromEntries(Object.entries(line).map(([k,v])=>[k,v.games]))});}));
 return native.concat(modular).sort(compare);
}
function totals(rows){
 const result={},coverage={};const gp=rows.reduce((n,r)=>n+(finite(r.gp)?r.gp:0),0);
 result.gp=gp;coverage.gp=gp;
 for(const [k] of fields){if(k==='gp'||k==='kda')continue;const known=rows.filter(r=>finite(r[k])&&finite(r.gp)&&r.gp>0),covered=r=>r.fieldCoverage?.[k]??r.gp,n=known.reduce((s,r)=>s+covered(r),0);coverage[k]=n;if(n)result[k]=known.reduce((s,r)=>s+r[k]*(['wins','gs'].includes(k)?1:covered(r)),0)/(['wins','gs'].includes(k)?1:n);}
 const known=rows.filter(r=>r.gp>0&&['fg','fga','fgp'].every(k=>finite(r[k])));coverage.kda=known.reduce((s,r)=>s+r.gp,0);if(coverage.kda){const sums=['fg','fga','fgp'].map(k=>known.reduce((s,r)=>s+r[k]*r.gp,0));result.kda=kda(...sums);}
 return {result,coverage,partial:rows.some(r=>r.partial||!finite(r.gp))};
}
function teamRows(history,entries,tid,bothSplits,gameType=bothSplits?6:0,yearType){
 const rows=[],replaced=new Set(entries.filter(e=>e.replacesNative).map(e=>`${e.year}:${e.split}`));for(const h of history||[]){for(const [split,w,l] of bothSplits?[['Spring',h.wonSpring,h.lostSpring],['Summer',h.won,h.lost]]:[['Summer',h.won,h.lost]])if(finite(w)&&finite(l)&&w+l>0)rows.push({key:`regular:${h.season}:${split}`,year:h.season,split,kind:'regular',event:'Regular season',order:-2,w,l});for(const [split,n,max] of bothSplits?[['Spring',h.playoffRoundsWonMSI,2],['Summer',h.playoffRoundsWon,nativeChampRounds(gameType,yearType)]]:[['Summer',h.playoffRoundsWon,nativeChampRounds(gameType,yearType)]])if(Number.isInteger(n)&&n>=0&&max!==null&&!replaced.has(`${h.season}:${split}`))rows.push({key:`native:${h.season}:${split}`,year:h.season,split,kind:'native',event:split==='Spring'?'Native MSI':bothSplits||Number(gameType)===5?'Native Worlds':'Native championship',order:-1,champion:n===max,place:n===max-1?2:undefined,nativeRounds:n});}
 for(const r of Live.careerFor(entries,'team',tid))rows.push({key:Live.editionKey(r.edition),year:r.edition.year,split:r.edition.split,kind:'modular',event:r.edition.name,edition:r.edition,order:r.edition.order??0,w:r.record?.gameWins,l:r.record?.gameLosses,record:r.record,place:r.place,champion:r.champion,prize:r.prize});
 return rows.sort(compare);
}
function nativeChampRounds(gameType,yearType){switch(Number(gameType)){case 0:case 4:case 6:case 7:return 3;case 1:return 27;case 2:return 4;case 3:return Number(yearType)===2019?4:6;case 5:return Number(yearType)===2019?10:6;default:return null;}}
// Uses recorded native season counters, not inferred wins from a replacement calendar.
function nativeEvents(teams,awards,gameType,yearType){
 const double=Number(gameType)>=6,years=new Map(),awardMap=new Map((awards||[]).map(a=>[a.season,a]));
 for(const t of teams||[])for(const s of t.seasonAttrs||[]){if(!Number.isInteger(s.season))continue;const row={tid:t.tid,abbrev:t.abbrev,region:t.region,name:t.name,...s};if(!years.has(s.season))years.set(s.season,[]);years.get(s.season).push(row);}
 const rows=[];for(const [year,clubs] of years)for(const split of double?['Spring','Summer']:['Summer']){
 const spring=split==='Spring',rounds=spring?2:nativeChampRounds(gameType,yearType),field=spring?'playoffRoundsWonMSI':double?'playoffRoundsWonWorlds':'playoffRoundsWon';
 const played=clubs.filter(c=>finite(double?c[spring?'wonSpring':'wonSummer']:c.won)&&finite(double?c[spring?'lostSpring':'lostSummer']:c.lost));
 const wins=played.reduce((n,c)=>n+(double?c[spring?'wonSpring':'wonSummer']:c.won),0),losses=played.reduce((n,c)=>n+(double?c[spring?'lostSpring':'lostSummer']:c.lost),0);
 if(wins+losses>0)rows.push({key:`regular:${year}:${split}`,year,split,kind:'regular',event:'Regular season',order:-2,games:wins===losses?wins:undefined,clubs:played.filter(c=>(double?c[spring?'wonSpring':'wonSummer']:c.won)+(double?c[spring?'lostSpring':'lostSummer']:c.lost)>0).length});
 const champs=rounds===null?[]:clubs.filter(c=>c[field]===rounds),runners=clubs.filter(c=>c[field]===rounds-1);
 if(champs.length===1)rows.push({key:`native:${year}:${split}`,year,split,kind:'native',event:spring?'Native MSI':double||Number(gameType)===5?'Native Worlds':'Native championship',order:-1,champion:champs[0],runner:runners.length===1?runners[0]:undefined,awards:!spring?{finalsMvp:awardMap.get(year)?.finalsMvp,mvp:awardMap.get(year)?.mvp}:undefined});
 }
 return rows.sort(compare);
}
function eventRows(native,entries,catalog,representative=[]){
 const replacements=new Set(entries.filter(e=>e.replacesNative).map(e=>`${e.year}:${e.split}`));
 for(const c of catalog)if(c.replacesNative)replacements.add(`${c.year}:${c.split}`);
 const rows=native.filter(r=>r.kind!=='native'||!replacements.has(`${r.year}:${r.split}`));const archived=new Map(catalog.map(c=>[Live.editionKey(c),c]));
 const known=new Set();for(const e of entries){const key=Live.editionKey(e),c=archived.get(key);known.add(key);rows.push({key,year:e.year,split:e.split,kind:'modular',event:e.name,order:e.order,edition:e,champion:e.champion,runner:e.placements?.length>1?e.teams.find(t=>t.tid===e.placements[1])||{tid:e.placements[1]}:undefined,games:e.games,clubs:e.detail?e.teams.length:undefined,prizes:Array.isArray(e.payments)?e.payments.reduce((n,p)=>n+p.amount,0):undefined,archive:!!c?.state,status:'Completed',available:!!c});}
 for(const c of catalog){const key=Live.editionKey(c);if(known.has(key))continue;const finished=c.state?.finished||c.summaryOnly;rows.push({key,year:c.year,split:c.split,kind:'modular',event:c.name,order:c.order,edition:c,champion:finished?(c.state?c.state.teams.find(t=>t.tid===c.state.qualified[0]):c.champion):undefined,games:c.state?.games??c.games,clubs:c.state?.teams.length,prizes:Array.isArray(c.prizePayments)?c.prizePayments.reduce((n,p)=>n+p.amount,0):undefined,archive:!!c.state,status:finished?'Completed':'In progress',available:true});}
 return rows.concat(representative.filter(r=>r.kind==='representative')).sort(compare);
}
// Original competition-entry order within each conference; never stage reseed or guessed historical ranking.
function regionalSeeds(teams){const counts=new Map(),map=new Map();if(!Array.isArray(teams)||!teams.every(t=>Number.isInteger(t.cid)))return map;if(new Set(teams.map(t=>t.cid)).size<2)return map;for(const t of teams){const n=(counts.get(t.cid)||0)+1;counts.set(t.cid,n);map.set(t.tid,n);}return map;}
function validColor(s){return typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s);}
function colorInk(hex){if(!validColor(hex))return undefined;const c=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]>.179?'#000000':'#ffffff';}
function teamPath(tid,cache,season){return Number.isInteger(tid)&&tid>=0&&typeof cache?.[tid]==='string'&&cache[tid]?['roster_by_id',tid,...(Number.isInteger(season)?[season]:[])]:null;}
module.exports={fields,playerRows,totals,teamRows,nativeEvents,eventRows,regionalSeeds,validColor,colorInk,teamPath};
