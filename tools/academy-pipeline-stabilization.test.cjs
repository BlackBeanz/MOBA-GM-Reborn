'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../src/js/common/academyAffiliations.cjs'),F=require('../src/js/common/organizationAcademyAI.cjs'),Eco=require('../src/js/common/sustainableFinance.cjs'),Abilities=require('../src/js/common/esportsAttributes.cjs');
const parent={tid:4,did:0,country:'NA',strategy:'rebuilding'},child={tid:14,parentTid:4,did:1,country:'NA'};
const p=(tid,[pid,pos,ovr,pot,amount,age])=>({tid,pid,pos,ratings:[{pos,ovr,pot,region:'NA'}],born:{year:2036-age,loc:'NA'},contract:{amount,exp:2037}});
const senior=[[15,'MID',37,37,15000,30],[283,'TOP',53,53,24450,26],[440,'JGL',30,47,15000,24],[486,'SUP',37,49,15000,24],[603,'ADC',36,53,16300,22],[691,'JGL',28,62,18550,21]].map(x=>p(4,x));
const academy=[[88,'TOP',66,66,56400,31],[166,'SUP',64,64,50100,27],[197,'JGL',56,56,28350,27],[199,'ADC',65,65,52250,28],[344,'SUP',46,87,24800,24],[379,'MID',51,90,30200,24]].map(x=>p(14,x));
const base={minimum:6,maximum:10,minContract:15000,cap:1e9,deadPayroll:0,localMinimum:3,region:'NA',birthRegion:true};
const sctx={...base,budget:99412},actx={...base,budget:230008};
const ready=p=>p.ratings.at(-1).ovr,payroll=rows=>rows.reduce((n,p)=>n+p.contract.amount,0);
const apply=(s,a,moves)=>{const rows=s.concat(a).map(p=>({...p,tid:moves.find(m=>m.pid===p.pid)?.tid??p.tid}));return [rows.filter(p=>p.tid===4),rows.filter(p=>p.tid===14)];};
test('League 92 Atlas roster regression: strict budgets deadlock, repair finds affordable reallocation',()=>{
 assert.equal(payroll(senior),104300);assert.equal(payroll(academy),242100);
 assert.equal(F.bestAssignment(parent,child,senior,academy,sctx,actx,ready,2036),null);
 let s=senior,a=academy;const used=new Set(),diagnostics={};let moves=0;
 for(let round=0;round<5;round++){const x=F.bestAssignment(parent,child,s,a,sctx,actx,ready,2036,used,{repair:true,diagnostics});if(!x)break;for(const m of x.moves)used.add(m.pid);[s,a]=apply(s,a,x.moves);moves++;}
 assert.ok(moves>0);assert.equal(payroll(s)+payroll(a),346400);assert.ok(payroll(s)<=sctx.budget+3*sctx.minContract);assert.ok(payroll(a)<242100);assert.ok(A.coverage(s,6)&&A.coverage(a,6));assert.ok(diagnostics.legal>0);
});
test('promotion fills senior vacancy using a spare natural-role player even if parent still short',()=>{
 const s=senior.filter(p=>!['MID','JGL'].includes(p.pos)),a=[...academy,p(14,[777,'MID',48,80,15000,19])];
 const m=F.bestAssignment(parent,child,s,a,{...sctx,budget:200000},{...actx,budget:300000},ready,2036,new Set(),{repair:true});
 assert.ok(m);assert.equal(m.toTid,4);const [ns,na]=apply(s,a,m.moves);assert.ok(A.rosterIssues(ns,sctx).missing<A.rosterIssues(s,sctx).missing);assert.ok(A.coverage(na,6));
});
test('vacancy repair may temporarily use academy sixth player, but never remove its last natural role',()=>{
 const s=senior.filter(p=>p.pos!=='SUP');
 const m=A.planMove(child,parent,academy,s,166,null,{...actx,budget:300000},{...sctx,budget:300000},{repair:true});
 const [ns,na]=apply(s,academy,m);assert.ok(A.coverage(ns,6));assert.ok(A.coverage(na,5));assert.equal(na.length,5);
 assert.throws(()=>A.planMove(child,parent,academy,s,88,null,{...actx,budget:300000},{...sctx,budget:300000},{repair:true}),/role-coverage/);
});
test('new hard cap, region deficit and excessive payroll cannot be bypassed',()=>{
 assert.throws(()=>A.planMove(child,parent,academy,senior,199,603,actx,{...sctx,cap:110000},{repair:true}),/salary-cap/);
 assert.throws(()=>A.planMove(child,parent,academy,senior,199,603,actx,{...sctx,budget:80000},{repair:true}),/destination-budget/);
 const imported=academy.map(p=>p.pid===199?{...p,born:{loc:'EU'}}:p);
 assert.throws(()=>A.planMove(child,parent,imported,senior,199,603,{...actx,localMinimum:0},{...sctx,localMinimum:5},{repair:true}),/regional-eligibility/);
});
test('opening salary envelope preserves floor and relative premiums',()=>{
 const amounts=Eco.openingContracts([15000,20000,45000,90000,100000,200000],150000,15000);
 assert.ok(amounts.every(n=>n>=15000));assert.ok(amounts.reduce((a,b)=>a+b,0)<=150000);assert.ok(amounts[5]>amounts[4]&&amounts[4]>amounts[2]);assert.deepEqual(Eco.openingContracts([15000,20000],50000,15000),[15000,20000]);
});
test('professional training boost does not change unsigned model',()=>{
 const a=Object.fromEntries(Abilities.keys.map(k=>[k,30])),s={age:19,potential:85,role:'MID',trainingRate:1};
 const old=Abilities.develop(a,s,()=>.5),next=Abilities.develop(a,{...s,professionalTraining:true},()=>.5),unsigned=Abilities.develop(a,{...s,growthRate:.25},()=>.5);
 assert.ok(Abilities.overall(next,'MID')>=Abilities.overall(old,'MID'));assert.ok(Abilities.overall(next,'MID')>Abilities.overall(unsigned,'MID'));
});
