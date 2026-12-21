const test=require('node:test');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
for(const runtime of ['experiments/reborn-studio/dist/runtime','src/editor'])test('Studio compatibility: '+runtime,()=>{execFileSync(process.execPath,[path.join(root,'experiments/reborn-studio/tests/compatibility.cjs'),root],{cwd:root,env:{...process.env,REBORN_STUDIO_RUNTIME:path.join(root,runtime)},stdio:'pipe'});});
