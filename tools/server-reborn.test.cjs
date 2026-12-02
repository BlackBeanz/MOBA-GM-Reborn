const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs/promises');const os=require('node:os');const path=require('node:path');const {createServer,buildReady}=require('./server-reborn.cjs');
test('server detects missing build, serves SPA and assets, rejects missing assets and non-GET methods',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'moba-reborn-'));const server=createServer(root);
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base=`http://127.0.0.1:${server.address().port}`;
  assert.equal(buildReady(root),false);assert.equal((await fetch(base+'/')).status,503);assert.equal((await fetch(base+'/health')).status,503);
  await fs.mkdir(path.join(root,'gen'));for(const name of ['index.html','boot.js','gen/ui.js','gen/worker.js','gen/sim-worker.js','gen/bbgm.css'])await fs.writeFile(path.join(root,name),'test fixture');
  assert.equal(buildReady(root),true);assert.equal((await (await fetch(base+'/health')).json()).ready,true);
  const page=await fetch(base+'/l/1/roster');assert.equal(page.status,200);assert.equal(await page.text(),'test fixture');
  const js=await fetch(base+'/gen/ui.js');assert.match(js.headers.get('content-type'),/javascript/);assert.equal(js.headers.get('x-content-type-options'),'nosniff');assert.match(js.headers.get('content-security-policy'),/connect-src 'self'/);assert.match(page.headers.get('content-security-policy'),/img-src 'self' data: blob: https: http:/);assert.match(page.headers.get('content-security-policy'),/script-src 'self';/);
  assert.equal((await fetch(base+'/gen/missing.js')).status,404);assert.equal((await fetch(base+'/',{method:'POST'})).status,405);assert.equal(await (await fetch(base+'/gen/ui.js',{method:'HEAD'})).text(),'');assert.equal((await fetch(base+'/gen/%2e%2e%2f..%2fsecret')).status,400);
 }finally{await new Promise(resolve=>server.close(resolve));await fs.rm(root,{recursive:true,force:true});}
});
