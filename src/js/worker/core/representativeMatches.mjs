import Selection from '../../common/representativeSelection.cjs';
import Events from '../../common/representativeEvents.cjs';
import Studio from '../../../editor/engine.js';
import {createFastPool} from './fastSim.mjs';
import {makeJob,runMatch} from './simBatch.mjs';

// All inputs come from the edition snapshot. Never call the club result writer.
export async function advanceRepresentative(event,draft){
 const pool=createFastPool(event.champions||[],event.patch||[]),teams=new Map((event.lineup||[]).map(t=>[t.id,t]));
 const results=[];
 for(const m of Events.pending(event)){
  const home=teams.get(m.homeTid),away=teams.get(m.awayTid);
  if(!home||!away)throw Error('Missing locked representative lineup.');
  const fixture={gid:m.gid,homeTid:m.homeTid,awayTid:m.awayTid};
  const game={...fixture,matchEngineVersion:3,champions:{drafted:await draft.setDraftOrder([],fixture)},matchTuning:Studio.resolveMatchTuning(event.tuning,{}, {},event.mode+'-exhibition')};
  // Fast simulation mutates team inputs. Clone for each game and leave the snapshot intact.
  results.push(runMatch(makeJob(game,Events.matchLineup(event,home,m.gid),Events.matchLineup(event,away,m.gid),Events.seed(event,m.gid)),pool));
 }
 return Events.recordWave(event,results);
}
export async function startRepresentative(g,idb,mode,count,regions){
 const [clubs,players,champions,patch]=await Promise.all([idb.cache.teams.getAll(),idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),idb.cache.champions.getAll(),idb.cache.championPatch.getAll()]);
 let entrants=clubs;
 if(['relay','relay2017'].includes(mode)){
  const suffix=['Winter','Spring','Summer'].includes(g.seasonSplit)?g.seasonSplit:'Summer';
  entrants=await Promise.all(clubs.map(async c=>{if(!regions?.includes(c.cid))return c;const row=await idb.cache.teamSeasons.indexGet('teamSeasonsByTidSeason',c.tid+','+g.season);const w=row?.['won'+suffix]??row?.won??0,l=row?.['lost'+suffix]??row?.lost??0;return {...c,winp:w+l?w/(w+l):0};}));
 }
 return {...Events.create({year:g.season,mode,count,players,clubs:entrants,conferences:g.confs,divisions:g.divs,regions,champions,patch,tuning:g.studioProject?.matchTuning,coaches:g.studioCoachCareer?.coaches||[]}),split:g.seasonSplit};
}

// Historical representative events use a separate id from manual exhibitions.
export async function runScheduledRepresentative(g,idb,league,draft,rule){
 const year=g.season,split=g.seasonSplit,id='scheduled-'+rule.mode+'-'+year;
 if(split!==rule.split||!['allstar2013','relay2017'].includes(rule.mode))throw Error('Invalid scheduled representative transition');
 const entries=Array.isArray(g.studioRepresentativeEvents)?g.studioRepresentativeEvents:[],existing=entries.find(e=>e.id===id);
 if(existing){if(!existing.state?.finished)throw Error('Incomplete scheduled representative checkpoint');return existing;}
 let event;
 try{event=await startRepresentative(g,idb,rule.mode,rule.mode==='allstar2013'?5:6,rule.regions);}
 catch(error){
  // Eligibility shortages can cancel an event; programming or match errors must surface.
  if(!/^(Only \d+ complete representative teams available|Region \d+ has fewer than (three|four) eligible premier clubs)/.test(String(error.message)))throw error;
  event={version:1,id,year,split,mode:rule.mode==='allstar2013'?'regional':'relay',name:rule.mode==='allstar2013'?'All-Star Shanghai 2013 rules':'Rift Rivals 2017 NA–EU rules',scheduled:true,skippedReason:error.message,squads:[],matches:[],state:{finished:true}};
 }
 event={...event,id,year,split,scheduled:true};
 for(let wave=0;!event.state.finished;wave++){if(wave>=200)throw Error('Scheduled representative event exceeded match wave limit');event=await advanceRepresentative(event,draft);}
 await league.setGameAttributes({studioRepresentativeEvents:[...entries,event]});return event;
}
export async function runRepresentativeWindow(g,idb,league,draft){
 const p=Studio.select(g.studioProject,g.season,g.gameType);
 for(const rule of p?.representativeSchedule||[])if(rule.split===g.seasonSplit)await runScheduledRepresentative(g,idb,league,draft,rule);
}
// Build a locked World Cup edition without simulating it. The modular scheduler
// persists the start checkpoint and advances one wave per normal simulation day.
async function buildWorldCup(g,idb,options={}){
 if(g.seasonSplit!=='Winter'||g.studioProject?.matchEngineVersion!==3)throw Error('Scheduled World Cup requires V3 Winter transition.');
 const year=g.season,id='world-cup-'+year;
 const fields=[options.count,...(options.fallbackCounts||[])];
 if(!fields.length||fields.some((n,i)=>![4,8,16].includes(n)||i>0&&n>=fields[i-1]))throw Error('Invalid scheduled World Cup field configuration');
 const [clubs,players,champions,patch]=await Promise.all([idb.cache.teams.getAll(),idb.cache.players.indexGetAll('playersByTid',[0,Infinity]),idb.cache.champions.getAll(),idb.cache.championPatch.getAll()]);
 const eligible=Selection.select(players,clubs,{mode:'national'}).filter(e=>e.eligible).length,count=fields.find(n=>eligible>=n);
 let event;
 if(!count)event={version:1,id,year,mode:'national',name:'Nations World Cup',split:'Winter',scheduled:true,requestedCount:options.count,eligibleCount:eligible,skippedReason:'Insufficient complete national squads for the configured fields',squads:[],matches:[],state:{finished:true}};
 else {
  event={...Events.create({year,mode:'national',count,players,clubs,conferences:g.confs,divisions:g.divs,champions,patch,tuning:g.studioProject?.matchTuning,coaches:g.studioCoachCareer?.coaches||[]}),id,name:'Nations World Cup',split:'Winter',scheduled:true,requestedCount:options.count,eligibleCount:eligible};
 }
 return event;
}
// Legacy direct runner retained for tools and existing compatibility tests only.
export async function runScheduledWorldCup(g,idb,league,draft,options={}){
 const entries=g.studioRepresentativeEvents||[],id='world-cup-'+g.season;
 let event=entries.find(e=>e.id===id)||await buildWorldCup(g,idb,options);
 if(entries.some(e=>e.id===id)&&event.state.finished)return event;
 for(let wave=0;!event.state.finished;wave++){if(wave>=200)throw Error('Scheduled World Cup exceeded match wave limit');event=await advanceRepresentative(event,draft);}
 await league.setGameAttributes({studioRepresentativeEvents:entries.filter(e=>e.id!==id).concat(event)});return event;
}
export async function beginModularWorldCup(g,idb,league){
 const options=g.seasonSplit==='Winter'?Studio.select(g.studioProject,g.season,g.gameType)?.winterDraft?.nationsCup:null;
 if(!options)return true;
 const entries=g.studioRepresentativeEvents||[],id='world-cup-'+g.season,existing=entries.find(e=>e.id===id);
 if(existing)return existing.state.finished===true;
 const event=await buildWorldCup(g,idb,options);
 await league.setGameAttributes({studioRepresentativeEvents:[...entries,event]});await idb.cache.flush();return event.state.finished===true;
}
export async function advanceModularWorldCup(g,idb,league,draft){
 const event=Events.activeModular(g);if(!event)throw Error('No active modular World Cup');
 const next=await advanceRepresentative(event,draft);
 await league.setGameAttributes({studioRepresentativeEvents:g.studioRepresentativeEvents.map(e=>e.id===next.id?next:e)});await idb.cache.flush();return next;
}
