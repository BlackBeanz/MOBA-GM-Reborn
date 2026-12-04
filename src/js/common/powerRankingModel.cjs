'use strict';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const roles=['TOP','JGL','MID','ADC','SUP'],weights=[2.4,2.2,2,1.8,1.6];
function score(players,get){const seen=new Set();let result=0;for(const p of players.slice().sort((a,b)=>get(b)-get(a)||a.pid-b.pid)){const role=p.pos||p.ratings?.[p.ratings.length-1]?.pos;if(!roles.includes(role)||seen.has(role))continue;result+=weights[seen.size]*get(p);seen.add(role);}return result;}
function ranks(rows,key,rank,eligible=()=>true){const sorted=rows.filter(eligible).sort((a,b)=>b[key]-a[key]||a.tid-b.tid);sorted.forEach((t,i)=>t[rank]=i+1);for(const t of rows)if(!eligible(t))t[rank]=null;}
function weightedRank(t){const w=t.performanceRank==null?0:Math.min(4,Math.max(0,t.gp||0));return (t.performanceRank??0)*w+(6-w)*t.talentRank;}
function powerScore(t,n){return n>1?100*(6*n-weightedRank(t))/(6*(n-1)):100;}
function calculate(teams,players,confs){const byTid=new Map(teams.map(t=>[t.tid,[]])),names=new Map(confs.map(c=>[c.cid,c.name]));for(const p of players)if(byTid.has(p.tid))byTid.get(p.tid).push(p);
const value=p=>finite(p.valueNoPot)?p.valueNoPot:0,mmr=p=>finite(p.valueMMR)?p.valueMMR:value(p);
const rows=teams.map(t=>{const roster=byTid.get(t.tid),gp=t.stats?.gp??0,diff=gp>0&&finite(t.stats?.pf)&&finite(t.stats?.oppTw)?t.stats.pf-t.stats.oppTw:null;return {...t,numPlayers:roster.length,teamConf:names.get(t.cid)||'Unassigned',talent:score(roster,value),talentMMR:score(roster,mmr),diff,performance:diff,gp};});
ranks(rows,'talent','talentRank');ranks(rows,'talentMMR','talentRankMMR');ranks(rows,'performance','performanceRank',t=>t.diff!==null);
rows.sort((a,b)=>weightedRank(a)-weightedRank(b)||a.tid-b.tid);rows.forEach((t,i)=>t.overallRank=i+1);
const groups=new Map();for(const t of rows){if(!groups.has(t.cid))groups.set(t.cid,{tid:t.cid,cid:t.cid,teamConf:t.teamConf,regions:new Set(),teams:0,talent:0,talentMMR:0});const c=groups.get(t.cid);if(t.country)c.regions.add(t.country);c.teams++;c.talent+=t.talent;c.talentMMR+=t.talentMMR;}
const conferences=Array.from(groups.values(),c=>({...c,country:Array.from(c.regions).sort().join(', '),regions:undefined,talent:c.talent/c.teams,talentMMR:c.talentMMR/c.teams}));ranks(conferences,'talent','talentRank');ranks(conferences,'talentMMR','talentRankMMR');conferences.sort((a,b)=>a.talentRank-b.talentRank);return {teams:rows,conferences};}
module.exports={calculate,powerScore};
