'use strict';
// Creates a new import file; does not edit the existing save, topology or player records.
const fs=require('node:fs'),zlib=require('node:zlib');
const Academy=require('../src/js/common/academyAffiliations.cjs');
const Eco=require('../src/editor/ecosystem.js');
const [input,output,...links]=process.argv.slice(2);
if(!input||!output)throw Error('Usage: node tools/link-academies.cjs input.json[.gz] --list OR input.json[.gz] output.json childTid:parentTid [...]');
const bytes=fs.readFileSync(input);
const file=JSON.parse((bytes[0]===31&&bytes[1]===139?zlib.gunzipSync(bytes):bytes).toString('utf8').replace(/^\uFEFF/,''));
if(!Array.isArray(file.teams))throw Error('Export must include teams');
if(output==='--list'){
 console.table(file.teams.map(t=>({tid:t.tid,name:[t.region,t.name].filter(Boolean).join(' '),country:t.country,cid:t.cid,did:t.did,parentTid:t.parentTid??''})));
}else{
 if(!links.length)throw Error('Supply at least one childTid:parentTid pair');
 const attrs=Array.isArray(file.gameAttributes)?Object.fromEntries(file.gameAttributes.map(a=>[a.key,a.value])):{};
 const project=file.studioProject??attrs.studioProject;
 if(!project?.modularOnly||project.matchEngineVersion!==3)throw Error('Use a matching modular-only v3 calendar');
 const byTid=new Map(file.teams.map(t=>[t.tid,t])),seen=new Set();
 for(const link of links){
  if(!/^\d+:\d+$/.test(link))throw Error('Use childTid:parentTid');
  const [child,parent]=link.split(':').map(Number);
  if(!byTid.has(child)||!byTid.has(parent)||seen.has(child))throw Error('Unknown or duplicate child ID');
  byTid.get(child).parentTid=parent;seen.add(child);
 }
 Academy.index(file.teams);
 for(const profile of project.profiles||[]){
  if(!profile.leagueDesign)continue;
  const projected=Eco.projectTeams(profile.leagueDesign,file.teams);Academy.index(projected);
  const divisions=new Set(projected.filter(t=>t.parentTid!=null||projected.some(q=>q.parentTid===t.tid)).map(t=>t.did));
  if((profile.leagueDesign.movement||[]).some(r=>divisions.has(r.upper)||divisions.has(r.lower)))throw Error('Linked divisions cannot have promotion/relegation rules in this experiment');
 }
 fs.writeFileSync(output,JSON.stringify(file),{flag:'wx'});
 console.log('Created '+output+' with '+links.length+' explicit affiliation(s). Import into a separate experimental career.');
}
