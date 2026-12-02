'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {crestPath}=require('../src/js/common/clubCrest.cjs');
const R=require('../src/editor/roster-model.js');
const root=path.join(__dirname,'../src');
test('all roster organizations resolve to packaged crests; authored artwork is unique',()=>{
    const brands=Object.values(R.data.brands).flat();
    const urls=brands.map((b,i)=>crestPath(b.name,i));
    const authored=urls.filter(url=>!url.includes('generic-'));
    assert.equal(authored.length,116);
    assert.equal(new Set(authored).size,authored.length);
    for(const url of urls)assert.ok(fs.existsSync(path.join(root,url.slice(1))),url);
});
test('unknown organizations receive an existing generic crest',()=>{
    for(let i=0;i<8;i++)assert.ok(fs.existsSync(path.join(root,crestPath('Unknown club',i).slice(1))));
    assert.equal(crestPath('Unknown club',9),crestPath('Unknown club',1));
});
