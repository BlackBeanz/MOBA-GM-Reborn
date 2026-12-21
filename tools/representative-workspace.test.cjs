'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('esbuild');
const E=require('../src/js/common/representativeEvents.cjs'),R=require('../src/js/common/representativeSelection.cjs'),M=require('../src/js/common/representativePresentation.cjs');
function fixture(n){
 const clubs=[],players=[],champions=[],patch=[];
 for(let i=0;i<n;i++)for(let j=0;j<5;j++){const pid=i*5+j;clubs.push({tid:pid,cid:i,region:'Club '+pid});players.push({pid,tid:pid,userID:'Player '+pid,born:{country:['Korea','China','United States','Denmark','France','Japan','Brazil','Canada'][i]},ratings:[{season:2026,pos:R.roles[j],ovr:70,pot:80}],injury:{type:'Healthy',gamesRemaining:0},championAverage:60});}
 for(let i=0;i<40;i++){const name='Champion '+i,role=R.roles[i%5];champions.push({name,hid:i,role,lane:role,ratings:{early:0,mid:0,late:0,counter:{},synergy:{}}});patch.push({champion:name,cpid:i,rank:.5,role});}
 return E.create({year:2026,mode:'national',count:n,clubs,players,champions,patch});
}
function wave(e){return E.pending(e).map(m=>({gid:m.gid,matchFlow:{engineVersion:3,goldDiff10:0,goldDiff15:0,goldDiffEnd:0},team:[m.homeTid,m.awayTid].map((tid,i)=>({id:tid,stat:{pts:1-i},player:e.squads.find(s=>s.tid===tid).players.map(p=>({id:p.pid,posPlayed:p.role,stat:{gs:1,fg:2,fga:1,fgp:3}}))}))}));}
test('edition roster uses scoped IDs and derives stats from actual match evidence',()=>{
 let e=fixture(4),before=JSON.stringify(e),v=E.publicView(e);
 A.equal(M.teamRecord(v,0).games,0);A.equal(M.teamRecord(v,0).players.length,5);A.equal(M.teamRecord(v,999),null);A.equal(M.teamRecord(undefined,0),null);A.equal(M.teamRecord(v,'0'),null);
 const next=E.recordWave(e,wave(e));v=E.publicView(next);const row=M.teamRecord(v,0);
 A.equal(row.games,1);A.equal(row.players[0].games,1);A.equal(row.players[0].kills,2);A.equal(row.wins+row.losses,1);A.equal(JSON.stringify(e),before);
 A.deepEqual(M.teamRecord(JSON.parse(JSON.stringify(v)),0),row);
 A.equal(v.bracketState.teams.length,4);A.equal(v.lineup,undefined);A.equal(v.champions,undefined);
});
test('current directory resolves exact mode/key without borrowing native or historical squads',()=>{
 const row={key:'Korea',label:'Korea',eligible:true,starters:[]},preview={national:[row],regional:[]};
 A.equal(M.currentTeam(preview,'national','Korea'),row);A.equal(M.currentTeam(preview,'regional','Korea'),null);A.equal(M.currentTeam(preview,'relay','Korea'),null);A.equal(M.currentTeam(undefined,'national','Korea'),null);
});
function loadUI(){
 const root=path.resolve(__dirname,'../src/js/ui/components'),cache=new Map(),g={lid:1,season:2026,userTid:999,userTids:[999],numTeams:32,teamRegionsCache:Array(32).fill('WRONG NATIVE CLUB'),teamAbbrevsCache:Array(32).fill('BAD'),confs:[],divs:[],PHASE:{MSI:3,PLAYOFFS:4}};
 const helpers={leagueUrl:parts=>'/l/1/'+parts.join('/')};
 function load(file){if(cache.has(file))return cache.get(file).exports;const mod={exports:{}};cache.set(file,mod);const req=createRequire(file),code=transformSync(fs.readFileSync(file,'utf8'),{loader:'jsx',format:'cjs',target:'es2020'}).code;
 new Function('require','module','exports',code)(id=>{
  if(id==='../../common')return {g,helpers};
  if(id==='../util')return {toWorker:async()=>({})};
  if(id==='./CompetitionStatistics')return ()=>null;
  if(id.startsWith('.')&&!/\.(cjs|mjs|js)$/.test(id)){const next=path.resolve(path.dirname(file),id+'.js');if(fs.existsSync(next))return load(next);}
  return req(id);
 },mod,mod.exports);return mod.exports;}
 return load(path.join(root,'RepresentativeWorkspace.js'));
}
test('shared normal standings and graph renderer display flags and edition team links, never native club links',()=>{
 const UI=loadUI(),e=fixture(8),view=E.publicView(e),panel=new UI.RepresentativeResults({edition:view});
 let html=renderToStaticMarkup(panel.render());
 A.match(html,/Bracket \/ standings/);A.match(html,/Representative team/);A.match(html,/rb-standing-row/);A.match(html,/\/img\/flags\/kr\.svg/);A.match(html,/representative_competitions\/national-2026\/team\//);A.doesNotMatch(html,/WRONG NATIVE CLUB|\/l\/1\/roster_by_id/);
 let next=e;while(next.state.stageIndex===0)next=E.recordWave(next,wave(next));
 const bracket=new UI.RepresentativeResults({edition:E.publicView(next)});html=renderToStaticMarkup(bracket.render());
 A.match(html,/rb-bracket-team/);A.match(html,/Advancement outputs/);A.match(html,/Grand final/);A.doesNotMatch(html,/WRONG NATIVE CLUB|\/l\/1\/roster_by_id/);
 bracket.state.tab='teams';html=renderToStaticMarkup(bracket.render());A.match(html,/View lineup/);
 const roster=renderToStaticMarkup(React.createElement(UI.RepresentativeRoster,{edition:E.publicView(next),tid:0}));A.match(roster,/Starting lineup/);A.match(roster,/Match log/);A.match(roster,/\/l\/1\/player\//);
});
