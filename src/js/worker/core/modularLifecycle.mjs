/* Experimental strict calendar contract. No native schedule/bracket fallback.
 * Kept separate from phase.js while the compatibility bridge is still needed.
 */
import E from '../../../editor/engine.js';
import Eco from '../../../editor/ecosystem.js';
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
// Opt-in is stored inside studioProject, which already survives league exports.
export function isModularOnly(project){return project?.modularOnly===true;}
export function regularSchedule(project,year,gameType,split,teams){
 if(!isModularOnly(project))return E.schedule(project,year,gameType,split,teams);
 const event=compileModularSeason(project,year,gameType,teams).events.find(e=>e.kind==='regular-season'&&e.split===split);
 if(!event)fail('No modular regular-season event for '+split);
 return {fixtures:event.fixtures,counts:event.counts};
}
export function nextRegularPhase(g){
 if(!isModularOnly(g.studioProject)||![g.PHASE.REGULAR_SEASON,g.PHASE.AFTER_TRADE_DEADLINE,g.PHASE.SECOND_HALF].includes(g.phase))return null;
 return g.seasonSplit==='Summer'?g.PHASE.PLAYOFFS:g.PHASE.MSI;
}
export function competitionRules(project,year,gameType,split){
 const rules=E.competitionSchedule(project,year,gameType,split);
 if(isModularOnly(project)&&(!rules.replaceNative||!rules.post.length))fail('Modular-only competition cannot fall back to native playoffs: '+split);
 return rules;
}
export function compileModularSeason(project,year,gameType,teams){
 assertModularCalendar(project,year,gameType);
 const profile=E.select(project,year,gameType);
 if(profile.leagueDesign)Eco.assertMembership(profile.leagueDesign,teams);
 const splits=profile.winterDraft?['Winter','Spring','Summer']:profile.mode==='double'?['Spring','Summer']:['Summer'];
 const events=[{id:'preseason',kind:'annual-preseason'}];
 for(const split of splits){
  const schedule=E.schedule(project,year,gameType,split,teams);
  const competition=E.competitionSchedule(project,year,gameType,split);
  if(!schedule||!competition.replaceNative)fail('Unexpected native fallback for '+split);
  events.push({id:split.toLowerCase()+'-regular',kind:'regular-season',split,fixtures:schedule.fixtures,counts:schedule.counts});
  for(const [order,rule] of [...competition.pre,...competition.post].entries())events.push({id:split.toLowerCase()+'-competition-'+order,kind:'competition',split,order,position:order<competition.pre.length?'pre':order===competition.pre.length?'replacement':'post',rule:copy(rule)});
  for(const rule of profile.representativeSchedule||[])if(rule.split===split)events.push({id:rule.mode,kind:'representative-competition',split,rule:copy(rule)});
  if(split==='Winter'&&profile.winterDraft.nationsCup)events.push({id:'nations-world-cup',kind:'representative-competition',split,rule:copy(profile.winterDraft.nationsCup)});
  if(split==='Winter')events.push({id:'winter-break',kind:'management-break',split:'Winter',days:profile.winterDraft.breakDays});
  if(split==='Spring')events.push({id:'midseason',kind:'management-break',split:'Spring'});
 }
 events.push({id:'awards',kind:'annual-awards'},{id:'resign',kind:'annual-contracts'},{id:'free-agency',kind:'free-agency',days:E.freeAgencyDays(project,year,gameType)},{id:'end',kind:'next-year'});
 return {version:1,year,profileId:profile.id,splits,events};
}
