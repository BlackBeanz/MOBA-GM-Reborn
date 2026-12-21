'use strict';
// Forward-only, club-attributed youth training evidence. No inference from current employer.
const rates={starter:1,development:.65,reserve:.35};
const validId=v=>Number.isSafeInteger(v)&&v>=0;
const validSeason=v=>Number.isSafeInteger(v);
function record(p,season,kind,multiplier,club,tier){
 const born=p.born?.year;
 if(!validSeason(season)||!validSeason(born)||season-born<16||season-born>23||!validId(p.tid)||club?.tid!==p.tid||!Number.isInteger(tier)||tier<1||!Object.hasOwn(rates,kind)||!Number.isFinite(multiplier)||multiplier<=0)return false;
 const credit=Math.round(100*rates[kind]*Math.min(1.15,multiplier));if(credit<=0)return false;
 const old=p.studioDevelopmentProvenance;
 const entries=old?.version===1&&Array.isArray(old.entries)?old.entries:[];
 const parent=club.parentTid==null?null:club.parentTid;
 if(parent!==null&&!validId(parent))return false;
 // Preserve independent status as observed, rather than attributing former academy work to a later owner.
 const index=entries.findIndex(e=>e.season===season&&e.tid===club.tid&&e.tier===tier&&e.parentTid===parent);
 const prior=index<0?{season,tid:club.tid,tier,parentTid:parent,opportunities:0,credit:0}:entries[index];
 if(!Number.isSafeInteger(prior.opportunities)||!Number.isSafeInteger(prior.credit)||prior.opportunities<0||prior.credit<0||prior.opportunities>=10000)return false;
 const next={...prior,opportunities:prior.opportunities+1,credit:prior.credit+credit};
 const rows=entries.slice();if(index<0)rows.push(next);else rows[index]=next;
 p.studioDevelopmentProvenance={version:1,entries:rows};return true;
}
// Aggregate independently observed regional development, excluding the two transfer parties.
// Eligibility is not a payment instruction. Require at least eight full-credit equivalents.
function eligible(p,{buyerTid,sellerTid,season,clubs=[]}={}){
 if(!validSeason(season)||!validId(buyerTid)||!validId(sellerTid)||!validSeason(p.born?.year)||buyerTid===sellerTid)return [];
 const active=new Map(clubs.filter(c=>validId(c.tid)&&c.parentTid==null&&c.tier>1&&!c.disabled).map(c=>[c.tid,c]));
 const totals=new Map(),seen=new Set();
 for(const e of p.studioDevelopmentProvenance?.version===1?p.studioDevelopmentProvenance.entries||[]:[]){
  if(!e||!validSeason(e.season)||e.season>season||e.season-p.born.year<16||e.season-p.born.year>23||!validId(e.tid)||!Number.isInteger(e.tier)||e.tier<=1||e.parentTid!==null||!active.has(e.tid)||e.tid===buyerTid||e.tid===sellerTid||!Number.isSafeInteger(e.credit)||!Number.isSafeInteger(e.opportunities)||e.opportunities<=0||e.credit<=0||e.credit>115*e.opportunities)continue;
  const key=e.season+':'+e.tid+':'+e.tier;if(seen.has(key))continue;seen.add(key);
  totals.set(e.tid,(totals.get(e.tid)||0)+e.credit);
 }
 return [...totals].filter(([,credit])=>credit>=800).map(([tid,credit])=>({tid,credit})).sort((a,b)=>b.credit-a.credit||a.tid-b.tid);
}
module.exports={record,eligible};
