'use strict';
// Read-only snapshot: contract amounts are annual salary for signed players,
// asking prices for free agents. Current status cannot establish past unemployment.
const {read,audit:eliteAudit}=require('./audit-elite-employment.cjs');
function distribution(values){
 const v=values.filter(x=>Number.isFinite(x)&&x>=0).sort((a,b)=>a-b);
 const q=p=>v.length?v[Math.floor((v.length-1)*p)]:null;
 return {count:v.length,missing:values.length-v.length,min:q(0),median:q(.5),p90:q(.9),max:q(1)};
}
function snapshot(d,options){
 const elite=eliteAudit(d,options);
 const players=d.players||[];
 const signed=players.filter(p=>Number.isInteger(p.tid)&&p.tid>=0);
 const free=players.filter(p=>p.tid===-1);
 const clubs=(d.teams||[]).filter(t=>!t.disabled).map(t=>{
  const roster=signed.filter(p=>p.tid===t.tid);
  const salaries=distribution(roster.map(p=>p.contract?.amount));
  return {tid:t.tid,rosterSize:roster.length,knownAnnualPayroll:roster.reduce((n,p)=>n+(Number.isFinite(p.contract?.amount)&&p.contract.amount>=0?p.contract.amount:0),0),missingSalary:salaries.missing};
 });
 return {...elite,inactiveCurrentStatus:{
  signed:elite.inactivePlayers.filter(p=>Number.isInteger(p.currentTid)&&p.currentTid>=0).length,
  free:elite.inactivePlayers.filter(p=>p.currentTid===-1).length,
  other:elite.inactivePlayers.filter(p=>p.currentTid!==-1&&!(Number.isInteger(p.currentTid)&&p.currentTid>=0)).length
 },signedSalary:distribution(signed.map(p=>p.contract?.amount)),freeAgentAsk:distribution(free.map(p=>p.contract?.amount)),clubs};
}
if(require.main===module){
 const [file,year,threshold]=process.argv.slice(2);
 try{if(!file)throw Error('Usage: node tools/audit-market-snapshot.cjs league.json[.gz] [completedSeason] [threshold]');
 console.log(JSON.stringify(snapshot(read(file),{...(year?{year:Number(year)}:{}),...(threshold?{threshold:Number(threshold)}:{})}),null,2));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={snapshot,distribution};
