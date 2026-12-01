'use strict';
// Generate a portable editor directly from the same web sources used by the game.
const fs=require('node:fs'),path=require('node:path');
const dir=path.join(__dirname,'../src/editor'),output=process.argv[2]||path.join(__dirname,'../MOBAGM-Studio.html');
let html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
html=html.replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+fs.readFileSync(path.join(dir,file),'utf8')+'</style>');
const scripts=[];html=html.replace(/<script defer src="([^"]+)"><\/script>/g,(_,file)=>{scripts.push('<script>'+fs.readFileSync(path.join(dir,file),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>');return '';});
html=html.replace('</body>',scripts.join('\n')+'</body>');fs.writeFileSync(output,html);console.log('Studio standalone:',output);
