'use strict';
// Champion identity is a simulation profile, not a measured real-world win rate.
// The class is already stored in legacy LoL champion records.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const archetypes={
 Vanguard:['engage','teamwork','teamfighting'],Warden:['protect','teamwork','macro'],
 Enchanter:['protect','teamwork','consistency'],Catcher:['engage','mechanics','macro'],
 Marksman:['scaling','mechanics','farming'],Artillery:['poke','mechanics','laning'],
 Burst:['poke','mechanics','teamfighting'],Battlemage:['scaling','farming','teamfighting'],
 Assassin:['pressure','mechanics','macro'],Assasin:['pressure','mechanics','macro'],
 Diver:['engage','mechanics','teamfighting'],Skirmisher:['split','mechanics','laning'],
 Juggernaut:['pressure','laning','teamfighting'],Specialist:['split','macro','laning']
};
function identity(c){return archetypes[c?.role]||null;}
function affinity(player,c){
 const type=identity(c);if(!type)return 0;
 const a=player.gameplayAttributes||{},ovr=Number.isFinite(player.ovr)?player.ovr:50;
 const score=k=>Number.isFinite(a[k])?a[k]:ovr;
 return clamp(((score(type[1])+score(type[2]))/2-ovr)*.25,-4,4);
}
function specialization(player,c,skill){
 if(!identity(c))return 0;
 const ovr=Number.isFinite(player.ovr)?player.ovr:50;
 // Move 12 percentage points from core ability into existing mastery;
 // avoid applying absolute mastery twice on top of the legacy 76/24 blend.
 return clamp((skill-ovr)*.12,-6,6)+affinity(player,c);
}
function draftFit(player,c,allies){
 const type=identity(c);if(!type)return 0;
 const tags=allies.map(identity).filter(Boolean).map(a=>a[0]);
 const count=tags.filter(t=>t===type[0]).length;
 const complement=type[0]==='protect'&&tags.includes('scaling')||type[0]==='scaling'&&tags.includes('protect')||type[0]==='engage'&&tags.includes('scaling');
 return affinity(player,c)/100+(complement?.045:0)-Math.max(0,count-1)*.035;
}
function composition(picks){
 const tags=picks.map(identity).filter(Boolean).map(a=>a[0]);if(tags.length!==5)return [0,0,0];
 const n=k=>tags.filter(t=>t===k).length;
 const engage=Math.min(2,n('engage')),scale=Math.min(3,n('scaling')),protect=Math.min(2,n('protect')),poke=Math.min(2,n('poke')),split=Math.min(2,n('split')),pressure=Math.min(2,n('pressure'));
 return [clamp(.9*pressure+.55*split-.65*scale,-2.5,2.5),
 clamp(.75*engage+.65*poke+.35*pressure-.45*Math.max(0,n('scaling')-2),-2.5,2.5),
 clamp(.9*scale+.45*protect+(scale&&protect?.7:0)-.65*pressure-.4*Math.max(0,n('engage')-2),-2.5,2.5)];
}
module.exports={identity,affinity,specialization,draftFit,composition};
