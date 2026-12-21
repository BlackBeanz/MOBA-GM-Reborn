import Identity from '../../common/playerIdentity.cjs';
import {g} from '../../common';
import {idb} from '../db';
import {lock} from '../util';
import Coaching from '../../common/coachingPlan.cjs';
async function updateCoaching(){
 const tid=g.userTid;
 const [t,roster]=await Promise.all([idb.cache.teams.get(tid),idb.cache.players.indexGetAll('playersByTid',tid)]);
 if(!t)return {tid,plan:Coaching.readPlan(null),club:null,starters:[],editable:false,busy:false};
 const starters=roster.slice().sort((a,b)=>(a.rosterOrder??Infinity)-(b.rosterOrder??Infinity)).slice(0,5).map(p=>({pid:p.pid,name:Identity.label(p),pos:p.ratings?.[p.ratings.length-1]?.pos||p.pos}));
 return {tid,club:{region:t.region,abbrev:t.abbrev,name:t.name},plan:Coaching.readPlan(t),starters,editable:!g.gameOver&&g.userTids?.includes(tid)===true,busy:lock.get('gameSim')||lock.get('newPhase')};
}
export default {runBefore:[updateCoaching]};
