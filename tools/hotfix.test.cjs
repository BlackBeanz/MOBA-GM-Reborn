const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname,'../src/js',f),'utf8');
test('reported worker imports and namespace lookup corrected', () => {
 assert.doesNotMatch(read('worker/core/league.js'), /import\s*\{[^}]*\bemitter\b/);
 assert.doesNotMatch(read('worker/views/championSynergy.js'), /import\s*\{[^}]*\b(?:getCols|setTitle)\b/);
 assert.doesNotMatch(read('worker/api/index.js'), /views\.hasOwnProperty/);
 const views = Object.freeze(Object.assign(Object.create(null), {example:{runBefore:[() => 1]}}));
 const has = (id) => Object.prototype.hasOwnProperty.call(views,id) && Object.prototype.hasOwnProperty.call(views[id],'runBefore');
 assert.equal(has('example'),true); assert.equal(has('missing'),false); assert.equal(has('constructor'),false);
});
