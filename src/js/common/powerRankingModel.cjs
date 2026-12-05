'use strict';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const roles=['TOP','JGL','MID','ADC','SUP'],weights=[2.4,2.2,2,1.8,1.6];
function score(players,get){const seen=new Set();let result=0;for(const p of players.slice().sort((a,b)=>get(b)-get(a)||a.pid-b.pid)){const role=p.pos||p.ratings?.[p.ratings.length-1]?.pos;if(!roles.includes(role)||seen.has(role))continue;result+=weights[seen.size]*get(p);seen.add(role);}return result;}
function ranks(rows,key,rank,eligible=()=>true){const sorted=rows.filter(eligible).sort((a,b)=>b[key]-a[key]||a.tid-b.tid);sorted.forEach((t,i)=>t[rank]=i+1);for(const t of rows)if(!eligible(t))t[rank]=null;}
function weightedRank(t){const w=t.performanceRank==null?0:Math.min(4,Math.max(0,t.gp||0));return (t.performanceRank??0)*w+(6-w)*t.talentRank;}
function powerScore(t,n){if(finite(t.powerScore))return t.powerScore;return n>1?100*(6*n-weightedRank(t))/(6*(n-1)):100;}
function calculate(teams,players,confs){const byTid=new Map(teams.map(t=>[t.tid,[]])),names=new Map(confs.map(c=>[c.cid,c.name]));for(const p of players)if(byTid.has(p.tid))byTid.get(p.tid).push(p);
const value=p=>finite(p.valueNoPot)?p.valueNoPot:0,mmr=p=>finite(p.valueMMR)?p.valueMMR:value(p);
const rows=teams.map(t=>{const roster=byTid.get(t.tid),gp=t.stats?.gp??0,diff=gp>0&&finite(t.stats?.pf)&&finite(t.stats?.oppTw)?t.stats.pf-t.stats.oppTw:null;return {...t,numPlayers:roster.length,teamConf:names.get(t.cid)||'Unassigned',talent:score(roster,value),talentMMR:score(roster,mmr),diff,performance:diff,gp};});
ranks(rows,'talent','talentRank');ranks(rows,'talentMMR','talentRankMMR');ranks(rows,'performance','performanceRank',t=>t.diff!==null);
rows.sort((a,b)=>weightedRank(a)-weightedRank(b)||a.tid-b.tid);rows.forEach((t,i)=>t.overallRank=i+1);
const groups=new Map();for(const t of rows){if(!groups.has(t.cid))groups.set(t.cid,{tid:t.cid,cid:t.cid,teamConf:t.teamConf,regions:new Set(),teams:0,talent:0,talentMMR:0});const c=groups.get(t.cid);if(t.country)c.regions.add(t.country);c.teams++;c.talent+=t.talent;c.talentMMR+=t.talentMMR;}
const conferences=Array.from(groups.values(),c=>({...c,country:Array.from(c.regions).sort().join(', '),regions:undefined,talent:c.talent/c.teams,talentMMR:c.talentMMR/c.teams}));ranks(conferences,'talent','talentRank');ranks(conferences,'talentMMR','talentRankMMR');conferences.sort((a,b)=>a.talentRank-b.talentRank);return {teams:rows,conferences};}
// V2 is an evidence-based index, not a rescaled rank. Missing evidence is neutral.
const VERSION=2;
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const probability=(a,b)=>1/(1+Math.pow(10,(b-a)/400));
function previousSnapshot(history,year){return (Array.isArray(history)?history:[]).filter(s=>s?.version===VERSION&&Number.isInteger(s.year)&&s.year<year&&Array.isArray(s.teams)).sort((a,b)=>b.year-a.year)[0]||null;}
function calculateV2(teams,players,confs,{year,games=[],ledger=[],history=[]}={}){
 const base=calculate(teams,players,confs),rows=base.teams,byTid=new Map(rows.map(t=>[t.tid,t])),n=rows.length;
 const old=previousSnapshot(history,year),past=new Map((old?.teams||[]).map(t=>[t.tid,t]));
 // Use tied percentile ranks, so identical or unknown talent does not favor low team IDs.
 const ordered=rows.slice().sort((a,b)=>a.talent-b.talent||a.tid-b.tid);
 for(let i=0;i<n;){let j=i+1;while(j<n&&ordered[j].talent===ordered[i].talent)j++;
  const talent=n>1?100*(i+j-1)/(2*(n-1)):50;
  for(let k=i;k<j;k++){const t=ordered[k],prior=past.get(t.tid),seed=1500+(talent-50)*4;
   Object.assign(t,{talentScore:talent,elo:old?.year===year-1&&finite(prior?.elo)?seed*.35+prior.elo*.65:seed,observedGames:0,observedWins:0,opponentSum:0,recent:[],internationalSum:0,internationalWeight:0});}i=j;
 }
 // Replay only the requested season in scheduled game order, once per unique game ID.
 const seen=new Set();
 for(const gm of (Array.isArray(games)?games:[]).filter(x=>x?.season===year&&Number.isInteger(x.gid)).slice().sort((a,b)=>a.gid-b.gid)){
  const a=byTid.get(gm.won?.tid),b=byTid.get(gm.lost?.tid);if(!a||!b||a===b||seen.has(gm.gid))continue;seen.add(gm.gid);
  const ea=a.elo,eb=b.elo,delta=(gm.playoffs?24:20)*(1-probability(ea,eb));
  a.elo+=delta;b.elo-=delta;
  for(const [t,opp,win] of [[a,eb,true],[b,ea,false]]){t.observedGames++;t.observedWins+=Number(win);t.opponentSum+=opp;t.recent.push(win?'W':'L');if(t.recent.length>10)t.recent.shift();}
 }
 // Prestige 4–5 denotes major international events in the modular career ledger.
 // Decay older finishes and shrink sparse resumes toward neutral.
 const editions=new Set();
 for(const e of Array.isArray(ledger)?ledger:[]){
  if(!Number.isInteger(e?.year)||e.year>year||e.year<year-2||!finite(e.prestige)||e.prestige<4||!Array.isArray(e.placements))continue;
  const key=JSON.stringify([e.year,e.split,e.competitionId||e.name,e.order??0]);if(editions.has(key))continue;editions.add(key);
  const ids=[...new Set((Array.isArray(e.overallPlacements)&&e.overallPlacements.length>=e.placements.length?e.overallPlacements:e.placements).filter(Number.isInteger))];if(ids.length<2)continue;
  const field=Math.max(ids.length,Array.isArray(e.teams)?e.teams.length:0);
  const w=(e.prestige>=5?1.5:1)*Math.pow(.55,year-e.year);
  ids.forEach((tid,i)=>{const t=byTid.get(tid);if(!t)return;t.internationalSum+=w*100*(1-i/(field-1));t.internationalWeight+=w;});
 }
 for(const t of rows){
  const prior=past.get(t.tid),matches=t.observedGames;
  const won=t.seasonAttrs?.won,lost=t.seasonAttrs?.lost,recordGames=finite(won)&&finite(lost)&&won>=0&&lost>=0?won+lost:0;
  // Aggregate domestic record is a limited fallback for deleted or absent box scores.
  const fallback=matches===0&&recordGames>0?50+50*(won-lost)/(recordGames+8):null;
  const eloScore=100*probability(t.elo,1500);
  const performance=fallback??eloScore;
  const international=t.internationalWeight?(50+t.internationalSum)/(1+t.internationalWeight):null;
  const resultWeight=.65*Math.max(old?.year===year-1&&finite(prior?.elo)?0.35:0,matches/(matches+8),fallback!==null?Math.min(.4,recordGames/(recordGames+12)):0);
  const intlWeight=international===null?0:.20;
  const result=clamp(t.talentScore*(1-resultWeight-intlWeight)+performance*resultWeight+(international??0)*intlWeight,0,100);
  Object.assign(t,{powerScore:result,resultScore:performance,internationalScore:international,strengthOfSchedule:matches?t.opponentSum/matches:null,form:t.recent.join(''),rankChange:null,previousRank:prior?.rank??null,evidence:matches?'matches':fallback!==null?'record':'roster',performanceRank:null});
  delete t.opponentSum;delete t.internationalSum;delete t.internationalWeight;delete t.recent;
 }
 ranks(rows,'resultScore','performanceRank',t=>t.observedGames>0||t.evidence==='record');
 rows.sort((a,b)=>b.powerScore-a.powerScore||b.elo-a.elo||a.tid-b.tid);
 rows.forEach((t,i)=>{t.overallRank=i+1;t.rankChange=t.previousRank==null?null:t.previousRank-t.overallRank;});
 const groups=new Map();for(const t of rows){const c=groups.get(t.cid)||{sum:0,n:0};c.sum+=t.powerScore;c.n++;groups.set(t.cid,c);}
 const conferences=base.conferences.map(c=>({...c,powerScore:groups.get(c.cid).sum/groups.get(c.cid).n})).sort((a,b)=>b.powerScore-a.powerScore||a.cid-b.cid);conferences.forEach((c,i)=>c.powerRank=i+1);
 return {teams:rows,conferences,rankingVersion:VERSION,comparisonYear:old?.year??null,observedMatches:seen.size};
}
function snapshot(history,year,result){
 const rows=(Array.isArray(history)?history:[]).filter(s=>s?.version===VERSION&&Number.isInteger(s.year)&&s.year!==year&&s.year<year&&Array.isArray(s.teams));
 rows.push({version:VERSION,year,teams:result.teams.map(t=>({tid:t.tid,cid:t.cid,abbrev:t.abbrev,region:t.region,rank:t.overallRank,score:Math.round(t.powerScore*100)/100,elo:Math.round(t.elo*100)/100}))});
 return rows.sort((a,b)=>a.year-b.year).slice(-30);
}
module.exports={calculate,powerScore,calculateV2,snapshot,previousSnapshot,VERSION};
