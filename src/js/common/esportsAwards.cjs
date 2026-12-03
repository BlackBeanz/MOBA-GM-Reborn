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
  const s=p.stats,club=clubs.get(p.tid),t=club?.seasonAttrs,games=clubGames(club),splitWins=['Winter','Spring','Summer'].reduce((n,k)=>n+(Number.isFinite(t?.['won'+k])?t['won'+k]:0),0),win=games>0?clamp(Math.max(t?.won||0,splitWins)/games,0,1):.5,group=groups.get(role(p)),n=(group?.gp||0)-s.gp;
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
// Native rows contain cumulative per-stint totals rather than per-game rates.
function seasonTotals(rows,year){
 const stats={gp:0,gs:0,fg:0,fga:0,fgp:0,tp:0,min:0},clubs=new Map(),seen=new Set();
 for(const r of rows||[]){
  if(r?.season!==year||r.playoffs||!Number.isFinite(r.gp)||r.gp<=0||!['fg','fga','fgp'].every(k=>Number.isFinite(r[k])&&r[k]>=0))continue;
  if(r.psid!=null){if(seen.has(r.psid))continue;seen.add(r.psid);}
  stats.gp+=r.gp;for(const k of Object.keys(stats))if(k!=='gp')stats[k]+=Number.isFinite(r[k])?r[k]:0;
  if(Number.isInteger(r.tid)&&r.tid>=0)clubs.set(r.tid,(clubs.get(r.tid)||0)+r.gp);
 }
 if(!stats.gp)return null;
 for(const k of Object.keys(stats))if(k!=='gp'&&k!=='gs')stats[k]/=stats.gp;
 stats.kda=kda({stats});
 return {stats,tid:[...clubs].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]?.[0]};
}
function clubGames(t){const s=t?.seasonAttrs||{},finite=n=>Number.isFinite(n)?Math.max(0,n):0;return Math.max(finite(s.won)+finite(s.lost),['Winter','Spring','Summer'].reduce((n,split)=>n+finite(s['won'+split])+finite(s['lost'+split]),0));}
function rookieEligible({history,earlierCompetition=false,year,startingSeason,draftYear}){
 if(!Array.isArray(history)||earlierCompetition||!Number.isInteger(year))return false;
 if(Number.isInteger(startingSeason)&&(!Number.isInteger(draftYear)||draftYear<startingSeason))return false;
 return history.some(r=>r.season===year&&r.gp>0)&&!history.some(r=>r.season<year&&r.gp>0);
}
function performanceSnapshot(ranked){return ranked.filter(p=>Number.isFinite(p.awardScore)).map(p=>({pid:p.pid,role:p.awardRole,games:p.stats.gp,score:p.awardScore}));}
function mostImproved(ranked,previous){
 const before=new Map((previous||[]).map(p=>[p.pid,p]));
 return ranked.flatMap(p=>{const b=before.get(p.pid),gain=p.awardScore-b?.score;return b&&b.role===p.awardRole&&b.games>=5&&p.stats.gp>=5&&Number.isFinite(gain)&&gain>=3?[{...p,gain,previousScore:b.score}]:[];}).sort((a,b)=>b.gain-a.gain||b.awardScore-a.awardScore||a.pid-b.pid)[0]||null;
}
module.exports={roles,valid,role,kda,rank,roleTeams,seasonTotals,clubGames,rookieEligible,performanceSnapshot,mostImproved};
