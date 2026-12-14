'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module');
const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('esbuild');
const filename=path.resolve(__dirname,'../src/js/ui/views/Player.js'),load=createRequire(filename);
const element=React.createElement;
function renderProfile(project,props={}){
 const source=fs.readFileSync(filename,'utf8'),code=transformSync(source,{loader:'jsx',format:'cjs',target:'es2020'}).code;
 const g={studioProject:project};
 const helpers={formatCurrency:n=>'$'+n,leagueUrl:parts=>'/l/1/'+parts.join('/')};
 const stub=()=>null,components={DataTable:stub,NewWindowLink:stub,PlayerPicture:stub,SafeHtml:stub,SkillsBlock:stub,WatchBlock:stub};
 const workspace={WorkspaceHeader:({title,actions})=>element('header',null,title,actions),Metric:({label,value})=>element('div',null,label,': ',value)};
 const dependencies={'../../common':{g,helpers},'../components':components,'../util':{getCols:(...titles)=>titles.map(title=>({title})),setTitle:()=>{},toWorker:()=>{}},'../components/UnifiedPlayerHistory':()=>element('section',null,'Career history'),'../components/ManagementWorkspace':workspace};
 const markFile=path.resolve(__dirname,'../src/js/ui/components/RepresentativeTeam.js'),markMod={exports:{}};
 new Function('require','module','exports',transformSync(fs.readFileSync(markFile,'utf8'),{loader:'jsx',format:'cjs',target:'es2020'}).code)(createRequire(markFile),markMod,markMod.exports);
 dependencies['../components/RepresentativeTeam']=markMod.exports;
 const mod={exports:{}};
 new Function('require','module','exports',code)(id=>Object.hasOwn(dependencies,id)?dependencies[id]:load(id),mod,mod.exports);
 const A=load('../../common/esportsAttributes.cjs'),P=load('../../common/playerPlaystyle.cjs');
 const rating={season:2026,seasonSplit:'Spring',pos:'MID',ovr:65,pot:80,MMR:2200,skills:[],...Object.fromEntries(['blk','dnk','drb','endu','fg','ft','hgt','ins','jmp','pss','reb','spd','stl','stre','tp'].map(k=>[k,50])),gameplayAttributeVersion:1,gameplayAttributes:Object.fromEntries(A.keys.map(k=>[k,65])),playerIdentityVersion:1,playerTendencies:P.neutral(),roleProficiency:P.readRoles({pos:'MID'})};
 const player={pid:1,name:'Test Player',userID:'Test',tid:0,teamRegion:'NA',age:21,born:{loc:'NA',country:'USA'},languages:['English'],ratings:[rating],contract:{amount:100,exp:2027},injury:{type:'Healthy',gamesRemaining:0},awardsGrouped:[],salaries:[],salariesTotal:0,watch:false,...props.player};
 return renderToStaticMarkup(element(mod.exports.default,{events:[],feats:[],freeAgent:false,godMode:false,injured:false,retired:false,showContract:true,showTradeFor:false,...props,player}));
}
test('active V3 player profile renders playstyle and career sections with imported league settings',()=>{
 const html=renderProfile({matchEngineVersion:3});assert.match(html,/Playstyle &amp; role familiarity/);assert.match(html,/Scouting profile/);assert.match(html,/Career history/);assert.match(html,/Detailed rating history/);
});
test('legacy, free-agent, prospect and retired profile paths render safely',()=>{
 const legacy=renderProfile(undefined);assert.match(legacy,/Scouting profile/);assert.doesNotMatch(legacy,/Playstyle &amp; role familiarity/);
 const fa=renderProfile({matchEngineVersion:3},{freeAgent:true,player:{tid:-1}});assert.match(fa,/Open negotiation/);assert.match(fa,/Asking for/);
 const prospect=renderProfile({matchEngineVersion:3},{showContract:false,player:{tid:-2}});assert.match(prospect,/Scouting profile/);assert.doesNotMatch(prospect,/Asking for/);
 const retired=renderProfile({matchEngineVersion:3},{retired:true,showContract:false,player:{tid:-3}});assert.doesNotMatch(retired,/Playstyle &amp; role familiarity/);assert.match(retired,/Career history/);
});

test('representative player history renders local flag and historical team color',()=>{
 const I=require('../src/js/common/representativeIdentity.cjs'),identity=I.identity('national','Korea');
 const totals=Object.fromEntries(['national','regional','relay'].map(mode=>[mode,{games:0,selections:0,gold:0,silver:0,regionalTitles:0}]));
 totals.national={games:3,selections:1,gold:1,silver:0};
 const html=renderProfile({matchEngineVersion:3},{representativeCareer:{totals,rows:[{edition:'world-cup-2026',year:2026,event:'Nations World Cup',mode:'national',scheduled:true,team:'Korea',key:'Korea',identity,club:'Test Club',games:3,wins:3,kills:9,deaths:1,assists:12,honor:'Gold',finished:true}]}});
 assert.match(html,/International representative career/);assert.match(html,/\/img\/flags\/kr\.svg/);assert.match(html,/representative_competitions\/world-cup-2026/);assert.match(html,/Gold/);
});
