'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../src/js/ui/util/scoutingRatings.cjs');
test('scouting display catalog preserves legacy rating keys, order and column IDs',()=>{
    assert.deepEqual(S.fields.map(f=>f.key),['hgt','stre','spd','jmp','endu','ins','dnk','ft','fg','tp','blk','stl','drb','pss','reb']);
    assert.deepEqual(S.fields.map(f=>f.abbr),['Ad','Ft','Con','TP','Ld','Aw','La','TF','RT','Ps','SkS','LH','SuS','St','InjR']);
    assert.equal(new Set(S.fields.map(f=>f.label)).size,15);
    for(const f of S.fields){
        assert.equal(S.byColumn['rating:'+f.abbr],f);
        assert.equal(S.ratingLabel(f.key),f.label);
        assert.ok(f.description.length>10);
    }
    assert.equal(S.ratingLabel('ovr'),'Overall');
    assert.equal(S.ratingLabel('pot'),'Potential');
    assert.equal(S.ratingLabel('unknown'),'unknown');
});
