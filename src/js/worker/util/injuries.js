// @flow
import Health from '../../common/playerHealth.cjs';
let total=0;
const cumSum=Health.conditions.map(c=>total+=c.weight);
const gamesRemainings=Health.conditions.map(c=>(c.min+c.max)/2);
const types=Health.conditions.map(c=>c.type);
export default {cumSum,gamesRemainings,types};
