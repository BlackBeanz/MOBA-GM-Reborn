'use strict';
// Presentation-only route catalogue. No phase or tournament assumptions beyond the
// existing native Spring availability flag; Studio editions are rendered separately.
const groups = [
    ['Club', [
        ['leagueDashboard','Overview',[],'home'], ['roster','Roster & lineup',['roster'],'user'], ['godMode2','Coaching & tactics',['god_mode2'],'cog'],
        ['schedule','Schedule',['schedule'],'calendar'], ['teamFinances','Club finances',['team_finances'],'stats'],
        ['teamHistory','Club history',['team_history'],'time'], ['inbox','Inbox',['inbox'],'envelope'],
    ]],
    ['Competition', [
        ['standings','Standings',['standings'],'list'], ['studioCompetitions','Competitions',['competitions'],'globe'],
        ['winterChampionships','Winter championships',['winter_championships'],'flag','winter'], ['playoffs2','Spring championship',['playoffs2'],'flag','spring'], ['playoffs','Summer championship',['playoffs'],'flag'],
        ['eventHistory','Event history',['event_history'],'time'],
        ['powerRankings','Power rankings',['power_rankings'],'signal'], ['leagueFinances','League finances',['league_finances'],'stats'],
        ['transactions','Transactions',['transactions','all'],'transfer'],
    ]],
    ['Recruitment', [
        ['freeAgents','Free agents',['free_agents'],'search'], ['upcomingFreeAgents','Upcoming free agents',['upcoming_free_agents'],'calendar'],
        ['trade','Transfer market',['trade'],'transfer'], ['tradingBlock','Market offers',['trading_block'],'list'],
        ['draftScouting','Prospects',['draft_scouting'],'education'], ['watchList','Watch list',['watch_list'],'star'], ['hallOfFame','Hall of fame',['hall_of_fame'],'star'],
    ]],
    ['Analytics', [
        ['gameLog','Match reports',['game_log'],'list-alt'], ['live','Watch match',['live'],'play'], ['leaders','League leaders',['leaders'],'signal'],
        ['playerRatings','Player ratings',['player_ratings'],'stats'], ['playerStats','Player stats',['player_stats'],'stats'],
        ['teamStats','Team stats',['team_stats'],'stats'], ['championBasic','Champions',['champion_basic'],'fire'],
        ['championStats','Champion stats',['champion_stats'],'stats'], ['playerFeats','Statistical feats',['player_feats'],'star'],
    ]],
    ['Commissioner', [
        ['editor','Reborn Studio',null,'wrench'], ['options','Settings',['options'],'cog'],
        ['editTeamInfo','Edit teams',['edit_team_info'],'edit'], ['godMode','God mode',['god_mode'],'lock'], ['exportLeague','Export league',['export_league'],'download-alt'], ['exportStats','Export statistics',['export_stats'],'download-alt'],
        ['eventLog','Event log',['event_log'],'list-alt'], ['deleteOldData','Delete old data',['delete_old_data'],'trash'], ['fantasyDraft','Fantasy draft',['fantasy_draft'],'list'], ['customizePlayer','Create player',['customize_player'],'user','god'], ['editChampionInfo','Edit champions',['edit_champion_info'],'edit','god'], ['editChampionPatch','Edit champion patch',['edit_champion_patch'],'edit','god'], ['multiTeamMode','Multi-team mode',['multi_team_mode'],'transfer','god'], ['newTeam','Switch team',['new_team'],'transfer','god'],
    ]],
];
const mobile = ['leagueDashboard','roster','freeAgents','standings'];
function active(id, page) {
    if (id === page) return true;
    return (id==='eventHistory' && ['history','historyMSI','historyAll','historyAllMSI'].includes(page)) ||
        (id==='inbox' && page==='message') || (id==='freeAgents' && ['negotiation','negotiationList'].includes(page)) || (id==='editTeamInfo' && page==='customizeTeam') ||
        (id==='draftScouting' && typeof page==='string' && page.startsWith('draftScouting'));
}
// Live Winter requires an enabled runtime and a Winter draft in the active year-driven era.
function winterEnabled(project,year){return project?.winterRuntime===true&&project?.yearDriven===true&&project?.modularOnly===true&&Array.isArray(project.profiles)&&project.profiles.some(p=>p.from<=year&&p.to>=year&&p.mode==='double'&&!!p.winterDraft);}
function visibleGroups(bothSplits,godMode=false,winter=false) {return groups.map(([label,entries])=>[label,entries.filter(e=>(e[4]!=='spring'||bothSplits)&&(e[4]!=='god'||godMode)&&(e[4]!=='winter'||winter))]);}
function searchGroups(bothSplits,query,godMode=false,winter=false) {const q=String(query||'').trim().toLowerCase();return visibleGroups(bothSplits,godMode,winter).map(([label,entries])=>[label,entries.filter(e=>!q||`${label} ${e[1]} ${e[0]==='studioCompetitions'?'studio tournaments playoffs':''}`.toLowerCase().includes(q))]).filter(([,entries])=>entries.length);}
function roleCoverage(players) {return ['TOP','JGL','MID','ADC','SUP'].map(role=>({role,covered:players.some(p=>(p.ratings?.pos||p.pos)===role)}));}
function timeline(project,year,gameType,engine) {
    if(!project)return null;
    try {
        const mode=Number(gameType)>=6?'double':'single';
        const profile=project.profiles.find(p=>p.mode===mode&&p.from<=year&&p.to>=year);
        if(!profile)return null;
        const {chain}=engine.compileProfile(profile);
        const steps=[];
        for(const n of chain){
            if(n.type==='spring'&&winterEnabled(project,year)&&profile.winterDraft){steps.push({id:'winter-regular-season',label:'Winter regular season',detail:profile.winterDraft.rounds+' meeting(s)'},{id:'winter-regionals',label:'Winter domestic championships',detail:'Regional competitions'},{id:'winter-international',label:profile.winterDraft.nationsCup?'Nations World Cup':profile.winterDraft.international.name,detail:profile.winterDraft.nationsCup?'Scheduled national-team tournament · '+profile.winterDraft.nationsCup.count+' teams requested':'International club competition'});}
            const boundary=n.type==='midseason'?'Spring':n.type==='awards'?'Summer':null;
            if(boundary)for(const rule of profile.representativeSchedule||[])if(rule.split===boundary)steps.push({id:'representative-'+rule.mode,label:rule.mode==='allstar2013'?'All-Star Shanghai':'Rift Rivals NA–EU',detail:'Scheduled representative competition'});
            const rule=n.extraTournament;
            if(rule?.parallelGroup){const last=steps.at(-1);if(last?.parallelGroup===rule.parallelGroup){last.label+=' / '+rule.name;last.detail=`Concurrent group · ${++last.count} events`;continue;}steps.push({id:n.id,label:rule.name,detail:'Concurrent group · 1 event',parallelGroup:rule.parallelGroup,count:1});continue;}
            steps.push({id:n.id,label:n.type==='competition'||n.replaceNative?rule.name:engine.titles[n.type],detail:n.type==='roundRobin'?`${n.rounds} meeting(s) · ${n.scope}`:n.type==='freeAgency'?`${n.days} days`:n.replaceNative?'Studio championship · replaces native':n.type==='competition'?'Studio competition':null});
            if(rule&&n.type!=='competition'&&!n.replaceNative)steps.push({id:`${n.id}:cup`,label:rule.name,detail:'Studio competition'});
        }
        return {name:profile.name,steps};
    }catch(e){return null;}
}
function ratingSeries(ratings){return ratings.filter(r=>Number.isFinite(r.ovr)&&Number.isFinite(r.pot)).map(r=>({season:r.season,split:r.seasonSplit,ovr:Math.max(0,Math.min(100,r.ovr)),pot:Math.max(0,Math.min(100,r.pot))}));}
module.exports={groups,mobile,active,winterEnabled,visibleGroups,searchGroups,roleCoverage,timeline,ratingSeries};
