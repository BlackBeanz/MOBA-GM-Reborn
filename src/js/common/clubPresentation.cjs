'use strict';
// Presentation only. Stable organization IDs, never abbreviations, key branding.
const validColor=c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c);
const percent=(value,fallback,min,max)=>typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,Math.round(value))):fallback;
function gradientSettings(value={}){return {gradientIntensity:percent(value.gradientIntensity,80,25,100),gradientLength:percent(value.gradientLength,75,40,100)};}
function normalize(value,numTeams=256){
 const v=value&&typeof value==='object'?value:{},colors={};
 for(const [id,c] of Object.entries(v.colors&&typeof v.colors==='object'?v.colors:{}))if(/^(0|[1-9]\d*)$/.test(id)&&Number(id)<numTeams&&validColor(c))colors[id]=c.toLowerCase();
 return {version:1,names:v.names==='compact'?'compact':'full',accents:v.accents===false?false:true,...gradientSettings(v),colors};
}
function teamLabel(team={},settings={},cache={}){
 const tid=team.tid,abbrev=team.abbrev||cache.teamAbbrevsCache?.[tid],full=team.region||cache.teamRegionsCache?.[tid]||team.name||cache.teamNamesCache?.[tid]||abbrev||`#${tid}`;
 return settings.names==='compact'?abbrev||full:full;
}
function accentTid(pageId,data,managedTid,numTeams){
 const pages=['roster','teamHistory','teamFinances','schedule','gameLog','teamShotLocations'];
 const tid=pages.includes(pageId)?(data?.tid??data?.team?.tid??managedTid):managedTid;
 return Number.isInteger(tid)&&tid>=0&&tid<numTeams?tid:managedTid;
}
// The name area remains a solid tint so black/white contrast is guaranteed even for wrapped names.
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
function ink(hex){if(!validColor(hex))return undefined;const [r,g,b]=rgb(hex).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b>.179?'#000000':'#ffffff';}
function standingsStyle(color,settings={}){if(!validColor(color))return undefined;const {gradientIntensity,gradientLength}=gradientSettings(settings),a=gradientIntensity/100,base=rgb('#132324'),tint='#'+rgb(color).map((v,i)=>Math.round(v*a+base[i]*(1-a)).toString(16).padStart(2,'0')).join('');return {'--rb-standing-tint':tint,'--rb-standing-ink':ink(tint),'--rb-standing-fade':gradientLength+'%'};}
function bracketStyle(color){return validColor(color)?{'--rb-bracket-fill':color.toLowerCase(),'--rb-bracket-ink':ink(color),'--rb-bracket-score-bg':ink(color)==='#000000'?'#ffffff26':'#00000026'}:undefined;}
// React 15 does not reliably assign custom properties through JSX style objects.
function applyVars(node,vars,keys){if(node)for(const key of keys){if(vars&&vars[key]!==undefined)node.style.setProperty(key,vars[key]);else node.style.removeProperty(key);}}
const standingKeys=['--rb-standing-tint','--rb-standing-ink','--rb-standing-fade'],bracketKeys=['--rb-bracket-fill','--rb-bracket-ink','--rb-bracket-score-bg'];
module.exports={validColor,normalize,teamLabel,accentTid,gradientSettings,standingsStyle,bracketStyle,ink,applyVars,standingKeys,bracketKeys};
