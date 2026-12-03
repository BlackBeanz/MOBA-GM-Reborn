'use strict';
// Season objectives are frozen before competition begins. Numeric weights are gameplay tuning.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=(n,d=0)=>Number.isFinite(n)?n:d,round=n=>Math.round(n*100)/100;
const weights={contender:{competition:.65,finance:.25,development:.10},established:{competition:.55,finance:.30,development:.15},rebuilding:{competition:.35,finance:.30,development:.35}};
const labels={contender:'Title contender',established:'Competitive stability',rebuilding:'Long-term rebuild'};
function security(confidence){return confidence>=80?'Secure':confidence>=60?'Supported':confidence>=40?'Under review':confidence>=25?'At risk':'Critical';}
function objective({tid,year,division,tier,strength,peerStrength,payroll,peerPayroll,reputation,strategy,youth,partial=false}){
 const relative=clamp((finite(strength,50)-finite(peerStrength,50))/35,-.25,.25),resource=finite(peerPayroll)>0?clamp((finite(payroll)/peerPayroll-1)*.06,-.06,.08):0;
 const rep=clamp(finite(reputation)/100,0,1);
 const mandate=relative>=.12||rep>=.55?'contender':strategy==='rebuilding'||relative<=-.10?'rebuilding':'established';
 const winTarget=round(clamp(.48+relative+resource+.08*rep+(mandate==='contender'?.06:mandate==='rebuilding'?-.05:0),.28,.78));
 return {version:1,tid,year,division,tier:finite(tier,1),mandate,winTarget,marginTarget:mandate==='rebuilding'?-.10:0,youthTarget:mandate==='rebuilding'?Math.min(3,Math.max(1,finite(youth)+1)):Math.min(2,Math.max(1,finite(youth))),reputation:round(rep*100),partial:!!partial};
}
function record(row){
 const split=['Winter','Spring','Summer'].reduce((a,k)=>[a[0]+Math.max(0,finite(row?.['won'+k])),a[1]+Math.max(0,finite(row?.['lost'+k]))],[0,0]),overall=[Math.max(0,finite(row?.won)),Math.max(0,finite(row?.lost))];
 const [won,lost]=split[0]+split[1]>=overall[0]+overall[1]?split:overall;
 return {won,lost,games:won+lost,winRate:won+lost?won/(won+lost):null};
}
// Only rated completed editions with actual participation; do not penalize missing records.
// Supplemental cups reward performance but never imply a failed qualification objective.
function competition(ledger,year,tid){
 const seen=new Set();let weighted=0,total=0,played=0;
 for(const e of ledger||[]){
  if(!e.detail||e.year!==year||!Number.isFinite(e.prestige)||e.prestige<1||e.prestige>5)continue;
  const key=JSON.stringify([e.competitionId||e.name,e.year,e.split]);if(seen.has(key))continue;seen.add(key);
  const row=e.teams?.find(t=>t.tid===tid),games=finite(row?.gameWins)+finite(row?.gameLosses);if(games<=0)continue;
  const place=(e.placements||[]).indexOf(tid),count=e.placements?.length||0;
  const rank=place>=0&&count>=2?1-place/(count-1):row.gameWins/games;
  weighted+=e.prestige*(.6*row.gameWins/games+.4*rank);total+=e.prestige;played++;
 }
 return {value:total?weighted/total:null,editions:played};
}
function evaluate(o,{record:rec,competition:cup,margin,youth}){
 const raw=rec?.winRate,performance=Number.isFinite(raw)?clamp(50+(raw-o.winTarget)*150,0,100):null;
 const cups=Number.isFinite(cup?.value)?clamp(50+(cup.value-o.winTarget)*100,0,100):null;
 const competitive=performance!==null?clamp(performance+(cups===null?0:clamp((cups-50)*.30,-10,15)),0,100):cups;
 const scores={competition:competitive,finance:Number.isFinite(margin)?clamp(50+(margin-o.marginTarget)*125,0,100):null,development:Number.isFinite(youth)?clamp(50+(youth-o.youthTarget)*20,0,100):null};
 const w=weights[o.mandate]||weights.established,known=Object.keys(w).filter(k=>scores[k]!==null),den=known.reduce((n,k)=>n+w[k],0);
 return {scores:Object.fromEntries(Object.entries(scores).map(([k,v])=>[k,v===null?null:Math.round(v)])),score:den?Math.round(known.reduce((n,k)=>n+scores[k]*w[k],0)/den):null,competitiveEvidence:performance!==null||cups!==null,actual:{...rec,competition:cup?.value??null,editions:cup?.editions??0,margin:Number.isFinite(margin)?margin:null,youth:Number.isFinite(youth)?youth:null}};
}
function validState(state,tid){return state?.version===1&&state.tid===tid&&Number.isFinite(state.confidence)&&Array.isArray(state.reviews)&&state.objective?.tid===tid&&Number.isInteger(state.objective.year)&&Object.hasOwn(weights,state.objective.mandate)&&Number.isFinite(state.objective.winTarget)&&Number.isFinite(state.objective.marginTarget)&&Number.isFinite(state.objective.youthTarget);}
function begin(state,o){
 if(validState(state,o.tid)&&state.objective?.year===o.year)return state;
 return {version:1,tid:o.tid,confidence:validState(state,o.tid)?clamp(state.confidence,0,100):65,poorReviews:validState(state,o.tid)?Math.max(0,finite(state.poorReviews)):0,objective:o,reviews:validState(state,o.tid)?state.reviews.slice(-20):[]};
}
function finish(state,assessment,{protectedJob=false}={}){
 const o=state.objective;if(state.reviews.some(r=>r.year===o.year))return state;
 // Partial-season imports and years without competitive evidence are informational only.
 const counts=!o.partial&&assessment.competitiveEvidence&&Number.isFinite(assessment.score);
 const poor=counts?(assessment.score<40?state.poorReviews+1:0):state.poorReviews;
 const delta=counts?clamp(Math.round((assessment.score-50)*.65),-25,25):0;
 const confidence=clamp(state.confidence+delta,0,100),dismissed=counts&&!protectedJob&&poor>=2&&confidence<30;
 const review={year:o.year,objective:o,...assessment,delta,confidence,dismissed,provisional:!counts};
 return {...state,confidence,poorReviews:poor,reviews:[...state.reviews,review].slice(-20)};
}
module.exports={weights,labels,security,objective,record,competition,evaluate,begin,finish,validState};
