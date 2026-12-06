'use strict';
const fs=require('node:fs');const zlib=require('node:zlib');const v8=require('node:v8');const assert=require('node:assert/strict');const {encodeRecord,decodeRecord}=require('../src/js/worker/db/compactRecords');
const file=process.argv[2];if(!file)throw Error('Usage: node tools/benchmark-compact-records.cjs save.json[.gz]');const bytes=fs.readFileSync(file);const save=JSON.parse((bytes[0]===31&&bytes[1]===139?zlib.gunzipSync(bytes):bytes).toString('utf8').replace(/^\uFEFF/,''));
const sizes={};let count=0;const start=performance.now();
function run(store,row){let bucket=sizes[store]??={count:0,raw:0,packed:0,rawV8:0,packedV8:0};const packed=encodeRecord(store,row);const stored=structuredClone(packed);assert.deepEqual(decodeRecord(store,stored),row);bucket.count++;bucket.raw+=Buffer.byteLength(JSON.stringify(row));bucket.packed+=Buffer.byteLength(JSON.stringify(packed));bucket.rawV8+=v8.serialize(row).length;bucket.packedV8+=v8.serialize(packed).length;count++;}
for(const p of save.players){const {stats,...row}=p;run('players',row);for(const s of stats||[])run('playerStats',s);}
console.log(JSON.stringify({meta:save.meta,records:count,sizes,elapsedMs:Math.round(performance.now()-start)},null,2));
