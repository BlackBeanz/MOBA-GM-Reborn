'use strict';
const roles=['TOP','JGL','MID','ADC','SUP'];
function shouldReport(phase,phases){return [phases.REGULAR_SEASON,phases.SECOND_HALF,phases.BEFORE_DRAFT,phases.FREE_AGENCY].some(p=>p!==undefined&&p===phase);}
function build({phase,phases,year,split,tid,roster,record,finance,region,minimum,maxRosterSize}){
 if(!shouldReport(phase,phases))return null;
 const key=[year,split,tid,phase].join(':');const missing=roles.filter(r=>!roster.some(p=>(p.pos||p.ratings?.[p.ratings.length-1]?.pos)===r)),local=roster.slice().sort((a,b)=>(a.rosterOrder??Infinity)-(b.rosterOrder??Infinity)).slice(0,5).filter(p=>p.born?.loc===region).length;
 const base={read:false,requiresRead:false,year,reportKey:key};
 if(phase===phases.REGULAR_SEASON||phase===phases.SECOND_HALF){
  return {...base,from:'Coaching staff',category:'staff',subject:phase===phases.SECOND_HALF?'Midseason squad review':'Season readiness report',text:'<p><strong>Roster:</strong> '+roster.length+' players'+(Number.isFinite(maxRosterSize)?' / '+maxRosterSize:'')+'.</p><p><strong>Natural role coverage:</strong> '+(missing.length?missing.join(', ')+' not covered.':'All five roles covered.')+'</p><p><strong>Local starters:</strong> '+(region?local+' of '+Math.min(5,roster.length):'Eligibility region unavailable')+(Number.isFinite(minimum)?' · required '+minimum:'')+'.</p>'+(record&&Number.isFinite(record.won)&&Number.isFinite(record.lost)?'<p><strong>Recorded season results:</strong> '+record.won+'–'+record.lost+'.</p>':'')+'<p>Review the lineup and reserves before the next match.</p>'};
 }
 if(phase===phases.BEFORE_DRAFT){const fmt=v=>Number.isFinite(v)?(v<0?'-$':'$')+Math.abs(v).toFixed(1)+'K':'Not recorded';return {...base,from:'Finance department',category:'finance',subject:'Season financial review',text:'<p><strong>Recorded season revenue:</strong> '+fmt(finance?.revenue)+'</p><p><strong>Operating profit:</strong> '+fmt(finance?.profit)+'</p><p><strong>Cash reserves:</strong> '+fmt(finance?.cash)+'</p><p>Review commitments and budget settings before the next season.</p>'};}
 return {...base,from:'Recruitment department',category:'recruitment',subject:'Free agency briefing',text:'<p><strong>Current roster:</strong> '+roster.length+' players.</p><p><strong>Natural role coverage:</strong> '+(missing.length?'Missing '+missing.join(', '):'All five covered')+'.</p><p>Compare available free agents, transfer offers and your shortlist before making commitments.</p>'};
}
module.exports={build,shouldReport};
