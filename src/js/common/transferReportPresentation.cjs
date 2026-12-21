'use strict';
// Present the latest completed AI evaluation per club, not a live order book.
const id=n=>Number.isSafeInteger(n)&&n>=0;
const money=n=>Number.isSafeInteger(n)&&n>=0;
function reportPlayerIds(clubs,season){
 const ids=new Set();
 for(const c of clubs){const r=c.studioTransferListing;if(r?.version!==1||!Number.isInteger(r.season)||r.season>season||!Array.isArray(r.listings))continue;
 for(const l of r.listings)if(l&&id(l.pid)&&l.tid===c.tid)ids.add(l.pid);}
 return [...ids];
}
function rows(clubs,players,season){
 const clubMap=new Map(clubs.map(c=>[c.tid,c])),playerMap=new Map(players.filter(Boolean).map(p=>[p.pid,p]));
 const name=tid=>{const c=clubMap.get(tid);return c?.region||c?.name||c?.abbrev||'Club #'+tid;};
 const out=[];
 for(const c of clubs){const r=c.studioTransferListing;
 if(r?.version!==1||!Number.isInteger(r.season)||r.season>season||!Array.isArray(r.listings))continue;
 const seen=new Set();
 for(const l of r.listings){
  if(!l||!id(l.pid)||l.tid!==c.tid||seen.has(l.pid)||!money(l.reserve))continue;seen.add(l.pid);
  const p=playerMap.get(l.pid),sale=(Array.isArray(r.sales)?r.sales:[]).find(s=>s?.pid===l.pid&&id(s.buyer)&&money(s.fee)&&s.fee>0);
  const bids=(Array.isArray(l.bids)?l.bids:[]).filter(b=>b&&id(b.tid)&&money(b.fee)&&b.fee>0).map(b=>({tid:b.tid,club:name(b.tid),fee:b.fee})).sort((a,b)=>b.fee-a.fee||a.tid-b.tid);
  out.push({pid:l.pid,player:p?.userID||[p?.firstName,p?.lastName].filter(Boolean).join(' ')||'Player #'+l.pid,playerExists:!!p,sellerTid:c.tid,seller:name(c.tid),season:r.season,daysLeft:Number.isInteger(r.daysLeft)?r.daysLeft:null,role:l.role,reserve:l.reserve,bids,status:sale?'sold':!Array.isArray(l.bids)?'notEvaluated':bids.length?'unsold':'noBids',sale:sale?{tid:sale.buyer,club:name(sale.buyer),fee:sale.fee}:null,currentTid:id(p?.tid)?p.tid:null,currentClub:id(p?.tid)?name(p.tid):null});
 }
 }
 return out.sort((a,b)=>b.season-a.season||(a.daysLeft??Infinity)-(b.daysLeft??Infinity)||Number(b.status==='sold')-Number(a.status==='sold')||a.sellerTid-b.sellerTid||a.pid-b.pid);
}
module.exports={reportPlayerIds,rows};
