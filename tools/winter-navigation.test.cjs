const test=require('node:test');
const assert=require('node:assert/strict');
const Nav=require('../src/js/ui/components/renaissance.cjs');
const project={winterRuntime:true,yearDriven:true,modularOnly:true,profiles:[{from:2020,to:2024,mode:'double'},{from:2025,to:2029,mode:'double',winterDraft:{}},{from:2030,to:9999,mode:'double'}]};
const has=groups=>groups.some(([,entries])=>entries.some(e=>e[0]==='winterChampionships'));
test('Winter navigation follows the active era, not the current split',()=>{
 for(const year of [2020,2024,2025,2029,2030,2031]){
 const expected=year>=2025&&year<=2029;
 const enabled=Nav.winterEnabled(project,year);
 assert.equal(enabled,expected);
 assert.equal(has(Nav.visibleGroups(true,false,enabled)),expected);
 assert.equal(has(Nav.searchGroups(true,'winter',false,enabled)),expected);
 }
});
test('legacy or preview-only calendars cannot expose live winter navigation',()=>{
 for(const p of [null,{}, {...project,winterRuntime:false},{...project,yearDriven:false},{...project,modularOnly:false}])assert.equal(Nav.winterEnabled(p,2026),false);
 assert.equal(has(Nav.visibleGroups(true)),false);
});
