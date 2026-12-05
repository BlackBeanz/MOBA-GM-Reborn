import {g} from '../../common';
import {idb} from '../db';
import Career from '../../common/headCoachCareer.cjs';
async function update(){const enabled=Career.active(g),clubs=enabled?await idb.cache.teams.getAll():[],clubNames=Object.fromEntries(clubs.map(c=>[c.tid,[c.region,c.name].filter(Boolean).join(' ')]));return {enabled,season:g.season,clubNames,coaches:enabled?(g.studioCoachCareer?.coaches||[]).map(c=>({...c,...Career.attributes(c),age:g.season-c.bornYear,clubName:clubNames[c.tid]||null})):[]};}
export default {runBefore:[update]};
