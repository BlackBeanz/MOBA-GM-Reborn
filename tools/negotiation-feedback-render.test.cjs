'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{createRequire}=require('node:module'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{transformSync}=require('esbuild'),babel=require('@babel/core'),W=require('../src/js/common/weeklyNegotiations.cjs');
const element=React.createElement;
function screen(deps={}){
 const filename=path.resolve(__dirname,'../src/js/ui/views/Negotiation.js'),load=createRequire(filename),code=transformSync(fs.readFileSync(filename,'utf8'),{loader:'jsx',format:'cjs',target:'es2020'}).code;
 const g={teamNamesCache:['User','Rival']},helpers={formatCurrency:n=>'$'+n,leagueUrl:x=>'/l/1/'+x.join('/')};
 const noop=()=>{},stub=()=>null,workspace={WorkspaceHeader:({title})=>element('header',null,title),MarketNav:stub,Metric:stub,Mood:stub,PlayerIdentity:stub};
 const imports={'../../common':{g,helpers},'../util':{notify:noop,realtimeUpdate:noop,setTitle:noop,toWorker:noop,...deps},'../components/ManagementWorkspace':workspace};
 const mod={exports:{}};new Function('require','module','exports',code)(id=>Object.hasOwn(imports,id)?imports[id]:load(id),mod,mod.exports);return mod.exports.default;
}
const props={player:{pid:12,name:'Player',userID:'Mid',ratings:{pos:'MID',ovr:70,pot:80},age:21,born:{loc:'NA'}},weekly:{status:'draft',quote:100000,quoteYears:2,preferredYears:2,season:2029},daysLeft:30,preferredYears:2,contractOptions:[1,2,3].flatMap(y=>W.options(100000,y,2030,15000,999000,2)).map(o=>({...o,amount:o.amount/1000})),payroll:100,salaryCap:900,minContract:15,maxContract:999,gamesInProgress:false,userTid:0};
test('contract duration buttons and three approaches are actually rendered; waiting displays actionable countdown',()=>{
 const C=screen(),render=p=>renderToStaticMarkup(element(C,p)),draft=render(props);
 A.match(draft,/Select contract length/);A.match(draft,/1 year/);A.match(draft,/2 years/);A.match(draft,/3 years/);A.equal((draft.match(/Send offer/g)||[]).length,3);
 const pending=render({...props,weekly:{...props.weekly,status:'pending',offer:{amount:100000,years:2},due:23}});
 A.match(pending,/Offer sent — awaiting reply/);A.match(pending,/Waiting in real time/);A.match(pending,/7 in-game day/);A.match(pending,/Advance one week/);A.doesNotMatch(pending,/Send offer/);
 const result=render({...props,player:null,weekly:null,result:{pid:12,name:'Mid',outcome:'rejected',detail:'The player chose another club.',mid:5,year:2029}});
 A.match(result,/Offer rejected/);A.match(result,/The player chose another club/);A.match(result,/All negotiations/);A.match(result,/Inbox message/);
});
test('successful offer calls exact player and selected years, confirms submission and keeps same route',async()=>{
 const calls=[],C=screen({toWorker:async(...a)=>calls.push(['worker',...a])&&undefined,notify:(...a)=>calls.push(['notify',...a]),realtimeUpdate:(...a)=>calls.push(['refresh',...a])}),c=new C(props);
 c.setState=x=>{c.state={...c.state,...x};};await c.finish({approach:'aggressive',years:3,amount:115,exp:2032});
 A.deepEqual(calls[0],['worker','submitContractOffer',12,'aggressive',3]);A.equal(calls[1][2],'Offer sent');A.equal(calls[2][2],'/l/1/negotiation/12');A.equal(c.state.busy,false);
});
test('actual worker view resolves exact player result when another negotiation is still active',async()=>{
 const filename=path.resolve(__dirname,'../src/js/worker/views/negotiation.js'),source=fs.readFileSync(filename,'utf8').replace(/^import .*;$/gm,'').replace('export default {','return {'),code=babel.transformSync(source,{configFile:false,babelrc:false,parserOpts:{allowReturnOutsideFunction:true},plugins:['@babel/plugin-transform-flow-strip-types']}).code;
 const result={pid:12,tid:0,outcome:'rejected',detail:'Signed elsewhere',name:'Mid',daysLeft:23};
 const g={userTid:0,season:2029},idb={cache:{negotiations:{getAll:async()=>[{pid:99,tid:0}]}},getCopies:{messages:async()=>[{mid:5,year:2029,negotiationResult:result}]}};
 const update=new Function('Weekly','g','idb',code)(W,g,idb).runBefore[0],data=await update({pid:12});
 A.equal(data.player,null);A.equal(data.result.pid,12);A.equal(data.result.outcome,'rejected');A.equal(data.errorMessage,'');
 const absent=await update({pid:77});A.equal(absent.player,null);A.equal(absent.result,null);A.match(absent.errorMessage,/No negotiation/);
});

test('custom offer control is visible and submits exact dollars without changing preset API calls',async()=>{const calls=[],C=screen({toWorker:async(...a)=>{calls.push(a);}}),c=new C(props);A.match(renderToStaticMarkup(element(C,props)),/Send custom offer/);A.doesNotMatch(renderToStaticMarkup(element(C,{...props,weekly:{...props.weekly,status:'pending',due:23}})),/Send custom offer/);c.setState=x=>{c.state={...c.state,...x};};await c.finish({approach:'custom',years:2,amount:183.123,exp:2031});A.deepEqual(calls[0],['submitContractOffer',12,'custom',2,183123]);});

test('immediate extension supports custom term and salary without bypassing worker negotiation',async()=>{const calls=[],C=screen({toWorker:async(...a)=>{calls.push(a);}}),p={...props,weekly:null,resigning:true,startSeason:2030},c=new C(p);A.match(renderToStaticMarkup(element(C,p)),/Immediate contract talks require/);c.setState=x=>{c.state={...c.state,...x};};await c.finish({approach:'custom',years:2,amount:183.123,exp:2031});A.deepEqual(calls[0],['submitContractOffer',12,'custom',2,183123]);});