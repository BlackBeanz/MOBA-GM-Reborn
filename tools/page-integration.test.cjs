'use strict';
const test=require('node:test'),A=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('all ordinary registered pages have corresponding UI and worker exports',()=>{
 const routes=read('src/js/ui/index.js'),ui=read('src/js/ui/views/index.js'),worker=read('src/js/worker/views/index.js');
 const names=[...new Set([...routes.matchAll(/^\s*page\('[^']+',\s*genPage\('([^']+)'/gm)].map(m=>m[1]))];
 const exports=s=>new Set([...s.matchAll(/^export \{default as (\w+)\}/gm)].map(m=>m[1]));
 const u=exports(ui),w=exports(worker);
 A.ok(names.length>=69);
 for(const n of names){A.ok(u.has(n[0].toUpperCase()+n.slice(1)),n+' UI');A.ok(w.has(n),n+' worker');}
});
test('roster displays active coach without expanding a disclosure and resets historical state',()=>{
 const ui=read('src/js/ui/views/Roster.js'),worker=read('src/js/worker/views/roster.js');
 A.match(ui,/className="rb-coaching-overview"/);A.match(ui,/<h2>Head coach<\/h2>/);A.match(ui,/headCoach.current.name/);
 A.doesNotMatch(ui,/<details><summary>Coach &amp; strategy details/);
 A.match(ui,/<summary>Previous coaches<\/summary>/);A.match(worker,/vars.headCoach=clubCoach\(g,inputs.tid\)/);
 A.match(worker,/vars.headCoach=null;vars.academy=null;vars.organizationPlan=null/);
});
test('league finance and player development pages expose newly persisted systems',()=>{
 const ui=read('src/js/ui/views/LeagueFinances.js'),player=read('src/js/ui/views/Player.js'),worker=read('src/js/worker/views/player.js');
 A.match(ui,/t.finance\?\.netResult/);A.match(ui,/t.finance.transferReceived-t.finance.transferPaid/);
 A.match(player,/Club development record/);A.match(player,/developmentClubs.map/);A.match(worker,/raw.studioDevelopmentProvenance/);
});
test('market views use the same raw quote and expose sustainable budget',()=>{
 const list=read('src/js/worker/views/freeAgents.js'),detail=read('src/js/worker/views/player.js'),ui=read('src/js/ui/views/FreeAgents.js');
 A.match(list,/displayedMarketQuote\(g,raw,userTeam,record,userPlayers\)/);
 A.match(detail,/displayedMarketQuote\(g,raw,club,record,roster\)/);
 A.match(ui,/Sustainable wage room/);
});
