'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {spawn}=require('node:child_process');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.gif':'image/gif','.ico':'image/x-icon','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.eot':'application/vnd.ms-fontobject','.webapp':'application/json','.txt':'text/plain; charset=utf-8','.md':'text/plain; charset=utf-8'};
const required=['index.html','boot.js','gen/ui.js','gen/worker.js','gen/sim-worker.js','gen/bbgm.css'];
function buildReady(root){return required.every(file=>{try{return fs.statSync(path.join(root,file)).size>0;}catch{return false;}});}
function createServer(root){
    root=path.resolve(root);
    return http.createServer((req,res)=>{
        res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
        res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; font-src 'self'; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
        const send=(status,text,type='text/plain; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type});res.end(req.method==='HEAD'?undefined:text);};
        if(!['GET','HEAD'].includes(req.method))return send(405,'Method not allowed');
        let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{return send(400,'Invalid URL');}
        if(pathname==='/health')return send(buildReady(root)?200:503,JSON.stringify({game:'MOBA GM Reborn',ready:buildReady(root)}),'application/json');
        if(!buildReady(root))return send(503,'Game has not been built. Run npm install and npm run build, then restart.');
        if(pathname.includes('\\')||pathname.includes('\0')||pathname.split('/').includes('..'))return send(400,'Invalid path');
        let file=path.resolve(root,'.'+pathname);
        if(file!==root&&!file.startsWith(root+path.sep))return send(403,'Forbidden');
        if(pathname==='/editor'||pathname==='/editor/') file=path.join(root,'editor','index.html');
        else if(pathname==='/'||(!path.extname(pathname)&&!/^\/(gen|img|ico|fonts|css)(\/|$)/.test(pathname))) file=path.join(root,'index.html');
        fs.stat(file,(err,stat)=>{
            if(err||!stat.isFile())return send(404,'File not found');
            res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':stat.size});
            if(req.method==='HEAD')return res.end();
            const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
        });
    });
}
function main(){
    const root=path.resolve(__dirname,'../build');
    if(!buildReady(root)){console.error('Build missing. Double-click PLAY-MOBA-GM.bat or run npm install followed by npm run build.');process.exitCode=1;return;}
    const port=Number(process.env.PORT||3040);
    if(!Number.isInteger(port)||port<1||port>65535){console.error('Invalid PORT');process.exitCode=1;return;}
    const url=`http://127.0.0.1:${port}/`;
    const server=createServer(root);
    server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Port ${port} is already in use. Close the other server, or check ${url}health.`:e);process.exitCode=1;});
    server.listen(port,'127.0.0.1',()=>{console.log(`MOBA GM Reborn is ready: ${url}\nKeep this terminal open. Ctrl+C stops the game server.`);if(process.argv.includes('--open')){const cmd=process.platform==='win32'?'cmd.exe':process.platform==='darwin'?'open':'xdg-open';const args=process.platform==='win32'?['/d','/s','/c','start','',url]:[url];const child=spawn(cmd,args,{stdio:'ignore',windowsHide:true});child.on('error',()=>console.log(`Open ${url} manually.`));child.unref();}});
}
if(require.main===module)main();
module.exports={createServer,buildReady};
