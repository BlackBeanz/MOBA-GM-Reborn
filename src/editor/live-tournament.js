/* Apache-2.0. Shared contract for opt-in, isolated post-playoff cups. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./tournament.js'));else root.StudioLiveTournament=factory(root.StudioTournament);})(typeof globalThis!=='undefined'?globalThis:this,function(T){
'use strict';
const fail=m=>{throw Error(m)},copy=x=>JSON.parse(JSON.stringify(x)),int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
// Only disjoint, conference-scoped pools may share a game day. Keep dependency chains sequential.
function parallelConference(config){const s=config.selection;if(s?.scope==='conference')return s.conference;if(s?.scope==='pool'&&s.sources.length===1&&['conference','points'].includes(s.sources[0].scope))return s.sources[0].conference;return null;}
 // A division-filtered conference pool cannot overlap a different division.
 // Points sources have conference-wide rankings and remain conservative.
 function parallelPool(config){const s=config.selection,cid=parallelConference(config);if(cid===null)return null;const row=s.scope==='conference'?s:s.sources[0];return {cid,did:row.scope==='conference'&&Number.isInteger(row.division)?row.division:null};}
 function parallelOverlap(a,b){return a.cid===b.cid&&(a.did===null||b.did===null||a.did===b.did);}

function conferenceLabel(team,confs=[],divs=[]){if(!team)return null;if(team.regionCode)return {code:team.regionCode,name:team.conferenceName||team.regionCode};const c=Array.isArray(confs)&&confs.find(x=>x.cid===team.cid);if(!c||typeof c.name!=='string'||!c.name.trim())return typeof team.country==='string'&&team.country?{code:team.country,name:team.country}:null;const name=c.name.trim(),ds=Array.isArray(divs)?divs.filter(d=>d.cid===team.cid):[],d=ds.length===1&&typeof ds[0].name==='string'&&/^[A-Z0-9-]{1,8}$/.test(ds[0].name)?ds[0].name:null;const explicit=c.abbrev||c.shortName||d;return {code:typeof explicit==='string'&&explicit.trim()?explicit.trim():name.split(/\s+/).length===1?name.slice(0,5).toUpperCase():name.split(/\s+/).map(w=>/^[A-Z0-9]+$/.test(w)?w:w[0].toUpperCase()).join('').slice(0,8),name};}
const validSourceId=id=>typeof id==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id);
function validate(config){
 if(!config||typeof config.name!=='string'||!config.name.trim()||config.name.length>100)fail('Cup name must contain 1–100 characters');
 if(config.competitionId!==undefined&&!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(config.competitionId))fail('Competition ID must be 1–64 lowercase letters, digits, underscores or hyphens');
 if(config.parallelGroup!==undefined&&(typeof config.parallelGroup!=='string'||! /^[a-z0-9][a-z0-9_-]{0,63}$/.test(config.parallelGroup)))fail('Parallel group must be a 1–64 character lowercase ID');
 if(config.prestige!==undefined&&!int(config.prestige,0,5))fail('Competition prestige must be an integer from 0 to 5');
 T.validate(config.plan);if(config.plan.stages.at(-1).advance!==1)fail('A live cup must finish with one champion');
 if(config.prizes!==undefined){const p=config.prizes;if(!Array.isArray(p)||p.length<1||p.length>256||p.some(v=>!int(v,0,100000000))||p.reduce((a,b)=>a+b,0)>100000000)fail('Prize money must be 1–256 nonnegative integer amounts in $1,000 units, total at most 100,000,000');if(!['singleElimination','doubleElimination','stepladder','graph'].includes(config.plan.stages.at(-1).type))fail('Placement prizes require a final elimination stage');}

 const s=config.selection;
 if(!s||!['all','conference','explicit','prior','pool'].includes(s.scope)||!int(s.limit,2,256)||!int(s.perConference,0,256))fail('Invalid cup entrant selection');
 if(s.scope==='prior'&&(!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(s.sourceId||'')||s.perConference!==0))fail('Prior competition requires an explicit source ID and no conference cap');
 if(s.division!==undefined&&(s.scope!=='conference'||!int(s.division,0,999)))fail('Division filter requires a conference');
 if(s.scope==='conference'&&!int(s.conference,0,999))fail('Choose a valid conference ID');
 if(s.scope==='explicit'&&(!Array.isArray(s.ids)||s.ids.length<2||s.ids.length>256||s.ids.length!==s.limit||new Set(s.ids).size!==s.ids.length||s.ids.some(x=>!int(x,0,1000000))))fail('Explicit cup requires unique team IDs and matching entrant count');
 if(s.scope==='pool'){
  if(s.perConference!==0||!Array.isArray(s.sources)||s.sources.length<1||s.sources.length>32)fail('Qualification pool requires 1–32 sources and no global conference cap');
  let total=0;for(const x of s.sources){if(!x||!['all','conference','explicit','prior','points'].includes(x.scope)||!int(x.take,1,256))fail('Invalid qualification source or quota');total+=x.take;
   if(x.division!==undefined&&(x.scope!=='conference'||!int(x.division,0,999)))fail('Division filter requires a conference source');
   if(x.scope==='conference'&&!int(x.conference,0,999))fail('Choose a valid source conference ID');
   if(x.scope==='prior'&&!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(x.sourceId||''))fail('Prior source requires a stable competition ID');
   if(x.currentYear!==undefined&&(x.scope!=='prior'||x.currentYear!==true))fail('Current-season flag requires a prior competition source');
   if(x.overall!==undefined&&(x.scope!=='prior'||x.currentYear!==true||x.overall!==true))fail('Overall standings require a current-season prior source');
   if(x.order!==undefined&&(!['all','conference'].includes(x.scope)||!['top','bottom'].includes(x.order)))fail('Ranking order requires a standings source');
   if(x.skip!==undefined&&(!['all','conference','prior','points'].includes(x.scope)||!int(x.skip,0,255)))fail('Invalid qualification rank skip');
   if(x.scope==='points'){if(!int(x.conference,0,999)||!Array.isArray(x.rankings)||!int(x.rankings.length,1,12)||new Set(x.rankings.map(r=>r?.sourceId)).size!==x.rankings.length||x.rankings.some(r=>!r||!validSourceId(r.sourceId)||!Array.isArray(r.points)||!int(r.points.length,1,256)||r.points.some(p=>!int(p,0,1000000))))fail('Points source needs a conference and distinct competition IDs with placement points');if(x.skip!==undefined&&!int(x.skip,0,255))fail('Invalid points rank skip');if(x.exclude!==undefined&&(!Array.isArray(x.exclude)||x.exclude.length>12||x.exclude.some(r=>!r||!validSourceId(r.sourceId)||!int(r.take,1,256))))fail('Invalid points exclusions');}
   if(x.scope==='explicit'&&(!Array.isArray(x.ids)||x.ids.length!==x.take||new Set(x.ids).size!==x.ids.length||x.ids.some(id=>!int(id,0,1000000))))fail('Invitations require exactly the quota of unique team IDs');
  }if(total!==s.limit)fail('Source quotas must total the pool entrant limit');
 }
 validateRegionalSeeding(config);
 if(config.parallelGroup!==undefined&&parallelConference(config)===null)fail('Concurrent competitions require a single conference entrant pool');
 if(config.prizes&&config.prizes.length>(config.plan.stages.length===1?s.limit:config.plan.stages.at(-2).advance))fail('Prize placements exceed final stage entrant count');
 return config;
}
function estimate(plan,n){let games=0;for(const s of plan.stages){if(s.type==='graph')games+=s.graph.matches.reduce((sum,m)=>sum+m.bestOf,0)+(s.graph.reset?(s.graph.resetBestOf??s.graph.matches.find(m=>m.id===s.graph.final).bestOf):0);else if(s.type==='playIn')games+=24+4*5;else if(s.type==='roundRobin'&&s.groupSeeds)games+=s.groupSeeds.reduce((sum,g)=>sum+g.length*(g.length-1)/2,0)*s.meetings*s.bestOf;else if(s.type==='roundRobin'){let q=Math.floor(n/s.groups),r=n%s.groups;games+=((s.groups-r)*q*(q-1)/2+r*(q+1)*q/2)*s.meetings*s.bestOf;}else if(s.type==='swiss')games+=Math.floor(n/2)*s.rounds*s.bestOf;else if(s.type==='doubleElimination')games+=(n-1)*s.bestOf+(n-2)*(s.lowerBestOf??s.bestOf)+(s.reset===false?1:2)*(s.finalBestOf??s.bestOf);else games+=(n-1+(s.thirdPlace?1:0))*s.bestOf;if(s.tiebreaker==='twoTeam')games+=Math.floor(n/2);if(s.tiebreaker==='miniLeague'){if(s.groupSeeds)games+=s.groupSeeds.reduce((a,g)=>a+g.length*(g.length-1)/2,0);else {const q=Math.floor(n/s.groups),r=n%s.groups;games+=(s.groups-r)*q*(q-1)/2+r*(q+1)*q/2;}}n=s.advance;}return games;}
function prepare(config,teams,context){validate(config);if(config.regionalSeeding)return prepare(resolveRegional(config,teams,context),teams,context);const entrants=config.selection.scope==='prior'?priorTeams(config,teams,context):config.selection.scope==='pool'?poolTeams(config,teams,context):T.selectTeams(teams,config.selection);if(estimate(config.plan,entrants.length)>20000)fail('Live cup exceeds 20,000 possible games');const finalSize=config.plan.stages.length===1?entrants.length:config.plan.stages.at(-2).advance;if(config.prizes&&config.prizes.length>finalSize)fail('Prize placements exceed final stage entrant count');return T.start(config.plan,entrants);}
function create(config,teams,year,split,archive,order,position){const context={year,split,archive,order},allocation=regionalAllocation(config,teams,context);if(allocation)config=resolveRegional(config,teams,context);const state=prepare(config,teams,context);let qualification;if(config.selection.scope==='pool'){let offset=0;qualification=config.selection.sources.map(source=>{const tids=state.teams.slice(offset,offset+source.take).map(t=>t.tid);offset+=source.take;return {source:copy(source),tids,...(source.scope==='points'?{ranking:pointsRanking(source,teams,{year,split,archive,order}).map(r=>({tid:r.tid,abbrev:teams.find(t=>t.tid===r.tid)?.abbrev,regionCode:teams.find(t=>t.tid===r.tid)?.regionCode,points:r.points,lastPlace:Number.isFinite(r.lastPlace)?r.lastPlace:null}))}:{})};});}return {version:1,year,split,name:config.name,competitionId:identity(config),telemetry:{games:0,players:[]},...(config.prizes?{prizes:copy(config.prizes)}:{}),...(config.prestige!==undefined?{prestige:config.prestige}:{}),...(order===undefined?{}:{order}),...(position?{position}:{}),...(config.parallelGroup?{parallelGroup:config.parallelGroup}:{}),...(qualification?{qualification}:{}),...(allocation?{regionalAllocation:allocation}:{}),state};}

// Preserve full tournament finishing order separately from final-stage placement/prize contracts.
function overallPlacements(cup){
 if(cup?.summaryOnly)return cup.overallPlacements||cup.placements||[];
 if(!cup?.state?.finished)return [];
 const out=placements(cup),seen=new Set(out);
 for(const h of cup.state.history.slice(0,-1).reverse()){
  const rows=(h.groupRecords||h.records||[]).slice().sort((a,b)=>b.w-a.w||(b.gw-b.gl)-(a.gw-a.gl)||(b.tieBreak||0)-(a.tieBreak||0)||a.seed-b.seed);
  for(const r of rows)if(!seen.has(r.tid)){seen.add(r.tid);out.push(r.tid);}
 }
 return out;
}
// 2019-inspired policy: 5 major regions have three entrants each, eight emerging
// regions one each, and the best emerging region at MSI earns the 24th entrant.
// Prior results award regional slots, never an automatic berth to the MSI club.
function validateRegionalSeeding(config){
 const p=config.regionalSeeding;if(p===undefined)return;
 if(!p||p.type!=='msi2019'||!validSourceId(p.sourceId)||!Array.isArray(p.regions)||p.regions.length!==13||new Set(p.regions.map(r=>r.cid)).size!==13||new Set(p.regions.map(r=>r.sourceId)).size!==13||p.regions.some(r=>!int(r.cid,0,999)||!validSourceId(r.sourceId)||typeof r.major!=='boolean')||p.regions.filter(r=>r.major).length!==5||!p.regions.some(r=>r.major&&r.cid===p.preferredDirectCid)||config.selection.scope!=='pool'||config.selection.limit!==24||config.plan.stages[0].type!=='playIn')fail('Invalid 2019 regional seeding policy');
}
function regionalAllocation(config,teams,context){
 const p=config.regionalSeeding;if(!p)return null;
 validateRegionalSeeding(config);
 if(!context)fail('MSI-dependent Worlds needs current-season competition results');
 const e=catalog(context.archive,null,[]).find(h=>identity(h)===p.sourceId&&h.year===context.year&&earlierInYear(h,context)&&(h.state?.finished||h.summaryOnly));
 if(!e)fail('Complete this season’s MSI before allocating Worlds seeds');
 const ids=overallPlacements(e),map=new Map((e.state?.teams||e.teams||teams).map(t=>[t.tid,t.cid]));
 const regionOrder=[...new Set(ids.map(id=>map.get(id)??teams.find(t=>t.tid===id)?.cid))].filter(cid=>p.regions.some(r=>r.cid===cid));
 if(regionOrder.length!==13)fail('MSI must record a full finishing order for all 13 regions');
 const top=regionOrder.slice(0,4),bonus=regionOrder.find(cid=>!p.regions.find(r=>r.cid===cid).major);
 const slots=p.regions.flatMap(r=>Array.from({length:r.major?3:r.cid===bonus?2:1},(_,i)=>({cid:r.cid,seed:i+1,sourceId:r.sourceId,major:r.major})));
 const topSlots=top.map(cid=>slots.find(r=>r.cid===cid&&r.seed===1));
 const direct=topSlots.slice(),required=slots.find(r=>r.cid===bonus&&r.seed===1);
 if(!direct.includes(required))direct.push(required);
 const candidates=slots.filter(r=>r.major&&!direct.includes(r)).sort((a,b)=>a.seed-b.seed||(a.cid===p.preferredDirectCid?-1:b.cid===p.preferredDirectCid?1:regionOrder.indexOf(a.cid)-regionOrder.indexOf(b.cid)));
 for(const r of candidates)if(direct.length<12)direct.push(r);
 if(direct.length!==12)fail('Could not allocate 12 direct Worlds slots');
 const rest=slots.filter(r=>!direct.includes(r)).sort((a,b)=>Number(b.major)-Number(a.major)||regionOrder.indexOf(a.cid)-regionOrder.indexOf(b.cid)||a.seed-b.seed);
 // Keep ordered play-in pots where possible; deterministic legal draw also covers
 // unusual MSI outcomes where several emerging champions reach the semifinals.
 const groups=Array.from({length:4},()=>[]);
 function place(i,pots){if(i===rest.length)return true;const r=rest[i];for(const g of groups){if(g.length>=3||(pots&&g.length!==Math.floor(i/4))||g.some(x=>x.cid===r.cid))continue;g.push(r);if(place(i+1,pots))return true;g.pop();if(!g.length)break;}return false;}
 if(!place(0,true)&&!place(0,false))fail('Could not create legal Worlds play-in groups');
 const ordered=[...direct,...[0,1,2].flatMap(i=>groups.map(g=>g[i]))];
 const sources=ordered.map(r=>({scope:'prior',sourceId:r.sourceId,currentYear:true,skip:r.seed-1,take:1}));
 return {sourceId:p.sourceId,year:context.year,regionOrder,topSeeds:top,bonusConference:bonus,regions:p.regions.map(r=>({cid:r.cid,total:slots.filter(x=>x.cid===r.cid).length,direct:direct.filter(x=>x.cid===r.cid).length,playIn:rest.filter(x=>x.cid===r.cid).length,topSeed:top.includes(r.cid)})),sources};
}
function resolveRegional(config,teams,context){
 const a=regionalAllocation(config,teams,context);if(!a)return config;
 const next={...config,selection:{...config.selection,sources:a.sources}};delete next.regionalSeeding;return next;
}

function current(cup,year,split){return cup&&cup.year===year&&cup.split===split?cup:null;}
function fixtures(cup){return T.pending(cup.state).map(m=>[m.homeTid,m.awayTid]);}
function groupFixtures(cups){const games=cups.flatMap(c=>fixtures(c)),ids=games.flat();if(new Set(ids).size!==ids.length)fail('Concurrent competitions schedule the same team twice');return games;}
function verifySchedule(cup,schedule,peers=[]){const expected=groupFixtures([cup,...(peers||[])]);const key=(a,b)=>`${a}:${b}`;const keys=new Set(expected.map(p=>key(...p)));if(schedule.length!==keys.size||schedule.some(m=>!keys.delete(key(m.homeTid,m.awayTid)))||keys.size)fail('Studio cup schedule does not match pending games');return true;}
function recordBatch(cup,results){
 const next=copy(cup),pending=T.pending(next.state),map=new Map(pending.map(m=>[`${m.homeTid}:${m.awayTid}`,m]));
 if(!pending.length||results.length!==pending.length)fail('Incomplete Studio cup game day');
 const outcomes=results.map(r=>{const [a,b]=r.team||[],m=a&&b&&map.get(`${a.id}:${b.id}`);if(!m||!Number.isFinite(a.stat?.pts)||!Number.isFinite(b.stat?.pts)||a.stat.pts===b.stat.pts)fail('Invalid, duplicate or tied Studio cup result');map.delete(`${a.id}:${b.id}`);return [m.id,a.stat.pts>b.stat.pts?a.id:b.id,isFinalGame(cup.state,m.id)];});
 for(let i=0;i<outcomes.length;i++){const [id,winner,final]=outcomes[i];capture(next,results[i],winner,final);T.record(next.state,id,winner);}
 return next;
}
function archive(history,cup){if(!cup.state.finished)fail('Cannot archive an unfinished cup');const summary={year:cup.year,split:cup.split,name:cup.name,competitionId:identity(cup),order:cup.order,...(cup.prestige!==undefined?{prestige:cup.prestige}:{}),...(cup.replacesNative?{replacesNative:true}:{}),champion:cup.state.teams.find(t=>t.tid===cup.state.qualified[0]),games:cup.state.games,entrants:cup.state.teams.length};return [...(Array.isArray(history)?history:[]).filter(h=>editionKey(h)!==editionKey(cup)),summary].slice(-32);}
// Old cups have no identity or player telemetry. Do not invent either from native stats.
function identity(c){return c.competitionId||'legacy:'+String(c.name||'Unnamed cup').trim().toLowerCase();}
function editionKey(c){return JSON.stringify([identity(c),c.year,c.split]);}
function placements(cup){const s=cup.state;if(!s?.finished)return [];const h=s.history.at(-1);if(h.type==='graph')return h.graphPlacements.slice();if(h.type==='doubleElimination'){const seed=new Map(h.records.map(r=>[r.tid,r.seed])),seen=new Set(h.qualified),out=h.qualified.slice();for(const r of h.rounds.slice().reverse()){for(const id of r.matches.map(m=>m.winner===m.a?m.b:m.a).sort((a,b)=>seed.get(a)-seed.get(b))){if(!seen.has(id)){seen.add(id);out.push(id);}}}return out;}if(h.type==='stepladder')return [...h.qualified,...h.rounds.slice().reverse().flatMap(r=>r.matches.map(m=>m.winner===m.a?m.b:m.a))];if(h.type==='singleElimination'){const seed=new Map(h.records.map(r=>[r.tid,r.seed])),bronze=h.rounds.at(-1).matches.find(m=>m.placement===3),final=h.rounds.at(-1).matches[0];if(bronze){const loser=m=>m.winner===m.a?m.b:m.a;return [...h.qualified,loser(final),bronze.winner,loser(bronze),...h.rounds.slice(0,-2).reverse().flatMap(r=>r.matches.map(loser).sort((a,b)=>seed.get(a)-seed.get(b)))];}return [...h.qualified,...h.rounds.slice().reverse().flatMap(r=>r.matches.map(m=>m.winner===m.a?m.b:m.a).sort((a,b)=>seed.get(a)-seed.get(b)))];}return h.qualified.slice();}
// Explicit chronology for modular editions; older Spring/Summer records retain their ordering.
const splitRank=s=>({Winter:0,Spring:1,Summer:2})[s]??-1;
const earlierInYear=(a,b)=>a.split===b.split?Number.isInteger(a.order)&&Number.isInteger(b.order)&&a.order<b.order:splitRank(a.split)>=0&&splitRank(a.split)<splitRank(b.split);
function priorIds(sourceId,context){if(!context)fail('Prior competition selection needs a completed edition');const source=catalog(context.archive,null,[]).find(h=>identity(h)===sourceId&&(h.state?.finished||h.summaryOnly)&&(h.year<context.year||h.year===context.year&&earlierInYear(h,context)));if(source?.summaryOnly&&Array.isArray(source.placements))return source.placements.slice();if(!source?.state?.finished)fail('No completed detailed edition for '+sourceId);if(!['singleElimination','doubleElimination','stepladder','graph'].includes(source.state.history.at(-1).type))fail('Linked placement source must finish with elimination');return placements(source);}
function priorTeams(config,teams,context){const sel=config.selection,ids=priorIds(sel.sourceId,context).slice(0,sel.limit);if(ids.length!==sel.limit)fail('Source competition has fewer eligible placements than requested');return T.selectTeams(teams,{scope:'explicit',ids,limit:sel.limit,perConference:0});}
function sourceIds(s,teams,context){if(s.scope==='points')return pointsRanking(s,teams,context).slice(s.skip||0).map(r=>r.tid);if(s.scope==='prior')return (s.currentYear?currentYearPlacements(s.sourceId,context,s.overall):priorIds(s.sourceId,context)).slice(s.skip||0);if(s.scope==='explicit')return s.ids.slice();const ranked=teams.filter(t=>s.scope!=='conference'||(t.cid===s.conference&&(s.division===undefined||t.did===s.division))).slice().sort((a,b)=>(Number.isFinite(b.winp)?b.winp:0)-(Number.isFinite(a.winp)?a.winp:0)||a.tid-b.tid) .map(t=>t.tid);return (s.order==='bottom'?ranked.reverse():ranked).slice(s.skip||0);}
function poolTeams(config,teams,context){const map=new Map(teams.map(t=>[t.tid,t]));if(map.size!==teams.length)fail('Duplicate team IDs');const selected=[],seen=new Set();for(const [i,s] of config.selection.sources.entries()){let added=0;for(const id of sourceIds(s,teams,context)){if(!map.has(id)){if(s.scope==='explicit')fail('Unknown invited team '+id);continue;}if(seen.has(id))continue;seen.add(id);selected.push(map.get(id));if(++added===s.take)break;}if(added!==s.take)fail(`Qualification source ${i+1} (${s.scope}) could not fill quota ${s.take}; only ${added} unique eligible teams available`);}return selected;}
function currentYearPlacements(id,context,overall=false){if(!context)fail('Points qualification needs a season context');const e=catalog(context.archive,null,[]).find(h=>identity(h)===id&&h.year===context.year&&earlierInYear(h,context));if(!e)fail('Missing current-season points source '+id);if(overall){const rows=overallPlacements(e);if(rows.length)return rows;fail('Overall placement source has no completed rankings: '+id);}
 if(e.state?.finished&&['singleElimination','doubleElimination','stepladder','graph'].includes(e.state.history.at(-1).type))return placements(e);if(e.summaryOnly&&Array.isArray(e.placements))return e.placements.slice();fail('Points source requires completed elimination placements: '+id);}
function pointsRanking(source,teams,context){const excluded=new Set((source.exclude||[]).flatMap(r=>{const ids=currentYearPlacements(r.sourceId,context);if(ids.length<r.take)fail('Points exclusion exceeds placements');return ids.slice(0,r.take);}));const rows=new Map();for(const r of source.rankings){const ids=currentYearPlacements(r.sourceId,context);if(r.points.length>ids.length)fail('Points table exceeds source placements: '+r.sourceId);ids.forEach((tid,i)=>{const row=rows.get(tid)||{tid,points:0,lastPlace:Infinity};row.points+=r.points[i]||0;row.lastPlace=i+1;rows.set(tid,row);});for(const row of rows.values())if(!ids.includes(row.tid))row.lastPlace=Infinity;}const eligible=new Map(teams.filter(t=>t.cid===source.conference).map(t=>[t.tid,t]));return [...rows.values()].filter(r=>eligible.has(r.tid)&&!excluded.has(r.tid)).sort((a,b)=>b.points-a.points||a.lastPlace-b.lastPlace||(eligible.get(b.tid).winp||0)-(eligible.get(a.tid).winp||0)||a.tid-b.tid);}
function dependencies(config){if(config.regionalSeeding)return [{sourceId:config.regionalSeeding.sourceId,take:1,currentYear:true},...config.regionalSeeding.regions.map(r=>({sourceId:r.sourceId,take:r.major?3:2,currentYear:true}))];const s=config.selection;return s.scope==='prior'?[{sourceId:s.sourceId,take:s.limit}]:s.scope==='pool'?s.sources.flatMap(x=>x.scope==='prior'?[{...x,take:x.take+(x.skip||0)}]:x.scope==='points'?[...x.rankings.map(r=>({sourceId:r.sourceId,take:r.points.length,currentYear:true})),...(x.exclude||[]).map(r=>({...r,currentYear:true}))]:[]):[];}
// If earlier same-split results are not yet known, validate quotas and bracket size now; resolve overlap at launch.
function preflight(config,teams,context,earlier=new Map()){validate(config);if(config.regionalSeeding){
 const policy=config.regionalSeeding,source=earlier.get(policy.sourceId);
 // Design-time preflight has a declared upstream event, not a completed edition.
 // Only the live launch resolves earned berths. Validate every possible regional quota here.
 if(source){
  for(const r of policy.regions){
   const expected=r.major?3:2,regional=earlier.get(r.sourceId);
   if(teams.filter(t=>t.cid===r.cid).length<expected||!regional||regional.finalEntrants<expected)fail('Dynamic Worlds qualification exceeds regional capacity: '+r.cid);
   if(!['singleElimination','doubleElimination','stepladder','graph'].includes(regional.type))fail('Dynamic Worlds requires elimination placements');
  }
  if(source.entrants!==undefined&&source.entrants!==13)fail('Dynamic Worlds requires a 13-region MSI');
  const preview={...config};delete preview.regionalSeeding;
  return preflight(preview,teams,context,earlier);
 }
 return preflight(resolveRegional(config,teams,context),teams,context,earlier);
}const deps=dependencies(config),pending=deps.filter(d=>earlier.has(d.sourceId));if(!pending.length)return prepare(config,teams,context);for(const d of deps){const src=earlier.get(d.sourceId);if(src){if(!['singleElimination','doubleElimination','stepladder','graph'].includes(src.type))fail('Linked source must end in elimination');if(d.take>(d.overall?src.entrants??src.finalEntrants:src.finalEntrants))fail('Source competition has fewer eligible placements than requested');}else if((d.currentYear?currentYearPlacements(d.sourceId,context,d.overall):priorIds(d.sourceId,context)).length<d.take)fail('Source competition has fewer eligible placements than requested');}const n=config.selection.limit;if(n>teams.length)fail('Qualification quota exceeds league team count');if(config.selection.scope==='pool'){for(const s of config.selection.sources.filter(x=>x.scope==='points')){if(teams.filter(t=>t.cid===s.conference).length<s.take+(s.skip||0))fail('Points qualification quota exceeds conference roster');}for(const s of config.selection.sources.filter(x=>x.scope!=='prior'&&x.scope!=='points')){const ids=sourceIds(s,teams,context);if(ids.filter(id=>teams.some(t=>t.tid===id)).length<s.take)fail('Qualification source cannot fill its quota');}}return prepare({...config,parallelGroup:undefined,selection:{scope:'all',limit:n,perConference:0}},Array.from({length:n},(_,tid)=>({tid,cid:tid})));}
// Stable compact per-starter stat line, independent of detailed game-log retention.
// Never backfill old appearances with zeros. Append new fields only via a new version.
const statLineFields=Object.freeze(['min','scKills','pf','orb','gs','fgaLowPost','fgLowPost','tp','tpa','ft','fta','fgMidRange','oppJM','riftKills','riftAssists','drb','blk','tov','ast','firstBlood','trb']);
function validStatLine(line,games){return line?.version===1&&Array.isArray(line.counts)&&Array.isArray(line.sums)&&line.counts.length===statLineFields.length&&line.sums.length===statLineFields.length&&line.counts.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=games&&Number.isFinite(line.sums[i])&&line.sums[i]>=0&&(n>0||line.sums[i]===0));}
function playerStatLine(row){const out={};if(!validStatLine(row?.statLine,row?.games))return out;for(let i=0;i<statLineFields.length;i++){const n=row.statLine.counts[i],sum=row.statLine.sums[i],key=statLineFields[i];if(n>0)out[key]={value:key==='gs'?sum:sum/n,games:n};}return out;}
function captureStatLine(row,stat){if(!row.statLine){row.statLine={version:1,counts:statLineFields.map(()=>0),sums:statLineFields.map(()=>0)};}if(!validStatLine(row.statLine,row.games-1))return;for(let i=0;i<statLineFields.length;i++){const n=stat[statLineFields[i]];if(typeof n==='number'&&Number.isFinite(n)&&n>=0){row.statLine.counts[i]++;row.statLine.sums[i]+=n;}}}
// The permanent breakdown records actual played roles and champion names, not ratings
// or current roster position. No data migration is needed for older editions.
const competitionRoles=Object.freeze(['TOP','JGL','MID','ADC','SUP']);
function playedRole(value){const v=typeof value==='string'?value.trim().toUpperCase():'';return competitionRoles.includes(v)?v:v==='JNG'||v==='JUNGLE'?'JGL':v==='SUPPORT'?'SUP':null;}
function championName(value){return typeof value==='string'&&value.trim()&&value.trim().length<=128?value.trim():null;}
function addTotals(r,p,win){r.games++;r.wins+=Number(win);r.kills+=p.stat.fg;r.deaths+=p.stat.fga;r.assists+=p.stat.fgp;}
function emptyTotals(){return {games:0,wins:0,kills:0,deaths:0,assists:0};}
function captureBreakdown(row,p,win){const role=playedRole(p.posPlayed||p.pos),champion=championName(p.stat.champPicked);if(!role&&!champion)return;const list=row.breakdown??(row.breakdown=[]);let r=list.find(x=>x.role===role&&x.champion===champion);if(!r){r={role,champion,...emptyTotals(),csGames:0,cs:0,minGames:0,min:0};list.push(r);}addTotals(r,p,win);if(typeof p.stat.tp==='number'&&Number.isFinite(p.stat.tp)&&p.stat.tp>=0){r.csGames++;r.cs+=p.stat.tp;}if(typeof p.stat.min==='number'&&Number.isFinite(p.stat.min)&&p.stat.min>=0){r.minGames=(r.minGames||0)+1;r.min=(r.min||0)+p.stat.min;}}
function isFinalGame(s,id){if(s.stageIndex!==s.plan.stages.length-1)return false;const t=s.stage,c=s.plan.stages[s.stageIndex],m=t.current.find(x=>x.id===id);if(!m)return false;if(c.type==='singleElimination')return t.slots.length===2&&m.placement!==3;if(c.type==='doubleElimination')return ['final','reset'].includes(t.de.phase);if(c.type==='stepladder')return t.ladder.next===-1;if(c.type==='graph')return m.graphId===c.graph.final;return false;}
function finalMatches(cup){const h=cup.state?.history.at(-1);if(!cup.state?.finished||!h)return [];const c=cup.state.plan.stages[h.index],rounds=h.rounds||[];if(h.type==='singleElimination')return (rounds.at(-1)?.matches||[]).filter(m=>m.placement!==3);if(h.type==='doubleElimination')return rounds.filter(r=>['Grand final','Grand final reset'].includes(r.label)).flatMap(r=>r.matches);if(h.type==='stepladder')return rounds.at(-1)?.matches||[];if(h.type==='graph')return rounds.flatMap(r=>r.matches).filter(m=>m.graphId===c.graph.final);return [];}
function finalRecord(cup){const matches=finalMatches(cup);if(!matches.length)return undefined;const teams=new Map();let games=0;for(const m of matches){const n=m.aWins+m.bWins;games+=n;for(const [tid,wins] of [[m.a,m.aWins],[m.b,m.bWins]]){const r=teams.get(tid)||{tid,gameWins:0,gameLosses:0};r.gameWins+=wins;r.gameLosses+=n-wins;teams.set(tid,r);}}return {games,telemetryGames:cup.telemetry?.finals?.games||0,teams:[...teams.values()],players:copy(cup.telemetry?.finals?.players||[])};}
function capture(cup,result,winner,final){
 const sides=result.team;const rows=sides.flatMap(t=>(t.player||[]).filter(p=>p.stat?.gs===1).map(p=>({p,tid:t.id})));
 if(rows.length!==10||new Set(rows.map(x=>x.p.id)).size!==10||sides.some(t=>rows.filter(x=>x.tid===t.id).length!==5)||rows.some(({p})=>!Number.isInteger(p.id)||![p.stat.fg,p.stat.fga,p.stat.fgp].every(n=>Number.isFinite(n)&&n>=0)))return;
 const tel=cup.telemetry??(cup.telemetry={games:0,players:[]});const map=new Map(tel.players.map(p=>[`${p.pid}:${p.tid}`,p]));
 for(const {p,tid} of rows){const key=`${p.id}:${tid}`;let r=map.get(key);if(!r){r={pid:p.id,tid,name:p.userID||p.name||`#${p.id}`,games:0,wins:0,kills:0,deaths:0,assists:0};tel.players.push(r);map.set(key,r);}r.games++;r.wins+=Number(tid===winner);r.kills+=p.stat.fg;r.deaths+=p.stat.fga;r.assists+=p.stat.fgp;captureStatLine(r,p.stat);captureBreakdown(r,p,tid===winner);if(final){const f=tel.finals??(tel.finals={games:0,players:[]});let a=f.players.find(x=>x.pid===p.id&&x.tid===tid);if(!a){a={pid:p.id,tid,name:r.name,...emptyTotals()};f.players.push(a);}addTotals(a,p,tid===winner);}}
 tel.games++;if(sides.every(t=>new Set(rows.filter(r=>r.tid===t.id).map(r=>playedRole(r.p.posPlayed||r.p.pos))).size===5&&rows.filter(r=>r.tid===t.id).every(r=>playedRole(r.p.posPlayed||r.p.pos))))tel.roleGames=(tel.roleGames||0)+1;if(final)tel.finals.games++;
}
// Reuse the same observed-starter telemetry for isolated split records.
function captureRegularGame(holder,result,winner){
 if(!holder||!Array.isArray(result?.team)||result.team.length!==2||!result.team.some(t=>t.id===winner))fail('Invalid regular game telemetry');
 capture(holder,result,winner,false);
 return holder.telemetry;
}
function teamRecords(cup){const s=cup.state,rows=new Map(s.teams.map((t,seed)=>[t.tid,{...t,seed,seriesWins:0,seriesLosses:0,gameWins:0,gameLosses:0,byes:0}]));const stages=s.finished?s.history:[...s.history,{records:s.stage.records}];for(const h of stages)for(const r of h.records){const t=rows.get(r.tid);t.seriesWins+=r.w-r.bye;t.seriesLosses+=r.l;t.gameWins+=r.gw;t.gameLosses+=r.gl;t.byes+=r.bye;}return [...rows.values()].sort((a,b)=>b.gameWins-a.gameWins||a.gameLosses-b.gameLosses||a.seed-b.seed);}
function honors(cup){if(!cup.state.finished)return [];const s=cup.state,champion=s.qualified[0],last=s.history.at(-1);const out=[{type:'Champion',tid:champion}];if(['singleElimination','doubleElimination','stepladder','graph'].includes(last.type)){const final=last.type==='graph'?last.rounds.flatMap(r=>r.matches).find(m=>m.id===last.graphFinal):last.rounds.at(-1).matches[0];out.push({type:'Runner-up',tid:final.a===champion?final.b:final.a});}return out;}
// Award only when every game has recorded player telemetry. These honors are independent of native career awards.
function playerHonors(cup){if(cup.summaryOnly)return cup.playerHonors||[];if(!cup.state?.finished||cup.telemetry?.games!==cup.state.games)return [];const champion=cup.state.qualified[0],rows=cup.telemetry.players||[],out=rows.filter(p=>p.tid===champion&&p.games>0).map(p=>({type:'Champion player',pid:p.pid,tid:p.tid,name:p.name}));const games=new Map(teamRecords(cup).map(t=>[t.tid,t.gameWins+t.gameLosses]));const kda=p=>(p.kills+p.assists)/Math.max(1,p.deaths);const eligible=rows.filter(p=>p.games>0&&p.games>=Math.ceil((games.get(p.tid)||0)/2)).sort((a,b)=>kda(b)-kda(a)||b.games-a.games||a.pid-b.pid||a.tid-b.tid);if(eligible.length){const p=eligible[0];out.push({type:'KDA leader',pid:p.pid,tid:p.tid,name:p.name,kda:kda(p)});}return out;}
// Permanent compact edition ledger. Never infer missing historical player totals or pay historical prizes.
function prizePayments(cup){if(!cup?.state?.finished||!cup.prizes)return [];const ids=placements(cup);if(ids.length<cup.prizes.length)fail('Not enough completed placements for prizes');return cup.prizes.map((amount,i)=>({tid:ids[i],place:i+1,amount})).filter(p=>p.amount>0);}
// Award calculations use only completed, fully observed competitions. Older ledger rows
// retain their original honors and can derive new categories without replaying games.
const performanceScore=p=>0.7*Math.min(1,(p.kills+p.assists)/Math.max(1,p.deaths)/10)+0.3*p.wins/p.games;
function validTotals(r){return ['games','wins','kills','deaths','assists'].every(k=>Number.isFinite(r[k])&&r[k]>=0)&&Number.isInteger(r.games)&&r.games>0&&r.wins<=r.games;}
function breakdownRows(p){const rows=Array.isArray(p.breakdown)?p.breakdown:[];if(!rows.every(r=>validTotals(r)&&(r.role===null||competitionRoles.includes(r.role))&&(r.champion===null||championName(r.champion)===r.champion)&&Number.isInteger(r.csGames)&&r.csGames>=0&&r.csGames<=r.games&&Number.isFinite(r.cs)&&r.cs>=0&&(r.csGames>0||r.cs===0)))return [];if(['games','wins','kills','deaths','assists'].some(k=>rows.reduce((n,r)=>n+r[k],0)>p[k]))return [];return rows;}
function finalMvp(e){const f=e.finals;if(!f||!Number.isInteger(f.games)||f.games<=0||f.telemetryGames!==f.games||!Array.isArray(f.players)||!Array.isArray(f.teams)||f.teams.length!==2||!f.teams.some(t=>t.tid===e.champion?.tid))return null;const rows=f.players;if(rows.some(p=>!validTotals(p)||!f.teams.some(t=>t.tid===p.tid))||new Set(rows.map(p=>`${p.pid}:${p.tid}`)).size!==rows.length||rows.reduce((n,p)=>n+p.games,0)!==10*f.games||rows.reduce((n,p)=>n+p.wins,0)!==5*f.games||rows.reduce((n,p)=>n+p.kills-p.deaths,0)!==0||f.teams.some(t=>t.gameWins+t.gameLosses!==f.games||rows.filter(p=>p.tid===t.tid).reduce((n,p)=>n+p.games,0)!==5*f.games||rows.filter(p=>p.tid===t.tid).reduce((n,p)=>n+p.wins,0)!==5*t.gameWins))return null;return rows.filter(p=>p.tid===e.champion.tid&&p.games>=Math.ceil(f.games/2)).sort((a,b)=>performanceScore(b)-performanceScore(a)||b.games-a.games||a.pid-b.pid)[0]||null;}
function rolePerformance(rows){
 const totals=new Map(),own=new Map();
 const add=(map,key,p)=>{const x=map.get(key)||{games:0,kills:0,deaths:0,assists:0};for(const k of Object.keys(x))x[k]+=p[k];map.set(key,x);};
 for(const p of rows){add(totals,p.role,p);add(own,p.pid+':'+p.role,p);}
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 return p=>{
  const t=totals.get(p.role),o=own.get(p.pid+':'+p.role),n=t.games-o.games;
  if(n<5)return .5+.10*(p.wins/p.games-.5);
  const a={games:n,kills:t.kills-o.kills,deaths:t.deaths-o.deaths,assists:t.assists-o.assists},eff=r=>Math.log((r.kills+r.assists+r.games)/(r.deaths+r.games)),act=r=>Math.log(1+(r.kills+r.assists)/r.games),surv=r=>Math.log(1+r.deaths/r.games),c=v=>clamp(v,-1,1);
  return .5+.30*p.games/(p.games+10)*(.65*c(eff(p)-eff(a))+.2*c(act(p)-act(a))+.15*c(surv(a)-surv(p)))+.10*(p.wins/p.games-.5);
 };
}
function allTournament(e,ranked=false){if(e.roleGames!==e.games)return [];const rows=e.players||[],teams=e.teams||[],roleRows=[];for(const p of rows){const map=new Map();for(const r of breakdownRows(p)){if(!r.role)continue;const x=map.get(r.role)||{pid:p.pid,tid:p.tid,name:p.name,role:r.role,...emptyTotals()};for(const k of Object.keys(emptyTotals()))x[k]+=r[k];map.set(r.role,x);}if([...map.values()].reduce((n,r)=>n+r.games,0)!==p.games)return [];const ordered=[...map.values()].sort((a,b)=>b.games-a.games||competitionRoles.indexOf(a.role)-competitionRoles.indexOf(b.role));if(ordered.length)roleRows.push(...ordered.map((r,i)=>({...r,primary:i===0})));}
 // Require one observed starter per role per team per game. Multi-role players
 // qualify in their most-played role only, preventing multiple selections.
 if(teams.some(t=>competitionRoles.some(role=>roleRows.filter(r=>r.tid===t.tid&&r.role===role).reduce((n,r)=>n+r.games,0)!==t.gameWins+t.gameLosses)))return [];
 const candidates=roleRows.filter(r=>r.primary&&r.games>=Math.ceil((teams.find(t=>t.tid===r.tid).gameWins+teams.find(t=>t.tid===r.tid).gameLosses)/2));const score=e.awardVersion===2?rolePerformance(roleRows):performanceScore;
 const sorted=candidates.map(r=>({...r,awardScore:score(r)})).sort((a,b)=>b.awardScore-a.awardScore||b.games-a.games||a.pid-b.pid||a.tid-b.tid);
 if(ranked)return sorted;
 const picked=competitionRoles.map(role=>sorted.find(r=>r.role===role));return picked.every(Boolean)&&new Set(picked.map(r=>r.pid)).size===5?picked:[];}
function editionHonors(e){
 const out=(e.honors||[]).slice();if(!e.detail||!Number.isFinite(e.games)||e.games<=0||e.telemetryGames!==e.games)return out;
 const teams=new Map((e.teams||[]).map(t=>[t.tid,t])),rows=e.players||[];
 if(rows.reduce((n,p)=>n+p.games,0)!==10*e.games||rows.some(p=>!['games','wins','kills','deaths','assists'].every(k=>Number.isFinite(p[k])&&p[k]>=0)||p.games<=0||p.wins>p.games||!teams.has(p.tid)))return out;
 if(rows.reduce((n,p)=>n+p.wins,0)!==5*e.games||rows.reduce((n,p)=>n+p.kills-p.deaths,0)!==0||[...teams.values()].some(t=>{const ps=rows.filter(p=>p.tid===t.tid);return ps.reduce((n,p)=>n+p.games,0)!==5*(t.gameWins+t.gameLosses)||ps.reduce((n,p)=>n+p.wins,0)!==5*t.gameWins;}))return out;
 const eligible=rows.filter(p=>{const t=teams.get(p.tid);return p.games>=Math.ceil((t.gameWins+t.gameLosses)/2);});
 const add=(type,p,extra={})=>{if(p&&!out.some(h=>h.type===type&&h.pid===p.pid&&h.tid===p.tid))out.push({type,pid:p.pid,tid:p.tid,name:p.name,...extra});};
 const kda=p=>(p.kills+p.assists)/Math.max(1,p.deaths),rank=score=>eligible.slice().sort((a,b)=>score(b)-score(a)||b.games-a.games||a.pid-b.pid||a.tid-b.tid);
 const roleRanked=e.awardVersion===2?allTournament(e,true):[],mvpRole=roleRanked[0];
 const k=rank(p=>p.kills/p.games)[0],a=rank(p=>p.assists/p.games)[0],m=mvpRole||rank(p=>0.7*Math.min(1,kda(p)/10)+0.3*p.wins/p.games)[0];
 if(k)add('Kills leader',k,{perGame:k.kills/k.games});if(a)add('Assists leader',a,{perGame:a.assists/a.games});if(m)add('Tournament MVP',m,{score:mvpRole?mvpRole.awardScore:0.7*Math.min(1,kda(m)/10)+0.3*m.wins/m.games,...(mvpRole?{role:mvpRole.role,awardVersion:2}:{})});
 const champion=teams.get(e.champion?.tid);if(champion?.gameWins>0&&champion.gameLosses===0)for(const p of rows.filter(p=>p.tid===champion.tid&&p.games===champion.gameWins))add('Undefeated champion',p);
 const fm=finalMvp(e);if(fm)add('Finals MVP',fm,{score:performanceScore(fm)});for(const r of allTournament(e))add('All-Tournament team',r,{role:r.role,score:e.awardVersion===2?r.awardScore:performanceScore(r)});
 return out;
}
function competitionHonors(cup){if(cup.summaryOnly)return cup.playerHonors||[];if(!cup.state?.finished)return [];return editionHonors({awardVersion:cup.awardVersion,detail:true,games:cup.state.games,telemetryGames:cup.telemetry?.games,teams:teamRecords(cup),players:cup.telemetry?.players||[],champion:{tid:cup.state.qualified[0]},finals:finalRecord(cup),roleGames:cup.telemetry?.roleGames,honors:playerHonors(cup)});}
// Index once per immutable ledger reference; no duplicate award counters on player records.
const honorIndexes=new WeakMap();
function honorIndex(ledger){if(!Array.isArray(ledger))return new Map();if(honorIndexes.has(ledger))return honorIndexes.get(ledger);const index=new Map();const seen=new Set();for(const e of ledger){const key=editionKey(e);if(seen.has(key))continue;seen.add(key);const get=p=>{if(!index.has(p.pid))index.set(p.pid,{pid:p.pid,name:p.name,games:0,years:new Set(),points:new Map(),honors:[]});return index.get(p.pid);};for(const p of e.players||[]){const r=get(p);r.games+=p.games||0;if(p.games>0)r.years.add(e.year);}const awarded=new Set();for(const h of editionHonors(e)){const k=`${h.pid}:${h.type}`;if(awarded.has(k))continue;awarded.add(k);const r=get(h);r.honors.push({edition:e,honor:h});const weight=({ 'Champion player':1,'Tournament MVP':2,'KDA leader':0.5,'Kills leader':0.5,'Assists leader':0.5 })[h.type]||0;const tier=int(e.prestige,1,5)?e.prestige:2;r.points.set(e.year,(r.points.get(e.year)||0)+weight*tier/5);}}honorIndexes.set(ledger,index);return index;}
function competitionHof(ledger,pid){const r=honorIndex(ledger).get(pid);if(!r)return {eligible:false,games:0,seasons:0,points:0};const points=[...r.points.values()].reduce((n,v)=>n+Math.min(4,v),0);return {eligible:r.games>=50&&r.years.size>=3&&points>=10,games:r.games,seasons:r.years.size,points};}
function preservePlayer(p,ledger,userTid,userTids=[]){return !!p.hof||!!p.awards?.length||(p.statsTids||[]).some(t=>t===userTid||userTids.includes(t))||!!honorIndex(ledger).get(p.pid)?.honors.length||competitionHof(ledger,p.pid).eligible;}
function inductCompetitionPlayer(p,ledger,year){if(p.hof||!competitionHof(ledger,p.pid).eligible)return false;p.hof=true;p.awards=p.awards||[];if(!p.awards.some(a=>a.type==='Inducted into the Hall of Fame'))p.awards.push({season:year,type:'Inducted into the Hall of Fame'});return true;}
// Match traditional awards categories without writing duplicate native awards.
const modularAwardTypes={champion:'Champion player',mvp:'Tournament MVP',rpg_leader:'KDA leader',ppg_leader:'Kills leader',apg_leader:'Assists leader',competition_undefeated:'Undefeated champion',finals_mvp:'Finals MVP',competition_all_tournament:'All-Tournament team'};
function mergeAwardRecords(native,players,ledger,type){const target=modularAwardTypes[type];if(!target)return native;const records=new Map(native.map(r=>[r.pid,{...r,nativeCount:r.count,competitionCount:0,years:r.years.slice()}])),profiles=new Map(players.map(p=>[p.pid,p]));for(const [pid,entry] of honorIndex(ledger)){const awards=entry.honors.filter(h=>h.honor.type===target);if(!awards.length)continue;const p=profiles.get(pid),r=records.get(pid)||{pid,name:p?`${p.firstName} ${p.lastName}`:entry.name,nativeCount:0,competitionCount:0,count:0,years:[],retired:p?p.retiredYear!==Infinity:null,hof:p?!!p.hof:null,archived:!p};for(const {edition:e,honor:h} of awards){const team=e.teams.find(t=>t.tid===h.tid)?.abbrev||(e.champion.tid===h.tid?e.champion.abbrev:null)||`#${h.tid}`;r.years.push({team,season:e.year,competition:e.name,split:e.split,edition:editionKey(e)});r.competitionCount++;}r.count=r.nativeCount+r.competitionCount;r.countText=String(r.count);r.lastYear=String(Math.max(...r.years.map(y=>y.season)));records.set(pid,r);}return [...records.values()];}
function careerEntry(cup){if(!cup?.state?.finished&&!cup?.summaryOnly)return null;const full=!!cup.state,champion=full?cup.state.teams.find(t=>t.tid===cup.state.qualified[0]):cup.champion;if(!champion)return null;return {year:cup.year,split:cup.split,name:cup.name,competitionId:identity(cup),order:cup.order,...(cup.awardVersion===2?{awardVersion:2}:{}),...(cup.prestige!==undefined?{prestige:cup.prestige}:{}),replacesNative:!!cup.replacesNative,champion:copy(champion),games:full?cup.state.games:cup.games,detail:full,...(cup.matchCapture?{matchCapture:copy(cup.matchCapture)}:{}),telemetryGames:full?(cup.telemetry?.games||0):null,teams:full?teamRecords(cup).map(({tid,abbrev,region,name,seriesWins,seriesLosses,gameWins,gameLosses})=>({tid,abbrev,region,name,seriesWins,seriesLosses,gameWins,gameLosses})):[],placements:full?placements(cup):cup.placements||[champion.tid],overallPlacements:overallPlacements(cup),...(cup.regionalAllocation?{regionalAllocation:copy(cup.regionalAllocation)}:{}),...(cup.qualification?.length?{qualification:copy(cup.qualification)}:{}),players:full?copy(cup.telemetry?.players||[]):[],...(full&&cup.telemetry?.roleGames!==undefined?{roleGames:cup.telemetry.roleGames}:{}),...(full&&cup.telemetry?.finals?{finals:finalRecord(cup)}:{}),honors:copy(competitionHonors(cup)),payments:copy(cup.prizePayments||[]),...(cup.revenueSharePayments?.length?{revenueSharePayments:copy(cup.revenueSharePayments)}:{})};}
function careerLedger(ledger,archive,latest,legacy){const map=new Map((Array.isArray(ledger)?ledger:[]).map(e=>[editionKey(e),e]));for(const cup of catalog(archive,latest,legacy)){const k=editionKey(cup),old=map.get(k);if(old?.detail)continue;const e=careerEntry(cup);if(e&&(!old||e.detail))map.set(k,e);}return [...map.values()].sort((a,b)=>b.year-a.year||(splitRank(b.split)-splitRank(a.split)||(b.order??0)-(a.order??0)));}
function careerFor(ledger,kind,id){return (ledger||[]).flatMap(e=>{if(kind==='team'){const row=e.teams.find(t=>t.tid===id);if(!row&&e.champion.tid!==id)return [];return [{edition:e,record:row,champion:e.champion.tid===id,place:e.placements.indexOf(id)+1,prize:e.payments.filter(p=>p.tid===id).reduce((n,p)=>n+p.amount,0)}];}const rows=e.players.filter(p=>p.pid===id),honors=editionHonors(e).filter(h=>h.pid===id);return rows.length||honors.length?[{edition:e,records:rows,honors}]:[];});}
// Opt-in competitive reputation. Historical ungraded events remain neutral.
// Team IDs are stable franchise IDs, and points use only known completed results.
const PRESTIGE_LABELS=['Unrated','Local','Regional','Major','International','Premier'];
function prestigeLabel(value){return int(value,0,5)?PRESTIGE_LABELS[value]:PRESTIGE_LABELS[0];}
function reputationPoints(entry,tid){
 if(!entry?.detail||!int(entry.prestige,1,5))return 0;
 const row=entry.teams.find(t=>t.tid===tid);if(!row)return 0;
 const games=row.gameWins+row.gameLosses;if(!(games>0))return 0;
 const place=entry.placements.indexOf(tid)+1;
 return entry.prestige/5*(4+16*row.gameWins/games+(place===1?20:place===2?10:place>0&&place<=4?5:0));
}
function reputation(ledger,year){
 const teams=new Map(),seen=new Set();
 for(const e of ledger||[]){if(!e.detail||!int(e.prestige,1,5)||!Number.isInteger(e.year)||e.year>year)continue;
  const key=editionKey(e);if(seen.has(key))continue;seen.add(key);
  for(const t of e.teams){const points=reputationPoints(e,t.tid);if(!points)continue;
   if(!teams.has(t.tid))teams.set(t.tid,{tid:t.tid,seasons:new Map(),editions:0});
   const r=teams.get(t.tid);r.editions++;r.seasons.set(e.year,(r.seasons.get(e.year)||0)+points);
  }
 }
 return [...teams.values()].map(r=>{const points=[...r.seasons].reduce((n,[y,p])=>n+Math.min(100,p)*Math.pow(0.5,(year-y)/3),0);return {tid:r.tid,editions:r.editions,seasonPoints:Math.round(Math.min(100,r.seasons.get(year)||0)*10)/10,score:Math.round(1000*(1-Math.exp(-points/100)))/10};}).sort((a,b)=>b.score-a.score||a.tid-b.tid);
}
// Replaces only the existing summer playoff owner-mood component. No retroactive mood or supplemental-event penalty.
function replacementOwnerDelta(ledger,year,tid){
 const e=(ledger||[]).find(e=>e.year===year&&e.split==='Summer'&&e.replacesNative&&e.detail&&int(e.prestige,1,5));
 if(!e)return 0;const row=e.teams.find(t=>t.tid===tid);if(!row||row.gameWins+row.gameLosses<=0)return 0;
 const place=e.placements.indexOf(tid)+1,n=e.placements.length;
 const value=place===1?0.2:place===2?0.1:place>0&&n>2?0.05-0.17*(place-3)/Math.max(1,n-3):-0.12;
 return Math.round(value*e.prestige/5*10000)/10000;
}
// Keep detailed history bounded, but retain lightweight championship records separately.
const MAX_EDITIONS=64, MAX_ARCHIVE_CHARS=4000000, MAX_SUMMARIES=512;
function catalog(archive,latest,legacy,peers=[]){const map=new Map();for(const h of Array.isArray(legacy)?legacy:[]){if(typeof h.name!=='string')continue;map.set(editionKey(h),{...h,competitionId:identity(h),summaryOnly:true});}for(const h of Array.isArray(archive)?archive:[]){map.set(editionKey(h),h);}for(const peer of Array.isArray(peers)?peers:[]){if(peer?.state)map.set(editionKey(peer),peer);}if(latest?.state){map.set(editionKey(latest),latest);}return [...map.values()].sort((a,b)=>b.year-a.year||(splitRank(b.split)-splitRank(a.split)||(b.order??0)-(a.order??0)));}
function storeEdition(archive,cup){if(!cup?.state?.finished)return Array.isArray(archive)?archive:[];const entry=copy(cup);entry.competitionId=identity(cup);const key=editionKey(entry);const list=(Array.isArray(archive)?archive:[]).filter(h=>editionKey(h)!==key);list.push(entry);
 // Evict detail oldest first, never the championship summary until the summary limit.
 const summarize=h=>({version:1,year:h.year,split:h.split,name:h.name,competitionId:identity(h),summaryOnly:true,order:h.order,...(h.matchCapture?{matchCapture:copy(h.matchCapture)}:{}),...(h.qualification?.length?{qualification:copy(h.qualification)}:{}),...(['singleElimination','doubleElimination','stepladder','graph'].includes(h.state.history.at(-1).type)?{placements:placements(h)}:{}),overallPlacements:overallPlacements(h),...(h.regionalAllocation?{regionalAllocation:copy(h.regionalAllocation)}:{}),...(h.prestige!==undefined?{prestige:h.prestige}:{}),...(h.replacesNative?{replacesNative:true}:{}),playerHonors:competitionHonors(h),prizePayments:h.prizePayments||[],...(h.revenueSharePayments?.length?{revenueSharePayments:copy(h.revenueSharePayments)}:{}),champion:h.state.teams.find(t=>t.tid===h.state.qualified[0]),entrants:h.state.teams.length,games:h.state.games});
 let chars=list.reduce((n,h)=>n+JSON.stringify(h).length,0),details=list.filter(h=>h.state).length;
 for(let i=0;i<list.length&&(details>MAX_EDITIONS||chars>MAX_ARCHIVE_CHARS);i++){const h=list[i];if(!h.state)continue;const brief=summarize(h);chars-=JSON.stringify(h).length-JSON.stringify(brief).length;list[i]=brief;details--;}
 return list.slice(-MAX_SUMMARIES);
}
return {parallelPool,parallelOverlap,overallPlacements,regionalAllocation,captureRegularGame,competitionRoles,playedRole,championName,breakdownRows,finalRecord,performanceScore,statLineFields,playerStatLine,pointsRanking,editionHonors,competitionHonors,honorIndex,competitionHof,preservePlayer,inductCompetitionPlayer,modularAwardTypes,mergeAwardRecords,parallelConference,conferenceLabel,groupFixtures,prestigeLabel,reputationPoints,reputation,replacementOwnerDelta,prizePayments,careerLedger,careerFor,playerHonors,validate,estimate,prepare,create,current,fixtures,verifySchedule,recordBatch,archive,identity,editionKey,teamRecords,honors,catalog,storeEdition,placements,priorTeams,poolTeams,dependencies,preflight};});
