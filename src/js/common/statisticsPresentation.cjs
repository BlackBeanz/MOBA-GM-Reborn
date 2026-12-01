'use strict';
// Keep the legacy storage keys, using their established MOBA meanings.
const groups={
 overview:[['Kills','fg'],['Deaths','fga'],['Assists','fgp'],['KDA','kda'],['CS','tp'],['Gold (K)','trb'],['First blood','firstBlood']],
 objectives:[['Towers destroyed','pf'],['Tower assists','orb'],['Inhibitors destroyed','fgaLowPost'],['Inhibitor assists','fgLowPost'],['Jungle monsters','fgMidRange'],['River monsters','oppJM'],['Herald kills','riftKills'],['Herald assists','riftAssists'],['Dragon kills','drb'],['Dragon assists','blk'],['Baron kills','tov'],['Baron assists','ast']],
 laning:[['CS','tp'],['Opponent CS','tpa'],['CS at 20','ft'],['Opponent CS at 20','fta']],
 contribution:[['Shotcall kills','scKills'],['Shotcall towers','scTwr']],
};
const teamGroups={...groups,overview:[['Kills','fg'],['Deaths','fga'],['Assists','fgp'],['KDA','kda'],['Towers destroyed','pf'],['Towers conceded','oppTw'],['Tower differential','towerDiff'],['Gold (K)','trb'],['First blood','firstBlood']],objectives:[['Towers destroyed','pf'],['Towers conceded','oppTw'],['Inhibitors destroyed','fgaLowPost'],['Inhibitors conceded','oppInh'],...groups.objectives.slice(4)],contribution:[['Shotcall kills','scKills'],['Team play kills','TPKills'],['Champion kills (skill)','CKKills'],['Champion contribution kills','ChmpnKills'],['Shotcall towers','scTwr'],['Team play towers','TPTwr'],['Tower skill towers','TwTwr'],['Champion contribution towers','ChmpnTwr']]};
function value(stats,key){if(key==='towerDiff')return Number.isFinite(stats?.pf)&&Number.isFinite(stats?.oppTw)?stats.pf-stats.oppTw:null;return Number.isFinite(stats?.[key])?stats[key]:null;}
function playerStats(p,season,playoffs){return season===undefined?(playoffs==='playoffs'?p.careerStatsPlayoffs:p.careerStats):p.stats;}
function fields(mode,group){const source=mode==='teams'?teamGroups:groups;return source[group]||source.overview;}
module.exports={fields,value,playerStats};
