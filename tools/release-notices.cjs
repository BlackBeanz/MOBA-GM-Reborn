'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
// Read exact license files from packages actually bundled by esbuild. The source
// repository's license and asset notices are separate from these dependency texts.
function packageRoots(inputs){const roots=new Set();for(const file of inputs){const p=file.replace(/\\/g,'/').split('/'),i=p.lastIndexOf('node_modules');if(i<0||!p[i+1])continue;roots.add(p.slice(0,i+(p[i+1].startsWith('@')?3:2)).join('/'));}return [...roots].sort();}
async function collect(root,inputs){
 const records=[];for(const rel of packageRoots(inputs)){const dir=path.resolve(root,rel),m=JSON.parse(await fs.readFile(path.join(dir,'package.json'),'utf8'));const filenames=(await fs.readdir(dir,{withFileTypes:true})).filter(x=>x.isFile()&&/^(license|licence|copying|notice)([._-]|$)/i.test(x.name)).map(x=>x.name).sort();const texts=[];for(const filename of filenames)texts.push({filename,text:await fs.readFile(path.join(dir,filename),'utf8')});records.push({name:m.name,version:m.version,license:m.license||'Not specified',texts});}return records;
}
function format(records){return '\n\nBUNDLED JAVASCRIPT DEPENDENCIES\n'+records.map(r=>'\n'+r.name+' '+r.version+' — '+(typeof r.license==='string'?r.license:JSON.stringify(r.license))+'\n'+(r.texts.length?r.texts.map(x=>'--- '+x.filename+' ---\n'+x.text).join('\n'):'No standalone license file found; review package metadata and bundled legal comments before distribution.')).join('\n');}
module.exports={packageRoots,collect,format};
