'use strict';
// Persistent organization philosophy; independent of the season's competitive and credit position.
// Values are relative evaluation multipliers, not rating changes or salary guarantees.
const profiles=Object.freeze([["dynasty-builder","Dynasty Builder",1.18,0.85,1.08,0.85,1.15,1.1,3],["title-or-bust","Title or Bust",1.36,0.45,1.05,0.52,0.8,1.28,1],["superteam-architect","Superteam Architect",1.3,0.55,0.85,0.62,1.02,1.35,2],["missing-piece","Missing Piece Hunter",1.2,0.65,1.6,0.8,1.05,1.2,2],["academy-factory","Academy Factory",0.82,1.85,1.02,1.1,1.2,1,3],["prodigy-hunter","Prodigy Hunter",0.85,2.05,0.92,0.82,1.02,1.13,3],["late-bloomer","Late Bloomer Scout",0.92,1.65,1.08,1.25,0.95,1.02,2],["development-pipeline","Development Pipeline",0.9,1.75,1.25,1.05,1.35,1.03,3],["moneyball","Moneyball",1.04,1.05,1.12,1.75,0.95,1.01,2],["bargain-hunter","Bargain Hunter",0.98,1.1,0.95,1.95,0.8,1,1],["contract-arbitrage","Contract Arbitrage",1.04,1.35,0.95,1.6,0.7,1.02,1],["self-sustaining","Self-Sustaining Club",1,1.28,1.12,1.48,1.27,1.01,2],["role-specialist","Role Specialist",1.1,0.96,1.9,1.1,1.08,1.09,2],["system-first","System First",1.05,1.12,1.75,1.12,1.25,1.07,3],["carry-centric","Carry-Centric",1.25,0.85,1.16,0.8,0.9,1.22,2],["teamwork-first","Teamwork First",1.02,1.03,1.55,1.08,1.32,1.06,3],["veteran-core","Veteran Core",1.24,0.6,1.15,0.95,1.3,1.12,2],["loyalty-first","Loyalty First",1.04,1.02,1.1,1.06,1.8,1.1,3],["continuity","Continuity Club",1.12,1,1.25,1.05,1.6,1.08,3],["win-with-experience","Win With Experience",1.29,0.5,1.02,0.85,1.12,1.18,1],["domestic-core","Domestic Core",1.02,1.15,1.15,1.1,1.2,1.06,3],["global-recruiter","Global Recruiter",1.2,1.05,1.01,0.83,0.9,1.17,2],["regional-development","Regional Development",0.9,1.75,1.1,1.3,1.3,1.03,3],["international-brand","International Brand",1.28,0.85,1.03,0.7,1.02,1.25,2],["boom-or-bust","Boom or Bust",1.24,1.4,0.95,0.65,0.65,1.26,1],["opportunist","Market Opportunist",1.13,1.12,1.11,1.35,0.82,1.08,1],["flexible-portfolio","Flexible Portfolio",1.05,1.25,1.25,1.15,0.95,1.06,2],["long-horizon","Long Horizon",1,1.45,1.2,1,1.3,1.08,3],["steady-competitor","Steady Competitor",1.12,0.92,1.18,1.12,1.18,1.07,2],["risk-averse","Risk-Averse Operator",1,1.05,1.25,1.65,1.25,1,1],["ambitious-challenger","Ambitious Challenger",1.22,1.15,1.38,0.86,1.02,1.19,2],["balanced","Balanced Management",1,1,1,1,1,1.06,2]].map(([id,label,present,upside,fit,cost,retention,premium,years])=>Object.freeze({id,label,present,upside,fit,cost,retention,premium,years,local:id==='domestic-core'||id==='regional-development'?9:id==='global-recruiter'||id==='international-brand'?0:3,experience:id==='veteran-core'||id==='win-with-experience'?.35:1,carry:id==='carry-centric'?4:0,teamwork:id==='teamwork-first'?4:0})));
const byId=Object.fromEntries(profiles.map(p=>[p.id,p]));
function forClub(club,parent){
 const source=parent?.tid===club?.parentTid&&parent?parent:club;
 if(typeof source?.studioMindset==='string'&&Object.hasOwn(byId,source.studioMindset))return byId[source.studioMindset];
 const tid=Number.isInteger(club?.parentTid)?club.parentTid:club?.tid;
 if(!Number.isInteger(tid)||tid<0)return null;
 // Odd multiplier visits all 32 profiles before repeating for consecutive team IDs.
 return profiles[(Math.imul(tid,13)+7)>>>0&31];
}
function preferredYears(m,playerYears){return m?Math.max(1,Math.min(3,Math.round((m.years*2+playerYears)/3))):playerYears;}
function premium(m,base,room,min,max){
 if(!m||![base,room,min,max].every(Number.isFinite)||room<base)return base;
 return Math.max(base,Math.min(max,Math.floor(room/50)*50,Math.round(base*m.premium/50)*50));
}
function checkAccess(g,lock,tid){
 if(g.studioProject?.matchEngineVersion!==3||g.gameOver||!Number.isInteger(tid)||(!g.godMode&&!(g.userTids||[g.userTid]).includes(tid)))throw Error('You cannot edit this organization mindset.');
 if(lock.get('gameSim')||lock.get('newPhase'))throw Error('Pause simulation before changing the organization mindset.');
}
async function persist({g,lock,teams},tid,id){
 checkAccess(g,lock,tid);
 if(id!==null&&(typeof id!=='string'||!Object.hasOwn(byId,id)))throw Error('Invalid organization mindset.');
 const club=await teams.get(tid);checkAccess(g,lock,tid);
 if(!club||club.tid!==tid)throw Error('Organization not found.');
 if(club.parentTid!=null)throw Error('Set the mindset on the parent organization.');
 const next={...club};if(id===null)delete next.studioMindset;else next.studioMindset=id;
 await teams.put(next);return forClub(next);
}
module.exports={profiles,forClub,preferredYears,premium,persist};
