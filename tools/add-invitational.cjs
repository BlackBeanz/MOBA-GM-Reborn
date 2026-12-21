'use strict';
// Generate an importable Studio calendar, leaving input untouched.
// node tools/add-invitational.cjs input.json output.json options.json
const fs=require('node:fs'),path=require('node:path'),Circuit=require('../src/editor/international-circuit.js');
const [input,output,options]=process.argv.slice(2);
if(!input||!output||!options){console.error('Usage: node tools/add-invitational.cjs input.json output.json options.json');process.exitCode=1;}
else try{
 if(path.resolve(input)===path.resolve(output))throw Error('Use a separate output file.');
 const project=JSON.parse(fs.readFileSync(input,'utf8')),opts=JSON.parse(fs.readFileSync(options,'utf8'));
 const next=Circuit.insert(project,opts.profileId,opts.afterId,opts.edition?require('../src/editor/historical-international.js').make(opts.edition,opts):Circuit.make(opts.kind,opts));
 fs.writeFileSync(output,JSON.stringify(next,null,2)+'\n',{flag:'wx'});
 console.log('Created '+output+'; import this calendar in Studio and validate against the actual roster before starting a career.');
}catch(e){console.error(e.message);process.exitCode=1;}
