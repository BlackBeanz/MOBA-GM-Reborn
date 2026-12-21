'use strict';
// Experimental two-region relay: four mandatory BO1 club matches, then a
// predesignated top-seed decider if tied. No region ever becomes a native club.
const R=require('./representativeSelection.cjs');
const id=n=>Number.isSafeInteger(n)&&n>=0;
function eligibleClubs(players,clubs,divisions=[]){
 const tiers=new Map(divisions.map(d=>[d.did,d.studioTier??1])),byTid=new Map();
 for(const p of players){if(!byTid.has(p.tid))byTid.set(p.tid,[]);byTid.get(p.tid).push(p);}
 const out=[];
 for(const c of clubs){
  if(!id(c.tid)||!id(c.cid)||c.disabled||c.parentTid!=null||(tiers.get(c.did)??1)!==1)continue;
  const [entry]=R.select(byTid.get(c.tid)||[],[c],{mode:'regional',keys:[c.cid],perClub:5});
  if(entry?.eligible)out.push({club:c,starters:entry.starters,strength:entry.strength});
 }
 return out;
}
function options(players,clubs,divisions=[],conferences=[]){
 const counts=new Map(),labels=new Map(conferences.map(c=>[c.cid,c.name]));
 for(const e of eligibleClubs(players,clubs,divisions))counts.set(e.club.cid,(counts.get(e.club.cid)||0)+1);
 return [...counts].sort((a,b)=>a[0]-b[0]).map(([cid,count])=>({cid,name:labels.get(cid)||'Region '+cid,count,eligible:count>=4}));
}
function select({players,clubs,divisions=[],conferences=[],regions,clubsPerRegion=4}){
 if(!Array.isArray(regions)||regions.length!==2||regions.some(c=>!id(c))||regions[0]===regions[1])throw Error('Choose two distinct regions.');
 const candidates=eligibleClubs(players,clubs,divisions),labels=new Map(conferences.map(c=>[c.cid,c.name])),squads=[],sides=[];
 for(const [side,cid] of regions.entries()){
  // Rank on latest available split standings; deterministic club-ID tiebreak.
  const ranked=candidates.filter(e=>e.club.cid===cid).sort((a,b)=>(b.club.winp??0)-(a.club.winp??0)||a.club.tid-b.club.tid);
  if(ranked.length<clubsPerRegion)throw Error('Region '+cid+' has fewer than '+(clubsPerRegion===4?'four':'three')+' eligible premier clubs.');
  const tids=[];
  for(const [i,e] of ranked.slice(0,clubsPerRegion).entries()){
   const c=e.club,tid=side*clubsPerRegion+i;tids.push(tid);
   const name=[c.region,c.name].filter(Boolean).join(' ')||c.abbrev||'Club '+c.tid;
   squads.push({tid,key:String(c.tid),clubTid:c.tid,regionIndex:side,seed:i+1,name,players:e.starters.map(p=>({...p,club:name}))});
  }
  sides.push({cid,name:labels.get(cid)||'Region '+cid,tids});
 }
 return {squads,sides};
}
function state(){return {finished:false,stageIndex:0,score:[0,0],winner:null};}
function pending(event){
 const s=event.state;if(s.finished)return [];
 if(s.stageIndex===0)return Array.from({length:4},(_,i)=>({id:i+1,homeTid:i%2===0?i:i+4,awayTid:i%2===0?i+4:i,bestOf:1,score:[0,0]}));
 if(s.stageIndex===1)return [{id:5,homeTid:4,awayTid:0,bestOf:1,score:[0,0]}];
 throw Error('Invalid regional relay stage.');
}
function record(event,records){
 const s=event.state,expected=pending(event);
 if(!expected.length||records.length!==expected.length)throw Error('Incomplete relay wave.');
 for(const [i,r] of records.entries()){
  const f=expected[i];if(r.seriesId!==f.id||r.homeTid!==f.homeTid||r.awayTid!==f.awayTid||![f.homeTid,f.awayTid].includes(r.winner))throw Error('Invalid regional relay result.');
  s.score[r.winner<4?0:1]++;
 }
 if(s.score[0]===s.score[1]){if(s.stageIndex!==0||s.score[0]!==2)throw Error('Invalid relay tie.');s.stageIndex=1;}
 else {s.finished=true;s.winner=s.score[0]>s.score[1]?0:1;}
}

// 2017 NA–EU: each of three clubs plays every opposing club twice,
// then the best club from each region meets in a BO5. Group wins do not
// carry into the final; equal records use the original seed as a fallback.
function state2017(){return {finished:false,stageIndex:0,wave:0,score:[0,0],groupWins:[0,0,0,0,0,0],finalTids:null,finalScore:[0,0],winner:null};}
function pending2017(event){
 const s=event.state;if(s.finished)return [];
 if(s.stageIndex===0){const w=s.wave;return Array.from({length:3},(_,i)=>{const j=3+(i+w%3)%3;return {id:w*3+i+1,homeTid:w<3?i:j,awayTid:w<3?j:i,bestOf:1,score:[0,0]};});}
 if(s.stageIndex===1){const [a,b]=s.finalTids,n=s.finalScore[0]+s.finalScore[1];return [{id:19,homeTid:n%2?b:a,awayTid:n%2?a:b,bestOf:5,score:s.finalScore.slice()}];}
 throw Error('Invalid 2017 relay stage');
}
function record2017(event,records){
 const s=event.state,expected=pending2017(event);
 if(!expected.length||records.length!==expected.length)throw Error('Incomplete 2017 relay wave.');
 for(const [i,r] of records.entries()){const f=expected[i];if(r.seriesId!==f.id||r.homeTid!==f.homeTid||r.awayTid!==f.awayTid||![f.homeTid,f.awayTid].includes(r.winner))throw Error('Invalid 2017 relay result.');}
 for(const r of records){const side=r.winner<3?0:1;s.score[side]++;if(s.stageIndex===0)s.groupWins[r.winner]++;else s.finalScore[side]++;}
 if(s.stageIndex===0&&++s.wave===6){s.stageIndex=1;s.finalTids=[0,1].map(side=>[side*3,side*3+1,side*3+2].sort((a,b)=>s.groupWins[b]-s.groupWins[a]||a-b)[0]);}
 else if(s.stageIndex===1&&Math.max(...s.finalScore)===3){s.finished=true;s.winner=s.finalScore[0]===3?0:1;}
}
module.exports={options,select,state,pending,record,state2017,pending2017,record2017};
