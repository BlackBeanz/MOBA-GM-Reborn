const test=require('node:test'),assert=require('node:assert/strict');
const mod=import('./match-calibration.mjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
function sample(gid=1){
 const side=(tid,k,d,pts)=>({tid,fg:k,fga:d,pts,pf:pts?10:3,drb:2,tov:1,players:roles.map((pos,i)=>({pos,gs:1,fg:i===0?k:0,fga:i===0?d:0,fgp:0,tp:150,min:30}))});
 return {gid,season:2023,won:{tid:1},matchFlow:{minutes:30},teams:[side(1,10,12,1),side(2,12,10,0)]};
}
test('distribution uses population standard deviation and interpolated quantiles',async()=>{
 const {distribution}=await mod;const d=distribution([0,2,null,NaN,-1]);
 assert.equal(d.n,2);assert.equal(d.mean,1);assert.equal(d.sd,1);assert.equal(d.p50,1);assert.deepEqual(distribution([]),{n:0});
});
test('normalizes save box scores and role data, preserves actual zero counts',async()=>{
 const {measure}=await mod;const m=measure([sample()]);
 assert.equal(m.games,1);assert.equal(m.combined_kills.mean,22);assert.equal(m.absolute_kill_difference.mean,2);assert.equal(m.winner_fewer_kills,1);assert.equal(m.role_metrics.bot.cspm.mean,5);assert.equal(m.role_metrics.sup.kills.mean,0);assert.equal(m.team_metrics.towers.mean,6.5);assert.deepEqual(m.issues,[]);
});
test('normalizes worker results and rejects duplicates and broken kill totals',async()=>{
 const {measure}=await mod;const g=sample(),bad=sample(2);bad.teams[0].fga=3;
 const worker={gid:3,matchFlow:g.matchFlow,team:g.teams.map(({tid,players,...stat})=>({id:tid,stat,player:players.map(({pos,...s})=>({pos,stat:s}))}))};
 const m=measure([g,g,bad,worker]);assert.equal(m.games,2);assert.equal(m.issues.length,2);
});
test('comparison omits missing metrics and does not divide by zero',async()=>{
 const {measure,compare}=await mod;const m=measure([sample()]);const target={...m,combined_kills:{n:1,mean:0},role_metrics:{},team_metrics:{}};
 const c=compare(m,target);assert.equal(c.find(x=>x.metric==='combined_kills.mean').relative,null);assert.ok(!c.some(x=>x.metric.startsWith('role.')));assert.equal(c.find(x=>x.metric==='winner_fewer_kills').delta,0);
});
