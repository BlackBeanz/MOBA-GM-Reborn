'use strict';
// Shared roster selection for New Career preview and authoritative league creation.
function legacyTeams(helpers,id,year){switch(Number(id)){case 0:return helpers.getTeamsNADefault();case -1:return helpers.getTeamsEUDefault();case 1:return helpers.getTeamsDefault();case -2:return helpers.getTeamsDefaultEU();case 2:return helpers.getTeamsLCKDefault();case 3:return helpers.getTeamsLPLDefault();case 4:return helpers.getTeamsLMSDefault();case 5:return Number(year)===2019?helpers.getTeamsWorlds2019():helpers.getTeamsWorldsDefault();case 6:return Number(year)===2019?helpers.getTeamsWorlds2019():helpers.getTeamsWorldsDefault();case 7:return helpers.getTeamsWorldsLadderDefault();default:throw Error('Unknown league format');}}
const R=require('../../editor/roster-model.js');
const {crestPath}=require('./clubCrest.cjs');
function defaultTeams(helpers,id,year){return R.modernTeams(legacyTeams(helpers,id,year)).map(t=>({...t,imgURL:crestPath(t.region,t.tid)}));}
defaultTeams.legacy=legacyTeams;
module.exports=defaultTeams;
