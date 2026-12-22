'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),pkg=require('../package.json'),N=require('./release-notices.cjs');
const read=p=>fs.readFileSync(p,'utf8');
test('public test release identity is consistent and upstream license included',()=>{
 A.match(pkg.version,/^0\.24\.0-alpha\.\d+$/); A.ok(read('PUBLIC-TEST.md').includes(pkg.version)); A.ok(read('README.md').includes(pkg.version));
 A.ok(read('src/boot.js').includes('__VERSION_PLACEHOLDER__'));A.ok(read('tools/build-reborn.cjs').includes("replace('__VERSION_PLACEHOLDER__',manifest.version)"));A.ok(read('src/test-guide.html').includes(pkg.version));
 A.ok(read('ROADMAP.md').includes('Reborn '+pkg.version));A.ok(read('src/js/ui/views/Dashboard.js').includes('PUBLIC TEST 1'));
 A.equal(JSON.parse(read('src/manifest.webapp')).name,'MOBA GM Reborn');
 A.equal(read('src/LICENSE.txt'),read('LICENSE'));A.match(read('LICENSE'),/Apache License/);
});
test('public help links resolve and safe backup guidance is visible',()=>{
 for(const path of ['src/index.html','src/js/ui/views/Dashboard.js','src/js/ui/components/Footer.js','src/js/ui/views/Debugging.js'])A.match(read(path),/test-guide\.html/);
 for(const path of ['src/test-guide.html','src/credits.html','src/public-test.css','src/THIRD-PARTY-NOTICES.txt'])A.ok(fs.existsSync(path));
 A.match(read('src/test-guide.html'),/Do not clear site data/);A.match(read('src/test-guide.html'),/Timing, gold and farm progression are estimates/);
 A.doesNotMatch(read('src/js/ui/views/Debugging.js'),/commissioner@zengm|chrome:\/\/inspect|Hard Reset/);
 A.doesNotMatch(read('src/js/ui/components/NavBar.js'),/>Reset DB<|>Skip To /);
 A.doesNotMatch(read('src/editor/suite-ui.js'),/Development roadmap/);
});
test('bundled package notice roots handle scoped, nested and duplicate dependencies',()=>{
 A.deepEqual(N.packageRoots(['src/ui.js','node_modules/react/index.js','node_modules/react/cjs/x.js','node_modules/@babel/core/a.js','node_modules/foo/node_modules/bar/x.js']),['node_modules/@babel/core','node_modules/foo/node_modules/bar','node_modules/react']);
 A.match(N.format([{name:'foo',version:'1.0',license:'MIT',texts:[{filename:'LICENSE',text:'license body'}]}]),/license body/);
 A.match(N.format([{name:'foo',version:'1.0',license:'MIT',texts:[]}]),/review package metadata/);
});
