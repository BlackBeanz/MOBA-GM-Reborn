// Keep historical draft identity and order, not redundant full champion definitions.
export function compactDraft(drafted) {
    return drafted.map(({draft,...entry})=>({pid:entry.pid,draft:Object.fromEntries(
        ['tid','originalTid','pick','round','hid','cpid','name','nameReal','posPlayer','rosterOrder','role','lane','draftValue'].filter(k=>draft[k]!==undefined).map(k=>[k,draft[k]])
    )}));
}
export function rosterNeeds(roster,minimum) {
    const roles=['TOP','JGL','MID','ADC','SUP'];
    const present=new Set(roster.map(p=>p.ratings?.at(-1)?.pos||p.pos));
    return {missing:roles.filter(role=>!present.has(role)),short:Math.max(0,minimum-roster.length)};
}
// Active pro retirement starts later and is substantially less aggressive than the old rule.
export function retirementProbability(age,pot,injRes) {
    if(!Number.isFinite(age)||age<24)return 0;
    pot=Number.isFinite(pot)?pot:50;injRes=Number.isFinite(injRes)?injRes:50;
    const ageRisk=.025+Math.max(0,age-24)*.035+Math.max(0,age-30)*.045;
    return Math.min(.85,Math.max(.01,ageRisk+(50-pot)*.002+(50-injRes)*.001));
}
