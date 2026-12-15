'use strict';
const Board=require('./boardGovernance.cjs');
const Development=require('./developmentSlots.cjs');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=(v,d=0)=>Number.isFinite(v)?v:d;
function hash(...parts){let h=2166136261;for(const c of parts.join(':'))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;}
const active=g=>g.studioCoachCareerEnabled===true&&g.studioProject?.matchEngineVersion===3;
const styles=['balanced','pressure','control','scaling','skirmish','top'];
function attributes(c){const derived=(k,base)=>clamp(Math.round(base+(hash(c.id,k)%31)-15),0,100);return {tactical:c.tactical,development:c.development,financial:c.financial,drafting:c.drafting??derived('drafting',c.tactical),adaptability:c.adaptability??derived('adaptability',c.tactical),manManagement:c.manManagement??derived('manManagement',c.development),scouting:c.scouting??derived('scouting',(c.development+c.financial)/2),discipline:c.discipline??derived('discipline',c.development)};}
function candidate({id,name,region,year,pid=null,experience=0,age=34}){
 const skill=k=>clamp(35+hash(id,k)%46+Math.min(12,experience*2),0,95);
 const tactical=skill('tactical'),development=skill('development'),financial=skill('financial');
 return {id,name,region,origin:pid==null?'Generated staff':'Former player',...(pid==null?{}:{pid}),bornYear:year-age,...attributes({id,tactical,development,financial}),style:styles[hash(id,'style')%styles.length],tid:null,availableYear:year,appointments:[],reviews:[],dismissals:0};
}
function fromPlayer(p,year){if(!Number.isInteger(p?.pid)||!Number.isInteger(p.born?.year)||p.born.year>year-22)return null;
 const played=new Set((p.stats||[]).filter(x=>Number.isInteger(x.season)&&x.gp>0).map(x=>x.season)).size;
 const experience=Math.max(played,finite(p.studioCareer?.activeYears),new Set((p.salaries||[]).map(x=>x.season).filter(Number.isInteger)).size);
 if(experience<1)return null;
 const c=candidate({id:'p:'+p.pid,name:[p.firstName,p.lastName].filter(Boolean).join(' ')||p.userID||'Former player '+p.pid,region:p.born?.loc,year,pid:p.pid,experience,age:year-p.born.year});
 const ratings=p.ratings?.filter(r=>Number.isFinite(r.ovr))||[],peak=ratings.reduce((n,r)=>Math.max(n,r.ovr),0);
 const honors=(p.awards||[]).filter(a=>Number.isInteger(a.season)&&a.season<=year).length;
 return {...c,country:p.representativeCountry===undefined?p.born?.country:p.representativeCountry,playingLegacy:{experience,peak,honors,hof:p.hof===true},reputation:clamp(Math.round(35+Math.min(20,experience*2)+Math.min(15,honors*2)+Math.max(0,peak-70)*.4+(p.hof?8:0)),0,100)};}
function fit(c,o,region,year){const w=Board.weights[o.mandate]||Board.weights.established;
 const recent=c.reviews.slice(-3),track=recent.length?recent.reduce((n,r)=>n+finite(r.score,50),0)/recent.length:50;
 return w.competition*(.5*c.tactical+.25*attributes(c).drafting+.25*attributes(c).adaptability)+w.finance*(.75*c.financial+.25*attributes(c).scouting)+w.development*(.6*c.development+.2*attributes(c).manManagement+.2*attributes(c).discipline)+(region&&region===c.region?5:0)+(track-50)*.30+clamp((finite(c.reputation,50)-50)*.12,-6,6)- Math.min(4,c.dismissals)+hash(c.id,o.tid,year)%100/100;}
function retirementEligible(c,year){return Number.isInteger(c.bornYear)&&year-c.bornYear>=70;}
function retireCoach(c,year){if(c.retiredYear!=null)return c;return {...leave(c,year,'retired'),retiredYear:year,availableYear:year+1};}
// Representative appointment is an edition snapshot, not a second club employment contract.
function representativeCoach(coaches,{mode,key,year}){
 if(!['national','regional'].includes(mode))return null;
 const available=(coaches||[]).filter(c=>c.retiredYear==null&&!retirementEligible(c,year)&&String(mode==='national'?c.country??'':c.region??'')===String(key));
 const score=c=>{const a=attributes(c);return .4*finite(a.tactical,50)+.25*finite(a.drafting,50)+.2*finite(a.adaptability,50)+.1*finite(a.manManagement,50)+.05*finite(c.reputation,50);};
 const c=available.sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id))[0];
 return c?{id:c.id,name:c.name,style:c.style,clubTid:c.tid,score:Math.round(score(c))}:null;
}
function strategy(o){return o?.mandate==='rebuilding'?'rebuilding':o?.mandate==='contender'?'contending':null;}
function policy(c,o){if(!c||!o)return null;return {mandate:o.mandate,strategy:strategy(o),style:c.style,...attributes(c)};}
function contract(c,year,tier=1){const a=attributes(c),quality=Object.values(a).reduce((n,v)=>n+finite(v,50),0)/8;const salary=Math.round((8000+quality*220)/Math.max(1,finite(tier,1))/500)*500;return {start:year,end:year+1+hash(c.id,year,'term')%2,salary};}
function renew(c,year,tier=1){return {...c,contract:contract(c,year,tier)};}
function appoint(c,tid,year,tier=1){if(c.retiredYear!=null||retirementEligible(c,year)||c.tid!=null||c.availableYear>year)throw Error('Coach unavailable');return {...c,tid,contract:contract(c,year,tier),appointments:[...c.appointments,{tid,start:year,end:null,reason:null}],board:null};}
function leave(c,year,reason){if(c.tid==null)return c;const appointments=c.appointments.map((a,i)=>i===c.appointments.length-1?{...a,end:year,reason}:a);return {...c,tid:null,contract:null,availableYear:year+1,appointments,board:null,interimObjective:null,dismissals:c.dismissals+Number(reason==='dismissed')};}
function begin(c,o){const {interimObjective,...rest}=c;return {...rest,board:Board.begin(c.board,o)};}
function review(c,assessment){if(!c.board||c.reviews.some(r=>r.year===c.board.objective.year&&r.tid===c.tid))return {coach:c,dismissed:false,changed:false};
 let board=Board.finish(c.board,assessment,{protectedJob:true}),r=board.reviews.at(-1);
 if(!r.provisional){
  const score=assessment.score,poor=score<45?(c.board.poorReviews||0)+1:0;
  // Reputation provides limited protection, not permanent immunity.
  const confidence=clamp(Math.round(65+(c.board.confidence-65)*.55+clamp((score-55)*.9,-35,25)),0,100);
  const dismissed=(poor>=2&&confidence<50)||(score<25&&confidence<35);
  r={...r,confidence,delta:confidence-c.board.confidence,dismissed};
  board={...board,confidence,poorReviews:poor,reviews:[...board.reviews.slice(0,-1),r]};
 }
 const reputation=r.provisional||!Number.isFinite(r.score)?finite(c.reputation,50):clamp(Math.round(finite(c.reputation,50)*.85+r.score*.15),0,100);
 return {coach:{...c,reputation,board,reviews:[...c.reviews,{...r,tid:c.tid}].slice(-40)},dismissed:r.dismissed,changed:true};}
// Annual ratings develop after board review. Score recorded training exposure now,
 // rather than pretending roster age or future rating growth is an outcome.
function developmentOutcome(roster,year,target,games){
 const observed=roster.map(p=>({p,summary:Development.summary(p.developmentTraining,year,games)}));
 if(!observed.some(x=>x.summary))return {score:null,prospects:null,exposure:null};
 const prospects=observed.filter(x=>Number.isFinite(x.p.born?.year)&&year-x.p.born.year<=23&&x.summary);
 const rates=prospects.map(x=>x.summary.rate).sort((a,b)=>b-a);
 const exposure=rates.slice(0,Math.max(1,target)).reduce((n,v)=>n+v,0);
 return {score:Math.round(clamp(100*exposure/Math.max(1,target),0,100)),prospects:prospects.length,exposure:Math.round(exposure*100)/100};
}
function assess(o,{record,competition,margin,youth,development,cash}){
 const a=Board.evaluate(o,{record,competition,margin,youth});
 a.scores.development=development?.score??null;
 // Penalize new/worsening deficits, not inherited debt being paid down.
 const worsening=Number.isFinite(cash)&&Number.isFinite(o.cashStart)&&cash<Math.min(0,o.cashStart);
 const debtPenalty=worsening&&a.scores.finance!==null?Math.min(15,Math.round((Math.min(0,o.cashStart)-cash)/Math.max(1,Math.abs(o.payrollStart||0))*30)):0;
 if(a.scores.finance!==null)a.scores.finance=clamp(a.scores.finance-debtPenalty,0,100);
 const w=Board.weights[o.mandate]||Board.weights.established,known=Object.keys(w).filter(k=>Number.isFinite(a.scores[k])),den=known.reduce((n,k)=>n+w[k],0);
 a.score=den?Math.round(known.reduce((n,k)=>n+w[k]*a.scores[k],0)/den):null;
 a.actual={...a.actual,developmentExposure:development?.exposure??null,trainedProspects:development?.prospects??null,cash:Number.isFinite(cash)?cash:null,debtPenalty};
 return a;
}
function coachOfYear(coaches,year){
 const rows=(coaches||[]).flatMap(c=>(c.reviews||[]).filter(r=>r.year===year&&!r.provisional&&!r.dismissed&&Number.isFinite(r.score)).map(r=>({id:c.id,name:c.name,tid:r.tid,year,score:r.score})));
 return rows.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)||a.tid-b.tid)[0]||null;
}
module.exports={coachOfYear,representativeCoach,retirementEligible,retireCoach,contract,renew,attributes,developmentOutcome,assess,active,hash,candidate,fromPlayer,fit,strategy,policy,appoint,leave,begin,review};
