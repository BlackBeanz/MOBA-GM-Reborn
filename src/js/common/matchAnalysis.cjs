'use strict';
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const roles=['TOP','JGL','MID','ADC','SUP'];
const lanes=['TOP','MID','BOT'],structures=['Outer','Inner','Inhibitor tower','Inhibitor'];
function seconds(time){const m=/^(\d{1,4}):([0-5]\d)$/.exec(String(time??''));return m?Number(m[1])*60+Number(m[2]):null;}
function clock(s){return finite(s)&&s>=0?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):null;}
function createTelemetry(){return {goldSeen:[false,false],gold:[],interval:15,lanes:[{},{}],lastObjective:null};}
function laneObjective(text){const m=/\bdestroyed the (Top|Middle|Bottom) Lane (Outer Tower|Inner Tower|Inhibitor Tower|Barracks Tower|Inhibitor|Barracks)\b/i.exec(String(text??''));if(!m)return null;const lane={top:'TOP',middle:'MID',bottom:'BOT'}[m[1].toLowerCase()];const tier={'outer tower':0,'inner tower':1,'inhibitor tower':2,'barracks tower':2,inhibitor:3,barracks:3}[m[2].toLowerCase()];return {lane,tier};}
function observe(telemetry,box,e){
 if(!e||!telemetry)return;
 if(e.type==='stat'&&(e.t===0||e.t===1)&&e.s==='trb'&&finite(e.amt)&&box.teams?.[e.t]?.players?.[e.p])telemetry.goldSeen[e.t]=true;
 if(e.type!=='text')return;
 const time=seconds(e.time),slot=laneObjective(e.text);
 if(slot&&(e.t===0||e.t===1)){
  const key=slot.lane+':'+slot.tier,prior=telemetry.lanes[e.t][key];
  telemetry.lanes[e.t][key]={count:(prior?.count||0)+1,time:time??prior?.time??null};
  telemetry.lastObjective={...slot,team:e.t,time};
 }
 if(time===null||time===0||!telemetry.goldSeen.every(Boolean))return;
 const [a,b]=box.teams||[];if(!finite(a?.trb)||!finite(b?.trb))return;
 const value=a.trb-b.trb,points=telemetry.gold,last=points[points.length-1];if(last&&time<last.time)return;
 const point={time,value};if(last&&Math.floor(time/telemetry.interval)===Math.floor(last.time/telemetry.interval))points[points.length-1]=point;else points.push(point);
 if(points.length>240){telemetry.interval*=2;const compact=[];for(const row of points){if(compact.length&&Math.floor(compact[compact.length-1].time/telemetry.interval)===Math.floor(row.time/telemetry.interval))compact[compact.length-1]=row;else compact.push(row);}telemetry.gold=compact;}
}
function goldChart(points,width=320,height=130){const clean=(points||[]).filter(p=>finite(p.time)&&p.time>=0&&finite(p.value));if(!clean.length)return null;const span=Math.max(1,clean[clean.length-1].time),bound=Math.max(1,...clean.map(p=>Math.abs(p.value)));const x=t=>12+t/span*(width-24),y=v=>height/2-v/bound*(height/2-12);return {span,bound,zero:y(0),path:clean.map((p,i)=>(i?'L':'M')+x(p.time).toFixed(1)+' '+y(p.value).toFixed(1)).join(' '),dots:clean.map(p=>({...p,x:x(p.time),y:y(p.value)})),last:clean[clean.length-1]};}
// Schematic positions only, not physical coordinates. Both sides' structure markers
// are placed on opposing lane segments; the data is always keyed by attacking team.
const layout={
 TOP:[[28,117],[28,77],[54,28],[95,28],[125,28],[171,28],[212,28],[247,28]],
 MID:[[66,216],[94,188],[122,160],[145,137],[175,107],[198,84],[226,56],[254,28]],
 BOT:[[73,254],[112,254],[152,254],[184,254],[222,254],[274,228],[292,184],[292,146]]
};
function structureMarks(telemetry){if(!telemetry)return [];return lanes.flatMap(lane=>[0,1].flatMap(team=>structures.map((label,tier)=>{const [x,y]=layout[lane][team===0?4+tier:3-tier],event=telemetry.lanes?.[team]?.[lane+':'+tier];return {team,lane,tier,label,x,y,observed:!!event,count:event?.count??0,time:event?.time??null};}))); }
function players(t){return (t?.players||[]).filter(Boolean).slice().sort((a,b)=>Number(b.gs===1)-Number(a.gs===1)||(roles.indexOf(a.pos)<0?5:roles.indexOf(a.pos))-(roles.indexOf(b.pos)<0?5:roles.indexOf(b.pos))||((b.min??0)-(a.min??0)));}
function bans(t,draft){const direct=(Array.isArray(t?.ban)?t.ban:[]).map(x=>typeof x==='string'?x:x?.ban).filter(x=>typeof x==='string'&&x.trim());if(direct.length)return direct;return (Array.isArray(draft)?draft:[]).filter(x=>x?.draft?.pick==='BAN'&&x.draft.tid===t.tid&&typeof x.draft.name==='string').slice().sort((a,b)=>(a.draft.round??0)-(b.draft.round??0)).map(x=>x.draft.name);}
function duration(box){if(finite(box?.matchFlow?.minutes)&&box.matchFlow.minutes>0)return clock(Math.round(box.matchFlow.minutes*60));return null;}
function leaders(box){const entries=(box?.teams||[]).flatMap(t=>players(t).filter(p=>p.gs===1||p.min>0).map(p=>({p,t})));return [['Most kills','fg'],['Most assists','fgp'],['Most CS','tp'],['Most gold (K)','trb']].map(([label,key])=>{const observed=entries.filter(({p})=>finite(p[key]));if(!observed.length)return {label,value:null,entries:[]};const value=Math.max(...observed.map(({p})=>p[key]));return {label,value,entries:observed.filter(({p})=>p[key]===value)};});}
function reportBox(game){if(!game||!Array.isArray(game.teams)||game.teams.length!==2)return null;return {...game,gameOver:true,stage:'Final',time:duration(game),teams:game.teams.map(t=>({...t,players:players(t),ban:bans(t,game.draft).map(ban=>({ban}))}))};}
module.exports={lanes,structures,seconds,clock,createTelemetry,laneObjective,observe,goldChart,players,bans,duration,leaders,reportBox,structureMarks};
