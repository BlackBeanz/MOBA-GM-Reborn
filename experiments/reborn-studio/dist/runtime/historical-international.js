(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./tournament.js'),require('./live-tournament.js'),require('./international-circuit.js'));else root.StudioHistoricalInternational=factory(root.StudioTournament,root.StudioLiveTournament,root.StudioInternationalCircuit);})(typeof globalThis!=='undefined'?globalThis:this,function(T,L,C){
'use strict';
// Source-backed historical formats. Entrant IDs belong to the imported roster;
// results are simulated, never imported as predetermined winners.

const entries={
 'ipl-2012':{year:2012,name:'IPL 5',size:16,source:'https://lol.fandom.com/wiki/IGN_ProLeague_Season_5',window:'post-Summer',status:'format reconstructed; exact draw and historical prizes not assigned'},
 'allstar-2014':{year:2014,name:'All-Star Paris Invitational',size:5,source:'https://www.gamespot.com/articles/all-star-invitational-format-and-schedule/1100-6437623/',window:'post-Spring',status:'club invitational; challenge events separate'},
 'iem-2016':{year:2016,name:'IEM Season X World Championship',size:8,source:'https://nexus.leagueoflegends.com/en-us/2016/02/everything-you-need-to-know-about-iem-ka/',window:'early Spring',status:'format reconstructed; invitations supplied by caller'},
 'ewc-2024':{year:2024,name:'Esports World Cup 2024',size:8,source:'https://liquipedia.net/leagueoflegends/Esports_World_Cup/2024',window:'after MSI',status:'format and full prize pool reconstructed'},
 'ewc-2025':{year:2025,name:'Esports World Cup 2025',size:12,source:'https://liquipedia.net/leagueoflegends/Esports_World_Cup/2025',window:'after MSI',status:'format reconstructed; prize allocation not verified in full'},
};
function groups(n,{direct=0,winners=1,elimination=1,decider=1,all=false}={}){
 const matches=[],first=[],second=[],third=[],fourth=[];
 for(let g=0;g<n;g++){
  const seed=i=>'seed:'+(direct+g*4+i),id=i=>'m'+(g*5+i),win=i=>'win:'+id(i),loss=i=>'loss:'+id(i);
  const add=(i,name,a,b,bestOf)=>matches.push({id:id(i),name:'Group '+String.fromCharCode(65+g)+' · '+name,a,b,bestOf});
  add(1,'Opening 1',seed(1),seed(4),1);add(2,'Opening 2',seed(2),seed(3),1);
  add(3,'Winners',win(1),win(2),winners);add(4,'Elimination',loss(1),loss(2),elimination);add(5,'Decider',loss(3),win(4),decider);
  first.push(win(3));second.push(win(5));third.push(loss(5));fourth.push(loss(4));
 }
 const directSeeds=Array.from({length:direct},(_,i)=>i+1),outputs=[...directSeeds.map(i=>'seed:'+i),...first,...second,...(all?[...third,...fourth]:[])];
 return {type:'graph',bestOf:1,advance:outputs.length,graph:{version:1,name:'GSL groups',entrants:direct+n*4,final:matches.at(-1).id,matches,outputs,...(direct?{directSeeds}:{}),schedule:'ready'}};
}
function iplBracket(){
 const matches=[],seed=i=>'seed:'+i,win=m=>'win:'+m,loss=m=>'loss:'+m;
 const add=(name,a,b,bestOf=3,advantage)=>{const id='m'+(matches.length+1);matches.push({id,name,a,b,bestOf,...(advantage?{startAdvantage:advantage}:{})});return id;};
 const U=Array.from({length:4},(_,i)=>add('Upper round 1',seed(i+1),seed(5+(i+1)%4)));
 const L0=Array.from({length:4},(_,i)=>add('Lower round 1',seed(i+9),seed(13+(i+1)%4)));
 const L1=L0.map((m,i)=>add('Lower round 2',win(m),loss(U[(i+2)%4])));
 const U2=[add('Upper semifinal',win(U[0]),win(U[1])),add('Upper semifinal',win(U[2]),win(U[3]))];
 const L2=[add('Lower round 3',win(L1[0]),win(L1[1])),add('Lower round 3',win(L1[2]),win(L1[3]))];
 const L3=L2.map((m,i)=>add('Lower round 4',win(m),loss(U2[1-i])));
 const uf=add('Upper final',win(U2[0]),win(U2[1])),l4=add('Lower semifinal',win(L3[0]),win(L3[1]));
 const lf=add('Lower final',win(l4),loss(uf));
 const final=add('Grand final · upper seed starts 1–0',win(uf),win(lf),5,1);
 return {type:'graph',bestOf:3,advance:1,graph:{version:1,name:'Upper/lower entry bracket',entrants:16,final,matches,schedule:'ready'}};
}
function bronzeKnockout(){
 const s=C.knockout(8),g=s.graph;g.matches.push({id:'m8',name:'Third place',a:'loss:m5',b:'loss:m6',bestOf:3});
 // Explicit ranking: final, bronze, quarterfinal losers. No invented ordering among joint 5–8.
 g.placements=['win:m7','loss:m7','win:m8','loss:m8','loss:m1','loss:m2','loss:m3','loss:m4'];return s;
}
function stages(id){
 switch(id){
 case 'ipl-2012':return [groups(4,{all:true}),iplBracket()];
 case 'allstar-2014':return [{type:'roundRobin',groups:1,meetings:1,bestOf:1,advance:4},C.knockout(4)];
 case 'iem-2016':return [groups(2,{winners:1,elimination:3,decider:3}),C.knockout(4)];
 case 'ewc-2024':return [C.knockout(8)];
 case 'ewc-2025':return [groups(2,{direct:4}),bronzeKnockout()];
 default:throw Error('Unknown historical edition');
 }
}
function make(id,{sources,prizes}={}){
 const e=entries[id];if(!e)throw Error('Unknown historical edition');
 if(!Array.isArray(sources)||sources.some(s=>!s||!['explicit','conference','prior','points'].includes(s.scope)||s.scope==='conference'&&!Number.isInteger(s.division))||sources.reduce((n,s)=>n+s.take,0)!==e.size)throw Error('Supply exactly '+e.size+' entrants through explicit or division-specific qualification.');
 if(id==='ewc-2025'&&sources[0]?.take!==4)throw Error('EWC 2025 requires the four direct playoff seeds in the first source.');
 const historicPrizes=id==='ewc-2024'?[400000,200000,100000,100000,50000,50000,50000,50000]:id==='allstar-2014'?[50000]:undefined;
 const config={competitionId:id,name:e.name,prestige:4,selection:{scope:'pool',limit:e.size,perConference:0,sources:JSON.parse(JSON.stringify(sources))},plan:{version:1,stages:stages(id)},...((prizes??historicPrizes)!==undefined?{prizes:prizes??historicPrizes}:{})};
 L.validate(config);T.start(config.plan,Array.from({length:e.size},(_,tid)=>({tid})));return config;
}
return {entries,make,stages};
});
