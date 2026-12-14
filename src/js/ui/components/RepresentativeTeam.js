import React from 'react';
import Identity from '../../common/representativeIdentity.cjs';
import Presentation from '../../common/clubPresentation.cjs';
// All flags are local SVGs. Never pass edition-local team IDs to ClubLogo.
export function RepresentativeMark({team,mode='national',size=24,compact=false}){
 if(!team)return <span>—</span>;
 const name=team.name||team.label||team.key,identity=Identity.resolve(mode,{...team,name}),color=identity.color,ink=Presentation.ink(color);
 return <span title={name} className="rb-representative-mark" style={{display:'inline-flex',alignItems:'center',gap:8,maxWidth:'100%',backgroundColor:color,color:ink,borderRadius:4,padding:'4px 8px',verticalAlign:'middle'}}>
  {identity.flag?<img src={'/img/flags/'+identity.flag+'.svg'} width={size} height={Math.round(size*.75)} alt="" style={{objectFit:'contain',boxShadow:'0 0 0 1px #0003',flexShrink:0}} onError={e=>{e.target.style.display='none';}}/>:<span style={{fontSize:10,fontWeight:700,border:'1px solid currentColor',padding:'1px 3px',borderRadius:3}}>{identity.short}</span>}
  <strong style={{fontSize:compact?12:14,overflowWrap:'anywhere'}}>{compact?identity.short:name}</strong>
 </span>;
}
export function RepresentativeSeries({rows=[],teams,mode,regions=[]}){
 const lookup=new Map(teams.map(t=>[t.tid,t]));
 const mark=tid=>{const t=lookup.get(tid);if(mode==='relay'&&t){const region=regions[t.regionIndex];return <RepresentativeMark team={{...region,name:t.name}} mode="regional"/>;}return <RepresentativeMark team={t} mode={mode}/>;};
 return <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,225px),1fr))',gap:12}}>{rows.map(m=><div key={m.id} style={{border:'1px solid #8885',borderRadius:6,padding:10,minWidth:0}}>
  <div style={{display:'flex',justifyContent:'space-between',marginBottom:8}}><small>{m.label||'Series'}</small><small>BO{m.bestOf}</small></div>
  {[[m.a,m.aWins],[m.b,m.bWins]].map(([tid,score])=><div key={tid} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6,marginTop:4}}>{mark(tid)}<strong>{score}{m.winner===tid?' ✓':''}</strong></div>)}
 </div>)}</div>;
}
