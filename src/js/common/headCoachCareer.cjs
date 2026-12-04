'use strict';
const Board=require('./boardGovernance.cjs');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=(v,d=0)=>Number.isFinite(v)?v:d;
function hash(...parts){let h=2166136261;for(const c of parts.join(':'))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
const active=g=>g.studioCoachCareerEnabled===true&&g.studioProject?.matchEngineVersion===3;
const styles=['balanced','pressure','control','scaling','skirmish','top'];
function candidate({id,name,region,year,pid=null,experience=0,age=34}){
 const skill=k=>clamp(35+hash(id,k)%46+Math.min(12,experience*2),0,95);
 const tactical=skill('tactical'),development=skill('development'),financial=skill('financial');
 return {id,name,region,origin:pid==null?'Generated staff':'Former player',...(pid==null?{}:{pid}),bornYear:year-age,tactical,development,financial,style:styles[hash(id,'style')%styles.length],tid:null,availableYear:year,appointments:[],reviews:[],dismissals:0};
}
function fromPlayer(p,year){if(!Number.isInteger(p?.pid)||!Number.isInteger(p.born?.year)||p.born.year>year-22)return null;
 const experience=finite(p.studioCareer?.activeYears,new Set((p.salaries||[]).map(x=>x.season)).size);
 if(experience<1)return null;
 return candidate({id:'p:'+p.pid,name:[p.firstName,p.lastName].filter(Boolean).join(' ')||p.userID||'Former player '+p.pid,region:p.born?.loc,year,pid:p.pid,experience,age:year-p.born.year});}
function fit(c,o,region,year){const w=Board.weights[o.mandate]||Board.weights.established;
 const recent=c.reviews.slice(-3),track=recent.length?recent.reduce((n,r)=>n+finite(r.score,50),0)/recent.length:50;
 return w.competition*c.tactical+w.finance*c.financial+w.development*c.development+(region&&region===c.region?5:0)+(track-50)*.22- Math.min(10,c.dismissals*2)+hash(c.id,o.tid,year)%100/100;}
function strategy(o){return o?.mandate==='rebuilding'?'rebuilding':o?.mandate==='contender'?'contending':null;}
function policy(c,o){if(!c||!o)return null;return {mandate:o.mandate,strategy:strategy(o),style:c.style,tactical:c.tactical,development:c.development,financial:c.financial};}
function appoint(c,tid,year){if(c.tid!=null||c.availableYear>year)throw Error('Coach unavailable');return {...c,tid,appointments:[...c.appointments,{tid,start:year,end:null,reason:null}],board:null};}
function leave(c,year,reason){if(c.tid==null)return c;const appointments=c.appointments.map((a,i)=>i===c.appointments.length-1?{...a,end:year,reason}:a);return {...c,tid:null,availableYear:year+1,appointments,board:null,interimObjective:null,dismissals:c.dismissals+Number(reason==='dismissed')};}
function begin(c,o){const {interimObjective,...rest}=c;return {...rest,board:Board.begin(c.board,o)};}
function review(c,assessment){if(!c.board||c.reviews.some(r=>r.year===c.board.objective.year&&r.tid===c.tid))return {coach:c,dismissed:false,changed:false};
 const board=Board.finish(c.board,assessment),r=board.reviews.at(-1);
 return {coach:{...c,board,reviews:[...c.reviews,{...r,tid:c.tid}].slice(-40)},dismissed:r.dismissed,changed:true};}
module.exports={active,hash,candidate,fromPlayer,fit,strategy,policy,appoint,leave,begin,review};
