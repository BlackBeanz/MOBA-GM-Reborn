'use strict';
// All values are annual raw dollars. No projected prizes or transfer receipts are counted as recurring income.
const Market=require('./transferCalibration.cjs');
const finite=(n,d=0)=>Number.isFinite(n)?n:d;
const policies={conservative:.30,competitive:.65,allIn:1,dynasty:.85,recovery:0};
function profile({cash,net,credit=0,eligible=false,premier=false,champion=false,finalist=false,strategy,winRate,minContract=15000,minimum=6,cap=Infinity}){
 const balance=finite(cash),recurring=finite(net),floor=Math.max(5,minimum)*minContract;
 let mode='conservative';
 if(balance<0)mode='recovery';
 else if(premier&&champion)mode='dynasty';
 else if(premier&&eligible&&(finalist||Number.isFinite(winRate)&&winRate<.45))mode='allIn';
 else if(strategy==='contending'||eligible)mode='competitive';
 const share=policies[mode];
 return {mode,cash:balance,recurring,credit:Math.max(0,finite(credit)),riskCapacity:Math.round((Math.max(0,balance)+Math.max(0,finite(credit)))*share),minimum:Math.max(5,minimum),minContract,floor,cap:Number.isFinite(cap)?cap:Infinity};
}
function forecast({start,roster=[],released=[],candidate,contract,risk}){
 const out=[];let cumulative=0,draw=0;
 for(let i=0;i<3;i++){
  const year=start+i,active=roster.filter(p=>p.contract?.exp>=year);
  if(candidate&&contract?.exp>=year)active.push({...candidate,contract});
  const live=active.reduce((n,p)=>n+Math.max(0,finite(p.contract?.amount)),0);
  const dead=released.filter(p=>(p.contract?.exp??p.exp)>=year).reduce((n,p)=>n+Math.max(0,finite(p.contract?.amount??p.amount)),0);
  const reserve=Market.vacancyCount(active,risk.minimum)*risk.minContract;
  const payroll=live+dead+reserve;
  cumulative+=risk.recurring-payroll;draw=Math.max(draw,-cumulative,0);
  out.push({year,payroll,live,dead,reserve,net:risk.recurring-payroll,cumulative,draw});
 }
 return out;
}
// Let an affordable one-year deal proceed even if historic obligations are already underwater.
// Extra guaranteed years must not worsen an existing deficit beyond the permitted cash/credit runway.
function affordableTerm({start,roster=[],released=[],candidate,amount,years,risk}){
 if(!risk||!Number.isInteger(start)||!Number.isFinite(amount)||amount<=0)return years;
 const max=Math.max(1,Math.min(3,Math.floor(finite(years,1))));
 if(max===1)return 1;
 const args={start,roster,released,candidate,risk};
 const base=forecast({...args,contract:{amount,exp:start}});
 for(let term=max;term>1;term--){
  const next=forecast({...args,contract:{amount,exp:start+term-1}});
  const safe=next.every((row,i)=>i===0||row.draw<=Math.max(risk.riskCapacity,base[i].draw)&&row.payroll<=Math.max(risk.cap,base[i].payroll));
  if(safe)return term;
 }
 return 1;
}
module.exports={profile,forecast,affordableTerm};
