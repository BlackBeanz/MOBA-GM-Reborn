'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../src/js/common/representativeEvents.cjs');
const H=require('../src/js/common/representativeHonors.cjs');
const roles=['TOP','JGL','MID','ADC','SUP'];
function fixture(){
 const players=roles.map((role,pid)=>({pid,role,clubTid:pid,name:'P'+pid}));
 const reserve={pid:5,role:'MID',clubTid:6,name:'Reserve'};
 const team={id:0,player:players.map(p=>({id:p.pid,pos:p.role}))};
 const event={version:1,id:'national-2025',year:2025,mode:'national',squads:[{tid:0,key:'Canada',name:'Canada',players,reserves:[reserve]}],matches:[{homeTid:0,awayTid:1},{homeTid:1,awayTid:0}],reserveInputs:{0:[{id:5,pos:'MID'}]},state:{finished:false}};
 return {event,team};
}
test('rotation uses natural role and leaves source lineup intact',()=>{
 const {event,team}=fixture(),before=JSON.stringify({event,team});
 assert.deepEqual(E.matchLineup(event,team,3).player.map(p=>p.id),[0,1,5,3,4]);
 assert.equal(JSON.stringify({event,team}),before);
 assert.deepEqual(E.matchLineup(JSON.parse(JSON.stringify(event)),team,3),E.matchLineup(event,team,3));
});
test('regional rotation preserves two-player club limit',()=>{
 const {event,team}=fixture();event.mode='regional';
 event.squads[0].players[0].clubTid=6;event.squads[0].players[1].clubTid=6;
 assert.deepEqual(E.matchLineup(event,team,3),team);
});
test('legacy and relay lineups are unchanged',()=>{
 const {event,team}=fixture();delete event.reserveInputs;
 assert.deepEqual(E.matchLineup(event,team,3),team);
 event.mode='relay';event.reserveInputs={0:[{id:5,pos:'MID'}]};
 assert.deepEqual(E.matchLineup(event,team,3),team);
});
test('reserve nomination does not fabricate appearances',()=>{
 const {event}=fixture();event.matches=[];
 const row=H.career([event],5);
 assert.equal(row.totals.national.selections,1);
 assert.equal(row.totals.national.games,0);
 assert.equal(row.totals.national.gold,0);
});
