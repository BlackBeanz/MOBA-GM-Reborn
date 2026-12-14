(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./engine.js'),require('./live-tournament.js'));else root.StudioInternationalCircuit=factory(root.StudioEngine,root.StudioLiveTournament);})(typeof globalThis!=='undefined'?globalThis:this,function(E,L){
'use strict';
// Portable club-event templates. Historical inspiration, not a claim of edition-exact reconstruction.

const copy=v=>JSON.parse(JSON.stringify(v));
const catalog={
 'ipl':{name:'IPL-style Invitational',size:16,prestige:4,prizes:[100000,50000,25000,15000],period:'post-Summer',kind:'club'},
 'iem':{name:'IEM-style Masters',size:8,prestige:3,prizes:[50000,25000,12500,12500],period:'post-Spring',kind:'club'},
 'ewc':{name:'EWC-style Club Cup',size:8,prestige:4,prizes:[400000,200000,100000,100000],period:'post-Spring',kind:'club'},
};
function gsl(){
 const matches=[],outputs=[];
 for(let group=0;group<2;group++){
  const id=n=>'m'+(group*5+n),seed=n=>'seed:'+(group*4+n),win=n=>'win:'+id(n),loss=n=>'loss:'+id(n);
  const add=(n,name,a,b,bestOf)=>matches.push({id:id(n),name:'Group '+(group?'B':'A')+' · '+name,a,b,bestOf});
  add(1,'Opening 1',seed(1),seed(4),1);add(2,'Opening 2',seed(2),seed(3),1);
  add(3,'Winners',win(1),win(2),3);add(4,'Elimination',loss(1),loss(2),3);add(5,'Decider',loss(3),win(4),3);
  outputs.push(win(3),win(5));
 }
 // Cross-seed group winners against the opposite runner-up.
 return {type:'graph',bestOf:3,advance:4,graph:{version:1,name:'Two GSL groups',entrants:8,final:'m5',matches,outputs:[outputs[0],outputs[2],outputs[1],outputs[3]],schedule:'ready'}};
}
function knockout(n,bestOf=3,finalBestOf=5){
 let round=Array.from({length:n},(_,i)=>'seed:'+(i+1)),matches=[],level=0;
 while(round.length>1){const next=[];for(let i=0;i<round.length/2;i++){
 const id='m'+(matches.length+1),final=round.length===2;
 const other=level===0?round[round.length-1-i]:round[2*i+1],a=level===0?round[i]:round[2*i];
 matches.push({id,name:final?'Grand final':round.length===4?'Semifinal':'Quarterfinal',a,b:other,bestOf:final?finalBestOf:bestOf});next.push('win:'+id);
 }round=next;level++;}
 return {type:'graph',bestOf,advance:1,graph:{version:1,name:'Club knockout',entrants:n,final:matches.at(-1).id,matches,schedule:'ready'}};
}
function make(kind,{id,name,sources,prizes,prestige}={}){
 const t=catalog[kind];if(!t)throw Error('Unknown club event template: '+kind);
 if(!Array.isArray(sources)||!sources.length)throw Error('Provide explicit qualification sources for this league topology.');
 // Avoid accidentally including academy clubs in premier invitations: standings sources need a division.
 if(sources.some(s=>!s||!['conference','explicit','prior','points'].includes(s.scope)||s.scope==='conference'&&!Number.isInteger(s.division)))throw Error('Use division-specific standings, explicit invitations, prior placements or points.');
 if(sources.reduce((n,s)=>n+s.take,0)!==t.size)throw Error('Template requires exactly '+t.size+' invited clubs.');
 const stages=kind==='ipl'?[{type:'roundRobin',groups:4,meetings:1,bestOf:1,advance:16},{type:'doubleElimination',bestOf:3,lowerBestOf:3,finalBestOf:5,advance:1,reset:false}]:kind==='iem'?[gsl(),knockout(4)]:[knockout(8)];
 const config={competitionId:id||kind+'-invitational',name:name||t.name,prestige:prestige??t.prestige,prizes:copy(prizes??t.prizes),selection:{scope:'pool',limit:t.size,perConference:0,sources:copy(sources)},plan:{version:1,stages}};
 L.validate(config);return config;
}
function insert(project,profileId,afterId,config){
 E.assertProject(project);L.validate(config);const next=copy(project),p=next.profiles.find(p=>p.id===profileId);
 if(!p)throw Error('Unknown profile '+profileId);
 if(next.version<22)throw Error('Use schema 22 for expanded international events.');
 const node=p.nodes.find(n=>n.id===afterId),edge=p.edges.find(e=>e.from===afterId);
 if(!node||!edge)throw Error('Choose a calendar node with an outgoing edge.');
 if(!['springPlayoffs','summerPlayoffs','competition'].includes(node.type))throw Error('Insert after a playoff or competition node.');
 if(p.nodes.some(n=>n.id===config.competitionId||n.extraTournament?.competitionId===config.competitionId))throw Error('Duplicate competition ID.');
 const id=config.competitionId;if(!id)throw Error('Stable event ID required.');
 p.nodes.push({id,type:'competition',x:Math.min(10000,node.x+120),y:Math.min(10000,node.y+100),extraTournament:copy(config)});
 p.edges=p.edges.filter(e=>e!==edge).concat({from:afterId,to:id},{from:id,to:edge.to});
 E.assertProject(next);return next;
}
return {catalog,make,insert,knockout};
});
