'use strict';
// Persistent, bounded offseason auction. Countdown uses the league calendar,
// so save/reload and daily/weekly advancement have the same decision date.
const MAX_BIDS=4,WINDOW_DAYS=3,FINAL_DAY=4;
function read(p,season){
 const w=p?.studioEliteMarket;
 if(p?.tid!==-1||w?.season!==season||!Number.isInteger(w.due)||w.due<FINAL_DAY||!Array.isArray(w.bids))return null;
 const bids=w.bids.filter(b=>Number.isInteger(b.tid)&&b.tid>=0&&Number.isFinite(b.score)&&Number.isFinite(b.amount)&&b.amount>0&&Number.isInteger(b.years)&&b.years>=1&&b.years<=3&&b.exp===season+b.years);
 return {...w,bids:[...new Map(bids.map(b=>[b.tid,b])).values()].slice(0,MAX_BIDS)};
}
function add(p,bid,season,daysLeft){
 if(p?.tid!==-1||daysLeft<=FINAL_DAY)return null;
 const current=read(p,season)||{season,due:Math.max(FINAL_DAY,daysLeft-WINDOW_DAYS),bids:[]};
 if(daysLeft<=current.due||current.bids.length>=MAX_BIDS||current.bids.some(b=>b.tid===bid.tid))return null;
 const next=read({...p,studioEliteMarket:{...current,bids:[...current.bids,bid]}},season);
 return next?.bids.length===current.bids.length+1?next:null;
}
const due=(w,daysLeft)=>!!w&&daysLeft<=w.due;
const ranked=w=>(w?.bids||[]).slice().sort((a,b)=>b.score-a.score||a.tid-b.tid);
module.exports={MAX_BIDS,WINDOW_DAYS,FINAL_DAY,read,add,due,ranked};
