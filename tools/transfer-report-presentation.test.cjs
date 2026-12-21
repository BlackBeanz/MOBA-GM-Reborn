'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs'),P=require('../src/js/common/transferReportPresentation.cjs');
const clubs=[{tid:0,region:'Premier A'},{tid:1,region:'Regional B',studioTransferListing:{version:1,season:2030,daysLeft:7,listings:[{pid:10,tid:1,role:'MID',reserve:5000,bids:[{tid:0,fee:15000},{tid:2,fee:10000}]},{pid:11,tid:1,role:'TOP',reserve:6000,bids:[]},{pid:12,tid:1,role:'SUP',reserve:5000},{pid:13,tid:1,role:'ADC',reserve:9000,bids:[{tid:2,fee:10000}]}],sales:[{pid:10,buyer:0,fee:15000,bids:2}]}},{tid:2,region:'Premier C'}];
const players=[{pid:10,tid:2,userID:'MovedAgain'},{pid:11,tid:1,firstName:'A',lastName:'B'},{pid:13,tid:-1,userID:'Unsigned'}];
test('latest AI evaluation separates recorded sale from current employer and shows ranked bids',()=>{
 const before=JSON.stringify(clubs),rows=P.rows(clubs,players,2031),sold=rows.find(r=>r.pid===10);
 A.equal(sold.status,'sold');A.equal(sold.sale.fee,15000);A.equal(sold.sale.club,'Premier A');A.equal(sold.currentClub,'Premier C');A.equal(sold.season,2030);A.deepEqual(sold.bids.map(b=>b.fee),[15000,10000]);A.equal(JSON.stringify(clubs),before);
});
test('distinguishes no bids, not evaluated, missing player and unsold free agent',()=>{
 const rows=P.rows(clubs,players,2030);A.equal(rows.find(r=>r.pid===11).status,'noBids');A.equal(rows.find(r=>r.pid===12).status,'notEvaluated');A.equal(rows.find(r=>r.pid===12).playerExists,false);A.equal(rows.find(r=>r.pid===13).status,'unsold');A.equal(rows.find(r=>r.pid===13).currentTid,null);
 A.deepEqual(P.rows(clubs,players,2029),[]);A.deepEqual(P.reportPlayerIds(clubs,2029),[]);A.deepEqual(P.reportPlayerIds(clubs,2030),[10,11,12,13]);
});
test('ignores invalid or mismatched report entries and does not leak raw ratings',()=>{
 const bad={tid:3,studioTransferListing:{version:1,season:2030,listings:[{pid:9,tid:2,reserve:5},{pid:8,tid:3,reserve:-5},{pid:7,tid:3,reserve:100,ovr:95,bids:[{tid:0,fee:-5}]}]}};
 const rows=P.rows([bad],[],2030);A.equal(rows.length,1);A.equal(rows[0].pid,7);A.equal(rows[0].ovr,undefined);A.equal(rows[0].bids.length,0);
});
test('market reports are connected on both open and closed market screens',()=>{
 const view=fs.readFileSync('src/js/ui/views/TradingBlock.js','utf8'),worker=fs.readFileSync('src/js/worker/views/tradingBlock.js','utf8');
 A.equal((view.match(/<TransferReportsPanel reports=\{transferReports\}/g)||[]).length,2);A.match(view,/not live listings or outstanding offers/);A.match(worker,/TransferReports.rows\(clubs,reportPlayers,g.season\)/);A.match(worker,/updateEvents.includes\('newPhase'\)/);
});
