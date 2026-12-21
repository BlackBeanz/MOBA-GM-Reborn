'use strict';
// A read model only: never mutate standings or predict unplayed qualification results.
function movementView(design,year,history,ledger,active,teams){
 const names=new Map((design?.divisions||[]).map(d=>[d.did,d.name])),labels={},entries=[];
 const record=(history||[]).find(e=>e.year===year);
 const current=(teams||[]).map(t=>({...t,did:t.seasonAttrs?.studioDivision??t.did}));
 const add=(id,label)=>{(labels[id]||(labels[id]=[])).push(label);};
 for(const rule of design?.movement||[]){
  const match=(record?.outcomes||[]).find(o=>o.upper===rule.upper&&o.lower===rule.lower&&o.competitionId===rule.competitionId);
  const row={upper:rule.upper,lower:rule.lower,upperName:names.get(rule.upper),lowerName:names.get(rule.lower),slots:rule.slots,competitionId:rule.competitionId,mode:rule.competitionId?'tournament':'automatic',status:'pending',promoted:[],relegated:[],retained:[],lowerRetained:[],upperEntrants:[],lowerEntrants:[]};
  if(match){Object.assign(row,match,{status:'applied'});}
  else if(record?.structuralReset)row.status='structural-reset';
  else if(record){
   row.status='applied';row.promoted=(record.moves||[]).filter(m=>m.from===rule.lower&&m.to===rule.upper).map(m=>m.tid);row.relegated=(record.moves||[]).filter(m=>m.from===rule.upper&&m.to===rule.lower).map(m=>m.tid);
  }else if(rule.competitionId){
   const edition=(ledger||[]).find(e=>e.year===year&&e.split==='Summer'&&e.competitionId===rule.competitionId);
   const cup=(active||[]).find(c=>c?.year===year&&c.split==='Summer'&&c.competitionId===rule.competitionId);
   if(edition&&Array.isArray(edition.placements)){
    const ids=edition.placements,safe=new Set(ids.slice(0,rule.slots));
    row.upperEntrants=ids.filter(id=>current.some(t=>t.tid===id&&t.did===rule.upper));
    row.lowerEntrants=ids.filter(id=>current.some(t=>t.tid===id&&t.did===rule.lower));
    if(ids.length===2*rule.slots&&new Set(ids).size===ids.length&&row.upperEntrants.length===rule.slots&&row.lowerEntrants.length===rule.slots){
     row.status='decided';row.promoted=row.lowerEntrants.filter(id=>safe.has(id));row.relegated=row.upperEntrants.filter(id=>!safe.has(id));row.retained=row.upperEntrants.filter(id=>safe.has(id));row.lowerRetained=row.lowerEntrants.filter(id=>!safe.has(id));
    }
   }else if(cup?.state?.teams){
    row.status='playing';row.upperEntrants=cup.state.teams.filter(t=>t.did===rule.upper).map(t=>t.tid);row.lowerEntrants=cup.state.teams.filter(t=>t.did===rule.lower).map(t=>t.tid);
   }
  }
  for(const id of row.promoted)add(id,row.status==='applied'?'Promoted':'Promotion earned');
  for(const id of row.relegated)add(id,row.status==='applied'?'Relegated':'Relegation confirmed');
  for(const id of row.retained)add(id,'Survived');
  for(const id of row.lowerRetained)add(id,'Remains in lower tier');
  if(row.status==='playing'){row.upperEntrants.forEach(id=>add(id,'Survival series'));row.lowerEntrants.forEach(id=>add(id,'Promotion series'));}
  entries.push(row);
 }
 return {entries,labels};
}
module.exports={movementView};
