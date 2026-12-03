import {clamp} from './gameplay.mjs';
// Experimental 2023 reference model, version 2. Parameters are initial estimates,
// not fitted causal effects. Use the same deterministic RNG as the rest of the match.
export const PACING_VERSION=2;
const normal=rng=>Math.sqrt(-2*Math.log(Math.max(1e-12,1-rng())))*Math.cos(2*Math.PI*rng());
export function pacingCombat(stages,rng,tactics=null){
 const {winner,mid,late}=stages;
 // Decisive late control shortens games; a right-tailed closing-time shock allows stalemates.
 const minutes=Math.round(clamp(32.5-.11*Math.abs(late)+4.6*normal(rng)+3.1*(-Math.log(Math.max(1e-12,1-rng()))-1)+(tactics?.duration??0),16,65)*10)/10;
 // Shared fight frequency creates correlated team kill counts and high-kill tails.
 const fight=tactics?.fight||[1,1];
 const intensity=(fight[0]+fight[1])/2;
 const total=Math.round(clamp((28.3*Math.exp(.28*normal(rng)-.0392)+.65*(minutes-31.25)+2*normal(rng))*intensity,3,95));
 // Kill dominance responds to realized control, not just pre-match ability.
 // Negative margins are allowed: a team can still win through superior objective conversion.
 const signedControl=(winner===0?1:-1)*(.35*mid+.65*late);
 const margin=9.5+.12*clamp(signedControl,-20,35)+6.0*normal(rng)+total*(fight[winner]-fight[1-winner])*.18;
 const winnerKills=clamp(Math.round((total+margin)/2),1,total-1);
 const kills=winner===0?[winnerKills,total-winnerKills]:[total-winnerKills,winnerKills];
 return {minutes,kills};
}
