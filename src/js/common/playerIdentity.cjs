'use strict';
const clean=v=>typeof v==='string'&&v.trim()&&!/^(undefined|null|n\/a|unknown|-)$/i.test(v.trim())?v.trim():'';
function tag(p){
 if(!p)return '';
 for(const v of [p.userID,p.gamertag,p.gamerTag,p.gamerID,p.handle]){const s=clean(v);if(s)return s;}
 const embedded=clean(p.name).match(/(?:^|\s)['"“‘]([^'"”’]+)['"”’](?:\s|$)/);
 return embedded?clean(embedded[1]):'';
}
function label(p,{full=false}={}){
 p=p||{};const t=tag(p),name=clean(p.name),first=clean(p.firstName),last=clean(p.lastName),real=[first,last].filter(Boolean).join(' ');
 if(t){if(!full)return t;if(real)return [first,"'"+t+"'",last].filter(Boolean).join(' ');if(name&&name!==t&&!name.includes(t))return name+" '"+t+"'";return name||t;}
 // A legacy archive may contain a handle without a separate field. Never infer a handle from a known real name.
 if(!real&&name&&!/\s/.test(name)&&!/^unknown$/i.test(name))return name;
 if(name.endsWith(' (gamertag unavailable)'))return name;
 const id=p.pid??p.id;const fallback=Number.isInteger(id)&&id>=0?'Player #'+id:'Unknown player';
 return (name||real||fallback)+' (gamertag unavailable)';
}
function html(p,options){return label(p,options).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function hydrate(value,lookup){
 const cache=new Map();
 async function visit(row){
  if(Array.isArray(row))return Promise.all(row.map(visit));
  if(!row||typeof row!=='object')return row;
  const result=Object.fromEntries(await Promise.all(Object.entries(row).map(async ([k,v])=>[k,await visit(v)])));
  if(Number.isInteger(row.pid)&&row.pid>=0&&typeof row.name==='string'&&!tag(row)){
   if(!cache.has(row.pid))cache.set(row.pid,Promise.resolve(lookup(row.pid)));
   const profile=await cache.get(row.pid),handle=tag(profile);
   if(handle)result.userID=handle;
  }
  return result;
 }
 return visit(value);
}
module.exports={tag,label,html,hydrate};
