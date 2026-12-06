'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const Catalogue=require('../src/js/common/championCatalogue.cjs'),Meta=require('../src/js/common/championMeta.cjs'),Training=require('../src/js/common/championTraining.cjs');
const read=(path,name)=>new Function(fs.readFileSync(path,'utf8').replace(/export\s*\{[\s\S]*$/,'')+';return '+name+';')();
const legacy=read('src/js/data/championsLOL.js','champion');
const champs=legacy.map((r,i)=>({hid:i,name:r[0],nameReal:r[1],role:r[2],ratings:{counter:r.slice(13,161),synergy:r.slice(161,309)}}));
const rows=read('src/js/data/championPatchLOL.js','championPatch').map((r,i)=>({cpid:i,role:r[0],champion:champs.find(c=>c.nameReal===r[1])?.name??r[1],rank:r[2],gp:9,won:4,stats:[{year:2019,gp:7}]}));
test('append releases preserves existing identity, histories and mastery; custom catalogues rejected',()=>{
 const start=Catalogue.expand(champs,rows,2020),next=Catalogue.appendReleases(start.champions,start.patch,2022,legacy);
 A.equal(start.champions.length,153);A.equal(next.champions.length,162);A.equal(next.released.length,9);
 A.deepEqual(next.patch.slice(0,start.patch.length),start.patch);
 for(const c of start.champions){A.equal(next.champions[c.hid].name,c.name);A.deepEqual(next.champions[c.hid].ratings.counter.slice(0,153),c.ratings.counter);}
 A.ok(next.champions.every(c=>c.ratings.counter.length===162&&c.ratings.synergy.length===162));
 const p={ratings:[{ovr:70}],champions:start.champions.map(c=>({name:c.name,skill:83,masteryCarry:.25}))};
 A.ok(Catalogue.appendMastery(p,153,next.champions));A.equal(p.champions.length,162);A.equal(p.champions[0].skill,83);A.equal(p.champions[0].masteryCarry,.25);A.equal(p.champions[153].skill,52);
 A.equal(Catalogue.appendReleases([{...champs[0],name:'Custom'},...champs.slice(1)],rows,2026,legacy),null);
 A.equal(Catalogue.appendReleases(next.champions,next.patch,2022,legacy),null);
});
test('meta rotates between split checkpoints, preserves stats and fixed-patch mode',()=>{
 const {champions,patch}=Catalogue.expand(champs,rows,2020);
 const first=Meta.nextMeta(champions,patch,0,null,'2020:Spring');
 const again=Meta.nextMeta(champions,patch,0,null,'2020:Spring');A.deepEqual(first,again);
 A.equal(Meta.nextMeta(champions,first.patch,0,first.meta,'2020:Spring'),null);
 A.equal(Meta.nextMeta(champions,patch,1,null,'2020:Spring'),null);
 const second=Meta.nextMeta(champions,first.patch,0,first.meta,'2020:Summer');
 A.notEqual(first.meta.theme,second.meta.theme);
 A.ok(first.patch.every((r,i)=>r.cpid===patch[i].cpid&&r.gp===patch[i].gp&&r.rank>=.40&&r.rank<=.60));
 A.ok(Math.max(...first.patch.map(r=>r.rank))-Math.min(...first.patch.map(r=>r.rank))>.05);
});
test('mastery evidence normalizes legacy whitespace without double-crediting checkpoints',()=>{
 const p={pid:1,born:{year:2000},ratings:[{ovr:70}],champions:[{name:'Rakan ',skill:70}],championAverage:-1};
 A.ok(Training.advance(p,{year:2022,games:new Map([['Rakan',3],['Rakan ',6]])}));
 A.equal(p.studioChampionTraining.games.Rakan,9);A.ok(p.champions[0].skill>70);
 const before=JSON.stringify(p);A.equal(Training.advance(p,{year:2022,games:new Map([['Rakan',9]])}),false);A.equal(JSON.stringify(p),before);
});
test('worker checkpoints release new champions even in fixed patch mode and persist exactly once',async()=>{
 const {advanceChampionMeta}=await import('../src/js/worker/core/championMeta.mjs');
 const start=Catalogue.expand(champs,rows,2020),store=(a,key)=>{const map=new Map(a.map(x=>[x[key],x]));return {getAll:async()=>[...map.values()],indexGetAll:async()=>[...map.values()],put:async x=>map.set(x[key],x)};};
 const p={pid:1,tid:0,ratings:[{ovr:70}],champions:start.champions.map(c=>({name:c.name,skill:83}))};
 const g={season:2021,lid:1,champType:0,patchType:1,studioProject:{matchEngineVersion:3},studioChampionCatalogueMode:true};
 const idb={cache:{champions:store(start.champions,'hid'),championPatch:store(start.patch,'cpid'),players:store([p],'pid')}},league={setGameAttributes:async attrs=>Object.assign(g,attrs)};
 const state=await advanceChampionMeta(g,idb,league,{RETIRED:-3},'Spring',legacy);
 A.equal(state.released.length,4);A.equal(g.numChampions,157);A.equal(p.champions.length,157);A.equal(state.theme,null);
 A.equal(await advanceChampionMeta(g,idb,league,{RETIRED:-3},'Spring',legacy),null);
 A.equal((await idb.cache.championPatch.getAll()).length,g.numChampionsPatch);
 g.season=2022;g.studioChampionCatalogueMode=false;await advanceChampionMeta(g,idb,league,{RETIRED:-3},'Spring',legacy);A.equal(g.numChampions,157);
});
test('actual V3 automated bans target a high-mastery champion across roles without duplicate drafts',async()=>{
 const [{fixture},{runMatch}]=await Promise.all([import('./benchmark-sim.mjs'),import('../src/js/worker/core/simBatch.mjs')]);
 const {pool,jobs}=fixture();
 for(const c of pool.byName.values())c.role='Vanguard';
 let found=0;
 for(let i=0;i<20;i++){
  const j=jobs()[0];j.game.matchEngineVersion=3;j.seed=12345+i*104729;
  j.away.player[2].championAverage=-1;
  j.away.player[2].champions=[...pool.byName.keys()].map(name=>({name,skill:name==='C2'?100:20}));
  const result=runMatch(j,pool),draft=result.team[0].draft.champions.drafted;
  A.equal(new Set(draft.map(r=>r.draft.name)).size,20);
  if(draft.find(r=>r.draft.pick==='BAN'&&r.draft.tid===j.home.id)?.draft.name==='C2')found++;
 }
 A.equal(found,20);
});
