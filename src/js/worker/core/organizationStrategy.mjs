import Mindsets from '../../common/organizationMindsets.cjs';
import Health from '../../common/playerHealth.cjs';
// Shared organization evaluation. Predictive scores are management utility, not win probabilities.
import Abilities from '../../common/esportsAttributes.cjs';
import Playstyle from '../../common/playerPlaystyle.cjs';
import Coaching from '../../common/coachingPlan.cjs';
import Tactics from '../../common/teamTactics.cjs';
import Development from '../../common/developmentSlots.cjs';
import {roles,lineupOrder} from './gameplay.mjs';
const finite=(v,f=0)=>Number.isFinite(v)?v:f,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
export const ratingOf=p=>p?.ratings?.at?.(-1)||p?.ratings||{};
export const naturalRole=p=>ratingOf(p).pos||p?.pos;
export const ageOf=(p,season)=>finite(p.age,season-finite(p.born?.year,season-23));
export function organizationSettings(club,g,parent){
 return {mindset:g.studioProject?.matchEngineVersion===3?Mindsets.forClub(club,parent):null,headCoachPolicy:g.studioCoachCareerEnabled===true&&!g.userTids?.includes(club?.tid)?club?.studioHeadCoachPolicy:null,nativeIdentity:g.studioProject?.matchEngineVersion===3,importRestriction:g.importRestriction,coachPlan:Coaching.readPlan(club),developmentSlots:Development.capacity(club?.budget?.coaching?.amount,g.maxRosterSize),coachingRank:club?.budget?.coaching?.rank,numTeams:g.numTeams,season:g.season,maximum:g.maxRosterSize,retirement:g.retirementPlayers!==false};
}
export function profile(p){
 const row=ratingOf(p),role=naturalRole(p),attributes=Abilities.read(row,role);
 return {role,attributes,ovr:Abilities.overall(attributes,role),potential:clamp(finite(row.pot,Abilities.overall(attributes,role)),Abilities.overall(attributes,role),100),...Playstyle.initialize(row,role)};
}
// Match-ready strength shares the engine's OVR/mastery proportions and familiarity penalty.
// No champion-specific draft advantage is assumed before an actual match.
// Only active inside a read-only trade evaluation. No cross-request player cache.
function tradeMemo(s,p,key,calculate){const memo=s?.tradeMemo;if(!memo||!p)return calculate();let values=memo.get(p);if(!values){values=new Map();memo.set(p,values);}if(!values.has(key))values.set(key,calculate());return values.get(key);}
export function matchReadiness(p,role=naturalRole(p),s={}){return tradeMemo(s,p,'readiness:'+role,()=>readiness(p,role));}
function readiness(p,role){
 if(!p)return 0;
 const a=profile(p),mastery=finite(p.championAverage,-1)>=0?clamp(p.championAverage,0,100):50;
 const injury=Health.readinessPenalty(p);
 return clamp(.76*Abilities.overall(a.attributes,role)+.24*mastery-Playstyle.rolePenalty(a.roleProficiency,a.role,role)-injury,0,100);
}
const norm=v=>(v-50)/50;
export function tacticalFit(p,role=naturalRole(p),plan,s={}){return tradeMemo(s,p,'tactics:'+role,()=>calculateTacticalFit(p,role,plan));}
function calculateTacticalFit(p,role,plan){
 if(plan?.enabled!==true||!p)return 0;
 const a=profile(p),v=Tactics.vector(plan),i=roles.indexOf(role);
 if(i<0)return 0;
 const c=Coaching.normalizeCoach(plan.coach),key=role.toLowerCase(),pressure=(c[key]-5)/5;
 const t=a.playerTendencies,r=a.attributes;
 const attention=(c[key+'JGL']-mean(roles.map(k=>c[k.toLowerCase()+'JGL'])))/5;
 // Distinct preferred behaviors; role focus remains relative, not a second OVR.
 const alignment=(norm(t.aggression)*(v.aggression+pressure)*.7+norm(t.riskTolerance)*v.risk*.45+norm(t.objectiveFocus)*v.objectives*.75+norm(t.roaming)*v.tempo*.4+norm(t.resourcePriority)*v.carry*(role==='ADC'?.7:-.22));
 const execution=norm(r.laning)*v.tempo*.55+norm(r.teamfighting)*v.scaling*.65+norm(r.macro)*v.objectives*.55+norm(r.consistency)*(-v.risk)*.35+attention*norm(r.laning)*.5;
 const response=.65+.35*r.teamwork/100;
 return clamp((alignment+execution)*2*response,-4,4);
}
export function starterScore(p,role=naturalRole(p),s={}){
 if(!p)return 0;
 return matchReadiness(p,role,s)+tacticalFit(p,role,s.coachPlan,s);
}
export function forecastDevelopment(p,s={},rate=1){return tradeMemo(s,p,'development:'+rate,()=>calculateDevelopment(p,s,rate));}
function calculateDevelopment(p,s,rate){
 const a=profile(p),age=ageOf(p,s.season||2026);
 const staff=1-clamp((finite(s.coachingRank,(finite(s.numTeams,10)+1)/2)-1)/Math.max(1,finite(s.numTeams,10)-1),0,1);
 const next=Abilities.develop(a.attributes,{age:age+1,potential:a.potential,role:a.role,coaching:(.8+.4*staff)*(s.headCoachPolicy? .9+.2*(s.headCoachPolicy.development??50)/100:1),trainingRate:rate,professionalTraining:rate>0,retirement:s.retirement!==false},()=>.5);
 return {current:a.ovr,next:Abilities.overall(next,a.role),gain:Abilities.overall(next,a.role)-a.ovr,upside:a.potential-a.ovr,age};
}
export function developmentPriority(p,s={}){
 const f=forecastDevelopment(p,s,Development.rates.development);
 return Math.max(0,f.gain)*3+f.upside*clamp((27-f.age)/9,0,1)*.6+f.current*.12;
}
export function projectRoster(roster,s={},includeTraining=true){
 const scored=roster.map(p=>({p,score:starterScore(p,naturalRole(p),s)})).sort((a,b)=>b.score-a.score||a.p.pid-b.p.pid).map(x=>x.p);
 const quota=s.regionalRestrictions?clamp(finite(s.localStarterOverride??s.importRestriction,3),0,5):0;
 const isLocal=p=>(s.localStarterOverride!=null?p.born?.loc:ratingOf(p).region??p.born?.loc)===s.region;
 const ordered=lineupOrder(scored.map(naturalRole),scored.map(isLocal),quota).map(i=>scored[i]);
 const starters=ordered.slice(0,5),bench=ordered.slice(5);
 // Keep every covered natural slot and its eligibility protection. For full lineups,
 // improve off-role replacements using actual familiarity, not their natural OVR.
 if(starters.length===5)for(let i=0;i<5;i++)if(naturalRole(starters[i])!==roles[i]){
  let best=-1,score=starterScore(starters[i],roles[i],s);
  for(let j=0;j<bench.length;j++){
   if(quota&&isLocal(starters[i])&&!isLocal(bench[j])&&starters.filter(isLocal).length<=quota)continue;
   const v=starterScore(bench[j],roles[i],s);if(v>score){best=j;score=v;}
  }
  if(best>=0)[starters[i],bench[best]]=[bench[best],starters[i]];
 }
 const capacity=includeTraining?Math.max(0,Math.min(bench.length,finite(s.developmentSlots))):0;
 const ranked=capacity?bench.map(p=>({p,score:developmentPriority(p,s)})).sort((a,b)=>b.score-a.score||a.p.pid-b.p.pid).map(x=>x.p):bench;
 return {starters,development:ranked.slice(0,capacity),reserves:ranked.slice(capacity),ordered:starters.concat(ranked)};
}
export function trainingTarget(s,minimum=6,maximum=10){
 return Math.min(maximum,Math.max(minimum,minimum+1,5+Math.max(0,finite(s.developmentSlots))));
}
// Marginal training value over an ordinary reserve; no unearned games or guaranteed OVR gains.
export function prospectValue(p,s,rate){
 const f=forecastDevelopment(p,s,rate);
 return Math.max(0,f.gain)*(s.strategy==='rebuilding'?1.8:.8)+f.upside*clamp((27-f.age)/9,0,1)*(s.strategy==='rebuilding'?.48:.16)*rate;
}
export function decideOrganization(roster,s,record,peerStrength){
 const p=projectRoster(roster,s),strength=p.starters.reduce((n,q,i)=>n+matchReadiness(q,roles[i]),0)/5,games=finite(record?.won)+finite(record?.lost),winp=games?record.won/games:.5;
 const youth=mean(p.starters.map(q=>clamp((25-ageOf(q,s.season))/8,-1,1))),upside=mean(roster.map(q=>profile(q).potential-profile(q).ovr));
 const edge=clamp((strength-finite(peerStrength,strength))/15,-1,1);
 const score=(winp-.5)*1.6+edge*.65+youth*.15+clamp(upside/30,0,1)*.12;
 const strategy=s.organizationStrategy||s.headCoachPolicy?.strategy||(games?(score>.18?'contending':score<-.18?'rebuilding':s.strategy||'contending'):s.strategy||'contending');
 const presets=[['balanced','balanced','balanced'],['pressure','pressure','pressure'],['control','cautious','control'],['scaling','bot','scaling'],['skirmish','pressure','skirmish'],['top','top','pressure']];
 const candidates=presets.map(([id,coach,tactics])=>({id,enabled:true,coach:Coaching.presets[coach].coach,tactics:Tactics.presets[tactics].tactics}));
 const current=s.coachPlan;
 const evaluate=plan=>{
  const fit=mean(p.starters.map((q,i)=>tacticalFit(q,roles[i],plan)));
  const stage=p.starters.length===5?Playstyle.coachingControl(p.starters.map(q=>profile(q)),plan,p.starters.map(q=>profile(q).attributes)):[0,0,0];
  const v=Tactics.vector(plan);
  const coach=s.headCoachPolicy,bias=coach&&plan.id===coach.style ? 1.2+(.5*coach.tactical+.25*(coach.drafting??coach.tactical)+.25*(coach.adaptability??coach.tactical))/100 : 0;
  return fit+.35*mean(stage)-(strategy==='rebuilding'?Math.max(0,v.risk)*.28:0)+bias;
 };
 const ranked=candidates.map(plan=>({plan,score:evaluate(plan)})).sort((a,b)=>b.score-a.score||a.plan.id.localeCompare(b.plan.id));
 const chosen=current?.enabled&&evaluate({...current,id:s.currentPlanId||'retained'})>=ranked[0].score-.18?{...current,id:s.currentPlanId||'retained'}:ranked[0].plan;
 return {strategy,plan:chosen,score,strength,winp,developmentSlots:s.developmentSlots||0,planFit:evaluate(chosen)};
}
