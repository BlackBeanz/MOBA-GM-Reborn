/* Experimental strict calendar contract. No native schedule/bracket fallback.
 * Kept separate from phase.js while the compatibility bridge is still needed.
 */
import E from '../../../editor/engine.js';
const copy=x=>JSON.parse(JSON.stringify(x));
const fail=m=>{throw Error(m);};
export function assertModularCalendar(project,year,gameType){
 if(!project)fail('A modular competition calendar is required');
 if(!Number.isInteger(year)||year<1900||year>9999)fail('Invalid modular career year');
 E.assertPlayable(project);
 if(![0,6].includes(Number(gameType)))fail('Modular-only runtime currently supports base roster types 0 and 6');
 const mode=Number(gameType)>=6?'double':'single';
 const rows=project.profiles.filter(p=>(project.yearDriven||p.mode===mode)&&p.to>=year).sort((a,b)=>a.from-b.from);
 let cursor=year;
 for(const p of rows){
  if(p.from>cursor)fail('Missing modular calendar era for '+cursor);
  const graph=E.compileProfile(p);
  const splits=p.mode==='double'?['Spring','Summer']:['Summer'];
  for(const split of splits){
   const nodes=graph.stages[split.toLowerCase()];
   if(!nodes?.length||nodes.some(n=>n.type!=='roundRobin'))fail(p.name+': '+split+' requires an explicit modular schedule');
   if(!graph.replacements[split]||!graph.competitions[split].length)fail(p.name+': '+split+' requires a modular championship');
  }
  cursor=p.to+1;
 }
 if(cursor!==10000)fail('Modular calendar must cover every season through 9999');
 return project;
}
export function compileModularSeason(project,year,gameType,teams){
 assertModularCalendar(project,year,gameType);
 const profile=E.select(project,year,gameType);
 const splits=profile.mode==='double'?['Spring','Summer']:['Summer'];
 const events=[{id:'preseason',kind:'annual-preseason'}];
 for(const split of splits){
  const schedule=E.schedule(project,year,gameType,split,teams);
  const competition=E.competitionSchedule(project,year,gameType,split);
  if(!schedule||!competition.replaceNative)fail('Unexpected native fallback for '+split);
  events.push({id:split.toLowerCase()+'-regular',kind:'regular-season',split,fixtures:schedule.fixtures,counts:schedule.counts});
  for(const [order,rule] of [...competition.pre,...competition.post].entries())events.push({id:split.toLowerCase()+'-competition-'+order,kind:'competition',split,order,rule:copy(rule)});
  if(split==='Spring')events.push({id:'midseason',kind:'management-break'});
 }
 events.push({id:'awards',kind:'annual-awards'},{id:'resign',kind:'annual-contracts'},{id:'free-agency',kind:'free-agency',days:E.freeAgencyDays(project,year,gameType)},{id:'end',kind:'next-year'});
 return {version:1,year,profileId:profile.id,splits,events};
}
