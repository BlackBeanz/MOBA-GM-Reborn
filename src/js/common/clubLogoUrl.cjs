'use strict';
// Image URLs are not website links. Relative packaged paths resolve from the app root.
function normalize(value){
    if(typeof value!=='string')return null;
    const v=value.trim();
    if(!v)return '';
    if(v.length>2048||/[\u0000-\u001f\u007f\\]/.test(v))return null;
    if(/^https?:\/\//i.test(v)){
        try{const u=new URL(v);return u.hostname&&!u.username&&!u.password?u.href:null;}catch(e){return null;}
    }
    if(/^\/(?!\/)/.test(v))return v;
    if(/^(img|logos)\//i.test(v))return '/'+v;
    return null;
}
function cache(teams){
    return Object.fromEntries(teams.filter(t=>Number.isInteger(t.tid)&&t.tid>=0).map(t=>[t.tid,normalize(t.imgURL)||'']));
}
module.exports={normalize,cache};
