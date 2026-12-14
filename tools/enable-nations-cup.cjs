'use strict';
// node tools/enable-nations-cup.cjs input.json output.json profileId 16 8 4
const fs=require('node:fs'),path=require('node:path'),E=require('../src/editor/engine.js');
try{
 const [input,output,profileId,...fields]=process.argv.slice(2);
 if(!input||!output||!profileId||!fields.length)throw Error('Usage: node tools/enable-nations-cup.cjs input.json output.json profileId 16 8 4');
 if(path.resolve(input)===path.resolve(output))throw Error('Choose a separate output file.');
 const project=JSON.parse(fs.readFileSync(input,'utf8')),p=project.profiles.find(p=>p.id===profileId);
 if(!p?.winterDraft)throw Error('Choose an existing live Winter profile.');
 const [count,...fallbackCounts]=fields.map(Number);p.winterDraft.nationsCup={count,fallbackCounts};
 E.assertPlayable(project);fs.writeFileSync(output,JSON.stringify(project,null,2)+'\n',{flag:'wx'});
 console.log('Created '+output+' with opt-in Nations World Cup. Verify actual national player pools before starting a career.');
}catch(e){console.error(e.message);process.exitCode=1;}
