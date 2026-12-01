// Index a snapshot of patch rows without changing row order or duplicate semantics.
// No global caches: patch updates and imported leagues get a fresh snapshot.
export function indexPatch(patch) {
    const byName = new Map();
    let hasSafe = false;
    for (let i = 0; i < patch.length; i++) {
        const row = patch[i];
        let group = byName.get(row.champion);
        if (!group) byName.set(row.champion, group = []);
        group.push({row, index: i});
        if (row.role === 'SAFE') hasSafe = true;
    }
    return {byName, hasSafe, patch};
}

// Preserve original rank-record accumulation (including duplicate rows).
export function applyPatchValue(entry, name, idealPosition, position, adjustment, impact, patchIndex) {
    let topRanked = 0;
    for (const {row, index} of patchIndex.byName.get(name) || []) {
        if (idealPosition == row.role && row.rank > topRanked) {
            topRanked = row.rank;
            entry.draftValue *= impact;
            entry.draftValue += Number(topRanked);
            entry.draftValue *= adjustment;
            entry.cpid = index;
            // hid is assigned by caller from the player's champion index.
            entry.role = position;
        }
    }
    if (topRanked == 0) {
        entry.draftValue *= impact;
        entry.cpid = '';
        return false;
    }
    return true;
}

export function prepareChampions(champions, patchIndex) {
    return champions.map(champ => {
        const {early, mid, late} = champ.ratings;
        return {...champ, ratings: {...champ.ratings,
            earlyMidLate: early > mid && early > late ? 'Early' : mid > early && mid > late ? 'Mid' : 'Late'},
            lane: (patchIndex.byName.get(champ.name) || []).map(({row}) => row.role).join(' ')};
    });
}

// Generate exactly the same ordered candidate list as the nested legacy loop.
// SAFE role rows are randomized even when unrelated in the legacy implementation;
// retain that scan for those patches to preserve the random stream in Dota saves.
export function draftCandidates(players, used, undrafted, patchIndex, rng = Math.random) {
    const available = new Map();
    for (let i = 0; i < undrafted.length; i++) {
        const champ = undrafted[i];
        let group = available.get(champ.name);
        if (!group) available.set(champ.name, group = []);
        group.push({champ, i});
    }
    const candidates = [];
    for (let iv = 0; iv < 5; iv++) {
        if (used.includes(iv)) continue;
        const player = players[iv];
        for (const entry of player.champions) {
            let candidate;
            for (const {champ, i} of available.get(entry.name) || []) {
                const rows = patchIndex.hasSafe ? patchIndex.patch : (patchIndex.byName.get(champ.name) || []).map(({row}) => row);
                for (const row of rows) {
                    let role = row.role;
                    if (role === 'SAFE') role = rng() < .5 ? 'SUP' : 'ADC';
                    else if (role === 'OFF') role = 'TOP';
                    else if (role === 'ROAM') role = 'JGL';
                    if (champ.name == row.champion && player.pos == role) {
                        // A single cloned entry is intentionally reused for duplicate matches,
                        // matching the original candidate aliasing and stable sort order.
                        if (!candidate) candidate = {...entry};
                        Object.assign(candidate, {player: iv, rosterOrder: player.rosterOrder,
                            posPlayer: player.pos, hid: champ.hid, cpid: row.cpid,
                            name: champ.name, nameReal: champ.nameReal, synergy: champ.ratings.synergy,
                            counter: champ.ratings.counter, undraftedLocation: i});
                        candidates.push(candidate);
                    }
                }
            }
        }
    }
    return candidates;
}
