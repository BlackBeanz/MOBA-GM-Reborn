'use strict';
// UI-only scouting vocabulary. Keep legacy save keys and column IDs unchanged.
const groups=[
    {label:'Mental',fields:[
        ['hgt','Ad','Adaptability','Adjusting to new situations and strategies.'],
        ['stre','Ft','Fortitude','Composure under pressure.'],
        ['spd','Con','Consistency','Reliability of performance.'],
        ['jmp','TP','Team play','Coordination with teammates.'],
        ['endu','Ld','Leadership','Guiding and organizing the team.'],
    ]},
    {label:'Tactical',fields:[
        ['ins','Aw','Awareness','Reading the map and developing threats.'],
        ['dnk','La','Laning','Managing lane matchups and pressure.'],
        ['ft','TF','Team fighting','Execution in coordinated fights.'],
        ['fg','RT','Risk taking','Willingness to attempt risky plays.'],
    ]},
    {label:'Mechanical',fields:[
        ['tp','Ps','Positioning','Maintaining effective positioning.'],
        ['blk','SkS','Skill shots','Aiming and executing skill shots.'],
        ['stl','LH','Last hitting','Securing minion last hits.'],
        ['drb','SuS','Summoner spells','Timing and use of summoner spells.'],
    ]},
    {label:'Physical',fields:[
        ['pss','St','Stamina','Maintaining performance over time.'],
        ['reb','InjR','Injury resistance','Scouting estimate of physical resilience.'],
    ]},
];
const fields=groups.flatMap(group=>group.fields.map(([key,abbr,label,description])=>({key,abbr,label,description,group:group.label})));
const byKey=Object.fromEntries(fields.map(field=>[field.key,field]));
const byColumn=Object.fromEntries(fields.map(field=>['rating:'+field.abbr,field]));
const summary={ovr:{label:'Overall',description:'Combined current ability.'},pot:{label:'Potential',description:'Estimated future ability.'}};
const ratingLabel=key=>byKey[key]?.label||summary[key]?.label||byColumn['rating:'+key]?.label||key;
module.exports={groups,fields,byKey,byColumn,summary,ratingLabel};
