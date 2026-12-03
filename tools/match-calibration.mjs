// Read-only validation for exported saves and seeded fast simulation results.
// Legacy names are translated here, not changed in persistence.
const roleMap={TOP:'top',JGL:'jng',MID:'mid',ADC:'bot',SUP:'sup'};
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const sum=a=>a.reduce((s,x)=>s+x,0);
export function distribution(values,signed=false){
 const a=values.filter(signed?Number.isFinite:valid).sort((a,b)=>a-b),n=a.length;
 if(!n)return {n:0};
 const mean=sum(a)/n;
 const q=p=>{const i=(n-1)*p,j=Math.floor(i);return a[j]+(a[Math.min(j+1,n-1)]-a[j])*(i-j);};
 return {n,mean,sd:Math.sqrt(sum(a.map(v=>(v-mean)**2))/n),min:a[0],p05:q(.05),p25:q(.25),p50:q(.5),p75:q(.75),p95:q(.95),max:a[n-1]};
}
export function measure(records){
 const values={duration_minutes:[],combined_kills:[],absolute_kill_difference:[]},roles={},teams={},issues=[],seen=new Set();
 let fewer=0,accepted=0,behind15=0,checkpointN=0;
 const engineVersions={},signed={golddiffat10:[],golddiffat15:[]};
 const add=(obj,k,v)=>{if(valid(v))(obj[k]??=[]).push(v);};
 for(const g of records){
  const id=g.gid;
  if(seen.has(id)){issues.push({gid:id,message:'Duplicate game ID'});continue;}seen.add(id);
  const sides=g.teams||g.team;
  const winner=g.won?.tid??sides?.find(t=>(t.stat||t).pts===1)?.id;
  const rows=sides?.map(t=>({id:t.tid??t.id,s:t.stat||t,p:t.players||t.player||[]}));
  const minutes=g.matchFlow?.minutes;
  if(rows?.length!==2||rows[0].id===rows[1].id||rows.filter(t=>t.id===winner).length!==1||!valid(minutes)||minutes===0||rows.some(t=>!valid(t.s.fg)||!valid(t.s.fga))||rows[0].s.fg!==rows[1].s.fga||rows[1].s.fg!==rows[0].s.fga||rows.find(t=>t.id===winner).s.pts!==1||rows.find(t=>t.id!==winner).s.pts!==0){
   issues.push({gid:id,message:'Invalid matchup, duration, winner or kill/death conservation'});continue;
  }
  accepted++;const version=g.matchFlow?.engineVersion??1;engineVersions[version]=(engineVersions[version]||0)+1;
  if(version===3){
   for(const [key,field] of [['golddiffat10','goldDiff10'],['golddiffat15','goldDiff15']])if(Number.isFinite(g.matchFlow[field]))signed[key].push(g.matchFlow[field],-g.matchFlow[field]);
   if(Number.isFinite(g.matchFlow.goldDiff15)){checkpointN++;if(g.matchFlow.goldDiff15*(rows[0].id===winner?1:-1)<0)behind15++;}
   if(rows.some(t=>!valid(t.s.trb))||!Number.isFinite(g.matchFlow.goldDiffEnd)||Math.abs((rows[0].s.trb-rows[1].s.trb)*1000-g.matchFlow.goldDiffEnd)>.02)issues.push({gid:id,message:'V3 gold totals do not reconcile'});
  }
  values.duration_minutes.push(minutes);values.combined_kills.push(rows[0].s.fg+rows[1].s.fg);values.absolute_kill_difference.push(Math.abs(rows[0].s.fg-rows[1].s.fg));
  if(rows.find(t=>t.id===winner).s.fg<rows.find(t=>t.id!==winner).s.fg)fewer++;
  for(const t of rows){
   for(const [key,field] of Object.entries({dragons:'drb',barons:'tov',towers:'pf'}))add(teams,key,t.s[field]);
   if(version===3){add(teams,'totalgold',valid(t.s.trb)?t.s.trb*1000:null);add(teams,'heralds',t.s.riftKills);}
   // A zero placeholder is not evidence of implemented vision or inhibitor tracking.
   const starters=t.p.filter(p=>(p.stat||p).gs===1);
   if(starters.length!==5){issues.push({gid:id,message:'Expected five starters per side'});continue;}
   const rr=starters.map(p=>roleMap[p.posPlayed||p.pos]);
   if(new Set(rr).size!==5||rr.some(r=>!r)){issues.push({gid:id,message:'Invalid starter role coverage'});continue;}
   for(const p of starters){const s=p.stat||p,r=roles[roleMap[p.posPlayed||p.pos]]??=( {} );
    add(r,'kills',s.fg);add(r,'deaths',s.fga);add(r,'assists',s.fgp);if(valid(s.tp)&&valid(s.min)&&s.min>0)add(r,'cspm',s.tp/s.min);
   }
  }
 }
 const map=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,distribution(v)]));
 return {games:accepted,engineVersions,issues,...map(values),winner_fewer_kills:accepted?fewer/accepted:null,winner_behind_at_15:{n:checkpointN,rate:checkpointN?behind15/checkpointN:null},role_metrics:Object.fromEntries(Object.entries(roles).map(([k,v])=>[k,map(v)])),team_metrics:{...map(teams),...Object.fromEntries(Object.entries(signed).filter(([,v])=>v.length).map(([k,v])=>[k,distribution(v,true)]))}};
}
export function compare(actual,target){
 const metrics=[];
 const append=(path,a,b)=>{
  if(!a?.n||!b?.n)return;
  for(const stat of ['mean','sd','p05','p50','p95'])if(Number.isFinite(a[stat])&&Number.isFinite(b[stat]))metrics.push({metric:path+'.'+stat,actual:a[stat],target:b[stat],delta:a[stat]-b[stat],relative:b[stat]>0?(a[stat]-b[stat])/b[stat]:null,n:a.n,targetN:b.n});
 };
 for(const k of ['duration_minutes','combined_kills','absolute_kill_difference'])append(k,actual[k],target[k]);
 for(const [role,stats] of Object.entries(actual.role_metrics||{}))for(const [key,value] of Object.entries(stats))append('role.'+role+'.'+key,value,target.role_metrics?.[role]?.[key]);
 for(const [key,value] of Object.entries(actual.team_metrics||{}))append('team.'+key,value,target.team_metrics?.[key]);
 if(valid(actual.winner_fewer_kills)&&valid(target.winner_fewer_kills))metrics.push({metric:'winner_fewer_kills',actual:actual.winner_fewer_kills,target:target.winner_fewer_kills,delta:actual.winner_fewer_kills-target.winner_fewer_kills,n:actual.games,targetN:target.games});
 if(actual.winner_behind_at_15?.n&&target.winner_behind_at_15?.n&&valid(actual.winner_behind_at_15.rate)&&valid(target.winner_behind_at_15.rate))metrics.push({metric:'winner_behind_at_15',actual:actual.winner_behind_at_15.rate,target:target.winner_behind_at_15.rate,delta:actual.winner_behind_at_15.rate-target.winner_behind_at_15.rate,n:actual.winner_behind_at_15.n,targetN:target.winner_behind_at_15.n});
 return metrics;
}
