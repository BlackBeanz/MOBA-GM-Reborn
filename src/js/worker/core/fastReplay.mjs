// Optional replay from actual combat allocations and aggregate objective totals.
// Times, gold and CS progression are estimated; never consume match RNG.
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const stat=(t,p,s,amt)=>({type:'stat',t,p,s,amt});
const text=(t,s,time,kind,objectiveSlot)=>({type:'text',t,text:s,time:clock(time),kind,...(objectiveSlot===undefined?{}:{objectiveSlot})});
const name=p=>p.userID||p.name||('Player '+p.id);
const tiers=['outer tower','inner tower','inhibitor tower','inhibitor','base tower','base','dragon','Baron / Roshan'];
export function buildFastReplay(teams,draft,combat,minutes,winner){
 const end=Math.round(minutes*60),events=[],queue=[];
 for(const entry of draft){
  const d=entry.draft,t=teams.findIndex(x=>x.id===d.tid);
  if(t<0)continue;
  if(d.pick==='BAN')events.push(stat(t,d.round-1,'ban',d.name),text(t,'Club banned '+d.name,0,'draft'));
  else events.push(stat(t,entry.pid,'champPicked',d.name),text(t,name(teams[t].player[entry.pid])+' picked '+d.name,0,'draft'));
 }
 events.push(text(undefined,'Match begins',0,'other'));
 const first=combat.find(c=>c.firstBlood),others=combat.filter(c=>!c.firstBlood),perTeam=[others.filter(c=>c.t===0),others.filter(c=>c.t===1)];
 if(first)queue.push({time:Math.round(end*.07),order:0,combat:first});
 for(let t=0;t<2;t++)for(let i=0;i<perTeam[t].length;i++){
  const fraction=(i+1)/(perTeam[t].length+1);
  queue.push({time:Math.round(end*(.10+.86*fraction)),order:1+t,combat:perTeam[t][i]});
 }
 for(let t=0;t<2;t++){
  const counts=teams[t].stat.ptsQtrs;let towerIndex=0;
  for(let slot=0;slot<8;slot++)for(let n=0;n<(counts[slot]||0);n++){
   const windows=[[.20,.53],[.44,.72],[.65,.85],[.80,.92],[.89,.98],[1,1],[.19,.80],[.67,.92]];
   const [lo,hi]=windows[slot],time=Math.round(end*(lo+(hi-lo)*(n+1)/(counts[slot]+1)));
   const p=[0,1,2,4].includes(slot)?towerIndex++%5:1;
   queue.push({time,order:10+slot,objective:{t,p,slot}});
  }
 }
 for(let t=0;t<2;t++)for(let p=0;p<5;p++)if(teams[t].player[p].stat.riftKills>0)queue.push({time:Math.round(end*.42),order:20,herald:{t,p,count:teams[t].player[p].stat.riftKills}});
 for(let time=120;time<end;time+=120)queue.push({time,order:100,sample:true});
 queue.push({time:end,order:100,sample:true});
 queue.sort((a,b)=>a.time-b.time||a.order-b.order);
 const observed=teams.map(t=>t.player.slice(0,5).map(()=>({fg:0,fgp:0,tp:0,trb:0,min:0})));
 for(const row of queue){
  const {time}=row;
  if(row.combat){
   const {t,killer,victim,assists,firstBlood}=row.combat;
   events.push(stat(t,killer,'fg',1),stat(1-t,victim,'fga',1));observed[t][killer].fg++;
   for(const p of assists){events.push(stat(t,p,'fgp',1));observed[t][p].fgp++;}
   if(firstBlood)events.push(stat(t,killer,'firstBlood',1));
   events.push(text(t,(firstBlood?'First blood — ':'')+name(teams[t].player[killer])+' killed '+name(teams[1-t].player[victim]),time,'combat'));
  }else if(row.objective){
   const {t,p,slot}=row.objective;
   if([0,1,2,4].includes(slot))events.push(stat(t,p,'pf',1),stat(1-t,p,'oppTw',1));
   if(slot===6)events.push(stat(t,1,'drb',1));
   if(slot===7)events.push(stat(t,1,'tov',1));
   events.push(text(t,slot===5?'Club destroyed the base':slot>=6?'Club secured '+tiers[slot]:'Club destroyed a '+tiers[slot],time,slot===5?'finish':'objective',slot));
  }else if(row.herald){
   const {t,p,count}=row.herald;
   events.push(stat(t,p,'riftKills',count),text(t,'Club secured Rift Herald'+(count>1?' ×'+count:''),time,'objective'));
  }else if(row.sample){
   const fraction=time/end;
   for(let t=0;t<2;t++)for(let p=0;p<5;p++){
    const final=teams[t].player[p].stat,seen=observed[t][p];
    const cs=Math.round(final.tp*fraction),min=time/60;
    const passive=Math.max(0,final.trb-final.fg*.30-final.fgp*.075-(t===winner?1.5:0));
    const gold=time===end?final.trb:Math.min(final.trb,Math.round((passive*fraction+seen.fg*.30+seen.fgp*.075)*100)/100);
    for(const [key,value] of [['tp',cs],['min',min],['trb',gold]]){
     const delta=value-seen[key];if(delta!==0)events.push(stat(t,p,key,delta));seen[key]=value;
    }
   }
   events.push(text(undefined,'time',time,'other'));
  }
 }
 events.push(text(winner,'Match complete',end,'finish'));
 return events;
}
