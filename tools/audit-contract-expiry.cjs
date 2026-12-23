'use strict';
// Read-only companion to market snapshot. Expiry is a season, not a prediction
// of renewal. Amounts use the save's native annual salary units.
const {read}=require('./audit-elite-employment.cjs');
function audit(d){
 const attrs=Array.isArray(d.gameAttributes)?Object.fromEntries(d.gameAttributes.map(x=>[x.key,x.value])):d.gameAttributes||{};
 const season=attrs.season;
 if(!Number.isInteger(season))throw Error('Missing integer save season');
 const clubs=new Map((d.teams||[]).filter(t=>!t.disabled).map(t=>[t.tid,{tid:t.tid,expiring:0,overdue:0,future:0,unknownExpiry:0,expiringPayroll:0,missingExpiringSalary:0,eliteExpiring:0}]));
 for(const p of d.players||[]){
  if(!Number.isInteger(p.tid)||p.tid<0||!clubs.has(p.tid))continue;
  const c=clubs.get(p.tid),exp=p.contract?.exp;
  if(!Number.isInteger(exp)){c.unknownExpiry++;continue;}
  if(exp<season){c.overdue++;continue;}
  if(exp>season){c.future++;continue;}
  c.expiring++;
  const amount=p.contract?.amount;
  if(Number.isFinite(amount)&&amount>=0)c.expiringPayroll+=amount;
  else c.missingExpiringSalary++;
  if(p.ratings?.find(x=>x.season===season)?.ovr>=75)c.eliteExpiring++;
 }
 return {season,eliteThreshold:75,clubs:[...clubs.values()]};
}
if(require.main===module){
 try{if(!process.argv[2])throw Error('Usage: node tools/audit-contract-expiry.cjs league.json[.gz]');console.log(JSON.stringify(audit(read(process.argv[2])),null,2));}
 catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={audit};
