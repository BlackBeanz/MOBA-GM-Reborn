import {compactDraft as compactDraftRows} from './fastData.mjs';
import Coaching from '../../common/coachingPlan.cjs';
import Tactics from '../../common/teamTactics.cjs';
import {buildFastReplay} from './fastReplay.mjs';
import {pacingCombat,PACING_VERSION} from './pacingCombat.mjs';
import {simulateMatchState,allocateGold,MATCH_ENGINE_VERSION} from './matchEngine.mjs';
import Abilities from '../../common/esportsAttributes.cjs';
import Specialization from '../../common/championSpecialization.cjs';
import Playstyle from '../../common/playerPlaystyle.cjs';
import {playerAttributes,v3CombatWeights} from './matchAttributes.mjs';
// Bounded aggregate simulation. No event/tick loops or shared mutable state.
import {roles,clamp,num,roleFit,draftEdge,mastery,playerPower,resolveStages,combatWeights,weightedIndex} from './gameplay.mjs';
export function createFastPool(champions, patch) {
    const byName = new Map(champions.map(({name,nameReal,hid,role,lane,ratings}) => [name,{name,nameReal,hid,role,lane,ratings: {early:ratings?.early,mid:ratings?.mid,late:ratings?.late,counter:ratings?.counter,synergy:ratings?.synergy}}]));
    const rows = patch.filter(r => byName.has(r.champion) && Number.isInteger(r.cpid)).map(({champion,cpid,rank,role,metaVersion})=>({champion,cpid,rank,role,metaVersion}));
    const byRole = new Map(roles.map(role => [role,rows.filter(r => roleFit(r.role,role))]));
    const byChampion=new Map();
    for(const row of rows){if(!byChampion.has(row.champion))byChampion.set(row.champion,[]);byChampion.get(row.champion).push(row);}
    return {byName,rows,byRole,byChampion};
}
export function simulateFast(game, home, away, pool, rng=Math.random, captureReplay=false) {
    const teams=[home,away], draft=game.champions.drafted.map(d=>({...d,draft:{...d.draft}}));
    if (draft.length!==20 || teams.some(t=>t.player.length<5)) throw Error(`Invalid roster or draft for match ${game.gid}`);
    const used=new Set(), assigned=[new Set(),new Set()], reserved=new Set(draft.map(d=>d.draft.name).filter(Boolean));
    const skills=teams.map(t=>t.player.slice(0,5).map(p=>new Map((p.champions||[]).filter(Boolean).map(c=>[c.name,c]))));
    const picks=[Array(5).fill(null),Array(5).fill(null)], pickedRows=[Array(5),Array(5)];
    const pickScore=(t,p,row)=>{
        const pl=teams[t].player[p];
        const skill=mastery(pl,skills[t][p].get(row.champion));
        const c=pool.byName.get(row.champion);
        const modern=game.matchEngineVersion===MATCH_ENGINE_VERSION&&!!Specialization.identity(c);
        return skill/100*(modern?1.35:1)+num(row.rank,.5)*(modern&&row.metaVersion===1?3:1.5)+draftEdge(c,picks[t],picks[1-t])*.75+(modern?Specialization.draftFit(pl,c,picks[t]):0);
    };
    // Reserve player slots for existing manual picks, including partially completed drafts.
    const manualSlots=[new Set(),new Set()];
    for(const d of draft){const t=d.draft.tid===home.id?0:1;if(d.draft.pick==='PICK'&&d.draft.name&&Number.isInteger(d.pid)&&d.pid>=0&&d.pid<5)manualSlots[t].add(d.pid);}
    for(const d of draft){
        const t=d.draft.tid===home.id?0:1, pick=d.draft.pick==='PICK', target=pick?t:1-t;
        let row, p;
        if(d.draft.name && !used.has(d.draft.name)) {
            const pl=Number.isInteger(d.pid)&&d.pid>=0&&d.pid<5&&!assigned[target].has(d.pid)?d.pid:undefined;
            p=pl;
            const matching=pool.byChampion.get(d.draft.name)||[];
            row=matching.find(r=>r.cpid===d.draft.cpid)||matching[0];
        }
        if(pick && p===undefined) p=[0,1,2,3,4].find(i=>!assigned[t].has(i)&&!manualSlots[t].has(i)) ?? [0,1,2,3,4].find(i=>!assigned[t].has(i));
        if(!pick) p=(num(d.draft.round,1)-1)%5;
        if(p===undefined)throw Error(`Too many picks for team ${teams[t].id}`);
        // Target the opponent's most costly-to-lose comfort/meta pick, across
        // their remaining roles. Never ban an already reserved manual pick.
        if(!row&&!pick&&game.matchEngineVersion===MATCH_ENGINE_VERSION){
            let threat=-Infinity;
            for(let slot=0;slot<5;slot++){
                if(assigned[target].has(slot))continue;
                let first,firstScore=-Infinity,second=-Infinity;
                for(const candidate of pool.byRole.get(roles[slot])||[]){
                    if(used.has(candidate.champion)||reserved.has(candidate.champion)||!Specialization.identity(pool.byName.get(candidate.champion)))continue;
                    const score=pickScore(target,slot,candidate);
                    if(score>firstScore){second=firstScore;firstScore=score;first=candidate;}
                    else if(score>second)second=score;
                }
                if(!first)continue;
                const replacement=Number.isFinite(second)?clamp(firstScore-second,0,.4):.15;
                const score=firstScore+1.5*replacement+rng()*.10;
                if(score>threat){threat=score;row=first;p=slot;}
            }
        }
        if(!row){
            const role=roles[p];
            let candidates=(pool.byRole.get(role)||[]).filter(r=>!used.has(r.champion)&&!reserved.has(r.champion));
            if(!candidates.length)candidates=pool.rows.filter(r=>!used.has(r.champion)&&!reserved.has(r.champion));
            let best=-Infinity;
            for(const r of candidates){const score=pickScore(target,p,r)+rng()*(game.matchEngineVersion===MATCH_ENGINE_VERSION ? .24 : .14);if(score>best){best=score;row=r;}}
        }
        if(!row)throw Error(`No available champion with patch data for match ${game.gid}`);
        const c=pool.byName.get(row.champion), pl=teams[target].player[p];
        used.add(c.name);
        d.pid=p;
        Object.assign(d.draft,{hid:c.hid,cpid:row.cpid,name:c.name,nameReal:c.nameReal||c.name,posPlayer:roles[p],rosterOrder:p,role:c.role,lane:c.lane,draftValue:pickScore(target,p,row)});
        if(pick){assigned[t].add(p);picks[t][p]=c;pickedRows[t][p]=row;pl.posPlayed=roles[p];Object.assign(pl.stat,{champPicked:c.name,cpid:row.cpid,hid:c.hid,gs:1});}
    }
    if(assigned.some(s=>s.size!==5))throw Error(`Incomplete draft for match ${game.gid}`);
    const v3=game.matchEngineVersion===MATCH_ENGINE_VERSION;
    const effective=(player,slot)=>{if(!v3||!player.gameplayAttributes)return player;const a=playerAttributes(player);return {...player,ovr:Abilities.overall(a,roles[slot])};};
    const power=teams.map((t,ti)=>t.player.slice(0,5).map((p,i)=>playerPower(effective(p,i),picks[ti][i],pickedRows[ti][i],i,
        mastery(p,skills[ti][i].get(p.stat.champPicked)),picks[ti],picks[1-ti],
        (pool.byChampion.get(p.stat.champPicked)||[]).some(r=>roleFit(r.role,roles[i])),v3&&p.roleProficiency?Playstyle.rolePenalty(p.roleProficiency,p.pos,roles[i]):undefined)));
    if(v3)for(let t=0;t<2;t++)for(let i=0;i<5;i++){const p=teams[t].player[i];power[t][i]+=Specialization.specialization(effective(p,i),picks[t][i],mastery(p,skills[t][i].get(p.stat.champPicked)));}
    let tactics=Tactics.build(teams.map(t=>t.coachPlan),power,picks);
    if(v3&&picks.every(row=>row.every(c=>Specialization.identity(c)))){
        const curves=picks.map(Specialization.composition);
        if(!tactics)tactics={fight:[1,1],carry:[0,0]};
        // Each team's composition is expressed as stage control, not permanent OVR.
        for(const [i,key] of ['early','mid','late'].entries())tactics[key]=(tactics[key]??0)+curves[0][i]-curves[1][i];
    }
    const state=v3?simulateMatchState({teams,power,picks,tactics,tuning:game.matchTuning},rng):null;
    const stages=state||resolveStages(power,picks,rng,tactics);
    const {winner,early,mid,late,base}=stages, loser=1-winner;
    const experimental=game.matchEngineVersion===PACING_VERSION;
    const pacing=experimental?pacingCombat(stages,rng,tactics):null;
    const minutes=pacing?.minutes??stages.minutes;
    const weights=power.map((p,t)=>{const w=combatWeights(p,power[1-t]);return Coaching.applyCombatPlan(v3?Playstyle.combatPreferences(v3CombatWeights(w,state.attributes[t],state.attributes[1-t]),state.behaviorRows[t]):w,teams[t].coachPlan);});
    const kills=[0,0], towers=[0,0], dragons=[0,0], barons=[0,0];
    const gap=clamp(Math.abs(base)/12,0,2), pace=clamp(minutes/30,.7,1.4);
    if(v3){for(let t=0;t<2;t++){kills[t]=state.kills[t];towers[t]=state.towers[t];dragons[t]=state.dragons[t];barons[t]=state.barons[t];}}
    else if(pacing){kills[0]=pacing.kills[0];kills[1]=pacing.kills[1];}
    else {
        kills[winner]=Math.round(clamp((13+rng()*10+gap*2)*pace*(tactics?.fight[winner]??1),5,38));
        kills[loser]=Math.round(clamp((7+rng()*13-gap*2)*pace*(tactics?.fight[loser]??1),2,35));
    }
    if(!v3){
    towers[winner]=Math.round(5+rng()*6);towers[loser]=Math.floor(rng()*8);
    // Objectives follow game tempo, with a shared bounded supply for both teams.
    const dragonTotal=clamp(Math.floor(minutes/6)-1,2,6);
    const objectiveLead=clamp(.5+mid/80+(tactics?.objectiveShift??0),.15,.85);
    for(let i=0;i<dragonTotal;i++)dragons[rng()<objectiveLead?0:1]++;
    const baronTotal=minutes>=33?2:1;
    for(let i=0;i<baronTotal;i++)barons[rng()<clamp(.25+(winner===0?.5:0)+(tactics?.objectiveShift??0),.1,.9)?0:1]++;
    }
    const compactDraft={gid:game.gid,homeTid:game.homeTid,awayTid:game.awayTid,champions:{drafted:compactDraftRows(draft)}};
    for(let t=0;t<2;t++){
        const team=teams[t];team.draft=compactDraft;team.ban=Array.from({length:5},()=>({ban:''}));
        for(const d of draft)if(d.draft.tid===team.id&&d.draft.pick==='BAN')team.ban[d.draft.round-1]={ban:d.draft.name};
        for(let p=0;p<5;p++){const s=team.player[p].stat;s.min=minutes;const advantage=clamp((power[t][p]-power[1-t][p])*.006,-.18,.18);s.tp=v3?state.cs[t][p]:Math.round(minutes*[7.5,5.5,8.1,8.7,1.35][p]*(0.85+rng()*.3+advantage));s.trb=0;s.ft=s.tp;s.courtTime=minutes;}
    }
    if(!v3&&tactics)for(let t=0;t<2;t++)if(tactics.carry[t]){
        const cs=Tactics.redistributeFarm(teams[t].player.slice(0,5).map(p=>p.stat.tp),tactics.carry[t]);
        for(let p=0;p<5;p++)teams[t].player[p].stat.tp=teams[t].player[p].stat.ft=cs[p];
    }
    // Generate kills/deaths together, so every kill has exactly one opposing death.
    const combat=captureReplay===true?[]:null;
    const firstBloodRoll=rng()<clamp(.5+early/75,.15,.85)?0:1;
    const firstBloodTeam=v3&&!kills[firstBloodRoll]?1-firstBloodRoll:firstBloodRoll;
    for(let t=0;t<2;t++)for(let k=0;k<kills[t];k++){
        const killer=weightedIndex(weights[t].kill,rng), victim=weightedIndex(weights[1-t].death,rng), s=teams[t].player[killer].stat;
        s.fg++;teams[1-t].player[victim].stat.fga++;
        const firstBlood=k===0&&t===firstBloodTeam;
        if(firstBlood)s.firstBlood=1;
        const assists=combat?[]:null;
        for(let p=0;p<5;p++)if(p!==killer&&rng()<weights[t].assist[p]){teams[t].player[p].stat.fgp++;if(assists)assists.push(p);}
        if(combat)combat.push({t,killer,victim,assists,firstBlood});
    }
    for(let t=0;t<2;t++){
        const gold=v3?allocateGold(state.gold[t],minutes,teams[t].player.slice(0,5)):null;
        for(let p=0;p<5;p++){const s=teams[t].player[p].stat;s.trb=v3?gold[p]/1000:+(minutes*.25+s.tp*.022+s.fg*.30+s.fgp*.075+(t===winner?1.5:0)).toFixed(2);}
    }
    // Allocate both sides' towers before aggregating either side's player totals.
    for(let t=0;t<2;t++)for(let k=0;k<towers[t];k++){teams[t].player[k%5].stat.pf++;teams[1-t].player[k%5].stat.oppTw++;}
    for(let t=0;t<2;t++){
        const team=teams[t];
        team.player[1].stat.drb=dragons[t];team.player[1].stat.tov=barons[t];team.player[1].stat.riftKills=v3?state.heralds[t]:t===winner?1:0;
        for(let p=0;p<5;p++){const s=team.player[p].stat, opp=teams[1-t].player[p].stat;s.stl=opp.trb;s.fta=opp.tp;}
        for(const key of Object.keys(team.stat))if(typeof team.stat[key]==='number')team.stat[key]=team.player.reduce((a,p)=>a+num(p.stat[key]),0);
        team.stat.pts=t===winner?1:0;const nexus=t===winner?2:0, remaining=towers[t]-nexus;
        const outer=t===winner?Math.min(3,remaining-2):Math.min(3,remaining), inner=t===winner?Math.min(3,remaining-outer-1):Math.min(3,remaining-outer), inhib=remaining-outer-inner;
        team.stat.ptsQtrs=[outer,inner,Math.max(0,inhib),t===winner?1:0,nexus,t===winner?1:0,dragons[t],barons[t]];
        delete team.coachPlan;delete team.compositeRating;delete team.pace;delete team.champRel;delete team.champ2Rel;delete team.championRank;
        for(const p of team.player){delete p.compositeRating;delete p.valueNoPot;delete p.ptModifier;delete p.champions;delete p.gameplayAttributes;delete p.playerTendencies;delete p.roleProficiency;delete p.playerIdentityVersion;}
    }
    return {gid:game.gid,overtimes:0,team:teams,clutchPlays:[],playByPlay:combat?buildFastReplay(teams,draft,combat,minutes,winner):undefined, matchFlow:{early:+early.toFixed(1),mid:+mid.toFixed(1),late:+late.toFixed(1),minutes,...(v3?{engineVersion:MATCH_ENGINE_VERSION,playerIdentityVersion:Playstyle.version,goldDiff10:state.goldDiff10,goldDiff15:state.goldDiff15,goldDiffEnd:state.goldDiffEnd,statScale:game.matchTuning?.statScale??1,killRate:game.matchTuning?.killRate??1,farmRate:game.matchTuning?.farmRate??1,durationScale:game.matchTuning?.durationScale??1,volatility:game.matchTuning?.volatility??1,objectiveRate:game.matchTuning?.objectiveRate??1}:experimental?{engineVersion:PACING_VERSION}:{})}};
}
