const family={pool:['users','Entry pool','#a6d880'],series:['swords','Match series','#b6a6f1'],final:['trophy','Championship','#f0bd6e'],place:['medal','Placement','#80c8db'],event:['calendar','Season event','#a4b6c0']};
const formats={graph:'Custom bracket',singleElimination:'Single elimination',doubleElimination:'Double elimination',roundRobin:'Round robin',swiss:'Swiss',stepladder:'Stepladder',playIn:'Play-in'};
const human=s=>formats[s]||String(s||'').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const W=205;let diagram,viewKey='',pan={x:0,y:0,s:1},armed=null,hand=false,canvasWidth=0;
function sourceName(ref,b){if(!ref)return 'Unconnected';const [k,id]=ref.split(':');return k==='seed'?'Seed '+id:(k==='win'?'Winner':'Loser')+' · '+(b.matches.find(m=>m.id===id)?.name||id);}
function buildDiagram(){
 const p=profile(),r=rule(),b=section==='graph'?graph():null,key=section==='calendar'?'calendar|'+p.id:[p.id,cid,si,detached?'suite':'cup'].join('|');
 const nodes=[],edges=[],labels=[],position=doc.layout[key]||{};
 function node(id,kind,title,x,y,rows,footer,code,ins=[],outs=[]){
   if(section!=='calendar'&&Number.isFinite(position[id]?.x)&&Number.isFinite(position[id]?.y)){x=position[id].x;y=position[id].y;}
   nodes.push({id,kind,title,x,y,rows,footer,code,ins,outs,height:102+23*rows.length});
 }
 const port=(key,y)=>({key,y});
 if(b){
  const levels=new Map(),byId=new Map(b.matches.map(m=>[m.id,m]));
  function depth(m,seen=new Set()){if(levels.has(m.id))return levels.get(m.id);if(seen.has(m.id))return 1;const from=[m.a,m.b,m.condition?'win:'+m.condition.match:''].map(k=>byId.get(k?.split(':')[1])).filter(Boolean);const level=1+Math.max(0,...from.map(q=>depth(q,new Set([...seen,m.id]))));levels.set(m.id,level);return level;}
  b.matches.forEach(m=>depth(m));const counts={},taken={};for(const d of levels.values())counts[d]=(counts[d]||0)+1;
  const maxRows=Math.max(1,...Object.values(counts)),last=Math.max(1,...levels.values());
  const y=(i,slot)=>60+((maxRows-(counts[i]||1))/2+slot)*193;
  const visible=Math.min(4,b.entrants);
  node('@seed','pool','Seed pool',10,y(0,0)-12,Array.from({length:visible},(_,i)=>[String(i+1).padStart(2,'0'),i===3&&b.entrants>4?'Seeds 4–'+b.entrants:'Seed '+(i+1)]),b.entrants+' entrants','POOL',[],Array.from({length:b.entrants},(_,i)=>port('seed:'+(i+1),72+((visible-1)*23)*i/Math.max(1,b.entrants-1))));
  for(const m of b.matches){const level=levels.get(m.id),slot=taken[level]||0;taken[level]=slot+1;
   const kind=m.id===b.final?'final':m.a.startsWith('loss:')&&m.b.startsWith('loss:')?'place':'series';
   node(m.id,kind,m.name,10+level*275,y(level,slot),[['A',sourceName(m.a,b)],['B',sourceName(m.b,b)]],'Best of '+m.bestOf,m.id.toUpperCase(),[port('a',73),port('b',96)],[port('win:'+m.id,72),port('loss:'+m.id,97)]);
   for(const side of ['a','b'])if(m[side]){const [k,id]=m[side].split(':');edges.push({from:k==='seed'?'@seed':id,to:m.id,src:m[side],dst:side,kind:k});}
  }
  for(let i=0;i<=last;i++)labels.push({x:10+275*i,t:i===0?'Qualification':i===last?'Finals':last===2?'Semifinals':'Round '+i});
 }else if(section==='calendar'){
  for(const n of StudioGraphUI.ordered(p)){
   const kind=n.extraTournament?'final':n.type==='roundRobin'?'series':['start','spring','summer'].includes(n.type)?'pool':'event';
   node(n.id,kind,n.extraTournament?.name||Engine.titles[n.type],n.x,n.y,[['TYPE',n.extraTournament?human(n.extraTournament.plan.stages[0]?.type):n.type==='roundRobin'?n.rounds+' meetings':Engine.titles[n.type]]],n.type==='freeAgency'?n.days+' days':'Season calendar','', [port('in',68)],[port('out',68)]);
  }for(const q of p.edges)edges.push({...q,src:'out',dst:'in'});
 }else if(r){
  node('@pool','pool','Entry pool',10,55,[['IN',human(r.selection.scope)]],r.selection.limit+' entrants','POOL',[],[port('out',70)]);
  r.plan.stages.forEach((s,i)=>{const id='@stage'+i;node(id,i===r.plan.stages.length-1?'final':'series',human(s.type),10+275*(i+1),55,[['IN',(i?r.plan.stages[i-1].advance:r.selection.limit)+' teams'],['OUT',s.advance+' advance']],'Best of '+s.bestOf,'S'+(i+1),[port('in',70)],[port('out',70)]);edges.push({from:i?'@stage'+(i-1):'@pool',to:id,src:'out',dst:'in'});});
 }
 return {nodes,edges,labels,key,b};
}
function bounds(g){const x=Math.min(0,...g.nodes.map(n=>n.x)),y=Math.min(0,...g.nodes.map(n=>n.y));return {x,y,w:Math.max(1,...g.nodes.map(n=>n.x+W))-x,h:Math.max(1,...g.nodes.map(n=>n.y+n.height))-y};}
function transform(){if(!$('world'))return;$('world').style.transform='translate('+pan.x+'px,'+pan.y+'px) scale('+pan.s+')';$('zoom').textContent=Math.round(pan.s*100)+'%';}
function fit(initial=false){const st=$('stage');if(!st)return;const b=bounds(diagram),w=st.clientWidth,h=st.clientHeight;let s=Math.min(1.42,(w-43)/b.w,(h-87)/b.h);if(initial&&(w<550||diagram.nodes.length>9))s=Math.max(s,.72);s=Math.max(.08,s);pan={s,x:(b.w*s<w?(w-b.w*s)/2:18)-b.x*s,y:(b.h*s<h-65?(h-24-b.h*s)/2:29)-b.y*s};canvasWidth=w;transform();}
function zoom(scale,x,y){const st=$('stage');x??=st.clientWidth/2;y??=st.clientHeight/2;const s=Math.min(2.4,Math.max(.08,pan.s*scale)),rel=s/pan.s;pan={s,x:x-(x-pan.x)*rel,y:y-(y-pan.y)*rel};transform();}
function lines(){const map=new Map(diagram.nodes.map(n=>[n.id,n]));return diagram.edges.map(edge=>{const a=map.get(edge.from),b=map.get(edge.to);if(!a||!b)return '';const x=a.x+W,y=a.y+(a.outs.find(p=>p.key===edge.src)?.y||68),tx=b.x,ty=b.y+(b.ins.find(p=>p.key===edge.dst)?.y||68);let d;
 if(tx>x){const gap=Math.max(26,(tx-x)/2);d='M'+x+' '+y+'C'+(x+gap)+' '+y+' '+(tx-gap)+' '+ty+' '+tx+' '+ty;}
 else{const low=Math.max(a.y+a.height,b.y+b.height)+18;d='M'+x+' '+y+'C'+(x+28)+' '+y+' '+(x+28)+' '+low+' '+x+' '+low+'H'+(tx-15)+'Q'+(tx-28)+' '+low+' '+(tx-28)+' '+(low-14)+'V'+(ty+14)+'Q'+(tx-28)+' '+ty+' '+tx+' '+ty;}
 const traced=edge.from===selection||edge.to===selection;
 return '<path class="'+(traced?'route-selected':'route-other')+'" d="'+d+'" fill="none" stroke="'+(edge.kind==='loss'?'#ab542d':edge.kind==='seed'?'#508047':'#386aab')+'" stroke-width="2.5" opacity=".84" '+(edge.kind==='loss'?'stroke-dasharray="5 4"':'')+'/>';}).join('');}
function nodeMarkup(n){
 const [glyph,type,color]=family[n.kind];
 const ports=(ps,out)=>ps.map(p=>{const cls='port '+(out?'out':'in')+(armed===p.key?' armed':'');return diagram.b?'<button class="'+cls+'" style="top:'+p.y+'px" data-a="port" data-node="'+e(n.id)+'" data-side="'+(out?'out':'in')+'" data-v="'+e(p.key)+'" aria-label="'+e(n.title+' '+(out?'output ':'input ')+p.key)+'" title="'+e(out?sourceName(p.key,diagram.b):'Connect input '+p.key.toUpperCase())+'"></button>':'<i class="'+cls+'" style="top:'+p.y+'px"></i>';}).join('');
 return '<div tabindex="0" role="button" aria-label="'+e(n.title)+'" class="node '+(selection===n.id?'active':'')+'" data-nodeid="'+e(n.id)+'" style="--tone:'+color+';left:'+n.x+'px;top:'+n.y+'px"><div class="nodehead"><span class="glyph">'+icon(glyph,21)+'</span><div><div class="type">'+e(section==='calendar'?Engine.titles[profile().nodes.find(x=>x.id===n.id)?.type]||'Calendar node':type)+'</div><div class="nodename" title="'+e(n.title)+'">'+e(n.title)+'</div></div></div><div class="noderows">'+n.rows.map(([k,t])=>'<div class="noderow"><span class="mini">'+e(k)+'</span><span>'+e(t)+'</span></div>').join('')+'</div><div class="nodefooter"><span>'+icon(n.kind==='pool'?'users':'layers',12)+e(n.footer)+'</span>'+e(n.code)+'</div>'+ports(n.ins,false)+ports(n.outs,true)+'</div>';
}
function repaint(){const g=diagram,b=bounds(g);$('world').innerHTML='<svg class="wires" width="1" height="1" aria-hidden="true">'+lines()+'</svg>'+g.labels.map(l=>'<div class="column-label" style="left:'+l.x+'px;top:10px">'+e(l.t)+'</div>').join('')+g.nodes.map(nodeMarkup).join('');$('minimap').innerHTML='<svg width="100%" height="100%" viewBox="'+[b.x-15,b.y-15,b.w+30,b.h+30].join(' ')+'">'+g.nodes.map(n=>'<rect x="'+n.x+'" y="'+n.y+'" width="'+W+'" height="'+n.height+'" rx="10" fill="'+family[n.kind][2]+'" opacity="'+(selection===n.id?.95:.53)+'"/>').join('')+'</svg>';transform();}
function choose(id){selection=id;const wires=document.querySelector('.wires');if(wires)wires.innerHTML=lines();document.querySelectorAll('.node').forEach(el=>el.classList.toggle('active',el.dataset.nodeid===id));inspector();}
function bindStage(){const st=$('stage');let drag=null;st.style.cursor=hand?'grab':'';
 st.onpointerdown=ev=>{if(ev.target.closest('button')||ev.button>1)return;const el=ev.target.closest('.node'),panning=!el||hand||ev.button===1,n=diagram.nodes.find(x=>x.id===el?.dataset.nodeid);if(!panning)choose(n.id);drag={x:ev.clientX,y:ev.clientY,ox:panning?pan.x:n.x,oy:panning?pan.y:n.y,n,panning,moved:false};st.setPointerCapture(ev.pointerId);};
 st.onpointermove=ev=>{if(!drag)return;const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>3)drag.moved=true;if(drag.panning){pan.x=drag.ox+dx;pan.y=drag.oy+dy;transform();}else if(drag.moved){drag.n.x=drag.ox+dx/pan.s;drag.n.y=drag.oy+dy/pan.s;repaint();}};
 st.onpointerup=st.onpointercancel=()=>{if(!drag)return;const d=drag;drag=null;if(d.moved&&!d.panning)edit(()=>{let x=Math.round(d.n.x),y=Math.round(d.n.y);if(section==='calendar'){Object.assign(selectedCal(),{x:Math.min(10000,Math.max(0,x)),y:Math.min(10000,Math.max(0,y))});}else{doc.layout[diagram.key]??={};doc.layout[diagram.key][d.n.id]={x,y};}});};
 st.onwheel=ev=>{ev.preventDefault();const r=st.getBoundingClientRect();if(ev.shiftKey){pan.x-=ev.deltaY;transform();}else zoom(ev.deltaY<0?1.1:1/1.1,ev.clientX-r.left,ev.clientY-r.top);};
 st.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)&&ev.target.dataset.nodeid){ev.preventDefault();choose(ev.target.dataset.nodeid);}};
}
function selectMenu(key,label,list,cur){return '<select class="pick" aria-label="'+e(label)+'" name="'+key+'">'+list.map(x=>option(x[0],x[1],cur)).join('')+'</select>';}
function drawEditor(){
 diagram=buildDiagram();const g=diagram,cal=section==='calendar',r=rule();
 if(!g.nodes.some(n=>n.id===selection))selection=g.b?(g.b.matches[0]?.id||'@seed'):g.nodes[0]?.id;
 let issue='';try{if(cal)Engine.compileProfile(profile());else if(g.b)Tournament.graphOrder(g.b);else if(r)Live.validate(r);else throw Error('Select a competition');}catch(err){issue=err.message;}
 const invalid=issue||validation?.some(x=>!x.ok),status=invalid?'Needs attention':validation?'Checks passed':'Graph valid';
 let menus='';if(doc.calendar.profiles.length>1)menus+=selectMenu('pi','Season era',doc.calendar.profiles.map((p,i)=>[i,p.name]),pi);
 if(!cal&&(cups().length>1||doc.legacy))menus+=selectMenu('cid','Competition',[...cups().map(n=>[n.id,n.extraTournament.name]),...(doc.legacy?[['@suite','Suite bracket draft']]:[])],detached?'@suite':cid);
 if(!cal&&!detached&&r?.plan.stages.length>1)menus+=selectMenu('si','Stage',r.plan.stages.map((s,i)=>[i,'Stage '+(i+1)+' · '+human(s.type)]),si);
 const legend=(cal?[['Schedule','#b6a6f1'],['Competition','#f0bd6e'],['Season event','#a4b6c0']]:[['Entry pool','#a6d880'],['Series','#b6a6f1'],['Final','#f0bd6e'],['Placement','#80c8db']]);
 $('workspace').innerHTML=(menus?'<div class="subbar">'+menus+'</div>':'')+'<div class="editor"><div class="leftcol"><section class="canvas"><div class="canvasbar">'+icon(cal?'calendar':'bracket',17)+'<b>'+e(cal?profile().name:g.b?.name||r?.name||'Competition')+'</b><div class="tools">'+ib('undo','Undo','undo',!undo.length)+ib('redo','Redo','redo',!redo.length)+'<span class="sep"></span>'+ib('layout','Reset node layout','layout')+ib(cal?'fixtures':'cup-tools',cal?'Preview fixtures':'Competition tools',cal?'play':'settings')+'</div></div><div class="stage" id="stage"><div id="world" class="world"></div><div class="dock">'+ib('select','Select nodes','cursor')+ib('pan','Pan canvas','hand')+'<span class="sep"></span>'+ib('out','Zoom out','minus')+'<span id="zoom" class="zoom"></span>'+ib('in','Zoom in','plus')+'<span class="sep"></span>'+ib('fit','Fit graph','fit')+'</div><button id="minimap" class="minimap" data-a="fit" aria-label="Fit graph"></button></div><div class="legend">'+(g.b?'<span><i class="route-key"></i>Seed / winner</span><span><i class="route-key dashed"></i>Loser</span>':legend.map(([t,c])=>'<span><i style="background:'+c+'"></i>'+t+'</span>').join(''))+'<span class="legendcount">'+g.nodes.length+' nodes · '+g.edges.length+' links</span></div></section><section class="console"><button class="consolebar" data-a="console" aria-expanded="'+expanded+'">'+icon('terminal')+'Validation console <span class="pill '+(invalid?'bad':'')+'">'+icon(invalid?'warn':'check',12)+status+'</span>'+icon('down',13)+'</button>'+(expanded?'<div class="checks">'+(issue?'<div class="error">'+e(issue)+'</div>':'')+validationBody()+'</div>':'')+'</section></div><aside class="inspector" id="inspector"></aside></div>';
 repaint();inspector();if(viewKey!==g.key){fit(true);viewKey=g.key;}bindStage();document.querySelector('[data-a="'+(hand?'pan':'select')+'"]').classList.add('active');
}
function syncBracket(){if(detached||!graph())return;try{stage().advance=Tournament.graphOrder(graph()).outputs.length;}catch{/* An incomplete graph is a valid workspace draft. */}}
function wire(id,slot,src){const g=graph();Object.assign(g,Suite.wire(g,id,slot,src));syncBracket();}
function inspector(){
 const n=diagram.nodes.find(n=>n.id===selection),id=n?.code||n?.id||'',m=selectedMatch(),r=rule(),b=graph(),cal=section==='calendar';
 const group=(title,html)=>'<div class="insgroup"><div class="kicker">'+e(title)+'</div>'+html+'</div>';let body='',foot='',sub='';
 const lengths=[1,3,5,7,9].map(i=>[i,'Best of '+i]);
 if(!n){body=button('nav','Open season calendar','calendar','btn','calendar');}
 else if(cal){const q=selectedCal();sub=Engine.titles[q.type];body=field('Node ID','readonly',q.id,'text','readonly');if(q.type==='roundRobin')body+=field('Meetings per opponent','rounds',q.rounds,'number','min="1" max="8" required')+dropdown('Schedule scope','scope',['conference','division','all','crossConference'].map(k=>[k,human(k)]),q.scope);
 if(q.type==='freeAgency')body+=field('Market days','days',q.days,'number','min="5" max="30" required');
 if(q.extraTournament)body+=button('open-cup','Open competition','graph');else if(q.type.endsWith('Playoffs'))body+=button('attach','Attach championship','trophy');
 body+=group('Season profile','<b>'+e(profile().name)+'</b><small>'+Engine.splitCount(profile())+' split(s) · '+profile().from+'–'+profile().to+'</small>');foot=button('node-data','Node data','code','plain')+(StudioGraphUI.canDelete(q)?ib('delete','Delete node','trash'):'');
 }else if(b&&m){sub=m.id===b.final?'Championship series':'Bracket series';body=field('Node name','matchName',m.name,'text','maxlength="100" required')+dropdown('Series format','bestOf',lengths,m.bestOf);
 const rows=[['','Choose an input'],...Array.from({length:b.entrants},(_,i)=>['seed:'+(i+1),'Seed '+(i+1)]),...b.matches.filter(x=>x.id!==m.id).flatMap(x=>[['win:'+x.id,'Winner · '+x.name],['loss:'+x.id,'Loser · '+x.name]])];
 body+=group('Inputs',dropdown('Slot A','wire-a',rows,m.a)+dropdown('Slot B','wire-b',rows,m.b))+group('Outputs',['win','loss'].map(k=>{const t=b.matches.find(x=>x.a===k+':'+m.id||x.b===k+':'+m.id);return '<div class="edgeinfo">'+e(t?.name||(m.id===b.final&&k==='win'?'Champion':'Placement'))+'<small>'+k.toUpperCase()+'</small></div>';}).join(''));
 foot=button('graph-data','Graph data','code','plain')+ib('delete','Delete series','trash');
 }else if(b||selection==='@pool'){sub='Qualification source';if(b)body=field('Bracket entrants','entrants',b.entrants,'number','required min="2" max="256"');if(r&&!detached)body+=button('qualification','Edit entry source','link')+button('cup-settings','Competition settings','settings');foot=button('simulate','Test bracket','play','plain');
 }else if(r){const s=r.plan.stages[Number(selection.slice(6))];sub='Competition stage';if(s){body=dropdown('Series format','stage-best',lengths,s.bestOf)+field('Teams advancing','advance',s.advance,'number','required min="1" max="256"')+(s.type==='roundRobin'?field('Groups','groups',s.groups,'number','required min="1" max="32"')+field('Meetings','meetings',s.meetings,'number','required min="1" max="4"'):'');}body+=group('Competition',button('cup-settings','Competition settings','settings')+button('qualification','Edit entry source','link'));foot=button('stage-data','Stage data','code','plain')+(r.plan.stages.length>1?ib('delete','Delete stage','trash'):'');}
 $('inspector').innerHTML='<div class="inshead">'+icon('settings',16)+'Node inspector<span class="badgeid">'+e(id.toUpperCase())+'</span></div><div class="insbody"><div class="focushead"><span class="tile '+(n?.kind==='pool'?'green':'')+'">'+icon(family[n?.kind||'event'][0],20)+'</span><div><h3>'+e(n?.title||'No selection')+'</h3><small>'+e(sub)+'</small></div></div>'+body+'</div><div class="insfoot">'+foot+'</div>';
}
function defaultCup(id,name){return {competitionId:id,name,selection:{scope:'all',limit:4,perConference:0},plan:{version:1,stages:[{type:'singleElimination',bestOf:3,advance:1}]},prestige:2};}
function addNode(){
 if(section==='calendar'){const p=profile();const hosts=p.nodes.filter(n=>['spring','summer','competition','roundRobin','springPlayoffs','summerPlayoffs'].includes(n.type));
 form('Add calendar node',dropdown('Node type','kind',[['roundRobin','Round robin'],['competition','Competition']],'roundRobin')+dropdown('Insert after','after',hosts.map(n=>[n.id,n.extraTournament?.name||Engine.titles[n.type]]),hosts.some(n=>n.id===selection)?selection:hosts[0]?.id),f=>{
 const q=copy(p),id='node-'+Date.now(),t=f.get('kind'),edge=q.edges.find(x=>x.from===f.get('after'));requireValue(edge,'Choose a connected node');q.nodes.push({id,type:t,x:0,y:0,...(t==='roundRobin'?{rounds:1,scope:'conference',conference:null}:{extraTournament:defaultCup(id,'New competition')})});q.edges.push({from:id,to:edge.to});edge.to=id;StudioGraphUI.layout(q);Engine.compileProfile(q);edit(()=>{doc.calendar.version=Engine.VERSION;doc.calendar.profiles[pi]=q;selection=id;},'Node added',true);},'Add node');return;}
 if(!rule()&&!detached){showPage('calendar');return addNode();}
 if(!graph())return stageEditor();
 form('Add series node',field('Series name','name','New series','text','required maxlength="100"')+dropdown('Series format','best',[1,3,5,7,9].map(i=>[i,'Best of '+i]),3),f=>{const b=graph(),name=f.get('name').trim();requireValue(name&&b.matches.length<128,'Choose a name and keep the bracket under 128 series.');const id='m'+(Math.max(0,...b.matches.map(m=>Number(m.id.slice(1))))+1);edit(()=>{b.matches.push({id,name,bestOf:Number(f.get('best')),a:'',b:''});selection=id;},'Series added. Choose its two inputs.',true);},'Add series');
}
function deleteNode(){if(section==='calendar'){edit(()=>{requireValue(StudioGraphUI.removeNode(profile(),selection),'This phase is required.');selection=null;},'Node removed');return;}
 const b=graph();if(b&&selectedMatch()){const id=selection;edit(()=>{b.matches=b.matches.filter(m=>m.id!==id);for(const m of b.matches){for(const k of ['a','b'])if(m[k]?.split(':')[1]===id)m[k]='';if(m.condition?.match===id)delete m.condition;}for(const k of ['placements','outputs'])if(b[k])b[k]=b[k].filter(v=>v.split(':')[1]!==id);if(b.reseedPools)b.reseedPools=b.reseedPools.map(g=>g.filter(v=>v!==id)).filter(g=>g.length>=2);if(b.final===id)b.final=b.matches.at(-1)?.id||'';selection=null;syncBracket();},'Series removed');}else if(!b&&rule()?.plan.stages.length>1)edit(()=>{rule().plan.stages.splice(Number(selection.slice(6)),1);si=0;selection=null;});}
function graphAction(a,v,el){switch(a){
 case 'select':case 'pan':hand=a==='pan';render();break;case 'fit':fit();break;case 'in':zoom(1.18);break;case 'out':zoom(1/1.18);break;case 'layout':edit(()=>{delete doc.layout[diagram.key];if(section==='calendar')StudioGraphUI.layout(profile());},'Default layout restored',true);break;
 case 'port':if(el.dataset.side==='out'){armed=armed===v?null:v;repaint();notify(armed?'Choose a series input to connect.':'Connection cancelled');}else if(armed){const src=armed;edit(()=>wire(el.dataset.node,v,src),'Connection updated');}else{choose(el.dataset.node);document.querySelector('[name="wire-'+v+'"]')?.focus();}break;
 case 'add':addNode();break;case 'delete':deleteNode();break;
 case 'open-cup':cid=selection;si=0;detached=false;showPage('graph');break;
 case 'attach':edit(()=>{selectedCal().extraTournament=defaultCup('cup-'+Date.now(),Engine.titles[selectedCal().type]);selectedCal().replaceNative=true;doc.calendar.version=Engine.VERSION;});break;
 case 'graph-data':rawEdit('Bracket graph',graph(),x=>{Suite.draftShape(x);edit(()=>{if(detached)doc.legacy.bracket=x;else stage().graph=x;syncBracket();},'Bracket updated',true);});break;
 case 'node-data':rawEdit('Calendar node',selectedCal(),x=>{requireValue(x.id===selection,'Keep the node ID to preserve connections.');const q=copy(profile());q.nodes[q.nodes.findIndex(n=>n.id===selection)]=x;Engine.compileProfile(q);edit(()=>doc.calendar.profiles[pi]=q);});break;
 case 'stage-data':{const idx=Number(selection.slice(6)),r=rule();rawEdit('Tournament stage',r.plan.stages[idx],x=>{const p=copy(r.plan);p.stages[idx]=x;Tournament.validate(p);edit(()=>{r.plan=p;si=idx;},'Stage updated',true);});break;}
 default:return false;
 }return true;}
document.addEventListener('change',ev=>{const el=ev.target,k=el.name;if(!k||el.closest('dialog')||!['graph','calendar'].includes(section))return;const v=el.value,num=Number(v);
 if(['pi','cid','si'].includes(k)){if(k==='pi'){pi=num;cid='';si=0;detached=false;}if(k==='cid'){detached=v==='@suite';if(!detached)cid=v;si=0;}if(k==='si')si=num;selection=null;viewKey='';render();return;}
 if(!el.checkValidity()){notify('Enter a value within the displayed range.');render();return;}
 try{edit(()=>{const m=selectedMatch(),s=selection?.startsWith('@stage')?rule().plan.stages[Number(selection.slice(6))]:null;if(k==='matchName'){requireValue(v.trim(),'Enter a name');m.name=v.trim();}if(k==='bestOf')m.bestOf=num;if(k.startsWith('wire-'))wire(m.id,k.slice(-1),v);if(k==='entrants')graph().entrants=num;if(k==='scope')selectedCal().scope=v;if(k==='days'||k==='rounds')selectedCal()[k]=num;if(k==='stage-best')s.bestOf=num;if(['advance','meetings','groups'].includes(k))s[k]=num;});}catch(err){notify(err.message);}
});
window.addEventListener('resize',()=>{if($('stage')&&Math.abs($('stage').clientWidth-canvasWidth)>60)fit(true);});
