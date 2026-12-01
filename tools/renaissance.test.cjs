'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs');
const N=require('../src/js/ui/components/renaissance.cjs'),E=require('../src/editor/engine.js');
test('all new navigation links resolve to existing routes, with unique IDs',()=>{
 const routes=fs.readFileSync('src/js/ui/index.js','utf8');const entries=N.groups.flatMap(g=>g[1]);
 a.equal(new Set(entries.map(e=>e[0])).size,entries.length);
 for(const [id,,p] of entries){if(!p){a.equal(id,'editor');a.ok(fs.existsSync('src/editor/index.html'));}else a.ok(routes.includes(`page('/l/:lid${p.length?'/'+p[0]:''}'`),id);}
 a.ok(N.mobile.every(id=>entries.some(e=>e[0]===id)));
});
test('single split hides native spring links, but never hides Studio',()=>{
 const ids=x=>N.visibleGroups(x).flatMap(g=>g[1].map(e=>e[0]));
 a.ok(ids(true).includes('playoffs2'));a.ok(!ids(false).includes('playoffs2'));a.ok(ids(false).includes('studioCompetitions'));
 a.ok(N.active('freeAgents','negotiation'));a.ok(N.active('inbox','message'));a.ok(!N.active('roster','standings'));
 a.deepEqual(N.searchGroups(false,'studio').flatMap(g=>g[1].map(e=>e[0])),['studioCompetitions','editor']);
 a.deepEqual(N.searchGroups(false,'not a route'),[]);
});
test('lineup coverage reflects real roles, not roster count or duplicate players',()=>{
 a.deepEqual(N.roleCoverage([{ratings:{pos:'TOP'}},{pos:'TOP'},{ratings:{pos:'ADC'}}]).filter(x=>x.covered).map(x=>x.role),['TOP','ADC']);
 a.equal(N.roleCoverage([]).filter(x=>x.covered).length,0);
});
test('linked Studio graph timeline follows compiled chain and attached cup order, without mutation',()=>{
 const p=require('./fixtures/studio-linked-2026.json').project,before=JSON.stringify(p),model=N.timeline(p,2026,6,E);
 const names=model.steps.map(s=>s.label);a.ok(names.indexOf('Spring Invitational')>names.indexOf('Spring playoffs / MSI'));a.ok(names.indexOf('Spring Invitational')<names.indexOf('Midseason'));a.ok(names.indexOf('Champions Cup')>names.indexOf('Summer playoffs / Worlds'));a.equal(JSON.stringify(p),before);a.equal(N.timeline(null,2026,6,E),null);
});
test('Studio v6 timeline preserves both pre-playoff and post-playoff competition placement',()=>{
 const p=E.makeProject();p.version=6;const f=p.profiles[0];const plan={version:1,stages:[{type:'singleElimination',bestOf:1,advance:1}]};
 for(const [after,id] of [['summer-schedule','pre'],['summerPlayoffs','post']]){const edge=f.edges.find(e=>e.from===after);f.edges=f.edges.filter(e=>e!==edge);f.edges.push({from:after,to:id},{from:id,to:edge.to});f.nodes.push({id,type:'competition',x:0,y:0,extraTournament:{name:id,competitionId:id,plan,selection:{scope:'all',limit:8,perConference:0}}});}
 a.deepEqual(E.validate(p),[]);const ids=N.timeline(p,2026,0,E).steps.map(s=>s.id);a.ok(ids.indexOf('pre')<ids.indexOf('summerPlayoffs'));a.ok(ids.indexOf('post')>ids.indexOf('summerPlayoffs'));a.equal(N.timeline({profiles:[]},2026,0,E),null);
});
test('player development chart uses displayed history, skips invalid entries and preserves input',()=>{
 const data=[{season:2026,seasonSplit:'Spring',ovr:50,pot:70},{season:2026,seasonSplit:'Summer',ovr:55,pot:73},{ovr:NaN,pot:80}];
 a.deepEqual(N.ratingSeries(data),[{season:2026,split:'Spring',ovr:50,pot:70},{season:2026,split:'Summer',ovr:55,pot:73}]);a.equal(data.length,3);a.equal(N.ratingSeries([]).length,0);
});
