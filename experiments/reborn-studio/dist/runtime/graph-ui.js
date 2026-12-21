/* Editor-only graph operations; exported for dependency-free tests. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.StudioGraphUI=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const W=190,H=124,PAD=8,EXIT=14;
const definitions={
 competition:['Standalone competition','Runs after the final schedule block, native playoffs, or another competition in the same split. Configure its tournament and entrant rules in Tournament Lab.'],
 start:['Preseason setup','Starts the next competitive year, prepares team season records and runs native player development and roster preparation.'],
 spring:['Spring regular season','Starts the spring standings phase in a two-split league. The schedule blocks immediately following it supply the fixtures.'],
 summer:['Summer regular season','Starts the summer standings phase. In single-split leagues this is the only regular season. Following schedule blocks supply the fixtures.'],
 legacy:['Original game fixtures','Uses the existing scheduler, including game-type-specific rules. Must be the only schedule block in its split. Exact fixtures are generated in the game.'],
 roundRobin:['Custom match fixtures','Creates individual matches between eligible teams, using the meetings, scope and conference filter below. Multiple blocks contribute to the same split standings; they do not create separate tournaments.'],
 springPlayoffs:['Spring postseason / MSI','Runs native spring playoffs and international qualification or MSI stages as defined by the selected game type. Brackets, seeds and progression are not editable yet.'],
 summerPlayoffs:['Summer postseason / Worlds','Runs native summer playoffs and applicable Worlds or other postseason stages. Qualification, series and brackets remain controlled by the game.'],
 midseason:['Transition to summer','Finalizes spring/MSI awards and performs native midyear updates, including ladder changes where applicable, before the summer split.'],
 awards:['End-of-season processing','Runs native end-of-season awards and other postseason processing before the offseason. Rules and eligibility are unchanged.'],
 resign:['Contract negotiations','Opens negotiations with eligible expiring-contract players. The following Free agency node sets the market clock when this phase begins.'],
 freeAgency:['Offseason player market','Runs native free-agent signing and roster movement. Market days sets the shared offseason countdown, from 5 to 30 days.'],
 end:['Annual rollover','Represents the transition back to preseason for the following year. The game chooses the next year’s matching historical profile.']
};
const canDelete=n=>!!n&&['legacy','roundRobin','competition'].includes(n.type);
function removeNode(p,id){const n=p.nodes.find(n=>n.id===id);if(!canDelete(n))return false;const a=p.edges.find(e=>e.to===id),b=p.edges.find(e=>e.from===id);p.edges=p.edges.filter(e=>e.from!==id&&e.to!==id);if(a&&b&&a.from!==b.to&&!p.edges.some(e=>e.from===a.from||e.to===b.to))p.edges.push({from:a.from,to:b.to});p.nodes=p.nodes.filter(n=>n.id!==id);return true;}
function ordered(p){const map=new Map(p.nodes.map(n=>[n.id,n])),next=new Map(p.edges.map(e=>[e.from,e.to])),incoming=new Set(p.edges.map(e=>e.to)),seen=new Set(),result=[];for(const n of [...p.nodes.filter(n=>n.type==='start'),...p.nodes.filter(n=>!incoming.has(n.id)),...p.nodes]){let id=n.id;while(map.has(id)&&!seen.has(id)){seen.add(id);result.push(map.get(id));id=next.get(id);}}return result;}
function layout(p){ordered(p).forEach((n,i)=>{const row=Math.floor(i/3),col=i%3;n.x=35+(row%2===0?col:2-col)*255;n.y=35+row*184;});}
const eq=(a,b)=>a.x===b.x&&a.y===b.y;
const pt=(x,y)=>({x,y});
function sides(a,b){const dx=b.x-a.x,dy=b.y-a.y;return Math.abs(dx)/W>=Math.abs(dy)/H?(dx>=0?['right','left']:['left','right']):(dy>=0?['bottom','top']:['top','bottom']);}
function anchor(n,side,f=.5){switch(side){case 'left':return pt(n.x,n.y+H*f);case 'right':return pt(n.x+W,n.y+H*f);case 'top':return pt(n.x+W*f,n.y);default:return pt(n.x+W*f,n.y+H);}}
function extend(a,side){return pt(a.x+(side==='left'?-EXIT:side==='right'?EXIT:0),a.y+(side==='top'?-EXIT:side==='bottom'?EXIT:0));}
function rect(n){return {l:n.x-PAD,r:n.x+W+PAD,t:n.y-PAD,b:n.y+H+PAD};}
function inside(p,r){return p.x>r.l&&p.x<r.r&&p.y>r.t&&p.y<r.b;}
function clear(a,b,rs){if(a.x===b.x)return !rs.some(r=>a.x>r.l&&a.x<r.r&&Math.max(a.y,b.y)>r.t&&Math.min(a.y,b.y)<r.b);if(a.y===b.y)return !rs.some(r=>a.y>r.t&&a.y<r.b&&Math.max(a.x,b.x)>r.l&&Math.min(a.x,b.x)<r.r);return false;}
function simplify(ps){const result=[];for(const p of ps){if(result.length&&eq(result.at(-1),p))continue;while(result.length>1){const a=result.at(-2),b=result.at(-1);if((a.x===b.x&&b.x===p.x&&(b.y-a.y)*(p.y-b.y)>=0)||(a.y===b.y&&b.y===p.y&&(b.x-a.x)*(p.x-b.x)>=0))result.pop();else break;}result.push(p);}return result;}
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
function score(ps){return ps.slice(1).reduce((s,p,i)=>s+distance(ps[i],p),0)+(ps.length-2)*18;}
function search(s,t,rs,xs,ys){ // A* fallback for routes requiring more than two bends.
 const nx=xs.length,ny=ys.length,si=xs.indexOf(s.x),sj=ys.indexOf(s.y),ti=xs.indexOf(t.x),tj=ys.indexOf(t.y),start=sj*nx+si,goal=tj*nx+ti;
 const point=id=>pt(xs[id%nx],ys[Math.floor(id/nx)]),heap=[],best=new Map([[start,0]]),prev=new Map();
 function push(o){heap.push(o);let i=heap.length-1;while(i){const j=(i-1)>>1;if(heap[j].f<=o.f)break;heap[i]=heap[j];i=j;}heap[i]=o;}
 function pop(){const a=heap[0],z=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=z.f)break;heap[i]=heap[j];i=j;}heap[i]=z;}return a;}
 push({id:start,g:0,f:distance(s,t)});while(heap.length){const {id,g}=pop();if(g!==best.get(id))continue;if(id===goal){const ps=[];for(let k=id;k!==undefined;k=prev.get(k))ps.push(point(k));return ps.reverse();}const i=id%nx,j=Math.floor(id/nx),a=point(id);for(const [u,v] of [[i-1,j],[i+1,j],[i,j-1],[i,j+1]]){if(u<0||u>=nx||v<0||v>=ny)continue;const k=v*nx+u,b=point(k);if(rs.some(r=>inside(b,r))||!clear(a,b,rs))continue;const cost=g+distance(a,b);if(cost>=(best.get(k)??Infinity))continue;best.set(k,cost);prev.set(k,id);push({id:k,g:cost,f:cost+distance(b,t)});}}return null;
}
function route(s,t,rs){const xs=[...new Set([s.x,t.x,(s.x+t.x)/2,...rs.flatMap(r=>[r.l,r.r])])].sort((a,b)=>a-b),ys=[...new Set([s.y,t.y,(s.y+t.y)/2,...rs.flatMap(r=>[r.t,r.b])])].sort((a,b)=>a-b);let best=null,bestScore=Infinity;function consider(ps){ps=simplify(ps);if(ps.slice(1).every((p,i)=>clear(ps[i],p,rs))){const cost=score(ps);if(cost<bestScore){best=ps;bestScore=cost;}}}consider([s,pt(t.x,s.y),t]);consider([s,pt(s.x,t.y),t]);for(const x of xs)consider([s,pt(x,s.y),pt(x,t.y),t]);for(const y of ys)consider([s,pt(s.x,y),pt(t.x,y),t]);if(best)return best;return search(s,t,rs,xs,ys);}
function routes(p){const map=new Map(p.nodes.map(n=>[n.id,n])),ins=new Map(),outs=new Map(),valid=[];for(const e of p.edges){const a=map.get(e.from),b=map.get(e.to);if(!a||!b)continue;const [out,input]=sides(a,b);outs.set(a.id,out);ins.set(b.id,input);valid.push({a,b,out,input});}const rs=p.nodes.map(rect);return valid.map(({a,b,out,input})=>{const start=anchor(a,out,ins.get(a.id)===out?.66:.5),end=anchor(b,input,outs.get(b.id)===input?.34:.5),s=extend(start,out),t=extend(end,input);const middle=route(s,t,rs);return {from:a.id,to:b.id,start,end,points:simplify([start,...(middle||[s,pt(t.x,s.y),t]),end]),blocked:!middle};});}
function pathData(points,radius=7){if(!points.length)return '';let d=`M ${points[0].x} ${points[0].y}`;for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],r=Math.min(radius,distance(a,b)/2,distance(b,c)/2);const u=pt(b.x+Math.sign(a.x-b.x)*r,b.y+Math.sign(a.y-b.y)*r),v=pt(b.x+Math.sign(c.x-b.x)*r,b.y+Math.sign(c.y-b.y)*r);d+=` L ${u.x} ${u.y} Q ${b.x} ${b.y} ${v.x} ${v.y}`;}if(points.length>1)d+=` L ${points.at(-1).x} ${points.at(-1).y}`;return d;}
return {W,H,definitions,canDelete,removeNode,ordered,layout,routes,pathData,clear,rect};
});

