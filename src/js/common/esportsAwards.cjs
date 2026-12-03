'use strict';
const roles=['TOP','JGL','MID','ADC','SUP'],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const valid=p=>Number.isFinite(p.stats?.gp)&&p.stats.gp>0&&['fg','fga','fgp'].every(k=>Number.isFinite(p.stats[k])&&p.stats[k]>=0);
const role=p=>p.ratings?.pos??p.pos;
const kda=p=>p.stats.fga===0?p.stats.fg+p.stats.fgp>0?Infinity:0:(p.stats.fg+p.stats.fgp)/p.stats.fga;
const combat=s=>Math.log((s.fg+s.fgp+1)/(s.fga+1)),activity=s=>Math.log(1+s.fg+s.fgp),survival=s=>Math.log(1+s.fga);
function rank(players,teams){
 const clubs=new Map(teams.map(t=>[t.tid,t])),groups=new Map();
 for(const p of players)if(valid(p)&&roles.includes(role(p))){const r=role(p),s=p.stats,x=groups.get(r)||{gp:0,fg:0,fga:0,fgp:0};x.gp+=s.gp;for(const k of ['fg','fga','fgp'])x[k]+=s[k]*s.gp;groups.set(r,x);}
 const score=p=>{
  const s=p.stats,t=clubs.get(p.tid)?.seasonAttrs,games=(t?.won||0)+(t?.lost||0),win=games>0?t.won/games:.5,group=groups.get(role(p)),n=(group?.gp||0)-s.gp;
  if(!group||n<5)return 50+10*(win-.5);
  const peer=Object.fromEntries(['fg','fga','fgp'].map(k=>[k,Math.max(0,(group[k]-s[k]*s.gp)/n)]));
  return 50+30*s.gp/(s.gp+10)*(.65*clamp(combat(s)-combat(peer),-1,1)+.2*clamp(activity(s)-activity(peer),-1,1)+.15*clamp(survival(peer)-survival(s),-1,1))+10*(win-.5);
 };
 return players.filter(valid).map(p=>({...p,awardScore:score(p),awardRole:role(p)})).sort((a,b)=>b.awardScore-a.awardScore||b.stats.gp-a.stats.gp||a.pid-b.pid);
}
function roleTeams(ranked,number=3){
 const remaining=ranked.slice(),out=[];
 for(let i=0;i<number;i++){const selected=roles.map(r=>remaining.find(p=>p.awardRole===r)).filter(Boolean);if(!selected.length)break;out.push(selected);const ids=new Set(selected.map(p=>p.pid));for(let j=remaining.length-1;j>=0;j--)if(ids.has(remaining[j].pid))remaining.splice(j,1);}
 return out;
}
module.exports={roles,valid,role,kda,rank,roleTeams};
